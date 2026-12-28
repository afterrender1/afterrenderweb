import { headers } from "next/headers";
import { redirect } from "next/navigation";
import SignupShell from "@/components/auth/SignupShell";
import SignupForm from "@/components/auth/SignupForm";
import { getCurrentSession, googleEnabled, homeFor } from "@/app/lib/auth";
import { pageMetadata } from "@/app/lib/seo";
import { EMAIL_RE } from "@/app/lib/checkout";

export const metadata = pageMetadata({
    title: "Create your account",
    description: "Create your AfterRender account.",
    path: "/signup",
    noIndex: true,
});

export default async function SignupPage({ searchParams }) {
    // Already signed in: there is nothing to sign up for
    const session = await getCurrentSession(await headers());
    if (session) redirect(homeFor(session.user));
    // ?email= prefills the field (from the "create your login" email after a paid $15 video)
    const raw = (await searchParams)?.email;
    const email = typeof raw === "string" ? raw.trim().toLowerCase().slice(0, 200) : "";

    return (
        <SignupShell>
            <SignupForm googleEnabled={googleEnabled()} initialEmail={EMAIL_RE.test(email) ? email : ""} />
        </SignupShell>
    );
}
