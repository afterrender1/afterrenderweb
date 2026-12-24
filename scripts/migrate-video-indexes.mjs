// Creates the indexes for the video workflow (videorequests, activities, user.editorId).
//
//   node scripts/migrate-video-indexes.mjs                                   dry run: lists what it would create
//   node scripts/migrate-video-indexes.mjs --apply --expect-db=<name> [--expect-user=<name>]
//
// --apply refuses to write unless connected to the database named by --expect-db (and, if given, as --expect-user).
// Development: --apply --expect-db=afterrender_dev --expect-user=afterrender_dev_user
// Only creates missing, non-unique indexes: it never modifies or deletes a document and never drops an index.
// The app works without them (they only make the lists faster), so this can run any time after deploying.
import { assertTarget, loadLocalEnv, projectRequire, redact } from "./lib/dbTarget.mjs";

export const VIDEO_INDEX_SPECS = [
    { collection: "videorequests", key: { clientId: 1, createdAt: -1 }, options: { name: "clientId_1_createdAt_-1" } },
    { collection: "videorequests", key: { editorId: 1, status: 1 }, options: { name: "editorId_1_status_1" } },
    { collection: "videorequests", key: { status: 1, dueAt: 1 }, options: { name: "status_1_dueAt_1" } },
    { collection: "videorequests", key: { "planRef.id": 1, status: 1 }, options: { name: "planRef.id_1_status_1" } },
    { collection: "videorequests", key: { status: 1, deliveredAt: -1 }, options: { name: "status_1_deliveredAt_-1" } },
    { collection: "videorequests", key: { clientId: 1, status: 1, deliveredAt: -1 }, options: { name: "clientId_1_status_1_deliveredAt_-1" } },
    { collection: "videorequests", key: { editorId: 1, status: 1, deliveredAt: -1 }, options: { name: "editorId_1_status_1_deliveredAt_-1" } },
    { collection: "activities", key: { createdAt: -1 }, options: { name: "createdAt_-1" } },
    { collection: "user", key: { editorId: 1 }, options: { name: "editorId_1", sparse: true } },
];

const argValue = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) || "";

async function main() {
    const apply = process.argv.includes("--apply");
    const expected = { db: argValue("expect-db"), user: argValue("expect-user") };
    if (apply && !expected.db) throw new Error("--apply needs --expect-db=<database name> (and preferably --expect-user=<user>)");
    const { MongoClient } = projectRequire("mongodb");
    const client = new MongoClient(loadLocalEnv());
    await client.connect();
    try {
        const db = client.db();
        if (apply || expected.db) {
            const target = await assertTarget(db, expected);
            console.log(`Target OK: database "${target.db}"${expected.user ? ` as "${target.user}"` : ""}`);
        }
        console.log(`Database "${db.databaseName}" · ${apply ? "APPLY" : "dry run"}\n`);
        for (const spec of VIDEO_INDEX_SPECS) {
            const exists = (await db.listCollections({ name: spec.collection }, { nameOnly: true }).toArray()).length > 0;
            const current = exists ? (await db.collection(spec.collection).indexes()).find((i) => i.name === spec.options.name) : null;
            const label = `${spec.collection}.${spec.options.name}`;
            if (current) console.log(`✓ ${label}: already exists`);
            else if (!apply) console.log(`• ${label}: would be created`);
            else {
                await db.collection(spec.collection).createIndex(spec.key, spec.options);
                console.log(`✓ ${label}: created`);
            }
        }
        console.log(apply ? "\nDone." : "\nDry run: nothing changed.");
    } finally {
        await client.close();
    }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop())) {
    main().catch((err) => {
        console.error(redact(err.message));
        process.exitCode = 1;
    });
}
