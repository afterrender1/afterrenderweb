import Link from "next/link";
import { KeyRound } from "lucide-react";

const Row = ({ label, children }) => (
    <div className="py-2.5">
        <dt className="text-[12px] text-gray-500">{label}</dt>
        <dd className="mt-0.5 text-[14px] text-gray-950 break-words">{children}</dd>
    </div>
);

export default function AccountCard({ user }) {
    const since = user.createdAt
        ? new Date(user.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })
        : "—";

    return (
        <aside aria-labelledby="account-heading" className="rounded-2xl bg-white border border-gray-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5">
            <h2 id="account-heading" className="text-[15px] font-semibold tracking-tight">
                Account
            </h2>
            <dl className="mt-2 divide-y divide-gray-100">
                <Row label="Name">{user.name || "—"}</Row>
                <Row label="Email">{user.email}</Row>
                <Row label="Member since">{since}</Row>
            </dl>
            <Link
                href="/forgot-password"
                className="mt-3 flex items-center justify-center gap-2 h-10 rounded-[10px] border border-gray-200 bg-white text-[13px] font-semibold text-gray-900 hover:bg-gray-50 transition-colors"
            >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                Change password
            </Link>
            <p className="mt-3 text-[12.5px] leading-relaxed text-gray-500">Need help? Reply to any email from our team and we&apos;ll get back to you.</p>
        </aside>
    );
}
