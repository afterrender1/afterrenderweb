// ONE-TIME admin account creation. Server only. Delete this file, app/setup-admin and
// app/api/setup-admin once the admin account exists.
// Works only in development and only while no admin exists, so it's never usable on the live site.
import mongoose from "mongoose";
import dbConnect from "@/app/lib/db";
import { auth } from "@/app/lib/auth";
import { EMAIL_RE } from "@/app/lib/checkout";

export const ADMIN_PASSWORD_MIN = 12;

export async function adminExists() {
    await dbConnect();
    return Boolean(await mongoose.connection.db.collection("user").findOne({ role: "admin" }, { projection: { _id: 1 } }));
}

export const setupAllowed = async () => process.env.NODE_ENV !== "production" && !(await adminExists());

export function validateAdminSetup(input = {}) {
    const data = {
        name: String(input.name ?? "").replace(/\s+/g, " ").trim(),
        email: String(input.email ?? "").trim().toLowerCase(),
        password: String(input.password ?? ""),
        confirm: String(input.confirm ?? ""),
    };
    const errors = {};
    if (data.name.length < 2) errors.name = "Enter your name.";
    if (!EMAIL_RE.test(data.email)) errors.email = "Enter a valid email address.";
    if (data.password.length < ADMIN_PASSWORD_MIN) errors.password = `Use at least ${ADMIN_PASSWORD_MIN} characters.`;
    else if (data.password.length > 128) errors.password = "Use at most 128 characters.";
    if (!errors.password && data.confirm !== data.password) errors.confirm = "Passwords don't match.";
    return { data, errors };
}

export async function createAdminAccount({ name, email, password }) {
    const ctx = await auth.$context;
    if (await ctx.internalAdapter.findUserByEmail(email)) {
        throw Object.assign(new Error("This email already has an account. Use a different email for the admin."), { status: 409 });
    }
    const user = await ctx.internalAdapter.createUser({ email, name, emailVerified: true, role: "admin" }, { method: "admin" });
    await ctx.internalAdapter.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: await ctx.password.hash(password) });
    // Make sure the role is stored even if the adapter filtered it
    await dbConnect();
    const { ObjectId } = mongoose.Types;
    await mongoose.connection.db.collection("user").updateOne({ _id: new ObjectId(user.id) }, { $set: { role: "admin" } });
    return user;
}
