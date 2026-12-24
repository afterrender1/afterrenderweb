"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { MessageSquare, X, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { Manrope } from "@/app/lib/fonts";

const AUTO_OPEN_MS = 9000;

const manrope = Manrope({ subsets: ["latin"] });

// Pages already on the 2026 design system get the matching widget; every other page keeps the
// current look until it is redesigned. Only class names differ: behaviour is identical.
const REDESIGNED_PATHS = new Set(["/", "/pricing"]);

const LEGACY_UI = {
  font: "",
  fontStyle: { fontFamily: "var(--font-poppins), sans-serif" },
  launcherWrap: "fixed bottom-6 right-6 z-50 flex flex-col items-end pointer-events-auto",
  bubble:
    "mb-3 max-w-[240px] cursor-pointer bg-[#0d1117] border border-white/15 text-white text-xs px-3.5 py-2.5 rounded-lg shadow-lg flex items-center gap-2.5 hover:border-white/30 transition-colors",
  bubbleTitle: "font-semibold text-[12px] text-white",
  bubbleText: "text-[11px] text-gray-400",
  bubbleClose: "text-gray-400 hover:text-white p-0.5 rounded transition-colors",
  launcher:
    "relative w-14 h-14 rounded-full flex items-center justify-center transition-colors duration-200 shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-white",
  launcherOpen: "bg-[#1E293B] text-white border border-white/20 hover:bg-[#334155]",
  launcherClosed: "bg-[#59B7FF] text-[#0A2540] hover:bg-[#7cc6ff]",
  dot: "absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-[#22c55e] border-2 border-white",
  panel:
    "fixed bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] max-w-[340px] sm:max-w-none sm:w-[380px] max-h-[75dvh] sm:max-h-[85vh] flex flex-col rounded-xl bg-[#0d1117] border border-white/10 shadow-2xl overflow-hidden overscroll-contain",
  glow: null,
  header: "relative flex items-center gap-2.5 sm:gap-3 px-4 py-3 sm:px-5 sm:py-4 border-b border-white/10",
  logo: "h-8 w-8 sm:h-9 sm:w-9 object-contain",
  title: "text-white text-[15px] sm:text-base font-semibold leading-tight",
  subtitle: "text-gray-400 text-xs mt-0.5",
  close: "absolute top-3 right-3 text-gray-400 hover:text-white p-1.5 transition-colors cursor-pointer",
  body: "px-4 py-3 sm:px-5 sm:py-4 overflow-y-auto overscroll-contain touch-pan-y",
  successIcon: "mx-auto text-emerald-400",
  successTitle: "mt-3 text-white font-semibold text-base",
  successText: "mt-1.5 text-gray-300 text-sm leading-relaxed",
  again: "mt-4 text-sm font-medium text-[#59B7FF] hover:underline cursor-pointer",
  form: "space-y-2.5 sm:space-y-3",
  error: "flex items-center gap-2 rounded-md bg-red-500/10 border border-red-500/30 px-3 py-2 text-red-300 text-xs",
  label: "block text-gray-300 text-xs mb-1",
  optional: "text-gray-500",
  input:
    "w-full bg-transparent border border-white/15 rounded-md px-3 py-2 sm:py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#59B7FF] transition-colors",
  submit:
    "w-full py-2 sm:py-2.5 rounded-md text-sm font-semibold text-[#0A2540] bg-[#59B7FF] hover:bg-[#7cc6ff] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed",
  legal: "text-[11px] text-gray-500 leading-snug",
};

