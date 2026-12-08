// Better Auth stand-in: a customer session for checkout and an internal adapter that records every
// credential change, so tests can prove what Send Login did (or didn't do) to an account.
export const authState = {
    session: null, // { user: { id, email, name } } for a signed-in customer
    users: new Map(), // email → { id, email, name, role }
    passwords: new Map(), // userId → hash
    sessions: new Map(), // userId → number of live sessions
    calls: [],
    reset() {
        this.session = null;
        this.users.clear();
        this.passwords.clear();
        this.sessions.clear();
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
        createUser: async ({ email, name }) => {
            authState.calls.push("createUser");
            if (authState.users.has(email)) throw Object.assign(new Error("E11000 duplicate key error: user_email_uidx"), { code: 11000 });
            const user = { id: `u${nextId++}`, email, name, role: "customer" };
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
        deleteUserSessions: async (userId) => {
            authState.calls.push("deleteUserSessions");
            authState.sessions.set(userId, 0);
        },
    },
};

export const auth = { $context: Promise.resolve(ctx) };
export async function getCustomerSession() {
    return authState.session;
}
