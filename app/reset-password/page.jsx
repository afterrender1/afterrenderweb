import Link from "next/link";
import SignupShell from "@/components/auth/SignupShell";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { AuthHeading } from "@/components/auth/darkFields";
import { pageMetadata } from "@/app/lib/seo";

export const metadata = pageMetadata({
    title: "Choose a new password",
    description: "Choose a new password for your AfterRender dashboard.",
    path: "/reset-password",
    noIndex: true,
});

// Reached from the reset email (Better Auth checks the token, then redirects here with ?token=… or ?error=INVALID_TOKEN)
// and from an editor invite (?token=…&invite=1: same single-use token, first password)
export default async function ResetPasswordPage({ searchParams }) {
    const { token, error, invite } = await searchParams;
    const valid = typeof token === "string" && token && !error;
    const isInvite = invite === "1";
    return (
        <SignupShell>
            <AuthHeading title={isInvite ? "Set your password" : "Choose a new password"}>
                {isInvite ? "Welcome to AfterRender. Choose a password, then log in to see the videos assigned to you." : "You'll be signed out of other devices after the change."}
            </AuthHeading>
            <div className="mt-6">
                <ResetPasswordForm token={valid ? token : ""} invite={isInvite} />
            </div>
            <p className="mt-5 text-center text-[13px] text-white/55">
                <Link href="/login" className="font-semibold text-white underline underline-offset-2">
                    Back to log in
                </Link>
            </p>
        </SignupShell>
    );
}
