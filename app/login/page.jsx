import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AuthShell from "@/components/auth/AuthShell";
import LoginForm from "@/components/auth/LoginForm";
import { getCurrentSession, isAdminUser } from "@/app/lib/auth";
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
    if (session) redirect(isAdminUser(session.user) ? "/admin" : "/dashboard");

    const { reset } = await searchParams;
    return (
        <AuthShell
            title="Log in to your dashboard"
            subtitle="Use the email and password we sent you after your payment."
            footer={<>New to AfterRender? <Link href="/pricing" className="font-medium text-[#1747A6] hover:underline">See our plans</Link></>}
        >
            <LoginForm notice={reset === "1" ? "Your password was updated. Log in with your new password." : ""} />
        </AuthShell>
    );
}
