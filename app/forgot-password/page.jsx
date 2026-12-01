import Link from "next/link";
import LoginShell from "@/components/auth/LoginShell";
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
        <LoginShell
            title="Reset your password"
            subtitle="Enter your account email and we'll send you a link to choose a new password."
            footer={<>Remembered it? <Link href="/login">Log in</Link></>}
        >
            <ForgotPasswordForm />
        </LoginShell>
    );
}
