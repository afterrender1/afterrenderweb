"use client";

// "Book my free strategy call" anywhere on the homepage opens the inline calendar in the
// closing section (#contact) and scrolls to it. Other pages keep linking to /#contact.
export const OPEN_CONTACT_EVENT = "afterrender:open-contact";

export function openContact(e) {
  e?.preventDefault?.();
  window.dispatchEvent(new Event(OPEN_CONTACT_EVENT));
  if (window.location.hash !== "#contact") window.history.pushState(null, "", "#contact");
  // Next frame: the calendar panel has started opening, so the scroll lands on the section
  requestAnimationFrame(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth", block: "start" }));
}
