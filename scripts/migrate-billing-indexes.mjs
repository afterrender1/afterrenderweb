// Creates the billing integrity indexes on the paymentrequests collection.
//
//   node scripts/migrate-billing-indexes.mjs           dry run: checks existing data, changes nothing
//   node scripts/migrate-billing-indexes.mjs --apply --expect-db=<name> [--expect-user=<name>]
//                                                      creates the indexes whose checks passed
//
// --apply refuses to write unless the connection is the database named by --expect-db (and, if given, is
// authenticated as --expect-user), so the target is always stated explicitly. Development:
//   --apply --expect-db=afterrender_dev --expect-user=afterrender_dev_user
//
// Reads MONGO_URI from the environment, or from .env.local. Only ever reads documents and creates indexes: it never
// modifies, renumbers or deletes a document, never touches the invoice counter, and never drops an index.
// If existing data would violate an index (e.g. a duplicate invoice number), that index is skipped and the
// conflicting records are listed for a human to resolve. Safe to run again: an index that already exists with the
// expected definition is left alone; one with the same name but a different definition is reported, not replaced.
//
// The older non-unique invoiceNumber_1 index is kept: code deployed before this change still declares it and
// would try to rebuild it. invoiceNumber_unique is created alongside it (MongoDB allows two indexes on the same key
// when they differ in partial filter / uniqueness; if the server refuses, the error is reported and nothing changes).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { assertTarget, redact } from "./lib/dbTarget.mjs";

const OPEN = ["new", "link_sent"];

// Must match the unique indexes declared in app/models/PaymentRequest.js (a test checks this)
export const INDEX_SPECS = [
    { key: { invoiceNumber: 1 }, options: { name: "invoiceNumber_unique", unique: true, partialFilterExpression: { invoiceNumber: { $type: "string" } } } },
    {
        key: { email: 1, itemId: 1 },
        options: { name: "one_open_order_per_plan", unique: true, partialFilterExpression: { kind: "new", itemType: "subscription", status: { $in: OPEN } } },
    },
    {
        key: { renewsSubscriptionId: 1 },
        options: { name: "one_open_renewal_per_subscription", unique: true, partialFilterExpression: { kind: "renewal", status: { $in: OPEN } } },
    },
    { key: { checkoutKey: 1 }, options: { name: "checkoutKey_unique", unique: true, partialFilterExpression: { checkoutKey: { $type: "string" } } } },
];
// Old non-unique index on the same key. Kept as is (see above)
const LEGACY_INVOICE_INDEX = "invoiceNumber_1";

