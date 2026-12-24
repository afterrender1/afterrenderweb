"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader, Phone } from "lucide-react";
import { REAL_ESTATE_INDUSTRIES as industries } from "@/app/lib/faqData";
import { Container } from "@/components/home/ui";

const CALENDLY_URL = "https://calendly.com/afterrenderagency/new-meeting";

const packageOptions = ["Starter", "Pro", "Premium", "Not sure yet"];

const RealEstateLeadForm = () => {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });
  const [form, setForm] = useState({
    name: "",
    businessName: "",
    email: "",
    phone: "",
    industry: "",
    packageInterest: "",
  });

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus({ type: "", message: "" });

    try {
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (data.success) {
        setStatus({
          type: "success",
          message: "✅ Got it! We'll reach out soon.",
        });
        setForm({
          name: "",
          businessName: "",
          email: "",
          phone: "",
          industry: "",
          packageInterest: "",
        });
      } else {
        setStatus({
          type: "error",
          message: "❌ Failed to send. Please try again later.",
        });
      }
    } catch (error) {
      setStatus({
        type: "error",
        message: "⚠️ Something went wrong. Please try again.",
      });
    } finally {
      setLoading(false);
      setTimeout(() => setStatus({ type: "", message: "" }), 4000);
    }
  };

  return (
    <section aria-labelledby="re-lead-title" className="pt-28 lg:pt-[150px]">
      <Container>
        <div className="relative grid grid-cols-1 items-center gap-10 overflow-hidden rounded-[28px] border border-white/20 bg-[linear-gradient(110deg,#4e2b43_0%,#2a1525_45%,#151117_100%)] px-6 py-10 sm:px-10 lg:grid-cols-2 lg:gap-14 lg:rounded-[32px] lg:px-[56px] lg:py-[56px]">
          {/* Left: Closing CTA copy */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <h2 id="re-lead-title" className="ar-display mb-5 text-[36px] sm:text-[46px] lg:text-[52px]">
              Not Sure Which <strong>Package Fits?</strong>
            </h2>
            <p className="mb-8 max-w-md text-[17px] font-light leading-[1.6] text-white/75">
              Book a quick call and we&apos;ll tell you honestly what makes
              sense for your business, even if it&apos;s the smallest one.
            </p>

            <a
              href={CALENDLY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-8 hidden h-[50px] items-center gap-2 rounded-full border border-white/40 px-6 text-[15.5px] font-semibold transition-[background-color,border-color] duration-300 hover:border-white/80 hover:bg-white/[0.06] lg:inline-flex"
            >
              Book a Free Call
            </a>

            <div className="hidden max-w-xs items-center gap-3.5 rounded-2xl border border-white/15 bg-white/[0.04] p-4 lg:flex">
              <Phone className="h-5 w-5 shrink-0 text-ar-coral" />
              <div className="text-left">
                <p className="text-[13px] font-medium text-white/65">
                  Prefer to talk first?
                </p>
                <p className="text-[14.5px] text-white/90">
                  Book a free call above
                </p>
              </div>
            </div>
          </motion.div>

          {/* Right: Lead Form */}
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="w-full space-y-4 rounded-[24px] border border-white/15 bg-[#0b0710]/60 p-5 sm:p-7"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col">
                <label className="mb-1.5 text-[13px] font-medium text-white/70">
                  Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Your Name"
                  required
                  className="h-12 rounded-xl border border-white/15 bg-white/[0.03] px-4 text-base text-white transition-colors placeholder:text-white/35 focus:border-white/50 focus:outline-none sm:text-[14.5px]"
                />
              </div>

              <div className="flex flex-col">
                <label className="mb-1.5 text-[13px] font-medium text-white/70">
                  Business Name
                </label>
                <input
                  type="text"
                  name="businessName"
                  value={form.businessName}
                  onChange={handleChange}
                  placeholder="Your Business"
                  required
                  className="h-12 rounded-xl border border-white/15 bg-white/[0.03] px-4 text-base text-white transition-colors placeholder:text-white/35 focus:border-white/50 focus:outline-none sm:text-[14.5px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col">
                <label className="mb-1.5 text-[13px] font-medium text-white/70">
                  Email
                </label>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@business.com"
                  required
                  className="h-12 rounded-xl border border-white/15 bg-white/[0.03] px-4 text-base text-white transition-colors placeholder:text-white/35 focus:border-white/50 focus:outline-none sm:text-[14.5px]"
                />
              </div>

              <div className="flex flex-col">
                <label className="mb-1.5 text-[13px] font-medium text-white/70">
                  Phone
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="Your Phone Number"
                  required
                  className="h-12 rounded-xl border border-white/15 bg-white/[0.03] px-4 text-base text-white transition-colors placeholder:text-white/35 focus:border-white/50 focus:outline-none sm:text-[14.5px]"
                />
              </div>
            </div>

            <div className="flex flex-col">
              <label
                htmlFor="industry"
                className="mb-1.5 text-[13px] font-medium text-white/70"
              >
                Industry
              </label>
              <select
                id="industry"
                name="industry"
                value={form.industry}
                onChange={handleChange}
                required
                className="h-12 cursor-pointer rounded-xl border border-white/15 bg-white/[0.03] px-4 text-base text-white transition-colors focus:border-white/50 focus:outline-none sm:text-[14.5px]"
              >
                <option value="" className="bg-[#151117]">
                  Select your industry
                </option>
                {industries.map((industry) => (
                  <option key={industry} value={industry} className="bg-[#151117]">
                    {industry}
                  </option>
                ))}
                <option value="Other" className="bg-[#151117]">
                  Other
                </option>
              </select>
            </div>

            <div className="flex flex-col">
              <label
                htmlFor="packageInterest"
                className="mb-1.5 text-[13px] font-medium text-white/70"
              >
                Which package are you interested in?
              </label>
              <select
                id="packageInterest"
                name="packageInterest"
                value={form.packageInterest}
                onChange={handleChange}
                required
                className="h-12 cursor-pointer rounded-xl border border-white/15 bg-white/[0.03] px-4 text-base text-white transition-colors focus:border-white/50 focus:outline-none sm:text-[14.5px]"
              >
                <option value="" className="bg-[#151117]">
                  Select a package
                </option>
                {packageOptions.map((pkg) => (
                  <option key={pkg} value={pkg} className="bg-[#151117]">
                    {pkg}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-center pt-1">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                type="submit"
                disabled={loading}
                className={`h-[50px] w-full rounded-full px-7 text-[15.5px] font-semibold transition-colors duration-300 ${
                  loading
                    ? "cursor-not-allowed bg-white/20 text-white/70"
                    : "bg-white text-[#0b0710] hover:bg-[#f3eef2]"
                }`}
              >
                {loading ? (
                  <div className="flex items-center justify-center gap-2">
                    <Loader className="w-4 h-4 animate-spin" />
                    Sending...
                  </div>
                ) : (
                  "Get My Free Plan"
                )}
              </motion.button>
            </div>
          </motion.form>
        </div>
      </Container>

      <AnimatePresence>
        {status.message && (
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ duration: 0.4 }}
            className={`fixed bottom-8 left-1/2 transform -translate-x-1/2 px-6 py-3 z-50 rounded-full text-white text-sm shadow-xl ${
              status.type === "success" ? "bg-green-600" : "bg-red-600"
            }`}
          >
            {status.message}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

export default RealEstateLeadForm;
