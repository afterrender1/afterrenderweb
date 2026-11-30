import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { pageMetadata } from "@/app/lib/seo";

export const metadata = pageMetadata({
    title: "Choose a new password",
    description: "Choose a new password for your AfterRender dashboard.",
    path: "/reset-password",
    noIndex: true,
});

// Reached from the reset email: Better Auth checks the token, then redirects here with ?token=… (or ?error=INVALID_TOKEN)
export default async function ResetPasswordPage({ searchParams }) {
    const { token, error } = await searchParams;
    const valid = typeof token === "string" && token && !error;
    return (
        <AuthShell
            title="Choose a new password"
            subtitle="You'll be signed out of other devices after the change."
            footer={<Link href="/login" className="font-medium text-[#1747A6] hover:underline">Back to log in</Link>}
        >
            <ResetPasswordForm token={valid ? token : ""} />
        </AuthShell>
    );
}
