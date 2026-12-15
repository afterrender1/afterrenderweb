export async function isAdminRequest() {
    return true;
}
export async function getAdminSession() {
    return globalThis.__testAdminSession === undefined ? { user: { email: "admin@example.test" } } : globalThis.__testAdminSession;
}