// Does an existing index match the spec exactly (key order, uniqueness, partial filter)?
const sameJson = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export const sameIndex = (index, { key, options }) =>
    sameJson(index.key, key) && Boolean(index.unique) === Boolean(options.unique) && sameJson(index.partialFilterExpression, options.partialFilterExpression);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function mongoUri() {
    if (process.env.MONGO_URI) return process.env.MONGO_URI.trim();
    const file = path.join(root, ".env.local");
    const line = fs.existsSync(file) && fs.readFileSync(file, "utf8").split(/\r?\n/).find((l) => /^\s*MONGO_URI\s*=/.test(l));
    if (!line) throw new Error("MONGO_URI not set (environment or .env.local)");
    return line.replace(/^\s*MONGO_URI\s*=\s*/, "").trim().replace(/^["']|["']$/g, "");
}

// Groups of documents that share a value the index would require to be unique
async function duplicates(col, { key, options }) {
    const fields = Object.keys(key);
    const groups = await col
        .aggregate([
            { $match: options.partialFilterExpression },
            { $group: { _id: Object.fromEntries(fields.map((f) => [f, `$${f}`])), count: { $sum: 1 }, ids: { $push: "$_id" }, invoices: { $push: "$invoiceNumber" } } },
            { $match: { count: { $gt: 1 } } },
        ])
        .toArray();
    return groups.map((g) => ({ ids: g.ids.map(String), invoices: g.invoices, count: g.count }));
}

const argValue = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) || null;

async function main() {
    const apply = process.argv.includes("--apply");
    const expected = { db: argValue("expect-db"), user: argValue("expect-user") };
    if (apply && !expected.db) throw new Error("--apply needs --expect-db=<database name> (and preferably --expect-user=<user>)");
    const { MongoClient } = createRequire(path.join(root, "package.json"))("mongodb");
    const client = new MongoClient(mongoUri());
    await client.connect();
    try {
        const db = client.db();
        if (apply || expected.db) {
            const target = await assertTarget(db, expected);
            console.log(`Target OK: database "${target.db}"${expected.user ? ` as "${target.user}"` : ""}`);
        }
        const col = db.collection("paymentrequests");
        console.log(`Database "${db.databaseName}" · ${await col.countDocuments()} payment requests · ${apply ? "APPLY" : "dry run"}\n`);
        const collectionExists = (await db.listCollections({ name: "paymentrequests" }, { nameOnly: true }).toArray()).length > 0;
        const existing = collectionExists ? await col.indexes() : [];
        const find = (name) => existing.find((i) => i.name === name);
        if (find(LEGACY_INVOICE_INDEX)) console.log(`Keeping existing ${LEGACY_INVOICE_INDEX} (non-unique) unchanged.`);

        // Counter must be ahead of every invoice number already issued, or new numbers would collide
        const counter = await db.collection("counters").findOne({ _id: "invoice" });
        const numbers = (await col.find({ invoiceNumber: { $type: "string" } }, { projection: { invoiceNumber: 1 } }).toArray()).map((d) => d.invoiceNumber);
        const highest = Math.max(0, ...numbers.map((n) => Number(/^AR-(\d+)$/.exec(n)?.[1] || 0)));
        const counterBehind = (counter?.seq || 0) < highest;
        console.log(`Invoice counter: ${counter?.seq ?? "(not created yet)"} · highest issued: ${highest ? `AR-${String(highest).padStart(5, "0")}` : "none"}${counterBehind ? "  ⚠ counter is behind" : ""}`);

        let problems = 0;
        for (const spec of INDEX_SPECS) {
            const { name } = spec.options;
            const current = find(name);
            if (current) {
                if (sameIndex(current, spec)) {
                    console.log(`✓ ${name}: already exists`);
                } else {
                    problems++;
                    console.log(`✗ ${name}: an index with this name exists but its definition differs. Left unchanged; review it manually.`);
                }
                continue;
            }
            const dups = await duplicates(col, spec);
            const blocked = dups.length > 0 || (name === "invoiceNumber_unique" && counterBehind);
            if (dups.length) {
                problems++;
                console.log(`✗ ${name}: ${dups.length} conflicting group(s). Not created. Resolve these records manually (nothing was changed):`);
                for (const d of dups) console.log(`    ${d.count} docs: ${d.ids.join(", ")} (invoices ${d.invoices.filter(Boolean).join(", ") || "-"})`);
            } else if (blocked) {
                problems++;
                console.log(`✗ ${name}: the invoice counter (${counter?.seq ?? 0}) is behind the highest invoice number. Not created; the counter needs review.`);
            } else if (!apply) {
                console.log(`• ${name}: data OK, would be created${name === "invoiceNumber_unique" && find(LEGACY_INVOICE_INDEX) ? ` (alongside ${LEGACY_INVOICE_INDEX}, which is kept)` : ""}`);
            } else {
                try {
                    await col.createIndex(spec.key, spec.options);
                    console.log(`✓ ${name}: created`);
                } catch (err) {
                    // e.g. a conflicting index definition, or a duplicate written since the check: nothing was created
                    problems++;
                    console.log(`✗ ${name}: not created (${err.codeName || err.code || "error"}: ${err.message})`);
                }
            }
        }
        console.log(problems ? `\n${problems} index(es) need attention.` : apply ? "\nDone." : "\nDry run: nothing changed. Re-run with --apply to create the indexes.");
        if (problems) process.exitCode = 1;
    } finally {
        await client.close();
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    main().catch((err) => {
        console.error("Migration failed:", redact(err.message));
        process.exitCode = 1;
    });
}
