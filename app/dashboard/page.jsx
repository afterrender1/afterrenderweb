import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/app/lib/auth";
import { pageMetadata } from "@/app/lib/seo";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import PlanList, { PlanListSkeleton } from "@/components/dashboard/PlanList";
import AccountCard from "@/components/dashboard/AccountCard";
import { Plus_Jakarta_Sans } from "@/app/lib/fonts";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

export const metadata = pageMetadata({
    title: "Dashboard",
    description: "Your AfterRender dashboard.",
    path: "/dashboard",
    noIndex: true,
});

export default async function DashboardPage() {
    // Every request is checked on the server; the page only ever reads the signed-in user's own data
    const session = await getCurrentSession(await headers());
    if (!session) redirect("/login");

    const { user } = session;
    const firstName = String(user.name || "").split(" ")[0];

    return (
        <div className={`${jakarta.className} min-h-dvh bg-[#FAFAFA] text-gray-950`}>
            <DashboardHeader email={user.email} />

            <main className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-10">
                <div className="mb-6 sm:mb-8">
                    <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight">Welcome{firstName ? `, ${firstName}` : ""}</h1>
                    <p className="mt-1 text-[14px] text-gray-500">Your plans and account at a glance.</p>
                </div>

                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
                    <section aria-labelledby="plans-heading">
                        <h2 id="plans-heading" className="mb-3 text-[13px] font-semibold uppercase tracking-[0.06em] text-gray-500">
                            Your plans
                        </h2>
                        <Suspense fallback={<PlanListSkeleton />}>
                            <PlanList userId={user.id} email={user.email} />
                        </Suspense>
                    </section>

                    <AccountCard user={user} />
                </div>
            </main>
        </div>
    );
}
