// Tests set globalThis.__testAdminRequest = false to act as a request without an admin session
export async function isAdminRequest() {
    return globalThis.__testAdminRequest !== false;
}
export async function getAdminSession() {
    return globalThis.__testAdminSession === undefined ? { user: { email: "admin@example.test" } } : globalThis.__testAdminSession;
}
