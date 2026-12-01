import { Suspense } from "react";
import { Download, Receipt } from "lucide-react";
import { requireSession } from "@/app/lib/session";
import { getBilling } from "@/app/lib/customer";
import { formatUsd, requestBillingText } from "@/app/lib/checkout";
import { formatDay } from "@/app/lib/subscriptions";
import { PageTitle, EmptyState } from "@/components/dashboard/ui";
import { InvoiceStatus } from "@/components/dashboard/billingUi";

export const metadata = { title: "Invoices" };

const DownloadLink = ({ id, label = "PDF" }) => (
    <a
        href={`/api/dashboard/invoices/${id}`}
        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-gray-300 bg-white text-[12.5px] font-semibold text-gray-800 hover:bg-gray-50"
        download
    >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        {label}
    </a>
);

async function InvoiceList({ user }) {
    const { invoices } = await getBilling(user.id, user.email);
    if (!invoices.length) {
        return <EmptyState icon={Receipt} title="No invoices yet" text="Each invoice we send you is listed here, with a PDF you can download." />;
    }
    const describe = (r) => `${r.itemName}${r.kind === "renewal" ? " (renewal)" : ""}`;

    return (
        <>
            <div className="hidden md:block rounded-xl bg-white border border-gray-200 overflow-hidden">
                <table className="w-full text-[13.5px]">
                    <thead className="bg-gray-50 text-left text-[12px] text-gray-500">
                        <tr>
                            <th className="px-4 py-2.5 font-medium">Invoice</th>
                            <th className="px-4 py-2.5 font-medium">Date</th>
                            <th className="px-4 py-2.5 font-medium">Description</th>
                            <th className="px-4 py-2.5 font-medium text-right">Amount</th>
                            <th className="px-4 py-2.5 font-medium">Status</th>
                            <th className="px-4 py-2.5 font-medium text-right">
                                <span className="sr-only">Download</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {invoices.map((r) => (
                            <tr key={r._id}>
                                <td className="px-4 py-3 font-mono text-[12.5px] text-gray-900 whitespace-nowrap">{r.invoiceNumber || "—"}</td>
                                <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{formatDay(r.createdAt)}</td>
                                <td className="px-4 py-3">
                                    <p className="text-gray-900">{describe(r)}</p>
                                    <p className="text-[12.5px] text-gray-500">{requestBillingText(r)}</p>
                                </td>
                                <td className="px-4 py-3 text-right font-semibold text-gray-950 tabular-nums whitespace-nowrap">{formatUsd(r.total)}</td>
                                <td className="px-4 py-3">
                                    <InvoiceStatus status={r.status} />
                                </td>
                                <td className="px-4 py-3 text-right">
                                    <DownloadLink id={r._id} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <ul className="md:hidden space-y-3">
                {invoices.map((r) => (
                    <li key={r._id} className="rounded-xl bg-white border border-gray-200 p-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="font-mono text-[12.5px] text-gray-500">{r.invoiceNumber || "—"}</p>
                                <p className="mt-0.5 text-[14.5px] font-semibold text-gray-950">{describe(r)}</p>
                                <p className="text-[12.5px] text-gray-500">
                                    {requestBillingText(r)} · {formatDay(r.createdAt)}
                                </p>
                            </div>
                            <InvoiceStatus status={r.status} />
                        </div>
                        <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                            <span className="text-[15px] font-bold text-gray-950 tabular-nums">{formatUsd(r.total)}</span>
                            <DownloadLink id={r._id} label="Download PDF" />
                        </div>
                    </li>
                ))}
            </ul>
        </>
    );
}

export default async function InvoicesPage() {
    const { user } = await requireSession();
    return (
        <>
            <PageTitle title="Invoices" description="Every invoice for your plans and packages." />
            <Suspense fallback={<div className="h-48 rounded-xl bg-white border border-gray-200 animate-pulse" aria-hidden="true" />}>
                <InvoiceList user={user} />
            </Suspense>
        </>
    );
}
