import { Suspense } from "react";
import DashboardShell from "@/components/dashboard/DashboardShell";
import SidebarUser, { SidebarUserSkeleton } from "@/components/dashboard/SidebarUser";
import OnboardingDot from "@/components/dashboard/OnboardingDot";
import PlanAlerts from "@/components/dashboard/PlanAlerts";
import { Plus_Jakarta_Sans } from "@/app/lib/fonts";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

// Private area: never indexed
export const metadata = {
    title: { template: "%s | AfterRender Dashboard", default: "Dashboard | AfterRender" },
    robots: { index: false, follow: false },
};

// The frame renders at once; the signed-in user streams in. Every page checks the session itself
// (layouts don't re-run on client navigation), so no data is ever read without a valid session.
export default function DashboardLayout({ children }) {
    return (
        <div className={jakarta.className}>
            <DashboardShell
                userSlot={
                    <Suspense fallback={<SidebarUserSkeleton />}>
                        <SidebarUser />
                    </Suspense>
                }
                alertSlot={
                    <Suspense fallback={null}>
                        <PlanAlerts />
                    </Suspense>
                }
                editsIndicator={
                    <Suspense fallback={null}>
                        <OnboardingDot />
                    </Suspense>
                }
            >
                {children}
            </DashboardShell>
        </div>
    );
}
