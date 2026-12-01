import { notFound } from "next/navigation";
import AuthShell from "@/components/auth/AuthShell";
import AdminSetupForm from "./AdminSetupForm";
import { adminExists } from "@/app/lib/adminSetup";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create admin account", robots: { index: false, follow: false } };

// ONE-TIME page: development only, and only while no admin account exists. Delete after use.
export default async function SetupAdminPage() {
    if (process.env.NODE_ENV === "production") notFound();
    const exists = await adminExists();
    return (
        <AuthShell title="Create the admin account" subtitle="One-time setup. This page stops working once the admin exists.">
            {exists ? (
                <p className="text-[14px] text-gray-600">
                    An admin account already exists. Sign in at <a href="/admin" className="font-medium text-[#1747A6] hover:underline">/admin</a>.
                </p>
            ) : (
                <AdminSetupForm />
            )}
        </AuthShell>
    );
}
