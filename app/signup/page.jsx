import { headers } from "next/headers";
import { redirect } from "next/navigation";
import SignupShell from "@/components/auth/SignupShell";
import SignupForm from "@/components/auth/SignupForm";
import { getCurrentSession, googleEnabled, homeFor } from "@/app/lib/auth";
import { pageMetadata } from "@/app/lib/seo";

export const metadata = pageMetadata({
    title: "Create your account",
    description: "Create your AfterRender account.",
    path: "/signup",
    noIndex: true,
});

export default async function SignupPage() {
    // Already signed in: there is nothing to sign up for
    const session = await getCurrentSession(await headers());
    if (session) redirect(homeFor(session.user));

    return (
        <SignupShell>
            <SignupForm googleEnabled={googleEnabled()} />
        </SignupShell>
    );
}
