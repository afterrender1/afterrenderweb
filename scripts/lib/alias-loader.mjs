// Module hooks for scripts that import app code: resolves the "@/..." alias like Next.js does (no stubs: this is
// the real code) and the extensionless "next/*" entry points that only Next's bundler resolves.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export async function resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) {
        const base = path.join(root, specifier.slice(2));
        const file = [base, `${base}.js`, `${base}.mjs`, `${base}.jsx`].find((p) => existsSync(p) && !p.endsWith(path.sep));
        if (file) return { url: pathToFileURL(file).href, shortCircuit: true, format: "module" };
    }
    if (/^next\/[a-z-]+$/.test(specifier)) return next(`${specifier}.js`, context);
    return next(specifier, context);
}

// Project files are ES modules without "type": "module" in package.json
export async function load(url, context, next) {
    if (url.startsWith("file:") && url.includes("/app/") && url.endsWith(".js")) return next(url, { ...context, format: "module" });
    return next(url, context);
}
