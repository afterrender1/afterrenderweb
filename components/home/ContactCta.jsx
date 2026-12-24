"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Loader2, X } from "lucide-react";
import CalendlyEmbed from "@/components/CalendlyEmbed";
import StartLink from "./StartLink";
import { OPEN_CONTACT_EVENT } from "./contact";
import { CALENDLY_URL, Container, Spark, btnGhost, btnPrimary } from "./ui";

const CALENDLY_EMBED = `${CALENDLY_URL}?hide_landing_page_details=1&hide_gdpr_banner=1`;

// Closing call to action. It is also the page's #contact section: "Book my free strategy call"
// (and /#contact links from other pages) open the booking calendar right here.
export default function ContactCta() {
  const [calendar, setCalendar] = useState(false);
  // Once opened, the calendar stays mounted (hiding it only collapses the panel), so reopening
  // never shows an empty, reloading frame
  const [mounted, setMounted] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);

  // Still not loaded after a while (slow network, blocked third-party frame): offer Calendly directly
  useEffect(() => {
    if (!calendar || loaded) return;
    const t = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(t);
  }, [calendar, loaded]);

  useEffect(() => {
    const open = () => {
      setCalendar(true);
      setMounted(true);
    };
    const fromHash = () => window.location.hash === "#contact" && open();
    fromHash();
    window.addEventListener(OPEN_CONTACT_EVENT, open);
    window.addEventListener("hashchange", fromHash);
    return () => {
      window.removeEventListener(OPEN_CONTACT_EVENT, open);
      window.removeEventListener("hashchange", fromHash);
    };
  }, []);

  return (
    <section id="contact" aria-labelledby="home-contact" className="scroll-mt-3 p-2 sm:p-3">
      <div className="relative overflow-hidden rounded-[22px] bg-[#130b13] sm:rounded-[28px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_75%_at_24%_46%,rgba(88,46,76,0.95)_0%,rgba(58,29,51,0.5)_45%,rgba(19,11,19,0)_80%)]"
        />
        <Container className="relative py-20 sm:py-24 lg:!px-[68px] lg:pb-[72px] lg:pt-[128px]">
          <h2 id="home-contact" className="ar-display ar-reveal text-[48px] sm:text-[68px] lg:text-[88px]">
            Send It Today.
            <br />
            <strong>Get It Back Tomorrow.</strong>
          </h2>

          <div className="mt-12 flex flex-col gap-8 lg:mt-[56px] lg:flex-row lg:items-center">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <StartLink className={`${btnPrimary} sm:!px-[26px]`}>
                Get my $15 video
                <Spark />
              </StartLink>
              <button
                type="button"
                onClick={() => {
                  setCalendar((v) => !v);
                  setMounted(true);
                }}
                aria-expanded={calendar}
                aria-controls="home-calendar"
                className={`${btnGhost} cursor-pointer sm:!px-[26px]`}
              >
                {calendar ? (
                  <>
                    Hide the calendar
                    <X size={17} strokeWidth={1.75} />
                  </>
                ) : (
                  "Book my free strategy call"
                )}
              </button>
            </div>
            <span aria-hidden="true" className="hidden h-px flex-1 bg-white/40 lg:block" />
            <p className="max-w-[340px] text-[16.5px] leading-[1.5] text-white/90">
              One clip, $15, back within 24 hours of payment. Or book a call and we&apos;ll plan it together.
            </p>
          </div>

          <div
            id="home-calendar"
            inert={!calendar}
            className={`grid transition-[grid-template-rows,opacity,margin] duration-700 ease-[var(--ease-ar)] motion-reduce:transition-none ${
              calendar ? "mt-12 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0"
            }`}
          >
            <div className="overflow-hidden">
              <div className="relative mx-auto min-h-[660px] max-w-[1040px] overflow-hidden rounded-[24px] border border-white/10 bg-ar-surface">
                {mounted && !loaded && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center text-[14.5px] text-white/60">
                    <span className="inline-flex items-center gap-2.5">
                      <Loader2 size={18} className="animate-spin" />
                      Loading the calendar…
                    </span>
                    {slow && (
                      <a
                        href={CALENDLY_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-ar-coral underline-offset-4 hover:underline"
                      >
                        Open the calendar in a new tab
                        <ArrowUpRight size={16} strokeWidth={2} />
                      </a>
                    )}
                  </div>
                )}
                {mounted && (
                  // Calendly only themes its page on paid plans, so its light page is turned dark here
                  // (invert + hue-rotate keeps its blues blue). It stays hidden behind the loader until
                  // Calendly has really drawn, so the panel never sits there empty.
                  <div
                    className={`[filter:invert(0.93)_hue-rotate(180deg)] transition-opacity duration-500 ${
                      loaded ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    <CalendlyEmbed
                      url={CALENDLY_EMBED}
                      title="Book a free strategy call with AfterRender"
                      loading="eager"
                      onReady={() => setLoaded(true)}
                      // Backup in case the "ready" message never arrives: show the frame anyway
                      onLoad={() => setTimeout(() => setLoaded(true), 6000)}
                      className="min-h-[660px] sm:min-h-[720px]"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}
