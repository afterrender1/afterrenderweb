// Meta Pixel events. The pixel itself is loaded by components/DeferredAnalytics.jsx (on first interaction;
// a click's pointerdown loads it first, and calls made before fbevents.js arrives are queued and replayed).
export const trackInitiateCheckout = () => {
  if (typeof window !== "undefined" && typeof window.fbq === "function") window.fbq("track", "InitiateCheckout");
};

// Fired once the order is placed (/api/checkout answered success). Meta expects value + currency on Purchase.
export const trackPurchase = (value) => {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  const amount = Number(value);
  window.fbq("track", "Purchase", Number.isFinite(amount) && amount > 0 ? { value: amount, currency: "USD" } : undefined);
};
