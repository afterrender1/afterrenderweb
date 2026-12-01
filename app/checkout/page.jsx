import Navbar from "@/components/Navbar";
import CheckoutClient from "@/components/CheckoutClient";
import { getActiveEvent } from "@/app/lib/heroEvents";
import { pageMetadata } from "@/app/lib/seo";
import { getSession } from "@/app/lib/session";
import { isAdminUser } from "@/app/lib/auth";
import { getCheckoutAccount, findCheckoutConflict } from "@/app/lib/checkoutAccount";
import { resolveCheckoutItem } from "@/app/lib/checkout";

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
    const plan = first(params?.plan);
    // getActiveEvent never rejects; null = default prices, no discount
    const [event, session] = await Promise.all([getActiveEvent(), getSession()]);

    // Signed-in customers: their details are filled in and locked, and a plan they already have can't be ordered twice
    let account = null;
    let conflict = null;
    // (the admin account checks out like a guest; it has no customer details)
    if (session && !isAdminUser(session.user)) {
        try {
            account = await getCheckoutAccount(session);
            conflict = await findCheckoutConflict({ email: account.email, userId: account.userId }, resolveCheckoutItem({ plan }));
        } catch (err) {
            console.error("Checkout: failed to load the signed-in account:", err);
        }
    }

    return (
        <main className="min-h-screen bg-[#FAFAFA] text-black">
            <Navbar />
            <CheckoutClient
                initialPlan={plan}
                initialPeriod={first(params?.period)}
                prices={event?.prices || null}
                discountPercent={event?.offer?.discountPercent || 0}
                account={account}
                conflict={conflict}
            />
        </main>
    );
}