const NEW_UI = {
  font: manrope.className,
  fontStyle: undefined,
  launcherWrap: "fixed bottom-5 right-5 z-50 flex flex-col items-end pointer-events-auto sm:bottom-6 sm:right-6",
  bubble:
    "mb-3 flex max-w-[260px] cursor-pointer items-center gap-3 rounded-2xl border border-white/15 bg-[#1a141d]/95 py-3 pl-4 pr-3 text-white shadow-[0_18px_40px_-16px_rgba(0,0,0,0.8)] backdrop-blur-xl transition-colors hover:border-white/35",
  bubbleTitle: "text-[14px] font-semibold tracking-[-0.01em] text-white",
  bubbleText: "text-[12.5px] text-white/60",
  bubbleClose: "rounded-full p-1 text-white/50 transition-colors hover:bg-white/10 hover:text-white",
  launcher:
    "relative flex h-14 w-14 items-center justify-center rounded-full transition-[background-color,box-shadow,border-color] duration-300 shadow-[0_14px_34px_-12px_rgba(0,0,0,0.85)] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
  launcherOpen: "border border-white/25 bg-[#1a141d] text-white hover:border-white/50",
  launcherClosed: "bg-white text-[#0b0710] hover:bg-[#f3eef2] hover:shadow-[0_14px_34px_-10px_rgba(255,255,255,0.35)]",
  dot: "absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-[2.5px] border-[#0b0710] bg-[#f28b8b]",
  panel:
    "fixed bottom-24 right-4 z-50 flex max-h-[75dvh] w-[calc(100vw-2rem)] max-w-[360px] flex-col overflow-hidden overscroll-contain rounded-[24px] border border-white/15 bg-[#151117] text-white shadow-[0_30px_80px_-24px_rgba(0,0,0,0.9)] sm:right-6 sm:max-h-[85vh] sm:w-[392px] sm:max-w-none",
  glow: "pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(90%_100%_at_15%_0%,rgba(121,71,103,0.55),transparent_70%)]",
  header: "relative flex items-center gap-3 px-5 pb-4 pt-5",
  logo: "h-9 w-9 object-contain brightness-0 invert",
  title: "text-[19px] font-light leading-tight tracking-[-0.03em] text-white",
  subtitle: "mt-1 text-[13px] text-white/60",
  close:
    "absolute right-3 top-3 cursor-pointer rounded-full p-2 text-white/60 transition-colors hover:bg-white/10 hover:text-white",
  body: "relative overflow-y-auto overscroll-contain touch-pan-y border-t border-white/10 px-5 pb-5 pt-4",
  successIcon: "mx-auto text-[#f28b8b]",
  successTitle: "mt-3 text-[19px] font-light tracking-[-0.02em] text-white",
  successText: "mt-1.5 text-[14px] leading-relaxed text-white/70",
  again: "mt-5 cursor-pointer text-[14px] font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-white",
  form: "space-y-3",
  error: "flex items-center gap-2 rounded-xl border border-[#f28b8b]/35 bg-[#f28b8b]/10 px-3 py-2.5 text-[12.5px] text-[#f6b0b0]",
  label: "mb-1.5 block text-[12.5px] font-medium text-white/65",
  optional: "font-normal text-white/40",
  input:
    "w-full rounded-xl border border-white/15 bg-white/[0.03] px-3.5 py-2.5 text-[14.5px] text-white placeholder:text-white/35 transition-colors focus:border-white/50 focus:bg-white/[0.05] focus:outline-none",
  submit:
    "flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-[#0b0710] transition-colors hover:bg-[#f3eef2] disabled:cursor-not-allowed disabled:opacity-60",
  legal: "text-[11.5px] leading-snug text-white/45",
};

