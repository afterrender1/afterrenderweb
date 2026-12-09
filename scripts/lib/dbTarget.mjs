// Shared by the database scripts: loads local env like `next dev`, and refuses to write unless the connection is
// the expected database, authenticated as the expected user. Prints database and user names, never credentials.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const projectRequire = createRequire(path.join(ROOT, "package.json"));

// The only target the development scripts may write to
export const DEV_TARGET = Object.freeze({ db: "afterrender_dev", user: "afterrender_dev_user" });

// Same files and precedence as `next dev` (.env.development.local, .env.local, …; real environment wins)
export function loadLocalEnv() {
    projectRequire("@next/env").loadEnvConfig(ROOT, true, { info() {}, error: console.error });
    if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not set");
    return process.env.MONGO_URI;
}

export const redact = (message) => String(message ?? "").replace(/mongodb(\+srv)?:\/\/\S+/g, "<connection string>");

// Throws unless `db` is expected.db and the connection is authenticated as exactly one user, expected.user
export async function assertTarget(db, expected) {
    if (!expected?.db) throw new Error("Refusing to write: no expected database was given.");
    if (db.databaseName !== expected.db) {
        throw new Error(`Refusing to write: connected to database "${db.databaseName}", expected "${expected.db}".`);
    }
    const { authInfo } = await db.admin().command({ connectionStatus: 1 });
    const users = (authInfo?.authenticatedUsers || []).map((u) => u.user);
    if (expected.user && (users.length !== 1 || users[0] !== expected.user)) {
        throw new Error(`Refusing to write: authenticated as ${users.join(", ") || "nobody"}, expected "${expected.user}".`);
    }
    return { db: db.databaseName, user: users[0] || null };
}
