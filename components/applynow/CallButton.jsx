"use client";

import { openContact } from "@/components/home/contact";

// "Book my free strategy call": scrolls to the start card (#contact) and opens its call tab
export default function CallButton({ className = "", children }) {
  return (
    <a href="#contact" onClick={openContact} className={className}>
      {children}
    </a>
  );
}
