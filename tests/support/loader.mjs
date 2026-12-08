// Test-only module hooks: resolves the "@/..." alias like Next.js does and swaps server
// integrations (database connection, email, live pricing, site URLs) for local stubs.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const STUBS = {
    "@/app/lib/db": "tests/support/stubs/db.mjs",
    "@/app/lib/mailer": "tests/support/stubs/mailer.mjs",
    "@/app/lib/heroEvents": "tests/support/stubs/heroEvents.mjs",
    "@/app/lib/appUrl": "tests/support/stubs/appUrl.mjs",
    "@/app/lib/auth": "tests/support/stubs/auth.mjs",
    "@/app/lib/adminAuth": "tests/support/stubs/adminAuth.mjs",
    nodemailer: "tests/support/stubs/nodemailer.mjs",
};

export async function resolve(specifier, context, next) {
    if (STUBS[specifier]) return { url: pathToFileURL(path.join(root, STUBS[specifier])).href, shortCircuit: true };
    // Next.js ships "next/server" without an exports map; plain Node needs the file extension
    if (specifier === "next/server") return next("next/server.js", context);
    if (specifier.startsWith("@/")) {
        const base = path.join(root, specifier.slice(2));
        const file = [base, `${base}.js`, `${base}.mjs`, `${base}.jsx`].find((p) => existsSync(p) && !p.endsWith(path.sep));
        if (file) return { url: pathToFileURL(file).href, shortCircuit: true, format: "module" };
    }
    return next(specifier, context);
}

// Project files are ES modules without "type": "module" in package.json
export async function load(url, context, next) {
    if (url.startsWith("file:") && url.includes("/app/") && url.endsWith(".js")) return next(url, { ...context, format: "module" });
    return next(url, context);
}
