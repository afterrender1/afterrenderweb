"use client";

import { useState } from "react";
import Link from "next/link";
import { Logo } from "./HomeNav";
import { openContact } from "./contact";
import { Container } from "./ui";

const PAGES = [
  { name: "Our Work", href: "/our-work" },
  { name: "Pricing", href: "/pricing" },
  { name: "On Demand", href: "/pricing/on-demand" },
  { name: "Blog", href: "/blogs" },
  { name: "About Us", href: "/about-us" },
];
const SERVICES = [
  { name: "Video Editing", href: "/pricing" },
  { name: "UGC Videos", href: "/UGC-Videos" },
  { name: "Websites", href: "/website" },
  { name: "AI Avatars", href: "/ai-avatars" },
];
const SOCIAL = [
  { name: "Instagram", href: "https://www.instagram.com/afterrender/?hl=en" },
  { name: "YouTube", href: "https://www.youtube.com/@AfterRender" },
  { name: "Facebook", href: "https://www.facebook.com/p/AfterRender-61563053082911/" },
];
const LEGAL = [
  { name: "Privacy Policy", href: "/privacy-policy" },
  { name: "Refund Policy", href: "/refund-policy" },
  { name: "Terms & Conditions", href: "/terms-conditions" },
];

const colTitle = "text-[14.5px] font-medium text-white/55";
const colLink = "text-[16px] text-white/90 transition-colors duration-200 hover:text-ar-coral";
const field =
  "w-full border-b border-white/25 bg-transparent pb-3 pt-1 text-[16px] text-white outline-none transition-colors placeholder:text-white/45 focus:border-white/70";

// "Get a quote": same request as the site footer (POST /api/footer-send-mail with name + email)
function QuoteForm() {
  const [form, setForm] = useState({ name: "", email: "" });
  const [status, setStatus] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(false);

  const flash = (type, text) => {
    setStatus({ type, text });
    setTimeout(() => setStatus({ type: "", text: "" }), 4000);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (loading) return;
    const name = form.name.trim();
    const email = form.email.trim();
    if (!name || !email) return flash("error", "Please enter your name and email.");
    setLoading(true);
    setStatus({ type: "", text: "" });
    try {
      const res = await fetch("/api/footer-send-mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      });
      if (res.ok) {
        setForm({ name: "", email: "" });
        flash("ok", "Thanks! We'll get back to you with a quote soon.");
      } else {
        const data = await res.json().catch(() => null);
        flash("error", data?.message || "Failed to send message. Please try again later.");
      }
    } catch {
      flash("error", "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  return (
    <form onSubmit={submit} className="flex flex-col">
      <p className={colTitle}>Get a quote</p>
      <label className="mt-5">
        <span className="sr-only">Your name</span>
        <input required name="name" autoComplete="name" maxLength={100} value={form.name} onChange={onChange} placeholder="Your name" className={field} />
      </label>
      <label className="mt-5">
        <span className="sr-only">Email address</span>
        <input
          required
          type="email"
          name="email"
          autoComplete="email"
          maxLength={200}
          value={form.email}
          onChange={onChange}
          placeholder="Email address"
          className={field}
        />
      </label>
      <button
        type="submit"
        disabled={loading}
        className="mt-4 inline-flex h-[52px] cursor-pointer items-center justify-center rounded-full border border-white/50 text-[16px] font-semibold transition-colors duration-300 hover:border-white hover:bg-white hover:text-[#0b0710] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Sending…" : "Get quote"}
      </button>
      <p role="status" aria-live="polite" className={`mt-3 text-[13.5px] ${status.type === "error" ? "text-ar-coral" : "text-white/55"}`}>
        {status.text || "Fast response guaranteed."}
      </p>
    </form>
  );
}

export default function HomeFooter() {
  return (
    <footer className="pt-16 lg:pt-[72px]">
      <Container>
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[384px_150px_161px_265px_minmax(0,1fr)] xl:gap-0">
          <div>
            <Logo />
            <p className="mt-4 max-w-[280px] text-[16px] leading-[1.5] text-white/70">Unlimited video editing for creators, coaches and brands.</p>
            <ul className="mt-5 flex flex-wrap gap-2.5">
              {SOCIAL.map(({ name, href }) => (
                <li key={name}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center rounded-full border border-white/35 px-3.5 text-[13.5px] transition-colors hover:border-white/80 hover:bg-white/[0.06]"
                  >
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <nav aria-label="Pages">
            <p className={colTitle}>Pages</p>
            <ul className="mt-4 flex flex-col gap-3">
              {PAGES.map(({ name, href }) => (
                <li key={name}>
                  <Link href={href} className={colLink}>
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Services">
            <p className={colTitle}>Services</p>
            <ul className="mt-4 flex flex-col gap-3">
              {SERVICES.map(({ name, href }) => (
                <li key={name}>
                  <Link href={href} className={colLink}>
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <p className={colTitle}>Contact</p>
            <address className="mt-4 flex flex-col gap-3 not-italic">
              <a href="mailto:arham@afterrender.com" className={colLink}>
                arham@afterrender.com
              </a>
              <a href="tel:+13076677665" className={colLink}>
                +1 (307) 667-7665
              </a>
              <span className="text-[16px] leading-[1.6] text-white/90">
                30 N Gould St Ste N
                <br />
                Sheridan, WY 82801
              </span>
              <a href="#contact" onClick={openContact} className={`${colLink} text-white/60`}>
                Book a call
              </a>
            </address>
          </div>

          <QuoteForm />
        </div>

        <div className="mt-16 flex flex-col gap-4 border-t border-white/20 py-8 text-[14.5px] text-white/60 sm:flex-row sm:items-center sm:justify-between lg:mt-[48px]">
          <p suppressHydrationWarning>© {new Date().getFullYear()} AfterRender. All rights reserved.</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {LEGAL.map(({ name, href }) => (
              <li key={name}>
                <Link href={href} className="transition-colors hover:text-white">
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </footer>
  );
}
