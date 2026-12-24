// Static homepage sections (server-rendered). Every claim here comes from the site's own data:
// FAQ answers (100K+, 2+ years), plan features, refund policy and the $15 test edit rules.
import Link from "next/link";
import StartLink from "./StartLink";
import { Container, Heading, Spark, btnPrimary } from "./ui";

const NICHES = ["Coaching", "Real estate", "Fitness", "SaaS", "Local business", "YouTube"];

const STATS = [
  { value: "100K+", label: "followers grown for TMG & RFA" },
  { value: "24–72 hrs", label: "from footage to finished edit" },
  { value: "2+ years", label: "average client relationship" },
  { value: "Unlimited", label: "brands and businesses on every plan" },
];

export function Audience() {
  return (
    <section aria-labelledby="home-audience" className="pt-24 sm:pt-28 lg:pt-[112px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-8 xl:flex-row xl:items-end xl:justify-between">
          <Heading id="home-audience" light="Made For" bold={<>Creators,<br />Coaches And Brands.</>} className="lg:!text-[56px]" />
          <ul className="flex flex-wrap gap-x-7 gap-y-2 text-[16px] text-white/80 sm:text-[17.5px] xl:mb-1.5 xl:gap-x-8">
            {NICHES.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
        <div aria-hidden="true" className="mt-14 h-px bg-white/15 lg:mt-[80px]" />
        <dl className="ar-reveal grid grid-cols-2 gap-x-6 gap-y-10 pt-12 lg:pt-[72px] xl:grid-cols-4 xl:gap-x-[22px]">
          {STATS.map(({ value, label }) => (
            <div key={value} className="flex flex-col-reverse">
              <dt className="mt-3 text-[15px] text-white/70 sm:text-[16.5px]">{label}</dt>
              <dd className="text-[40px] font-extralight leading-none tracking-[-0.04em] sm:text-[52px]">{value}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}

const SERVICES = [
  {
    title: "Short-Form Edits",
    text: "Reels, TikToks and Shorts with hooks, animated captions, music and SFX, paced to stop the scroll.",
  },
  {
    title: "Long-Form YouTube",
    text: "Podcasts, vlogs and talking-head videos cut for retention, with B-roll, zooms and chapters.",
  },
  {
    title: "Graphic Design",
    text: "Thumbnails, carousels and ad creatives that match your videos and your brand style.",
  },
  {
    title: "AI Avatars",
    text: "On-brand AI presenter videos, scripted, voiced and edited, to scale your output.",
    href: "/ai-avatars",
  },
];

export function ServicesGrid() {
  return (
    <section aria-labelledby="home-services" className="pt-28 lg:pt-[160px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-8 xl:flex-row xl:items-end xl:gap-0">
          <Heading id="home-services" light={<>Everything Your Content<br className="hidden sm:block" /> Needs.</>} bold="One Team." className="xl:w-[720px]" />
          <Link
            href="/pricing"
            className="inline-flex h-[52px] w-fit items-center rounded-full border border-white/40 px-[26px] text-[15.5px] font-semibold transition-colors duration-300 hover:border-white/80 hover:bg-white/[0.06] xl:mb-1"
          >
            See plans
          </Link>
        </div>
        <ol className="ar-reveal mt-12 grid gap-x-5 gap-y-12 sm:grid-cols-2 lg:mt-[56px] xl:grid-cols-4">
          {SERVICES.map(({ title, text, href }, i) => (
            <li key={title} className="border-t border-white/25 pt-8">
              <span className="text-[15px] text-ar-coral-deep">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-4 text-[25px] font-normal tracking-[-0.03em]">
                {href ? (
                  <Link href={href} className="transition-colors hover:text-ar-coral">
                    {title}
                  </Link>
                ) : (
                  title
                )}
              </h3>
              <p className="mt-4 max-w-[320px] text-[16.5px] font-light leading-[1.58] text-white/75">{text}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

const TESTIMONIALS = [
  {
    quote:
      "What I liked most was how Arham and his team understood the medical space. The videos came out clean, educational, and still engaging — not easy to pull off.",
    name: "Deborah",
    role: "Medical creator",
  },
  {
    quote:
      "My content finally looks and feels like my brand. Working with Arham’s team was smooth and easy. They just understand how to speak to coaches.",
    name: "Traction",
    role: "Digital entrepreneur",
  },
  {
    quote:
      "AfterRender didn’t just make videos; they built a full creative system that fits perfectly with our SaaS funnel. We saw better engagement and lower ad costs within weeks.",
    name: "FinePoint Design and Marketing",
    role: "SaaS company",
  },
  {
    quote: "Arham and his team really get the trading world. Every video hits the right tone with clean edits and high watch time.",
    name: "Crypto Simba",
    role: "Crypto trader",
  },
  {
    quote: "Loved how simple the process was. I sent my clips, and the final videos came back polished and ready to post.",
    name: "Audrey",
    role: "Fitness coach",
  },
  {
    quote: "Super smooth process. I just record, send the footage, and they handle everything else.",
    name: "BigHots",
    role: "YouTube creator",
  },
];

function Stars() {
  return (
    <span className="flex gap-[3px] text-ar-coral" aria-label="5 out of 5 stars" role="img">
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} viewBox="0 0 20 20" aria-hidden="true" className="h-[14px] w-[14px] fill-current">
          <path d="m10 1.6 2.47 5.3 5.8.68-4.29 3.98 1.14 5.73L10 14.4l-5.12 2.9 1.14-5.74L1.73 7.58l5.8-.69L10 1.6Z" />
        </svg>
      ))}
    </span>
  );
}

// `videoReviews`: the admin-managed client video row, rendered under the written reviews
export function Testimonials({ videoReviews = null }) {
  return (
    <section aria-labelledby="home-testimonials" className="pt-28 lg:pt-[160px]">
      <Container>
        <Heading id="home-testimonials" light="What Clients" bold="Say." className="ar-reveal" />
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:mt-[58px] lg:grid-cols-3">
          {TESTIMONIALS.map(({ quote, name, role }) => (
            <li
              key={name}
              className="ar-reveal flex flex-col rounded-[28px] border border-white/15 bg-ar-surface p-8 transition-[border-color,transform] duration-500 ease-[var(--ease-ar)] hover:-translate-y-1 hover:border-white/30"
            >
              <Stars />
              <blockquote className="mt-6 flex-1 text-[17.5px] font-light leading-[1.55] text-white/90">“{quote}”</blockquote>
              <p className="mt-7 text-[16px] font-semibold">{name}</p>
              <p className="mt-0.5 text-[14px] text-white/60">{role}</p>
            </li>
          ))}
        </ul>
        {videoReviews}
      </Container>
    </section>
  );
}

const STEPS = [
  { title: "Send One Clip", text: "Drop a link to your raw clip and tell us what the edit should do. No meeting needed." },
  { title: "Review Your Edit", text: "It’s ready within 24 hours of payment. Approve it or ask for one change, right on your board." },
  { title: "Pick A Plan, Keep Posting", text: "Go monthly or grab an On Demand pack. Your $15 comes off your first one." },
];

export function Steps() {
  return (
    <section
      aria-labelledby="home-steps"
      className="mt-28 bg-[linear-gradient(180deg,rgba(11,7,16,0)_0%,#1d111a_30%,#1d111a_62%,rgba(11,7,16,0)_100%)] pb-6 pt-24 lg:mt-[120px] lg:pt-[128px]"
    >
      <Container>
        <div className="ar-reveal flex flex-col gap-8 xl:flex-row xl:items-end">
          <Heading
            id="home-steps"
            light="From Raw Footage"
            bold={<><span className="font-extralight">To</span> Posted In 3 Steps.</>}
            breakBold
            className="lg:!text-[64px] xl:w-[720px]"
          />
          <p className="max-w-[440px] text-[17px] font-light leading-[1.6] text-white/75 xl:mb-3">
            Every client gets their own dashboard. Send clips, review edits and get finished videos, all in one place.
          </p>
        </div>
        <ol className="ar-reveal mt-12 grid gap-x-5 gap-y-10 lg:mt-[56px] lg:grid-cols-3">
          {STEPS.map(({ title, text }, i) => (
            <li key={title} className="flex gap-4 border-t border-white/25 pt-8">
              <span className="text-[24px] font-extralight leading-[1.2] text-ar-coral-deep">{i + 1}</span>
              <div>
                <h3 className="text-[24px] font-light leading-[1.2] tracking-[-0.03em]">{title}</h3>
                <p className="mt-3 max-w-[340px] text-[16.5px] font-light leading-[1.55] text-white/70">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

const OFFER_POINTS = [
  "One short-form edit of a clip up to 60 seconds",
  "Send a link to your footage, nothing to upload",
  "Back within 24 hours, with one revision included",
  "Not happy? Full refund, and you keep the video",
];

export function TestOffer() {
  return (
    <section aria-labelledby="home-offer" className="pt-24 lg:pt-[116px]">
      <Container>
        <div className="ar-reveal grid overflow-hidden rounded-[32px] border border-white/20 lg:grid-cols-2 lg:rounded-[40px] xl:grid-cols-[683px_minmax(0,1fr)]">
          <div className="bg-ar-surface px-6 py-10 sm:px-12 lg:px-[56px] lg:py-[60px]">
            <Heading id="home-offer" light="What Your" bold="$15 Gets You" breakBold className="lg:!text-[58px]" />
            <ul className="mt-10 max-w-[570px] lg:mt-[56px]">
              {OFFER_POINTS.map((p, i) => (
                <li key={p} className={`py-4 text-[17px] text-white/90 ${i < OFFER_POINTS.length - 1 ? "border-b border-white/20" : ""}`}>
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative flex flex-col bg-[linear-gradient(180deg,#794767_0%,#4e2b43_48%,#281421_100%)] px-6 py-10 sm:px-12 lg:px-[56px] lg:py-[56px]">
            <span className="inline-flex h-9 w-fit items-center rounded-full border border-white/60 px-4 text-[14px]">New clients only</span>
            <p className="mt-14 text-[96px] font-extralight leading-none tracking-[-0.06em] sm:text-[120px] lg:mt-[86px]">$15</p>
            <p className="mt-4 text-[19px] text-white/90">one video, one time</p>
            <StartLink className={`${btnPrimary} mt-8 w-full`}>
              Get my $15 video
              <Spark />
            </StartLink>
            <p className="mt-5 text-[14.5px] text-white/65">Like it? The $15 comes off your first plan or pack. One per client.</p>
          </div>
        </div>
      </Container>
    </section>
  );
}

export function Guarantee() {
  return (
    <section aria-label="Money-back guarantee" className="pt-14 lg:pt-[56px]">
      <Container>
        <div className="ar-reveal border-y border-white/15 py-10 lg:py-[50px]">
          <p className="max-w-[1220px] text-[22px] font-extralight leading-[1.35] tracking-[-0.02em] sm:text-[28px] lg:text-[31px]">
            <strong className="font-bold tracking-[-0.03em]">Money-back guarantee.</strong> Not happy with your first edits? Ask for a refund
            before you approve revisions.{" "}
            <Link href="/refund-policy" className="whitespace-nowrap text-white/60 underline decoration-white/30 underline-offset-[6px] transition-colors hover:text-white">
              See the refund policy
            </Link>
          </p>
        </div>
      </Container>
    </section>
  );
}
