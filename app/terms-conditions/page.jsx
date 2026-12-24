import React from "react";
import SiteShell from "@/components/home/SiteShell";
import PageHero from "@/components/home/PageHero";
import { Container } from "@/components/home/ui";
import Link from "next/link";
import { pageMetadata } from "@/app/lib/seo";
import { FileText, CheckCircle2, Shield, Scale, Mail, MapPin, Phone } from "lucide-react";

export const metadata = pageMetadata({
  title: "Terms & Conditions",
  description:
    "Read the terms and conditions governing the use of AfterRender's website, video editing, and graphic design subscription services.",
  path: "/terms-conditions",
});

export default function TermsConditionsPage() {
  return (
    <SiteShell>

      {/* Header Section */}
      <PageHero labelledBy="legal-title">
      <div className="w-full max-w-[860px]">
        <div className="mb-6 inline-flex h-[34px] w-fit items-center gap-2 rounded-lg bg-ar-chip px-3.5 text-[13.5px] font-medium text-white/85">
          <Scale className="w-3.5 h-3.5 text-ar-coral" />
          <span>User Agreement</span>
        </div>

        <h1 id="legal-title" className="ar-display text-[40px] sm:text-[56px] lg:text-[68px]">
          <span>Terms & </span>
          <strong>
            Conditions
          </strong>
        </h1>

        <p className="mt-6 max-w-[680px] text-[16px] font-light leading-[1.6] text-white/75 sm:text-[18px]">
          Please read these terms and conditions carefully before subscribing to our creative
          services. Engaging with AfterRender constitutes your acceptance of this user agreement.
        </p>

        {/* Policy Quick Tabs */}
        <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-white/15 pt-7 sm:gap-3">
          <span className="mr-1 text-[13.5px] text-white/55">
            Policies:
          </span>
          <Link
            href="/privacy-policy"
            className="inline-flex h-9 items-center rounded-full border border-white/20 px-4 text-[13.5px] font-medium text-white/75 transition-colors hover:border-white/45 hover:text-white"
          >
            Privacy Policy
          </Link>
          <Link
            href="/refund-policy"
            className="inline-flex h-9 items-center rounded-full border border-white/20 px-4 text-[13.5px] font-medium text-white/75 transition-colors hover:border-white/45 hover:text-white"
          >
            Refund Policy
          </Link>
          <span className="inline-flex h-9 items-center rounded-full bg-white px-4 text-[13.5px] font-semibold text-[#0b0710]">
            Terms & Conditions
          </span>
        </div>
      </div>
      </PageHero>

      {/* Main Content Card */}
      <Container as="section" aria-label="Policy details" className="pt-14 lg:pt-[80px]">
      <div className="mx-auto max-w-[1040px]">
        <div className="bg-ar-surface rounded-[28px] p-6 sm:p-10 md:p-12 border border-white/10 space-y-10 text-white/75 text-sm sm:text-[15px] leading-relaxed">

          {/* Section 1 */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              1. Acceptance of Terms & Site Usage
            </h2>
            <p>
              By accessing the website of AfterRender, scheduling calls, placing an order, or
              activating an ongoing monthly subscription, you agree to comply with and be bound by
              these Terms & Conditions. If you do not agree with any part of these terms, please do
              not utilize our services.
            </p>
            <p className="mt-3">
              All website materials, visual demonstrations, icons, and written copy are intellectual
              property owned or licensed by AfterRender and are provided for informational and
              service-evaluation purposes only.
            </p>
          </div>

          {/* Section 2 */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              2. Intellectual Property & Deliverables
            </h2>
            <p>
              Upon complete payment of all due subscription fees and final project approval, the
              client receives full commercial rights to use the delivered customized video files,
              graphics, and design assets for their business marketing and brand distribution.
            </p>
            <p className="mt-3">
              AfterRender retains the non-exclusive right to display approved client work,
              thumbnails, and video excerpts in its online portfolio, agency reels, and case studies
              unless a strict custom Non-Disclosure Agreement (NDA) has been formally signed prior
              to project commencement.
            </p>
          </div>

          {/* Section 3 */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              3. Quality Assurance & Unlimited Revisions
            </h2>
            <p>
              We pride ourselves on studio-caliber craftsmanship. Our unlimited revisions policy
              guarantees that within the active scope of your subscribed tier, our editors and
              designers will continue refining your drafts until you are satisfied.
            </p>
            <p className="mt-3">
              Turnaround on standard revisions is typically 24–48 hours. Revisions requiring
              completely new creative briefs or shifting from one service type to another outside
              the selected package will be treated as new requests.
            </p>
          </div>

          {/* Section 4 */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              4. Turnaround & Delivery Standards
            </h2>
            <p>
              Most standard requests (such as short-form videos, single reels, or static ad
              creatives) are delivered within 24 to 48 business hours (Monday to Friday). Complex
              motion graphic sequences, long-form podcast edits, or multi-page slide decks may require
              additional production time based on scope complexity.
            </p>
          </div>

          {/* Section 5 */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              5. Official Communication Policy
            </h2>
            <p>
              To protect both our clients and our studio, AfterRender is only responsible for
              communications, project confirmations, and financial agreements conducted via our
              verified company channels:
            </p>
            <ul className="mt-2 space-y-1.5 list-disc pl-5">
              <li>Official Domain Emails ending in <strong>@afterrender.com</strong></li>
              <li>Official Project Portals, Trello, or Slack workspace links provided by our team.</li>
              <li>Direct telephone lines listed on our official website.</li>
            </ul>
            <p className="mt-3 text-xs text-white/55">
              We are not responsible for communications or transactions conducted through unofficial
              third-party accounts or unauthorized representatives.
            </p>
          </div>

          {/* Section 6 */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              6. Record Maintenance & File Archival
            </h2>
            <p>
              AfterRender maintains digital records and cloud backups of completed, approved client
              projects for a reasonable operational period. However, we advise clients to download
              and locally back up their high-resolution master files upon delivery.
            </p>
          </div>

          {/* Section 7 */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              7. Applicable Law & Jurisdiction
            </h2>
            <p>
              These Terms & Conditions and any related service contracts are governed by and
              construed in accordance with the laws of the State of Wyoming, United States of
              America, without regard to conflict of law principles. Any legal proceedings or
              disputes shall be resolved in the state or federal courts situated in Wyoming, USA.
            </p>
          </div>

          {/* Section 8: Official Contact Information */}
          <div className="pt-6 border-t border-white/10">
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              8. Contact & Legal Notices
            </h2>
            <p className="mb-4">
              For any notices, contract inquiries, or legal documentation, please contact our
              management team:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 rounded-2xl bg-white/[0.04]">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-ar-coral shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm">
                  <strong className="block text-white mb-0.5">Corporate Office:</strong>
                  30 N Gould St Ste N,<br />
                  Sheridan, WY 82801,<br />
                  United States
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-ar-coral shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm">
                  <strong className="block text-white mb-0.5">Legal & Inquiries:</strong>
                  <a
                    href="mailto:arham@afterrender.com"
                    className="text-ar-coral hover:underline font-semibold"
                  >
                    arham@afterrender.com
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-ar-coral shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm">
                  <strong className="block text-white mb-0.5">Telephone:</strong>
                  <a href="tel:+13076677665" className="text-ar-coral hover:underline font-semibold">
                    +1 (307) 667-7665
                  </a>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
      </Container>
    </SiteShell>
  );
}
