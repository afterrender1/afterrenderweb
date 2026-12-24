import React from "react";
import SiteShell from "@/components/home/SiteShell";
import PageHero from "@/components/home/PageHero";
import { Container } from "@/components/home/ui";
import Link from "next/link";
import { pageMetadata } from "@/app/lib/seo";
import { RefreshCcw, CheckCircle2, AlertCircle, Mail, MapPin, Phone } from "lucide-react";

export const metadata = pageMetadata({
  title: "Refund & Cancellation Policy",
  description:
    "Review AfterRender's transparent refund policy, money-back satisfaction guarantee, revision arrangements, and claim process.",
  path: "/refund-policy",
});

export default function RefundPolicyPage() {
  return (
    <SiteShell>

      {/* Header Section */}
      <PageHero labelledBy="legal-title">
      <div className="w-full max-w-[860px]">
        <div className="mb-6 inline-flex h-[34px] w-fit items-center gap-2 rounded-lg bg-ar-chip px-3.5 text-[13.5px] font-medium text-white/85">
          <RefreshCcw className="w-3.5 h-3.5 text-ar-coral" />
          <span>Client Guarantee</span>
        </div>

        <h1 id="legal-title" className="ar-display text-[40px] sm:text-[56px] lg:text-[68px]">
          <span>Refund & </span>
          <strong>
            Cancellation Policy
          </strong>
        </h1>

        <p className="mt-6 max-w-[680px] text-[16px] font-light leading-[1.6] text-white/75 sm:text-[18px]">
          At AfterRender, our commitment is 100% client satisfaction. We believe in transparent,
          straightforward terms that protect both your creative investment and our studio team.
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
          <span className="inline-flex h-9 items-center rounded-full bg-white px-4 text-[13.5px] font-semibold text-[#0b0710]">
            Refund Policy
          </span>
          <Link
            href="/terms-conditions"
            className="inline-flex h-9 items-center rounded-full border border-white/20 px-4 text-[13.5px] font-medium text-white/75 transition-colors hover:border-white/45 hover:text-white"
          >
            Terms & Conditions
          </Link>
        </div>
      </div>
      </PageHero>

      {/* Main Content Card */}
      <Container as="section" aria-label="Policy details" className="pt-14 lg:pt-[80px]">
      <div className="mx-auto max-w-[1040px]">
        <div className="bg-ar-surface rounded-[28px] p-6 sm:p-10 md:p-12 border border-white/10 space-y-10 text-white/75 text-sm sm:text-[15px] leading-relaxed">

          {/* 100% Satisfaction Guarantee Box */}
          <div className="p-6 rounded-2xl bg-[linear-gradient(120deg,#7b4868_0%,#4e2b43_45%,#21121b_100%)] border border-white/25">
            <h2 className="text-lg sm:text-xl font-extrabold text-white mb-2 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-ar-coral" />
              <span>100% Satisfaction & Money Back Guarantee</span>
            </h2>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed font-medium">
              At AfterRender, we are confident in the creative caliber of our video editing and
              design services. If you are not completely satisfied with the initial design or video
              concept provided, a refund claim can be initiated according to the staged arrangements
              below prior to approving revisions or final files.
            </p>
          </div>

          {/* Section 1 */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              1. Refund Arrangement & Timeframes
            </h2>
            <p>
              All refund requests are handled systematically according to project milestones and
              onboarding status:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-5">
              <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10">
                <span className="text-xs font-bold uppercase tracking-wider text-ar-coral block mb-1">
                  Within 48h of Onboarding
                </span>
                <span className="text-2xl font-black text-white block mb-1">Up to 66%</span>
                <p className="text-xs text-white/55">
                  Less 10% administrative and account setup expense.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10">
                <span className="text-xs font-bold uppercase tracking-wider text-ar-coral block mb-1">
                  Within 48h of Initial Delivery
                </span>
                <span className="text-2xl font-black text-white block mb-1">Up to 33%</span>
                <p className="text-xs text-white/55">
                  Less 10% creative processing fee, before revisions begin.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10">
                <span className="text-xs font-bold uppercase tracking-wider text-[#ff9a9a] block mb-1">
                  After 96 Hours
                </span>
                <span className="text-2xl font-black text-white block mb-1">No Refund</span>
                <p className="text-xs text-white/55">
                  Revisions and customer satisfaction adjustments apply.
                </p>
              </div>
            </div>
          </div>

          {/* Section 2 */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              2. Disqualification & Non-Refundable Scenarios
            </h2>
            <p>
              A refund claim will not be eligible under the following specific circumstances:
            </p>
            <ul className="mt-3 space-y-2 list-disc pl-5">
              <li>
                <strong>Concept Approval:</strong> Once you have approved the primary design concept,
                video cut, or shared positive feedback on revisions.
              </li>
              <li>
                <strong>Revision Phase Entered:</strong> Once a project has entered the active
                revision cycle, the refund offer is void. Our team will continue revising until you
                are satisfied.
              </li>
              <li>
                <strong>Final File Delivery:</strong> No refund can be claimed or processed after
                final, high-resolution source files (e.g. 4K renders, project files, vector files)
                have been delivered.
              </li>
              <li>
                <strong>Urgent / Rush Projects:</strong> Priority turnarounds and express design
                deliveries are non-refundable.
              </li>
              <li>
                <strong>Client Inaction & Non-Responsiveness:</strong> If the client goes
                unresponsive for 5 consecutive business days, or remains inactive for more than 7
                working days.
              </li>
              <li>
                <strong>Subjective External Reasons:</strong> Reasons such as change of mind, internal
                business partner disagreements, or business closure do not qualify for a refund.
              </li>
              <li>
                <strong>Bundled Services:</strong> If a client subscribes to a multi-service bundle
                and is dissatisfied with a specific component, refunds are evaluated strictly for
                that individual service and not the entire bundle.
              </li>
              <li>
                <strong>Ancillary Services:</strong> Third-party domain registrations, web hosting,
                and ad spends are non-refundable under any circumstances.
              </li>
            </ul>
          </div>

          {/* Section 3 */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              3. Design Ownership Post-Refund
            </h2>
            <p>
              Following the issuance of a refund or dispute resolution:
            </p>
            <p className="mt-2 font-medium text-white">
              The client loses all rights, licenses, and permissions to use, display, or reproduce
              any draft concepts, visual assets, or video cuts created by AfterRender. All artwork,
              storyboards, and assets remain the exclusive legal intellectual property of
              AfterRender.
            </p>
          </div>

          {/* Section 4 */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              4. Mutual Good Faith & Professional Conduct
            </h2>
            <p>
              Our satisfaction guarantee is rooted in good faith and collaborative partnership.
              Both parties agree to address feedback constructively and professionally. Any
              instances where services are ordered with the pre-meditated intention of claiming
              refunds will be formally declined.
            </p>
          </div>

          {/* Section 5: How To Claim */}
          <div className="pt-6 border-t border-white/10">
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">
              5. How To Claim Your Refund
            </h2>
            <p className="mb-4">
              To submit a formal refund request, please contact our billing department with your
              project ID, order details, and specific creative brief feedback:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 rounded-2xl bg-white/[0.04]">
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-ar-coral shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm">
                  <strong className="block text-white mb-0.5">Billing & Support:</strong>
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
                  <strong className="block text-white mb-0.5">Direct Line:</strong>
                  <a href="tel:+13076677665" className="text-ar-coral hover:underline font-semibold">
                    +1 (307) 667-7665
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-ar-coral shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm">
                  <strong className="block text-white mb-0.5">Headquarters:</strong>
                  30 N Gould St Ste N,<br />
                  Sheridan, WY 82801, USA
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
