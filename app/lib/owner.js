// Which orders and subscriptions belong to a signed-in user: the ones linked to the account, plus the ones placed
// under its email, but only once that email is verified (otherwise anyone could sign up with a client's email and
// see their invoices). Emails are stored lowercase.
export const verifiedEmail = (user) => (user?.emailVerified === true && user.email ? String(user.email).trim().toLowerCase() : null);

export function ownerQuery(user) {
    const email = verifiedEmail(user);
    const userId = String(user.id);
    return email ? { $or: [{ userId }, { email }] } : { userId };
}
