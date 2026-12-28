// Better Auth stand-in: a customer session for checkout and an internal adapter that records every
// credential change, so tests can prove what Send Login did (or didn't do) to an account.
export const authState = {
    session: null, // { user: { id, email, name } } for a signed-in customer
    users: new Map(), // email → { id, email, name, role }
    passwords: new Map(), // userId → hash
    sessions: new Map(), // userId → number of live sessions
    verifications: new Map(), // identifier → { identifier, value, expiresAt, createdAt }
    calls: [],
    reset() {
        this.session = null;
        this.users.clear();
        this.passwords.clear();
        this.sessions.clear();
        this.verifications.clear();
        this.calls.length = 0;
    },
};

let nextId = 1;
const ctx = {
    password: { hash: async (p) => `hash:${p}` },
    internalAdapter: {
        findUserByEmail: async (email) => {
            const user = authState.users.get(email.toLowerCase());
            return user ? { user } : null;
        },
        createUser: async ({ email, name, emailVerified }) => {
            authState.calls.push("createUser");
            if (authState.users.has(email)) throw Object.assign(new Error("E11000 duplicate key error: user_email_uidx"), { code: 11000 });
            const user = { id: `u${nextId++}`, email, name, role: "customer", emailVerified: Boolean(emailVerified) };
            authState.users.set(email, user);
            return user;
        },
        linkAccount: async ({ userId, password }) => {
            authState.calls.push("linkAccount");
            authState.passwords.set(userId, password);
        },
        findCredentialAccount: async (userId) => (authState.passwords.has(userId) ? { userId } : null),
        updatePassword: async (userId, hash) => {
            authState.calls.push("updatePassword");
            authState.passwords.set(userId, hash);
        },
        createAccount: async ({ userId, password }) => {
            authState.calls.push("createAccount");
            authState.passwords.set(userId, password);
        },
        findVerificationValue: async (identifier) => authState.verifications.get(identifier) || null,
        createVerificationValue: async (data) => {
            const row = { createdAt: new Date(), ...data };
            authState.verifications.set(data.identifier, row);
            return row;
        },
        updateVerificationByIdentifier: async (identifier, data) => {
            const row = authState.verifications.get(identifier);
            if (row) authState.verifications.set(identifier, { ...row, ...data });
        },
        deleteVerificationByIdentifier: async (identifier) => {
            authState.verifications.delete(identifier);
        },
        // Single use; an expired row counts as gone (like Better Auth)
        consumeVerificationValue: async (identifier) => {
            const row = authState.verifications.get(identifier);
            authState.verifications.delete(identifier);
            return row && new Date(row.expiresAt) > new Date() ? row : null;
        },
        deleteUserSessions: async (userId) => {
            authState.calls.push("deleteUserSessions");
            authState.sessions.set(userId, 0);
        },
    },
};

// Better Auth's generic adapter: update() is one atomic find-and-update (all `where` fields must match)
ctx.adapter = {
    update: async ({ model, where, update }) => {
        if (model !== "verification") throw new Error(`stub adapter: ${model} not supported`);
        const id = where.find((w) => w.field === "identifier")?.value;
        const row = authState.verifications.get(id);
        if (!row || !where.every((w) => row[w.field] === w.value)) return null;
        const next = { ...row, ...update };
        authState.verifications.set(id, next);
        return next;
    },
};

export const auth = { $context: Promise.resolve(ctx) };
export const STAFF_ROLES = ["admin", "editor"];
export async function getCustomerSession() {
    return authState.session;
}