export default function FloatingChatWidget() {
  const pathname = usePathname();
  const ui = REDESIGNED_PATHS.has(pathname) ? NEW_UI : LEGACY_UI;
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    message: "I want to know more",
  });
  const [showTooltip, setShowTooltip] = useState(false);
  const modalRef = useRef(null);
  // Set once the visitor opens/closes the chat or dismisses the bubble, so auto-open never overrides them
  const userInteracted = useRef(false);

  // Show a gentle greeting tooltip after 3 seconds if not opened yet
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowTooltip(true);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  // Auto-open the chat 9s after the visitor lands (the widget itself mounts lazily, so count from
  // navigation start). It lives in the root layout, so this runs once per visit, not per page.
  useEffect(() => {
    let timer;

    const tryOpen = () => {
      if (userInteracted.current) return;
      // Another overlay (intro video, a dialog) has locked the page: wait until it closes
      if (getComputedStyle(document.documentElement).overflowY === "hidden") {
        timer = setTimeout(tryOpen, 1000);
        return;
      }
      setIsOpen(true);
      setShowTooltip(false);
    };

    timer = setTimeout(tryOpen, Math.max(0, AUTO_OPEN_MS - performance.now()));
    return () => clearTimeout(timer);
  }, []);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        isOpen &&
        modalRef.current &&
        !modalRef.current.contains(e.target) &&
        !e.target.closest("#floating-chat-trigger")
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Prevent background scrolling on mobile when chat is open
  useEffect(() => {
    if (typeof window === "undefined") return;

    const syncScrollLock = () => {
      if (isOpen && window.innerWidth < 768) {
        document.body.style.overflow = "hidden";
        document.documentElement.style.overflow = "hidden";
      } else {
        document.body.style.overflow = "";
        document.documentElement.style.overflow = "";
      }
    };

    syncScrollLock();
    window.addEventListener("resize", syncScrollLock);

    return () => {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
      window.removeEventListener("resize", syncScrollLock);
    };
  }, [isOpen]);

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    if (status.type === "error") {
      setStatus({ type: "", message: "" });
    }
  };

  const handleQuickPrompt = (text) => {
    setFormData((prev) => ({ ...prev, message: text }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      setStatus({ type: "error", message: "Please provide your name." });
      return;
    }

    if (!formData.email.trim()) {
      setStatus({
        type: "error",
        message: "Please provide your email address.",
      });
      return;
    }

    if (!formData.message.trim()) {
      setStatus({
        type: "error",
        message: "Please enter your question.",
      });
      return;
    }

    setLoading(true);
    setStatus({ type: "", message: "" });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setStatus({
          type: "success",
          message:
            data.message ||
            "Your question has been sent! A representative will get right back to you.",
        });
        setFormData({
          name: "",
          phone: "",
          email: "",
          message: "I want to know more",
        });
      } else {
        setStatus({
          type: "error",
          message: data.message || "Failed to send. Please try again.",
        });
      }
    } catch (err) {
      console.error("Chat form submission error:", err);
      setStatus({
        type: "error",
        message: "An unexpected error occurred. Please try again later.",
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setStatus({ type: "", message: "" });
    setFormData({
      name: "",
      phone: "",
      email: "",
      message: "I want to know more",
    });
  };

  // Not in the admin panel or the editor workspace (staff areas)
  if (pathname?.startsWith("/admin") || pathname?.startsWith("/editor")) return null;

  return (
    <aside aria-label="Floating Live Chat Widget" className={ui.font}>
      {/* Floating Launcher Button */}
      <div className={ui.launcherWrap}>
        {/* Subtle Greeting Bubble */}
        <AnimatePresence>
          {!isOpen && showTooltip && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.25 }}
              onClick={() => {
                userInteracted.current = true;
                setIsOpen(true);
                setShowTooltip(false);
              }}
              className={ui.bubble}
            >
            
              <div className="flex-1">
                <p className={ui.bubbleTitle}>
                  Have a question?
                </p>
                <p className={ui.bubbleText}>
                  Chat with us
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  userInteracted.current = true;
                  setShowTooltip(false);
                }}
                className={ui.bubbleClose}
                aria-label="Dismiss tooltip"
              >
                <X size={13} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Floating Trigger Button */}
        <motion.button
          id="floating-chat-trigger"
          type="button"
          onClick={() => {
            userInteracted.current = true;
            setIsOpen((prev) => !prev);
            setShowTooltip(false);
          }}
          whileTap={{ scale: 0.95 }}
          aria-label={isOpen ? "Close chat" : "Open chat with representative"}
          className={`${ui.launcher} ${isOpen ? ui.launcherOpen : ui.launcherClosed}`}
        >
          {!isOpen && (
            <span
              aria-hidden="true"
              className={ui.dot}
            />
          )}

          <AnimatePresence mode="wait">
            {isOpen ? (
              <motion.div
                key="close-icon"
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <X size={24} />
              </motion.div>
            ) : (
              <motion.div
                key="chat-icon"
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.5, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <MessageSquare size={24} />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.button>
      </div>

      {/* Mobile Backdrop Overlay to block background touch gestures */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setIsOpen(false)}
            onTouchMove={(e) => e.preventDefault()}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 sm:hidden"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Floating Chat Modal */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={modalRef}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.2 }}
            className={ui.panel}
            style={ui.fontStyle}
          >
            {ui.glow && <div aria-hidden="true" className={ui.glow} />}
            {/* Header */}
            <div className={ui.header}>
              <Image
                src="/images/logos/logoxar.png"
                alt="AfterRender"
                width={36}
                height={36}
                className={ui.logo}
              />
              <div className="flex-1 pr-6">
                <h2 className={ui.title}>Have a question?</h2>
                <p className={ui.subtitle}>A representative will get back to you.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className={ui.close}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className={ui.body}>
              {status.type === "success" ? (
                <div className="py-6 text-center">
                  <CheckCircle2 size={36} className={ui.successIcon} />
                  <h3 className={ui.successTitle}>Message sent</h3>
                  <p className={ui.successText}>{status.message}</p>
                  <button
                    type="button"
                    onClick={resetForm}
                    className={ui.again}
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className={ui.form}>
                  {status.type === "error" && (
                    <div className={ui.error}>
                      <AlertCircle size={15} className="shrink-0" />
                      <p className="flex-1 leading-tight">{status.message}</p>
                    </div>
                  )}

                  <div>
                    <label htmlFor="chat-name" className={ui.label}>
                      Name
                    </label>
                    <input
                      id="chat-name"
                      type="text"
                      name="name"
                      required
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Your name"
                      className={ui.input}
                    />
                  </div>

                  <div>
                    <label htmlFor="chat-email" className={ui.label}>
                      Email
                    </label>
                    <input
                      id="chat-email"
                      type="email"
                      name="email"
                      required
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="you@email.com"
                      className={ui.input}
                    />
                  </div>

                  <div>
                    <label htmlFor="chat-phone" className={ui.label}>
                      Phone <span className={ui.optional}>(optional)</span>
                    </label>
                    <input
                      id="chat-phone"
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="+1 555 000 0000"
                      className={ui.input}
                    />
                  </div>

                  <div>
                    <label htmlFor="chat-message" className={ui.label}>
                      Message
                    </label>
                    <textarea
                      id="chat-message"
                      name="message"
                      rows={3}
                      required
                      value={formData.message}
                      onChange={handleChange}
                      placeholder="How can we help?"
                      className={`${ui.input} resize-none h-[72px] sm:h-auto`}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className={ui.submit}
                  >
                    {loading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      "Send Message"
                    )}
                  </button>

                  <p className={ui.legal}>
                    By sending, you agree to be contacted by SMS or email. Rates may apply.
                  </p>
                </form>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}
