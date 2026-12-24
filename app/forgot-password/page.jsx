import Link from "next/link";
import SignupShell from "@/components/auth/SignupShell";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import { AuthHeading } from "@/components/auth/darkFields";
import { pageMetadata } from "@/app/lib/seo";

export const metadata = pageMetadata({
    title: "Reset your password",
    description: "Get a link to reset your AfterRender dashboard password.",
    path: "/forgot-password",
    noIndex: true,
});

export default function ForgotPasswordPage() {
    return (
        <SignupShell>
            <AuthHeading title="Reset your password">Enter your account email and we&apos;ll send you a link to choose a new password.</AuthHeading>
            <div className="mt-6">
                <ForgotPasswordForm />
            </div>
            <p className="mt-5 text-center text-[13px] text-white/55">
                Remembered it?{" "}
                <Link href="/login" className="font-semibold text-white underline underline-offset-2">
                    Log in
                </Link>
            </p>
        </SignupShell>
    );
}
