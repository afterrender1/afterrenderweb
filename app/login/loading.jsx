import Link from "next/link";
import LoginShell from "@/components/auth/LoginShell";

export default function LoginLoading() {
    return (
        <LoginShell
            title="Welcome back"
            subtitle="Use the email and password we sent you after your payment."
            footer={<>New to AfterRender? <Link href="/pricing">See our plans</Link></>}
        >
            <div aria-busy="true" className="space-y-[18px] motion-reduce:[&_*]:animate-none">
                <span className="sr-only" role="status">Loading login form</span>
                {["email", "password"].map((field) => (
                    <div key={field} aria-hidden="true">
                        <div className="mb-1.5 h-[21px] w-16 animate-pulse rounded bg-gray-100" />
                        <div className="h-11 animate-pulse rounded-[9px] bg-gray-100" />
                    </div>
                ))}
                <div aria-hidden="true" className="h-11 animate-pulse rounded-[9px] bg-gray-200" />
            </div>
        </LoginShell>
    );
}
