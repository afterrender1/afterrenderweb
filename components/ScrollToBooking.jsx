"use client";

// Smoothly scrolls to the Calendly booking section on the same page
export default function ScrollToBooking({ targetId = "book", className = "", children }) {
  const onClick = (e) => {
    const el = document.getElementById(targetId);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.replaceState(null, "", `#${targetId}`);
  };
  return (
    <a href={`#${targetId}`} onClick={onClick} className={className}>
      {children}
    </a>
  );
}
