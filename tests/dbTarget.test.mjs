// The write guard used by the database scripts (scripts/lib/dbTarget.mjs). No database: a fake db answers
// connectionStatus the way MongoDB does.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEV_TARGET, assertTarget, redact } from "../scripts/lib/dbTarget.mjs";

const fakeDb = (databaseName, users) => ({
    databaseName,
    admin: () => ({ command: async () => ({ authInfo: { authenticatedUsers: users.map((user) => ({ user, db: "admin" })) } }) }),
});

test("allows only the development database with the development user", async () => {
    assert.deepEqual(await assertTarget(fakeDb("afterrender_dev", ["afterrender_dev_user"]), DEV_TARGET), { db: "afterrender_dev", user: "afterrender_dev_user" });
});

test("refuses the production database, another user, no user, several users or no stated target", async () => {
    await assert.rejects(assertTarget(fakeDb("test", ["afterrender_dev_user"]), DEV_TARGET), /connected to database "test"/);
    await assert.rejects(assertTarget(fakeDb("afterrender_dev", ["prod_user"]), DEV_TARGET), /authenticated as prod_user/);
    await assert.rejects(assertTarget(fakeDb("afterrender_dev", []), DEV_TARGET), /authenticated as nobody/);
    await assert.rejects(assertTarget(fakeDb("afterrender_dev", ["afterrender_dev_user", "other"]), DEV_TARGET), /Refusing/);
    await assert.rejects(assertTarget(fakeDb("afterrender_dev", ["afterrender_dev_user"]), {}), /no expected database/);
});

test("the development target is fixed", () => {
    assert.ok(Object.isFrozen(DEV_TARGET));
    assert.deepEqual({ ...DEV_TARGET }, { db: "afterrender_dev", user: "afterrender_dev_user" });
});

test("connection strings never reach the output", () => {
    assert.equal(redact("failed: mongodb+srv://u:p@host/db?x=1 timed out"), "failed: <connection string> timed out");
});
