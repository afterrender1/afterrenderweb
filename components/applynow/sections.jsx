// /applynow ("Apply for Ultimate Editing") sections. Server-rendered; the interactive parts
// (player, shorts, before/after, plans, start form) are their own client components.
import { FunnelNav } from "./funnel";
import BoxLink from "./BoxLink";
import { Container, Heading, Spark, btnGhost, btnPrimary } from "@/components/home/ui";
import { TEST_EDIT } from "@/app/lib/testEdit";
import ReelPlayer from "./ReelPlayer";
import ShortsRow from "./ShortsRow";
import BeforeAfter from "./BeforeAfter";
import PlanCards from "./PlanCards";
import StartPanel from "./StartPanel";
import CallButton from "./CallButton";
import HeroVideo from "./HeroVideo";
import {
  COMPARE_COLUMNS,
  COMPARE_ROWS,
  CONTACT_EMAIL,
  DASHBOARD_STEPS,
  FINAL_CTA_IMAGE,
  FORMATS,
  HERO_IMAGE,
  NICHES,
  OFFER_POINTS,
  PAINS,
  PRICE_STRIP,
  START_POINTS,
  STATS,
  STEPS,
} from "./data";

const price = `$${TEST_EDIT.price}`;

// Buttons used in several sections: the $15 video and the strategy call
function CtaButtons({ className = "" }) {
  return (
    <div className={`flex flex-col gap-2.5 sm:flex-row sm:items-center ${className}`}>
      <BoxLink className={`${btnPrimary} sm:!px-[26px]`}>
        Get my {price} video
        <Spark />
      </BoxLink>
      <CallButton className={`${btnGhost} sm:!px-[26px]`}>Book my free strategy call</CallButton>
    </div>
  );
}

// Art behind the hero and the closing card (data.js), or the plum glow until it is added
function Backdrop({ src }) {
  return src ? (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" aria-hidden="true" fetchPriority="high" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(18,10,18,0.78)_0%,rgba(18,10,18,0.35)_55%,rgba(18,10,18,0)_100%)]" />
    </>
  ) : (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_70%_at_88%_34%,rgba(124,66,104,0.75)_0%,rgba(72,36,62,0.45)_40%,rgba(18,10,18,0)_75%),radial-gradient(55%_60%_at_10%_80%,rgba(88,44,76,0.8)_0%,rgba(18,10,18,0)_75%)]"
    />
  );
}

