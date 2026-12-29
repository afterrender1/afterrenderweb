// In-memory persistence for real Mongoose models (no MongoDB). Documents are real Mongoose documents, so schema
// defaults and validation apply. Unique indexes declared on the schema (including partial filters) are enforced
// with MongoDB's E11000 error, and every operation yields to the event loop first, so concurrent calls interleave
// the way they do against a real server (a find-then-create race really races). Single-document operations
// (findOneAndUpdate, findOneAndDelete, updateOne) run their check and write without yielding: atomic, like MongoDB.
//
// This models MongoDB's semantics for the operators the app uses; it is not MongoDB. Behaviour that only a real
// server shows (replica-set write conflicts, index builds) is not covered here.
import mongoose from "mongoose";

const tick = () => new Promise((resolve) => setImmediate(resolve));
const isPlainObject = (v) => v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date) && !(v instanceof RegExp) && !mongoose.isValidObjectId(v);
const plain = (doc) => (doc instanceof mongoose.Document ? doc.toObject({ depopulate: true }) : doc);
// "a.b" on an array maps over its items; a numeric part ("versions.0") is an array index, as in MongoDB
const getPath = (obj, path) => path.split(".").reduce((v, k) => (v == null ? undefined : Array.isArray(v) ? (/^\d+$/.test(k) ? v[k] : v.map((x) => x?.[k])) : v[k]), obj);
const same = (a, b) => (a == null && b == null) || (a != null && b != null && String(a) === String(b));
const typeOf = (v) => (typeof v === "string" ? "string" : v === null ? "null" : v instanceof Date ? "date" : typeof v);

function matchValue(val, cond) {
    if (cond instanceof RegExp) return Array.isArray(val) ? val.some((x) => cond.test(String(x ?? ""))) : cond.test(String(val ?? ""));
    if (isPlainObject(cond) && Object.keys(cond).some((k) => k.startsWith("$"))) {
        return Object.entries(cond).every(([op, arg]) => {
            switch (op) {
                case "$in":
                    return arg.some((x) => (Array.isArray(val) ? val.some((v) => same(v, x)) : same(val, x)));
                case "$nin":
                    return !arg.some((x) => (Array.isArray(val) ? val.some((v) => same(v, x)) : same(val, x)));
                case "$ne":
                    return Array.isArray(val) ? !val.some((v) => same(v, arg)) : !same(val, arg);
                case "$exists":
                    return arg ? val !== undefined : val === undefined;
                case "$type":
                    return typeOf(val) === arg;
                case "$gt":
                    return val != null && val > arg;
                case "$gte":
                    return val != null && val >= arg;
                case "$lt":
                    return val != null && val < arg;
                case "$lte":
                    return val != null && val <= arg;
                case "$regex":
                    return new RegExp(arg, cond.$options).test(String(val ?? ""));
                case "$options":
                    return true;
                default:
                    throw new Error(`memoryStore: unsupported operator ${op}`);
            }
        });
    }
    if (Array.isArray(val) && !Array.isArray(cond)) return val.some((v) => same(v, cond));
    return same(val, cond);
}

export function matches(doc, query = {}) {
    const obj = plain(doc);
    return Object.entries(query).every(([k, cond]) => {
        if (k === "$or") return cond.some((q) => matches(obj, q));
        if (k === "$and") return cond.every((q) => matches(obj, q));
        return matchValue(getPath(obj, k), cond);
    });
}

const duplicateKeyError = (model, name, keyPattern, keyValue) =>
    Object.assign(new Error(`E11000 duplicate key error collection: ${model.collection.collectionName} index: ${name} dup key: ${JSON.stringify(keyValue)}`), {
        name: "MongoServerError",
        code: 11000,
        keyPattern,
        keyValue,
    });

function applyUpdate(doc, update) {
    const ops = Object.keys(update).some((k) => k.startsWith("$")) ? update : { $set: update };
    for (const [op, fields] of Object.entries(ops)) {
        for (const [k, v] of Object.entries(fields)) {
            if (op === "$set") doc.set(k, v);
            else if (op === "$unset") doc.set(k, undefined);
            else if (op === "$inc") doc.set(k, (doc.get(k) || 0) + v);
            else if (op === "$push") {
                if (isPlainObject(v) && Array.isArray(v.$each)) doc.get(k).push(...v.$each);
                else doc.get(k).push(v);
            } else if (op === "$pop") {
                if (v === 1) doc.get(k).pop();
                else doc.get(k).shift();
            }
            else if (op === "$setOnInsert") continue;
            else throw new Error(`memoryStore: unsupported update ${op}`);
        }
    }
}

