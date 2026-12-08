// Creates the billing integrity indexes on the paymentrequests collection.
//
//   node scripts/migrate-billing-indexes.mjs           dry run: checks existing data, changes nothing
//   node scripts/migrate-billing-indexes.mjs --apply   creates the indexes whose checks passed
//
// Reads MONGO_URI from the environment, or from .env.local. Never modifies, renumbers or deletes documents:
// if existing data would violate an index (e.g. a duplicate invoice number), that index is skipped and the
// conflicting records are listed for a human to resolve. Safe to run again (existing indexes are left alone).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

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
// The old non-unique invoice number index, replaced by invoiceNumber_unique
const LEGACY_INVOICE_INDEX = "invoiceNumber_1";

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

async function main() {
    const apply = process.argv.includes("--apply");
    const { MongoClient } = createRequire(path.join(root, "package.json"))("mongodb");
    const client = new MongoClient(mongoUri());
    await client.connect();
    try {
        const db = client.db();
        const col = db.collection("paymentrequests");
        console.log(`Database "${db.databaseName}" · ${await col.countDocuments()} payment requests · ${apply ? "APPLY" : "dry run"}\n`);
        const existing = await col.indexes();
        const has = (name) => existing.some((i) => i.name === name);

        // Counter must be ahead of every invoice number already issued, or new numbers would collide
        const counter = await db.collection("counters").findOne({ _id: "invoice" });
        const numbers = (await col.find({ invoiceNumber: { $type: "string" } }, { projection: { invoiceNumber: 1 } }).toArray()).map((d) => d.invoiceNumber);
        const highest = Math.max(0, ...numbers.map((n) => Number(/^AR-(\d+)$/.exec(n)?.[1] || 0)));
        const counterBehind = (counter?.seq || 0) < highest;
        console.log(`Invoice counter: ${counter?.seq ?? "(not created yet)"} · highest issued: ${highest ? `AR-${String(highest).padStart(5, "0")}` : "none"}${counterBehind ? "  ⚠ counter is behind" : ""}`);

        let problems = 0;
        for (const spec of INDEX_SPECS) {
            const { name } = spec.options;
            if (has(name)) {
                console.log(`✓ ${name}: already exists`);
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
                console.log(`• ${name}: data OK, would be created${name === "invoiceNumber_unique" && has(LEGACY_INVOICE_INDEX) ? ` (replacing non-unique ${LEGACY_INVOICE_INDEX})` : ""}`);
            } else {
                if (name === "invoiceNumber_unique" && has(LEGACY_INVOICE_INDEX)) {
                    const legacy = existing.find((i) => i.name === LEGACY_INVOICE_INDEX);
                    // Only the plain non-unique index is replaced (same key, so both can't exist)
                    if (!legacy.unique) {
                        await col.dropIndex(LEGACY_INVOICE_INDEX);
                        console.log(`  dropped non-unique ${LEGACY_INVOICE_INDEX}`);
                    }
                }
                await col.createIndex(spec.key, spec.options);
                console.log(`✓ ${name}: created`);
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
        console.error("Migration failed:", err.message);
        process.exitCode = 1;
    });
}
