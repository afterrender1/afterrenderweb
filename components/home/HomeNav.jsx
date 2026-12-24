"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import ServicesDropdown, { SERVICES, PRICING_LINKS } from "@/components/ServicesDropdown";
import { authClient } from "@/app/lib/authClient";
import StartLink from "./StartLink";
import { openContact } from "./contact";
import { CALENDLY_URL, btnGhost, btnPrimary } from "./ui";

const linkCls =
  "relative text-[15.5px] font-medium text-white/85 transition-colors duration-200 hover:text-white after:absolute after:-bottom-1.5 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-white/60 after:transition-transform after:duration-300 hover:after:scale-x-100";

// "Log in" for visitors, "Dashboard" for clients, "Admin" for the admin (same rules as NavAccountLink)
function useAccountLink() {
  const { data, isPending } = authClient.useSession();
  const user = data?.user;
  if (!user) return { href: "/login", label: "Log in", isPending };
  if (user.role === "admin") return { href: "/admin", label: "Admin", isPending };
  return { href: "/dashboard", label: "Dashboard", isPending };
}

export function Logo({ className = "" }) {
  return (
    <Link href="/" aria-label="AfterRender home" className={`inline-flex shrink-0 ${className}`}>
      <Image
        src="/logos/arlogo-white.png"
        alt="AfterRender"
        width={1666}
        height={210}
        priority
        sizes="(min-width: 1440px) 15vw, 208px"
        className="h-auto w-[150px] sm:w-[178px] lg:w-[206px]"
      />
    </Link>
  );
}

function MobileGroup({ id, label, items, open, onToggle, onNavigate, pathname }) {
  return (
    <div className="border-b border-white/10">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={id}
        className="flex w-full cursor-pointer items-center justify-between py-4 text-left text-[22px] font-light tracking-[-0.02em]"
      >
        {label}
        <ChevronDown size={20} className={`opacity-60 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <div
        id={id}
        inert={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[var(--ease-ar)] motion-reduce:transition-none ${
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <ul className="flex flex-col gap-1 pb-4">
            {items.map(({ href, title, badge }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={pathname === href ? "page" : undefined}
                  className="flex items-center gap-2 py-1.5 text-[16px] text-white/70 transition-colors hover:text-white"
                >
                  {title}
                  {badge && <span className="rounded-full bg-ar-coral/15 px-1.5 py-px text-[10px] font-semibold text-ar-coral">{badge}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function HomeNav() {
  const pathname = usePathname();
  const account = useAccountLink();
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState(null);

  const close = () => {
    setOpen(false);
    setGroup(null);
  };

  // Lock the page behind the open drawer; Esc closes it
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prev = [html.style.overflow, document.body.style.overflow];
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = prev[0];
      document.body.style.overflow = prev[1];
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="relative z-30">
      <nav aria-label="Main" className="flex items-center justify-between gap-6 pb-5 pt-6 sm:pb-6 lg:pb-[26px] lg:pt-[26px]">
        <Logo />

        <div className="ml-auto hidden items-center gap-[30px] xl:flex">
          <Link href="/our-work" className={linkCls}>
            Our Work
          </Link>
          <ServicesDropdown
            label="Pricing"
            items={PRICING_LINKS}
            menuId="home-pricing-menu"
            tone="dark"
            triggerClassName="text-[15.5px] font-medium text-white/85 hover:text-white"
          />
          <ServicesDropdown
            menuId="home-services-menu"
            tone="dark"
            ignoreActive={PRICING_LINKS.map((l) => l.href)}
            triggerClassName="text-[15.5px] font-medium text-white/85 hover:text-white"
          />
          <Link href="/about-us" className={linkCls}>
            About Us
          </Link>
          <Link href="/blogs" className={linkCls}>
            Blog
          </Link>
          <a href="#contact" onClick={openContact} className={linkCls}>
            Contact
          </a>
          <span aria-hidden="true" className="h-5 w-px bg-white/20" />
          {account.isPending ? (
            <span aria-hidden="true" className="h-4 w-12 animate-pulse rounded bg-white/10" />
          ) : (
            <Link href={account.href} className={linkCls}>
              {account.label}
            </Link>
          )}
          <StartLink className={`${btnPrimary} ml-[2px] !h-[50px] !px-[26px]`}>Start for $15</StartLink>
        </div>

        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="home-mobile-menu"
          className="-mr-2 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 xl:hidden"
        >
          <Menu size={24} strokeWidth={1.75} />
        </button>
      </nav>
      <div aria-hidden="true" className="h-px bg-white/15" />

      {/* Mobile drawer */}
      <div
        className={`fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm transition-opacity duration-300 xl:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={close}
        aria-hidden="true"
      />
      <div
        id="home-mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        inert={!open}
        className={`fixed inset-y-0 right-0 z-[61] flex w-full max-w-[420px] flex-col overflow-y-auto overscroll-contain bg-[#120b13] px-6 pb-8 pt-5 text-white shadow-2xl transition-[translate,visibility] duration-500 ease-[var(--ease-ar)] xl:hidden ${
          open ? "visible translate-x-0" : "invisible translate-x-full"
        }`}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-[radial-gradient(90%_70%_at_0%_100%,rgba(121,71,103,0.45),transparent_70%)]" />
        <div className="relative flex items-center justify-between pb-4">
          <Logo />
          <button
            type="button"
            onClick={close}
            aria-label="Close menu"
            className="-mr-2 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10"
          >
            <X size={24} strokeWidth={1.75} />
          </button>
        </div>

        <div className="relative mt-4 flex flex-1 flex-col">
          <Link href="/our-work" onClick={close} className="border-b border-white/10 py-4 text-[22px] font-light tracking-[-0.02em]">
            Our Work
          </Link>
          <MobileGroup
            id="home-mobile-pricing"
            label="Pricing"
            items={PRICING_LINKS}
            open={group === "pricing"}
            onToggle={() => setGroup(group === "pricing" ? null : "pricing")}
            onNavigate={close}
            pathname={pathname}
          />
          <MobileGroup
            id="home-mobile-services"
            label="Services"
            items={SERVICES}
            open={group === "services"}
            onToggle={() => setGroup(group === "services" ? null : "services")}
            onNavigate={close}
            pathname={pathname}
          />
          <Link href="/about-us" onClick={close} className="border-b border-white/10 py-4 text-[22px] font-light tracking-[-0.02em]">
            About Us
          </Link>
          <Link href="/blogs" onClick={close} className="border-b border-white/10 py-4 text-[22px] font-light tracking-[-0.02em]">
            Blog
          </Link>
          <a
            href="#contact"
            onClick={(e) => {
              close();
              openContact(e);
            }}
            className="border-b border-white/10 py-4 text-[22px] font-light tracking-[-0.02em]"
          >
            Contact
          </a>

          <div className="mt-auto flex flex-col gap-3 pt-10">
            <StartLink onClick={close} className={`${btnPrimary} w-full`}>
              Start for $15
            </StartLink>
            <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" onClick={close} className={`${btnGhost} w-full`}>
              Book a call
            </a>
            <Link href={account.href} onClick={close} className="py-2 text-center text-[15px] text-white/70 transition-colors hover:text-white">
              {account.isPending ? "\u00a0" : account.label}
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