// Patches `Model` to read and write `docs` (a Map of id → document). Returns helpers for the test.
export function memoryModel(Model) {
    const docs = new Map();
    const failures = [];
    const uniques = Model.schema
        .indexes()
        .filter(([, o]) => o.unique)
        .map(([key, o]) => ({ key, name: o.name || Object.keys(key).map((k) => `${k}_1`).join("_"), filter: o.partialFilterExpression }));

    const maybeFail = (op) => {
        const i = failures.findIndex((f) => f.op === op);
        if (i === -1) return;
        const [{ error }] = failures.splice(i, 1);
        throw error;
    };
    const checkUnique = (doc) => {
        const obj = plain(doc);
        for (const u of uniques) {
            if (u.filter && !matches(obj, u.filter)) continue;
            const fields = Object.keys(u.key);
            const clash = [...docs.values()].find((other) => !same(other._id, obj._id) && (!u.filter || matches(other, u.filter)) && fields.every((f) => same(getPath(plain(other), f), getPath(obj, f))));
            if (clash) throw duplicateKeyError(Model, u.name, u.key, Object.fromEntries(fields.map((f) => [f, getPath(obj, f)])));
        }
    };
    const write = (doc) => {
        const err = doc.validateSync();
        if (err) throw err;
        checkUnique(doc);
        docs.set(String(doc._id), doc);
        return doc;
    };
    const all = (query) => [...docs.values()].filter((d) => matches(d, query));
    const sorted = (list, sort) => {
        if (!sort) return list;
        const [[field, dir]] = Object.entries(sort);
        return [...list].sort((a, b) => {
            const x = a.get(field) ?? 0;
            const y = b.get(field) ?? 0;
            return (x > y ? 1 : x < y ? -1 : 0) * (dir === -1 || dir === "desc" ? -1 : 1);
        });
    };

    // Chainable query: .sort().select().limit().lean(), awaitable
    const query = (op, run) => {
        const state = { lean: false, sort: null, limit: null };
        const q = {
            sort: (s) => ((state.sort = s), q),
            select: () => q,
            limit: (n) => ((state.limit = n), q),
            lean: () => ((state.lean = true), q),
            session: () => q,
            exec: () => q.then((x) => x),
            then: (res, rej) =>
                tick()
                    .then(() => {
                        maybeFail(op);
                        const out = run(state);
                        const conv = (d) => (d && state.lean ? plain(d) : d);
                        return Array.isArray(out) ? out.map(conv) : conv(out);
                    })
                    .then(res, rej),
        };
        return q;
    };

    Model.prototype.save = async function () {
        await tick();
        maybeFail("save");
        return write(this);
    };
    Model.prototype.deleteOne = async function () {
        await tick();
        docs.delete(String(this._id));
        return { deletedCount: 1 };
    };
    Model.prototype.updateOne = async function (update) {
        return Model.updateOne({ _id: this._id }, update);
    };
    Model.create = async (obj) => {
        await tick();
        maybeFail("create");
        return write(new Model(obj));
    };
    Model.findById = (id) => query("findById", () => docs.get(String(id)) || null);
    Model.findOne = (q = {}) => query("findOne", (s) => sorted(all(q), s.sort)[0] || null);
    Model.find = (q = {}) => query("find", (s) => sorted(all(q), s.sort).slice(0, s.limit ?? undefined));
    Model.exists = (q = {}) => query("exists", () => (all(q)[0] ? { _id: all(q)[0]._id } : null));
    Model.countDocuments = (q = {}) => query("countDocuments", () => all(q).length);
    Model.updateOne = async (filter, update) => {
        await tick();
        maybeFail("updateOne");
        const doc = all(filter)[0];
        if (!doc) return { matchedCount: 0, modifiedCount: 0 };
        const before = doc.toObject();
        applyUpdate(doc, update);
        try {
            checkUnique(doc);
        } catch (err) {
            doc.set(before);
            throw err;
        }
        return { matchedCount: 1, modifiedCount: 1 };
    };
    Model.updateMany = async (filter, update) => {
        await tick();
        const list = all(filter);
        for (const doc of list) applyUpdate(doc, update);
        return { matchedCount: list.length, modifiedCount: list.length };
    };
    Model.findOneAndUpdate = (filter, update, opts = {}) =>
        query("findOneAndUpdate", () => {
            let doc = all(filter)[0];
            if (!doc && opts.upsert) {
                const seed = Object.fromEntries(Object.entries(filter).filter(([k, v]) => !k.startsWith("$") && !isPlainObject(v)));
                // A second upsert of the same _id is a duplicate key, as on a real server
                if (seed._id !== undefined && docs.has(String(seed._id))) throw duplicateKeyError(Model, "_id_", { _id: 1 }, { _id: seed._id });
                doc = new Model(seed);
                applyUpdate(doc, update);
                docs.set(String(doc._id), doc);
                return doc;
            }
            if (!doc) return null;
            const before = doc.toObject();
            applyUpdate(doc, update);
            return opts.new || opts.returnDocument === "after" ? doc : new Model(before);
        });
    Model.findByIdAndUpdate = (id, update, opts) => Model.findOneAndUpdate({ _id: id }, update, opts);
    Model.findOneAndDelete = (filter) =>
        query("findOneAndDelete", () => {
            const doc = all(filter)[0];
            if (doc) docs.delete(String(doc._id));
            return doc || null;
        });
    Model.findByIdAndDelete = (id) => Model.findOneAndDelete({ _id: id });
    Model.deleteOne = async (filter) => {
        await tick();
        const doc = all(filter)[0];
        if (doc) docs.delete(String(doc._id));
        return { deletedCount: doc ? 1 : 0 };
    };
    Model.deleteMany = async (filter) => {
        await tick();
        const list = all(filter);
        for (const d of list) docs.delete(String(d._id));
        return { deletedCount: list.length };
    };

    return {
        docs,
        list: () => [...docs.values()],
        clear: () => {
            docs.clear();
            failures.length = 0;
        },
        // The next call of `op` ("create", "find", "save", …) throws `error`
        failNext: (op, error = new Error("simulated database failure")) => failures.push({ op, error }),
    };
}
