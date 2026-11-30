import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import { pageMetadata } from "@/app/lib/seo";

export const metadata = pageMetadata({
    title: "Reset your password",
    description: "Get a link to reset your AfterRender dashboard password.",
    path: "/forgot-password",
    noIndex: true,
});

export default function ForgotPasswordPage() {
    return (
        <AuthShell
            title="Reset your password"
            subtitle="Enter your account email and we'll send you a link to choose a new password."
            footer={<>Remembered it? <Link href="/login" className="font-medium text-[#1747A6] hover:underline">Log in</Link></>}
        >
            <ForgotPasswordForm />
        </AuthShell>
    );
}
