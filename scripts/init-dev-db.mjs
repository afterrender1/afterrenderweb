// Initializes the local development database: every application collection, the standard indexes declared by
// the models, Better Auth's indexes and the invoice counter.
//
//   node scripts/init-dev-db.mjs           dry run: shows what would be created, changes nothing
//   node scripts/init-dev-db.mjs --apply   creates what is missing
//
// Refuses to run unless connected to afterrender_dev as afterrender_dev_user (scripts/lib/dbTarget.mjs). Only creates
// collections, indexes and a missing counter: never modifies or deletes a document or an index. Safe to rerun.
// The four unique billing indexes on paymentrequests come from scripts/migrate-billing-indexes.mjs.
import { register } from "node:module";
import { DEV_TARGET, assertTarget, loadLocalEnv, projectRequire, redact } from "./lib/dbTarget.mjs";

register("./lib/alias-loader.mjs", import.meta.url);

const MODELS = ["ColorPalette", "Counter", "EditItem", "HeroEvent", "Onboarding", "PaymentRequest", "PortfolioItem", "Post", "Subscription", "VideoReview"];

// Collections the app uses outside Mongoose: Better Auth (MongoDB adapter) and the expiring rate-limit records.
// Names and definitions match production.
export const EXTRA_COLLECTIONS = [
    { collection: "user", indexes: [{ key: { email: 1 }, options: { name: "user_email_uidx", unique: true } }] },
    {
        collection: "session",
        indexes: [
            { key: { token: 1 }, options: { name: "session_token_uidx", unique: true } },
            { key: { userId: 1 }, options: { name: "session_userId_idx" } },
        ],
    },
    { collection: "account", indexes: [{ key: { userId: 1 }, options: { name: "account_userId_idx" } }] },
    { collection: "verification", indexes: [{ key: { identifier: 1 }, options: { name: "verification_identifier_idx" } }] },
    { collection: "rateLimit", indexes: [{ key: { key: 1 }, options: { name: "rateLimit_key_uidx", unique: true } }] },
    // Same index app/lib/adminLoginLimit.js and app/lib/avatarLimit.js create on first use
    { collection: "adminloginattempts", indexes: [{ key: { expiresAt: 1 }, options: { name: "expiresAt_1", expireAfterSeconds: 0 } }] },
    { collection: "avatarratelimits", indexes: [{ key: { expiresAt: 1 }, options: { name: "expiresAt_1", expireAfterSeconds: 0 } }] },
];

const defaultName = (key) => Object.entries(key).map(([k, v]) => `${k}_${v}`).join("_");
const sameJson = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const sameIndex = (index, { key, options }) =>
    sameJson(index.key, key) &&
    Boolean(index.unique) === Boolean(options.unique) &&
    sameJson(index.partialFilterExpression, options.partialFilterExpression) &&
    (index.expireAfterSeconds ?? null) === (options.expireAfterSeconds ?? null);

// Standard (non-billing) indexes declared on the Mongoose schemas
async function modelCollections() {
    const mongoose = projectRequire("mongoose");
    // Importing models must never build anything on its own
    mongoose.set("autoIndex", false);
    mongoose.set("autoCreate", false);
    const { INDEX_NAMES } = await import("@/app/models/PaymentRequest");
    const billing = new Set(Object.values(INDEX_NAMES));
    const out = [];
    for (const name of MODELS) {
        const { default: Model } = await import(`@/app/models/${name}`);
        const indexes = Model.schema
            .indexes()
            .filter(([, o]) => !billing.has(o?.name))
            .map(([key, o = {}]) => {
                const { background, ...options } = o;
                return { key, options: { ...options, name: options.name || defaultName(key) } };
            });
        out.push({ collection: Model.collection.collectionName, indexes });
    }
    return out;
}

async function main() {
    const apply = process.argv.includes("--apply");
    const uri = loadLocalEnv();
    const { MongoClient } = projectRequire("mongodb");
    const client = new MongoClient(uri);
    await client.connect();
    try {
        const db = client.db();
        const target = await assertTarget(db, DEV_TARGET);
        console.log(`Target OK: database "${target.db}" as "${target.user}" · ${apply ? "APPLY" : "dry run"}\n`);

        const plan = [...(await modelCollections()), ...EXTRA_COLLECTIONS];
        const existingCollections = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
        let problems = 0;
        let changes = 0;

        for (const { collection, indexes } of plan) {
            if (!existingCollections.has(collection)) {
                changes++;
                if (apply) await db.createCollection(collection);
                console.log(`${apply ? "✓ created" : "• would create"} collection ${collection}`);
            }
            const existing = existingCollections.has(collection) ? await db.collection(collection).indexes() : [];
            for (const spec of indexes) {
                const current = existing.find((i) => i.name === spec.options.name);
                if (current) {
                    if (!sameIndex(current, spec)) {
                        problems++;
                        console.log(`  ✗ ${collection}.${spec.options.name}: exists with a different definition (left unchanged)`);
                    }
                    continue;
                }
                changes++;
                if (!apply) {
                    console.log(`  • would create index ${collection}.${spec.options.name}`);
                    continue;
                }
                try {
                    await db.collection(collection).createIndex(spec.key, spec.options);
                    console.log(`  ✓ created index ${collection}.${spec.options.name}`);
                } catch (err) {
                    problems++;
                    console.log(`  ✗ ${collection}.${spec.options.name}: not created (${err.codeName || err.code}: ${redact(err.message)})`);
                }
            }
        }

        // Invoice counter: created at 0 if missing (first invoice is AR-00001); an existing counter is never changed
        const counter = await db.collection("counters").findOne({ _id: "invoice" });
        if (counter) {
            console.log(`\nInvoice counter exists (seq ${counter.seq}); left unchanged.`);
        } else {
            changes++;
            if (apply) {
                try {
                    await db.collection("counters").insertOne({ _id: "invoice", seq: 0 });
                    console.log("\n✓ Invoice counter created (seq 0, next invoice AR-00001).");
                } catch (err) {
                    if (err.code !== 11000) throw err;
                    console.log("\nInvoice counter was created meanwhile; left unchanged.");
                }
            } else {
                console.log("\n• would create the invoice counter (seq 0, next invoice AR-00001)");
            }
        }

        console.log(problems ? `\n${problems} item(s) need attention.` : !changes ? "\nNothing to do: already initialized." : apply ? "\nDone." : "\nDry run: nothing changed. Re-run with --apply.");
        if (problems) process.exitCode = 1;
    } finally {
        await client.close();
    }
}

main().catch((err) => {
    console.error("Initialization stopped:", redact(err.message));
    process.exitCode = 1;
});
