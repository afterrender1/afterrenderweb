"use client";
import { Receipt } from "lucide-react";
import { EmptyState } from "./ui";
import InvoiceTable from "./InvoiceTable";
import { useBilling } from "./swr";
import { TableSkeleton } from "./skeletons";

// Invoices page content, served from the SWR cache
export default function InvoicesView() {
    const { data, error, isLoading, mutate } = useBilling();

    if (isLoading && !data) return <TableSkeleton />;
    if (error && !data) {
        return (
            <div className="rounded-2xl bg-white border border-gray-200 p-6 text-[14px] text-gray-600">
                We couldn&apos;t load your invoices.{" "}
                <button type="button" onClick={() => mutate()} className="font-semibold text-[#1747A6] hover:underline cursor-pointer">
                    Try again
                </button>
            </div>
        );
    }
    const invoices = data?.invoices || [];
    if (!invoices.length) {
        return <EmptyState icon={Receipt} title="No invoices yet" text="Each invoice we send you is listed here, with a PDF you can download." />;
    }
    return (
        <div className="motion-enter">
            <InvoiceTable invoices={invoices} />
        </div>
    );
}
