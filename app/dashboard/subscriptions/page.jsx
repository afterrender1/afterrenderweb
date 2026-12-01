import { Suspense } from "react";
import Link from "next/link";
import { Repeat } from "lucide-react";
import { requireSession } from "@/app/lib/session";
import { getBilling, getRenewalCatalog } from "@/app/lib/customer";
import { formatUsd } from "@/app/lib/checkout";
import { daysLeftText, formatDay, subscriptionState } from "@/app/lib/subscriptions";
import { PageTitle, EmptyState } from "@/components/dashboard/ui";
import { StateBadge, RenewAction } from "@/components/dashboard/billingUi";

export const metadata = { title: "Subscriptions" };

async function SubscriptionList({ user }) {
    const { subscriptions } = await getBilling(user.id, user.email);
    if (!subscriptions.length) {
        return <EmptyState icon={Repeat} title="No subscriptions yet" text="Once your first invoice is settled, your plan, renewal date and status appear here." />;
    }
    const catalog = await getRenewalCatalog();
    const now = new Date();
    const rows = subscriptions.map((sub) => ({ sub, state: subscriptionState(sub, now) }));
    const endLabel = (sub, state) => (state.key === "cancelled" ? formatDay(state.endedAt) : formatDay(sub.currentPeriodEnd));

    return (
        <>
            {/* Desktop table */}
            <div className="hidden md:block rounded-xl bg-white border border-gray-200 overflow-hidden">
                <table className="w-full text-[13.5px]">
                    <thead className="bg-gray-50 text-left text-[12px] text-gray-500">
                        <tr>
                            <th className="px-4 py-2.5 font-medium">Plan</th>
                            <th className="px-4 py-2.5 font-medium">Started</th>
                            <th className="px-4 py-2.5 font-medium">Renews / ends</th>
                            <th className="px-4 py-2.5 font-medium">Status</th>
                            <th className="px-4 py-2.5 font-medium text-right">
                                <span className="sr-only">Actions</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {rows.map(({ sub, state }) => (
                            <tr key={sub._id} className="align-middle">
                                <td className="px-4 py-3.5">
                                    <p className="font-semibold text-gray-950">{sub.planName}</p>
                                    <p className="text-[12.5px] text-gray-500">
                                        {sub.periodLabel} · {formatUsd(sub.unitPrice)}/mo
                                    </p>
                                </td>
                                <td className="px-4 py-3.5 text-gray-700 whitespace-nowrap">{formatDay(sub.startedAt)}</td>
                                <td className="px-4 py-3.5 whitespace-nowrap">
                                    <p className="text-gray-900">{endLabel(sub, state)}</p>
                                    <p className="text-[12.5px] text-gray-500">{daysLeftText(state)}</p>
                                </td>
                                <td className="px-4 py-3.5">
                                    <StateBadge state={state} />
                                </td>
                                <td className="px-4 py-3.5 text-right">
                                    <div className="inline-flex justify-end">
                                        <RenewAction subscription={sub} catalog={catalog} />
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Phones */}
            <ul className="md:hidden space-y-3">
                {rows.map(({ sub, state }) => (
                    <li key={sub._id} className="rounded-xl bg-white border border-gray-200 p-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-[15px] font-semibold text-gray-950">{sub.planName}</p>
                                <p className="text-[12.5px] text-gray-500">
                                    {sub.periodLabel} · {formatUsd(sub.unitPrice)}/mo
                                </p>
                            </div>
                            <StateBadge state={state} />
                        </div>
                        <dl className="mt-3 grid grid-cols-2 gap-3 text-[13px]">
                            <div>
                                <dt className="text-gray-500">Started</dt>
                                <dd className="font-medium text-gray-900">{formatDay(sub.startedAt)}</dd>
                            </div>
                            <div>
                                <dt className="text-gray-500">Renews / ends</dt>
                                <dd className="font-medium text-gray-900">{endLabel(sub, state)}</dd>
                                <dd className="text-[12px] text-gray-500">{daysLeftText(state)}</dd>
                            </div>
                        </dl>
                        <div className="mt-3 pt-3 border-t border-gray-100">
                            <RenewAction subscription={sub} catalog={catalog} />
                        </div>
                    </li>
                ))}
            </ul>

            <p className="mt-4 text-[13px] text-gray-500">
                Want to cancel or change something about your plan?{" "}
                <Link href="/dashboard/messages" className="font-medium text-[#1747A6] hover:underline">
                    Send us a message
                </Link>
                .
            </p>
        </>
    );
}

const ListSkeleton = () => <div className="h-48 rounded-xl bg-white border border-gray-200 animate-pulse" aria-hidden="true" />;

export default async function SubscriptionsPage() {
    const { user } = await requireSession();
    return (
        <>
            <PageTitle title="Subscriptions" description="Your plans, renewal dates and status. Dates are in US Eastern time." />
            <Suspense fallback={<ListSkeleton />}>
                <SubscriptionList user={user} />
            </Suspense>
        </>
    );
}