export function ApplyHero() {
  return (
    <section aria-labelledby="applynow-title" className="p-2 sm:p-3">
      <div className="relative overflow-hidden rounded-[22px] bg-[#120a12] sm:rounded-[28px]">
        {HERO_IMAGE ? <Backdrop src={HERO_IMAGE} /> : <HeroVideo />}
        <Container className="relative !px-4 sm:!px-6 lg:!px-[68px]">
          <FunnelNav />
          <div className="ar-rise flex flex-col pb-10 pt-8 sm:pb-14 lg:min-h-[760px] lg:pb-[60px] lg:pt-9">
            <div>
              <p className="text-[16px] text-white/90 sm:text-[17px]">What we edit</p>
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="What we edit">
                {FORMATS.map((f) => (
                  <li key={f} className="inline-flex h-[34px] items-center rounded-lg bg-ar-chip px-3.5 text-[14px] text-white/90">
                    {f}
                  </li>
                ))}
              </ul>
              <p className="mt-6 max-w-[290px] text-[14.5px] leading-[1.55] text-white/75">
                New clients only. Full refund within 3 days if you&apos;re not happy.
              </p>
            </div>

            <div className="mt-16 flex flex-col gap-12 sm:mt-24 lg:mt-auto xl:flex-row xl:items-end xl:justify-between">
              <div>
                <p className="text-[17px] text-white/90 sm:text-[19px]">Your full video editing team</p>
                <h1 id="applynow-title" className="ar-display mt-5 text-[44px] leading-[1.06] sm:text-[62px] lg:mt-6 lg:text-[72px]">
                  Get Your First Video
                  <br />
                  <strong>Edited For {price}.</strong>
                </h1>
                <p className="mt-6 max-w-[470px] text-[17px] font-light leading-[1.55] text-white/80 sm:text-[18.5px]">
                  Send one raw clip. It comes back in {TEST_EDIT.dueHours} hours with motion graphics, captions and sound design.
                </p>
                <CtaButtons className="mt-9 lg:mt-[60px]" />
              </div>

              <dl className="grid grid-cols-3 sm:flex">
                {PRICE_STRIP.map(({ price: p, unit, label }) => (
                  <div key={label} className="flex flex-col-reverse border-l border-white/30 pl-3 pr-2 sm:pl-6 sm:pr-6 xl:pr-[22px]">
                    <dt className="mt-1.5 text-[13px] text-white/75 sm:text-[14.5px]">{label}</dt>
                    <dd className="whitespace-nowrap text-[22px] font-light tracking-[-0.03em] sm:text-[32px]">
                      {p}
                      {unit && <span className="text-[13px] tracking-normal text-white/80 sm:text-[16px]">{unit}</span>}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}

export function MadeFor() {
  return (
    <section aria-labelledby="applynow-audience" className="pt-20 sm:pt-24 lg:pt-[88px]">
      <Container>
        <div className="ar-reveal grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,677px)] lg:gap-10">
          <div className="flex flex-col justify-between gap-8">
            <h2 id="applynow-audience" className="ar-display text-[38px] sm:text-[50px] lg:text-[44px] xl:text-[48px]">
              Made For <strong>Creators,</strong>
              <br />
              <strong>Coaches And Brands</strong> In
            </h2>
            <ul className="flex flex-wrap gap-x-7 gap-y-2 text-[16px] text-white/85 sm:text-[17.5px] xl:gap-x-[34px]">
              {NICHES.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
          <ReelPlayer />
        </div>
        <div aria-hidden="true" className="mt-14 h-px bg-white/15 lg:mt-16" />
        <dl className="ar-reveal grid grid-cols-2 gap-x-6 gap-y-10 pt-10 lg:grid-cols-4 lg:gap-x-[22px] lg:pt-[38px]">
          {STATS.map(({ value, label }) => (
            <div key={value} className="flex flex-col-reverse">
              <dt className="mt-3 text-[15px] text-white/70 sm:text-[17px]">{label}</dt>
              <dd className="text-[40px] font-extralight leading-none tracking-[-0.05em] sm:text-[52px]">{value}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}

export function Offer() {
  return (
    <section aria-labelledby="applynow-offer" className="pt-24 lg:pt-[110px]">
      <Container>
        <div className="ar-reveal grid overflow-hidden rounded-[32px] border border-white/20 lg:grid-cols-2 lg:rounded-[48px] xl:grid-cols-[684px_minmax(0,1fr)]">
          <div className="flex flex-col bg-[#151117] px-6 py-10 sm:px-12 lg:px-[56px] lg:py-[60px]">
            <Heading id="applynow-offer" light="What Your" bold={`${price} Gets You`} breakBold className="lg:!text-[60px]" />
            <ul className="mt-10 max-w-[572px] lg:mt-auto lg:pt-[120px]">
              {OFFER_POINTS.map((p, i) => (
                <li key={p} className={`py-4 text-[17px] text-white/90 ${i < OFFER_POINTS.length - 1 ? "border-b border-white/20" : ""}`}>
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col bg-[linear-gradient(180deg,#7a4565_0%,#4e2b43_52%,#281421_100%)] px-6 py-10 sm:px-12 lg:px-[56px] lg:py-[56px]">
            <span className="inline-flex h-9 w-fit items-center rounded-full border border-white/70 px-4 text-[14px]">New clients only</span>
            <dl className="mt-12 lg:mt-[80px]">
              <div className="flex justify-between gap-4 border-b border-white/20 pb-4 text-[17px]">
                <dt>One Premium edit</dt>
                <dd>$89</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-white/20 py-4 text-[17px] text-ar-coral">
                <dt>New client discount</dt>
                <dd>-$74</dd>
              </div>
            </dl>
            <div className="mt-8 flex items-end justify-between gap-4">
              <p className="text-[96px] font-extralight leading-[0.9] tracking-[-0.06em] sm:text-[120px]">{price}</p>
              <p className="pb-2 text-right text-[17px] text-white/90 sm:text-[19px]">one video, one time</p>
            </div>
            <BoxLink className={`${btnPrimary} mt-8 h-[56px] w-full`}>Get my {price} video</BoxLink>
            <p className="mt-5 text-[14.5px] text-white/70">Like it? The {price} comes off your first month. One per brand.</p>
          </div>
        </div>
      </Container>
    </section>
  );
}

export function Shorts() {
  return (
    <section aria-labelledby="applynow-shorts" className="pt-24 lg:pt-[130px]">
      <Container>
        <Heading id="applynow-shorts" light="Edits Built To" bold="Stop The Scroll." breakBold className="ar-reveal lg:!text-[64px]" />
        <div className="ar-reveal mt-10 lg:mt-[58px]">
          <ShortsRow />
        </div>
      </Container>
    </section>
  );
}

export function LongForm() {
  return (
    <section aria-labelledby="applynow-longform" className="pt-20 lg:pt-[115px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-3 border-t border-white/15 pt-10 sm:flex-row sm:items-end sm:justify-between lg:pt-[38px]">
          <h2 id="applynow-longform" className="ar-display text-[32px] sm:text-[40px] lg:text-[42px]">
            Long-Form, Before And After
          </h2>
          <p className="text-[15.5px] text-white/75 sm:pb-1.5 sm:text-right">Same podcast clip. Drag to see what the edit adds.</p>
        </div>
        <div className="ar-reveal mt-6 lg:mt-[30px]">
          <BeforeAfter />
          <p className="mt-6 text-[14px] text-white/65">Sample edits made with licensed stock footage.</p>
        </div>
      </Container>
    </section>
  );
}

export function FootageCta() {
  return (
    <section aria-labelledby="applynow-footage" className="pt-16 lg:pt-[64px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-8 border-t border-white/15 pt-10 lg:flex-row lg:items-center lg:justify-between lg:pt-[40px]">
          <Heading id="applynow-footage" light="Want Your Footage" bold="To Look Like This?" breakBold className="!font-extralight lg:!text-[44px] [&_strong]:!font-extralight" />
          <CtaButtons />
        </div>
      </Container>
    </section>
  );
}

export function Pains() {
  return (
    <section aria-labelledby="applynow-pains" className="pt-28 lg:pt-[176px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <h2 id="applynow-pains" className="ar-display text-[38px] sm:text-[52px] lg:text-[64px]">
            Editing Shouldn&apos;t Be The
            <br className="hidden sm:block" /> Reason You <strong>Stop Posting.</strong>
          </h2>
          <BoxLink className={`${btnPrimary} w-fit sm:!px-[26px] lg:mb-2`}>Get my {price} video</BoxLink>
        </div>
        <ul className="ar-reveal mt-12 grid gap-x-9 gap-y-10 sm:grid-cols-2 lg:mt-[84px] lg:grid-cols-4">
          {PAINS.map(({ title, text }) => (
            <li key={title.join(" ")} className="border-t border-white/30 pt-7">
              <h3 className="text-[22px] font-light leading-[1.27] tracking-[-0.03em]">
                {title[0]}
                <br />
                {title[1]}
              </h3>
              <p className="mt-6 text-[16.5px] font-light leading-[1.6] text-white/70 lg:mt-[54px]">{text}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

// Static picture of the client dashboard's test edit page (same steps and fields, sample data)
function DashboardMock() {
  return (
    <figure className="m-0">
      <div aria-hidden="true" className="rounded-[26px] border border-white/20 bg-[#151117]/90 sm:rounded-[32px]">
        <div className="flex flex-col gap-4 border-b border-white/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-[26px] sm:py-5">
          <span className="text-[17px] font-semibold tracking-[-0.02em]">AfterRender</span>
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-[13px] sm:text-[14px]">
            {DASHBOARD_STEPS.map((s, i) => (
              <li
                key={s}
                className={`inline-flex h-8 items-center gap-2 rounded-full pl-1 pr-3 ${
                  i === 0 ? "text-ar-coral" : i === 1 ? "bg-white/10 text-white" : "text-white/65"
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11.5px] ${
                    i === 0 ? "bg-ar-coral text-[#0b0710]" : i === 1 ? "bg-white text-[#0b0710]" : "border border-white/45"
                  }`}
                >
                  {i === 0 ? (
                    <svg viewBox="0 0 24 24" className="h-3 w-3 fill-none stroke-current" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m5 12 5 5L20 7" />
                    </svg>
                  ) : (
                    i + 1
                  )}
                </span>
                {s}
              </li>
            ))}
          </ol>
        </div>

        <div className="grid gap-4 p-4 sm:p-[22px] md:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
          <div className="rounded-[22px] border border-white/15 bg-white/[0.02] p-5 sm:p-6">
            <p className="text-[20px] font-light tracking-[-0.02em] sm:text-[22px]">Send your test clip</p>
            <p className="mt-6 text-[13.5px] text-white/70">Link to your clip</p>
            <div className="mt-2 flex items-center gap-4 rounded-[16px] border border-dashed border-white/25 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/media/videos/jonathan-podcast.jpg" alt="" loading="lazy" className="h-[54px] w-[90px] shrink-0 rounded-[10px] object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-medium">drive.google.com/desk-wide.mov</p>
                <p className="text-[13px] text-white/60">1.4 GB, anyone with the link can view</p>
                <span className="mt-2.5 block h-1 rounded-full bg-white/15">
                  <span className="block h-full w-[72%] rounded-full bg-ar-coral" />
                </span>
              </div>
            </div>
            <p className="mt-7 text-[13.5px] text-white/70">What should the edit do?</p>
            <p className="mt-2 min-h-[120px] rounded-[16px] border border-white/20 p-4 text-[15px] leading-[1.5] sm:min-h-[150px]">
              Instagram Reel for my coaching offer. Strong hook, captions, keep it under 45 seconds.
            </p>
            <p className="mt-6 text-[13.5px] text-white/70">Reference video you like (optional)</p>
            <p className="mt-2 rounded-[16px] border border-white/20 px-4 py-3.5 text-[15px]">instagram.com/reel/</p>
          </div>

          <div className="h-fit rounded-[22px] border border-white/15 bg-white/[0.02] p-5 sm:p-6">
            <p className="text-[20px] font-light tracking-[-0.02em] sm:text-[22px]">Order summary</p>
            <div className="mt-5 space-y-3 border-b border-white/15 pb-4 text-[14.5px]">
              <p className="flex justify-between">
                <span>Premium test edit</span>
                <span>$89</span>
              </p>
              <p className="flex justify-between text-ar-coral">
                <span>New client discount</span>
                <span>-$74</span>
              </p>
            </div>
            <p className="mt-4 flex justify-between text-[20px] font-medium tracking-[-0.02em]">
              <span>Today</span>
              <span>{price}</span>
            </p>
            <span className="mt-4 flex h-11 items-center justify-center rounded-full bg-white text-[14.5px] font-medium text-[#0b0710]">
              Pay {price} and send clip
            </span>
            <p className="mt-4 text-[13px] leading-[1.5] text-white/60">
              Delivered in {TEST_EDIT.dueHours} hours with {TEST_EDIT.revisions} revision included. The {price} comes off your first month.
            </p>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-[13.5px] text-white/60 lg:text-right">The AfterRender client dashboard, shown with sample data.</figcaption>
    </figure>
  );
}

export function Steps() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="applynow-steps"
      className="mt-24 scroll-mt-6 bg-[radial-gradient(70%_60%_at_60%_60%,rgba(74,36,58,0.55)_0%,rgba(11,7,16,0)_70%)] pt-20 lg:mt-[110px] lg:pt-[150px]"
    >
      <Container>
        <div className="ar-reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <Heading
            id="applynow-steps"
            light="From Raw Footage"
            bold={
              <>
                <span className="font-extralight">To</span> Posted In 3 Steps.
              </>
            }
            breakBold
            className="lg:!text-[64px]"
          />
          <p className="max-w-[450px] text-[17px] font-light leading-[1.65] text-white/75 lg:mb-3">
            Every client gets their own dashboard. Send clips, review edits and download finished videos, all in one place.
          </p>
        </div>
        <div className="ar-reveal mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 lg:mt-[60px] lg:grid-cols-[316px_minmax(0,1fr)] lg:gap-[52px]">
          <ol className="border-b border-white/25">
            {STEPS.map(({ title, text }, i) => (
              <li key={title} className="flex gap-4 border-t border-white/25 py-7 lg:pb-[58px] lg:pt-7">
                <span className="text-[24px] font-extralight leading-[1.2] text-ar-coral">{i + 1}</span>
                <div>
                  <h3 className="text-[24px] font-light leading-[1.2] tracking-[-0.03em]">{title}</h3>
                  <p className="mt-3 text-[16.5px] font-light leading-[1.6] text-white/70">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <DashboardMock />
        </div>
      </Container>
    </section>
  );
}

export function Plans() {
  return (
    <section id="pricing" aria-labelledby="applynow-plans" className="scroll-mt-6 pt-28 lg:pt-[170px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <Heading id="applynow-plans" light="Simple Plans." bold="No Contracts." breakBold className="lg:!text-[64px]" />
          <p className="max-w-[450px] text-[17px] font-light leading-[1.55] text-white/75 lg:mb-2 lg:mr-[117px]">
            Start with the {price} video, or go straight to a plan. Buy 1 video, grab 5, or go monthly for the best price per video.
          </p>
        </div>
        <div className="ar-reveal mt-12 lg:mt-[60px]">
          <PlanCards />
        </div>
        <p className="mt-12 max-w-[830px] text-[16.5px] font-light leading-[1.6] text-white/70">
          Bought the {price} video, a single video or a pack? Subscribe within 14 days and we take it off your first month. Long-form or a
          full team?{" "}
          <CallButton className="font-normal text-white underline decoration-white/60 underline-offset-[4px] transition-colors hover:decoration-white">
            Book a call for a custom plan.
          </CallButton>
        </p>
      </Container>
    </section>
  );
}

export function Guarantee() {
  return (
    <section aria-label="Money-back guarantee" className="pt-12 lg:pt-[52px]">
      <Container>
        <div className="ar-reveal border-y border-white/15 py-10 lg:py-[48px]">
          <p className="text-[22px] font-extralight leading-[1.3] tracking-[-0.03em] sm:text-[28px] lg:text-[33px]">
            <strong className="font-bold tracking-[-0.04em]">3-day money-back guarantee.</strong> Not happy with your first edits? Get a full
            refund and keep the videos.{" "}
            <a
              href="/refund-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="whitespace-nowrap text-[14px] text-white/55 sm:text-[0.6em] underline decoration-white/30 underline-offset-[6px] transition-colors hover:text-white"
            >
              See the refund policy
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </div>
      </Container>
    </section>
  );
}

export function Compare() {
  return (
    <section aria-labelledby="applynow-compare" className="pt-28 lg:pt-[136px]">
      <Container>
        <h2 id="applynow-compare" className="ar-reveal ar-display text-[38px] sm:text-[52px] lg:text-[64px]">
          How <strong>AfterRender</strong> Compares
        </h2>
        <div className="ar-reveal -mx-5 mt-10 overflow-x-auto px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:mt-[50px] lg:px-0">
          <table className="w-full min-w-[760px] border-collapse text-left text-[16px] sm:text-[17px]">
            <caption className="sr-only">AfterRender compared with a freelancer, an in-house editor and a typical agency</caption>
            <thead>
              <tr>
                <td className="w-[21%]" />
                {COMPARE_COLUMNS.map((c, i) => (
                  <th
                    key={c}
                    scope="col"
                    className={`border-b border-white/15 px-[26px] pb-6 pt-7 font-normal ${
                      i === 0 ? "w-[25.5%] rounded-t-[28px] bg-[#271b1f] font-semibold" : "text-white/85"
                    }`}
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map((row, r) => {
                const last = r === COMPARE_ROWS.length - 1;
                return (
                  <tr key={row.label}>
                    <th scope="row" className={`py-6 pr-4 font-normal ${last ? "" : "border-b border-white/15"}`}>
                      {row.label}
                    </th>
                    {row.values.map((v, i) => (
                      <td
                        key={COMPARE_COLUMNS[i]}
                        className={`px-[26px] py-6 ${last ? "" : "border-b border-white/15"} ${
                          i === 0 ? `bg-[#271b1f] font-semibold ${last ? "rounded-b-[28px]" : ""}` : "text-white/70"
                        }`}
                      >
                        {v}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Container>
    </section>
  );
}

export function Start() {
  return (
    <section
      id="contact"
      aria-labelledby="applynow-start"
      className="mt-24 scroll-mt-6 bg-[linear-gradient(180deg,rgba(11,7,16,0)_0%,#3a1f33_22%,#5a3150_62%,#9a5a76_100%)] pb-20 pt-20 lg:mt-[110px] lg:pb-[90px] lg:pt-[160px]"
    >
      <Container className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,620px)] lg:gap-10">
        <div className="ar-reveal flex flex-col lg:pt-[80px]">
          <h2 id="applynow-start" className="ar-display text-[40px] sm:text-[54px] lg:text-[64px]">
            Send One Clip. <strong>See</strong>
            <br className="hidden sm:block" /> <strong>What We Do With It.</strong>
          </h2>
          <p className="mt-7 max-w-[480px] text-[17px] font-light leading-[1.6] text-white/85 sm:text-[18.5px]">
            No meeting and no subscription. Tell us where your clip is and we&apos;ll take it from there.
          </p>
          <ul className="mt-10 max-w-[442px] border-t border-white/25">
            {START_POINTS.map((p) => (
              <li key={p} className="border-b border-white/25 py-3.5 text-[16px] text-white/90">
                {p}
              </li>
            ))}
          </ul>
          <p className="mt-10 text-[16px] text-white/85 lg:mt-auto">
            Prefer to chat?{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="underline decoration-white/60 underline-offset-[4px] transition-colors hover:decoration-white">
              Email us
            </a>
          </p>
        </div>
        <div className="ar-reveal">
          <StartPanel />
        </div>
      </Container>
    </section>
  );
}

export function FinalCta() {
  return (
    <section aria-labelledby="applynow-final" className="p-2 pt-20 sm:p-3 sm:pt-24 lg:pt-[150px]">
      <div className="relative overflow-hidden rounded-[22px] bg-[#1c0f1a] sm:rounded-[28px]">
        <Backdrop src={FINAL_CTA_IMAGE} />
        <Container className="relative pb-12 pt-40 sm:pt-56 lg:!px-[68px] lg:pb-[60px] lg:pt-[440px]">
          <h2 id="applynow-final" className="ar-display text-[42px] sm:text-[60px] lg:text-[72px]">
            Send It Today.
            <br />
            <strong>Get It Back Tomorrow.</strong>
          </h2>
          <div className="mt-10 flex flex-col gap-8 lg:mt-[50px] xl:flex-row xl:items-center xl:gap-6">
            <CtaButtons className="shrink-0" />
            <div aria-hidden="true" className="hidden flex-1 items-center gap-4 xl:flex">
              <span className="h-px flex-1 bg-white/40" />
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12h5l2-5 4 10 2-5h7" />
              </svg>
              <span className="h-px flex-1 bg-white/40" />
            </div>
            <p className="max-w-[340px] text-[16.5px] leading-[1.5] text-white/85">
              One clip, {price}, back within {TEST_EDIT.dueHours} hours of getting your footage.
            </p>
          </div>
        </Container>
      </div>
    </section>
  );
}

