import Navbar from "@/components/Navbar";
import CheckoutClient from "@/components/CheckoutClient";
import { getActiveEvent } from "@/app/lib/heroEvents";
import { pageMetadata } from "@/app/lib/seo";

// Private step of the funnel: never indexed
export const metadata = pageMetadata({
    title: "Checkout",
    description: "Complete your AfterRender order. We'll email you a secure payment link.",
    path: "/checkout",
    noIndex: true,
});

const first = (value) => (Array.isArray(value) ? value[0] : value) || "";

export default async function CheckoutPage({ searchParams }) {
    const params = await searchParams;
    // getActiveEvent never rejects; null = default prices, no discount
    const event = await getActiveEvent();

    return (
        <main className="min-h-screen bg-[#FAFAFA] text-black">
            <Navbar />
            <CheckoutClient
                initialPlan={first(params?.plan)}
                initialPeriod={first(params?.period)}
                prices={event?.prices || null}
                discountPercent={event?.offer?.discountPercent || 0}
            />
        </main>
    );
}
