// Creates the development admin account in afterrender_dev.
//
//   node scripts/create-dev-admin.mjs
//
// Run it yourself in a terminal: it asks for the email, name and password (typed hidden, never printed, never
// passed as an argument). Uses Better Auth exactly like admin → Send Login does (internalAdapter.createUser and a
// credential account with Better Auth's password hash), then sets role "admin".
// Refuses to run unless connected to afterrender_dev as afterrender_dev_user. Never changes an existing account,
// and stops if an admin already exists. Sends no email (email is switched off for this process).
import readline from "node:readline";
import { register } from "node:module";
import { DEV_TARGET, assertTarget, loadLocalEnv, projectRequire, redact } from "./lib/dbTarget.mjs";

register("./lib/alias-loader.mjs", import.meta.url);

function ask(question, { hidden = false } = {}) {
    return new Promise((resolve) => {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
        let muted = false;
        rl._writeToOutput = (s) => {
            if (!muted) rl.output.write(s);
            else if (/[\r\n]/.test(s)) rl.output.write("\r\n");
        };
        rl.question(question, (answer) => {
            rl.close();
            resolve(answer);
        });
        muted = hidden;
    });
}

async function main() {
    if (!process.stdin.isTTY) throw new Error("Run this in an interactive terminal (the password is typed, not piped).");
    const uri = loadLocalEnv();
    // No email can leave this process (Better Auth's hooks would only send on sign-in, but be certain)
    delete process.env.EMAIL_USER;
    delete process.env.EMAIL_PASS;

    const { MongoClient } = projectRequire("mongodb");
    const guard = new MongoClient(uri);
    await guard.connect();
    try {
        const db = guard.db();
        const target = await assertTarget(db, DEV_TARGET);
        console.log(`Target OK: database "${target.db}" as "${target.user}"\n`);

        const admins = await db.collection("user").countDocuments({ role: "admin" });
        if (admins) throw new Error(`An admin account already exists in ${target.db} (${admins}). Nothing was changed.`);

        const { EMAIL_RE } = await import("@/app/lib/checkout");
        const { passwordProblem } = await import("@/app/lib/account");

        const email = (await ask("Admin email: ")).trim().toLowerCase();
        if (!EMAIL_RE.test(email)) throw new Error("That email doesn't look valid. Nothing was changed.");
        if (await db.collection("user").findOne({ email }, { projection: { _id: 1 } })) {
            throw new Error("An account with this email already exists. Nothing was changed.");
        }
        const name = (await ask("Admin name: ")).trim() || "Admin";
        const password = await ask("Password (hidden): ", { hidden: true });
        const problem = passwordProblem(password);
        if (problem) throw new Error(`${problem}. Nothing was changed.`);
        if ((await ask("Repeat password (hidden): ", { hidden: true })) !== password) throw new Error("Passwords don't match. Nothing was changed.");

        // The app's own Better Auth instance (same adapter, password hashing and user fields as the site)
        const { auth } = await import("@/app/lib/auth");
        const ctx = await auth.$context;
        const user = await ctx.internalAdapter.createUser({ email, name, emailVerified: true, role: "admin" }, { method: "admin" });
        await ctx.internalAdapter.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: await ctx.password.hash(password) });

        // role is input:false for the public API; make sure the stored document carries it
        const { ObjectId } = projectRequire("mongodb");
        const _id = ObjectId.isValid(user.id) ? new ObjectId(user.id) : user.id;
        await db.collection("user").updateOne({ _id, role: { $ne: "admin" } }, { $set: { role: "admin", updatedAt: new Date() } });

        const saved = await db.collection("user").findOne({ _id }, { projection: { email: 1, role: 1, emailVerified: 1 } });
        const credential = await ctx.internalAdapter.findCredentialAccount(user.id);
        const ok = saved?.role === "admin" && saved.emailVerified === true && Boolean(credential?.password);
        console.log(`\n${ok ? "✓" : "✗"} Admin account ${ok ? "created" : "incomplete"}: ${saved?.email} · role ${saved?.role} · email verified ${saved?.emailVerified} · password set ${Boolean(credential?.password)}`);
        if (!ok) process.exitCode = 1;
        // Better Auth checks its own indexes in the background at startup (already present); let that finish first
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await globalThis.__authMongoClient?.close();
    } finally {
        await guard.close();
    }
}

main().catch((err) => {
    console.error(`\nStopped: ${redact(err.message)}`);
    process.exitCode = 1;
});
