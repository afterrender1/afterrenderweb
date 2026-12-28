import { Manrope } from "@/app/lib/fonts";
import HomeNav from "@/components/home/HomeNav";
import { Container } from "@/components/home/ui";
import CheckoutClient from "@/components/CheckoutClient";
import { getActiveEvent } from "@/app/lib/heroEvents";
import { pageMetadata } from "@/app/lib/seo";
import { getSession } from "@/app/lib/session";
import { isCustomerUser } from "@/app/lib/auth";
import { getCheckoutAccount, findCheckoutConflict } from "@/app/lib/checkoutAccount";
import { resolveCheckoutItem } from "@/app/lib/checkout";
import { creditFor } from "@/app/lib/testEdits";

// Private step of the funnel: never indexed
export const metadata = pageMetadata({
    title: "Checkout",
    description: "Complete your AfterRender order. We'll email you a secure payment link.",
    path: "/checkout",
    noIndex: true,
});

const manrope = Manrope({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

const first = (value) => (Array.isArray(value) ? value[0] : value) || "";

export default async function CheckoutPage({ searchParams }) {
    const params = await searchParams;
    const plan = first(params?.plan);
    // getActiveEvent never rejects; null = default prices, no discount
    const [event, session] = await Promise.all([getActiveEvent(), getSession()]);

    // Signed-in customers: their details are filled in and locked, and a plan they already have can't be ordered twice
    let account = null;
    let conflict = null;
    // Credit off this order: an approved $15 test edit, or (ads page plans) the $15 video / a pack paid in the last 14 days
    let credit = 0;
    let creditLabel = "";
    // (the admin and editor accounts check out like a guest; they have no customer details)
    if (session && isCustomerUser(session.user)) {
        try {
            account = await getCheckoutAccount(session);
            const item = resolveCheckoutItem({ plan, period: first(params?.period) });
            conflict = await findCheckoutConflict({ email: account.email, userId: account.userId }, item);
            ({ amount: credit, label: creditLabel } = await creditFor({ id: account.userId, email: account.email }, item));
        } catch (err) {
            console.error("Checkout: failed to load the signed-in account:", err);
        }
    }

    return (
        <main className={`ar-site ${manrope.variable} ${manrope.className} min-h-screen overflow-x-clip`}>
            <Container className="!px-4 sm:!px-6 lg:!px-[44px]">
                <HomeNav />
            </Container>
            {/* .theme-dark + .theme-ar turn the checkout's neutral palette into the site's dark plum theme */}
            <div className="theme-dark theme-ar">
            <CheckoutClient
                initialPlan={plan}
                initialPeriod={first(params?.period)}
                prices={event?.prices || null}
                discountPercent={event?.offer?.discountPercent || 0}
                account={account}
                conflict={conflict}
                credit={credit}
                creditLabel={creditLabel}
            />
            </div>
        </main>
    );
}
