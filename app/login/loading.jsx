import SignupShell from "@/components/auth/SignupShell";
import { AuthHeading } from "@/components/auth/darkFields";

export default function LoginLoading() {
    return (
        <SignupShell>
            <AuthHeading title="Welcome back">Log in to follow your edits, plans and invoices.</AuthHeading>
            <div aria-busy="true" className="mt-6 space-y-4 motion-reduce:[&_*]:animate-none">
                <span className="sr-only" role="status">Loading login form</span>
                {["email", "password"].map((field) => (
                    <div key={field} aria-hidden="true">
                        <div className="mb-1.5 h-[20px] w-16 animate-pulse rounded bg-white/[0.06]" />
                        <div className="h-12 animate-pulse rounded-xl bg-white/[0.06]" />
                    </div>
                ))}
                <div aria-hidden="true" className="h-12 animate-pulse rounded-full bg-white/10" />
            </div>
        </SignupShell>
    );
}
