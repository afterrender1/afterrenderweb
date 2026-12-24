// Messages for the error codes Better Auth adds to /login?error=… after a failed Google sign-in.
// Plain module (no "use client"): the login page calls it on the server.
export function googleErrorMessage(code) {
    if (!code) return "";
    const c = String(code).toLowerCase();
    if (c === "account_paused") return "Your account is paused at the moment. Reply to any email from our team and we'll help you restore access.";
    if (c === "password_only") return "This account signs in with its password. Use the form below.";
    if (c === "account_not_linked" || c === "unable_to_link_account") {
        return "This email already has an account. Log in with your email and password below (or reset your password), and you can use Google next time.";
    }
    if (c === "access_denied") return "Google sign-in was cancelled. You can try again, or log in with your email.";
    return "We couldn't sign you in with Google just now. Please try again, or log in with your email.";
}
