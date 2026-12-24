import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import SignupShell from "@/components/auth/SignupShell";
import LoginForm from "@/components/auth/LoginForm";
import { AuthHeading, Notice } from "@/components/auth/darkFields";
import GoogleButton, { OrDivider } from "@/components/auth/GoogleButton";
import { googleErrorMessage } from "@/components/auth/googleErrors";
import { getCurrentSession, googleEnabled, homeFor } from "@/app/lib/auth";
import { pageMetadata } from "@/app/lib/seo";

export const metadata = pageMetadata({
    title: "Log in",
    description: "Log in to your AfterRender dashboard.",
    path: "/login",
    noIndex: true,
});

export default async function LoginPage({ searchParams }) {
    // Already signed in: straight to the dashboard
    const session = await getCurrentSession(await headers());
    if (session) redirect(homeFor(session.user));

    const { reset, created, invited, error } = await searchParams;
    // Google sign-in came back with an error (Better Auth adds ?error=<code>)
    const googleError = googleErrorMessage(typeof error === "string" ? error.slice(0, 64) : "");
    const google = googleEnabled();
    const notice =
        reset === "1"
            ? "Your password was updated. Log in with your new password."
            : created === "1"
              ? "Your account is ready. Log in with your email and new password."
              : invited === "1"
                ? "Your password is set. Log in to open your editor sheet."
                : "";
    return (
        <SignupShell>
            <AuthHeading title="Welcome back">Log in to follow your edits, plans and invoices.</AuthHeading>
            {googleError && (
                <div className="mt-6">
                    <Notice>{googleError}</Notice>
                </div>
            )}
            {google && (
                <div className="mt-6">
                    <GoogleButton />
                    <OrDivider />
                </div>
            )}
            <div className={google ? "" : "mt-6"}>
                <LoginForm notice={notice} />
            </div>
            <p className="mt-5 text-center text-[13px] text-white/55">
                New to AfterRender?{" "}
                <Link href="/signup" className="font-semibold text-white underline underline-offset-2">
                    Create an account
                </Link>
            </p>
        </SignupShell>
    );
}
