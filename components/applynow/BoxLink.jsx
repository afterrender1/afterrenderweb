"use client";

// Every "Get my $15 video" button on the ads page: one path, the order box in "Send one clip" (StartPanel).
// Scrolls to it and switches it to its order tab.
export const OPEN_BOX_EVENT = "afterrender:open-test-box";
export const BOX_ID = "get-video";

export default function BoxLink({ className = "", children }) {
  const onClick = (e) => {
    e.preventDefault();
    window.dispatchEvent(new Event(OPEN_BOX_EVENT));
    if (window.location.hash !== `#${BOX_ID}`) window.history.pushState(null, "", `#${BOX_ID}`);
    requestAnimationFrame(() => document.getElementById(BOX_ID)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  return (
    <a href={`#${BOX_ID}`} onClick={onClick} className={className}>
      {children}
    </a>
  );
}
