"use client";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader, Video, Code2, Briefcase, AlertCircle } from "lucide-react";

const roleOptions = [
    "Video Editor",
    "WordPress Developer",
    "MERN Stack Developer",
    "Fullstack Developer",
    "Frontend Developer",
    "Backend Developer",
];

const ApplyForm = () => {
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState({ type: "", message: "" });
    const [form, setForm] = useState({
        name: "",
        email: "",
        phone: "",
        portfolio: "",
        about: "",
        roles: [],
        frontendTech: [],
        backendTech: [],
        software: [],
    });

    const handleChange = (e) => {
        const { name, value } = e.target;

        // --- STRICT 50-WORD LIMIT LOGIC ---
        if (name === "about") {
            const words = value.trim().split(/\s+/);
            const wordCount = value.trim() === "" ? 0 : words.length;

            // If word count is 50, only allow change if new value is shorter (deleting)
            if (wordCount > 50 && value.length > form.about.length) {
                return;
            }
        }

        setForm({ ...form, [name]: value });
    };

    const handleRoleChange = (role) => {
        let updated = [...form.roles];
        if (role === "Video Editor") {
            updated = updated.includes("Video Editor") ? [] : ["Video Editor"];
        } else {
            updated = updated.filter((r) => r !== "Video Editor");
            if (updated.includes(role)) {
                updated = updated.filter((item) => item !== role);
            } else {
                if (updated.length < 3) updated.push(role);
            }
        }
        setForm({ ...form, roles: updated });
    };

    const toggleSubSkill = (field, value) => {
        let updated = [...form[field]];
        if (updated.includes(value)) {
            updated = updated.filter((v) => v !== value);
        } else {
            updated.push(value);
        }
        setForm({ ...form, [field]: updated });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setStatus({ type: "", message: "" });

        try {
            const res = await fetch("/api/apply", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });

            const data = await res.json();

            if (data.success) {
                setStatus({ type: "success", message: "✅ Application submitted successfully!" });
                setForm({
                    name: "", email: "", phone: "", portfolio: "", about: "",
                    roles: [], frontendTech: [], backendTech: [], software: [],
                });
            } else {
                setStatus({ type: "error", message: "❌ Submission failed. Try again." });
            }
        } catch (error) {
            setStatus({ type: "error", message: "⚠️ Something went wrong." });
        } finally {
            setLoading(false);
            setTimeout(() => setStatus({ type: "", message: "" }), 4000);
        }
    };

    const isDev = form.roles.some((r) => r.includes("Developer") || r.includes("MERN"));
    const isVideo = form.roles.includes("Video Editor");

    // Helper to calculate word count for the UI
    const currentWordCount = form.about.trim() === "" ? 0 : form.about.trim().split(/\s+/).length;

    return (
        <div className="w-full">
            <div className="relative grid grid-cols-1 items-start gap-10 lg:grid-cols-2 lg:gap-20">

                {/* Left Side Content */}
                <motion.div
                    initial={{ opacity: 0, x: -60 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.7, ease: "easeOut" }}
                    viewport={{ once: true }}
                    className="space-y-5 self-start lg:sticky lg:top-24"
                >
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/10 bg-white/5 mb-4">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-800"></span>
                        </span>
                        <span className="text-[10px] uppercase tracking-widest font-semibold text-gray-400">Hiring Talent</span>
                    </div>
                    <div>
                        {/* The page's only main heading, so it's the h1 (same look as before) */}
                        <h1 id="apply-title" className="ar-display mb-6 text-[44px] sm:text-[60px] lg:text-[70px]">
                            Build Your <strong>Career With Us.</strong>
                        </h1>
                        <p className="max-w-lg text-[17px] font-light leading-[1.6] text-white/75 sm:text-[18.5px]">
                            We&apos;re looking for passionate developers and editors to join our creative team. Show us what you&apos;ve got!
                        </p>
                    </div>

                    <div className="w-full max-w-md space-y-5">
                        <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/[0.04] p-4">
                            <Briefcase className="text-[#f28b8b] w-6 h-6 shrink-0" />
                            <div className="text-left">
                                <p className="font-medium text-sm sm:text-base">Open Positions</p>
                                <p className="text-gray-400 text-sm sm:text-base">Video Editor, Web / Wordpress Developer</p>
                            </div>
                        </div>
                    </div>
                </motion.div>

                {/* Right Side Form */}
                <motion.form
                    onSubmit={handleSubmit}
                    initial={{ opacity: 0, y: 60 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="w-full space-y-6 rounded-[28px] border border-white/15 bg-[#0b0710]/70 p-5 sm:p-8 md:p-10"
                >
                    {/* Basic Grid Inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div className="flex flex-col">
                            <label className="text-gray-300 mb-2 text-sm font-medium">Full Name</label>
                            <input type="text" name="name" required value={form.name} onChange={handleChange} placeholder="Your Name" className="h-12 bg-white/[0.03] border border-white/15 rounded-xl px-4 text-white focus:outline-none focus:border-[#f28b8b] transition-all" />
                        </div>
                        <div className="flex flex-col">
                            <label className="text-gray-300 mb-2 text-sm font-medium">Email</label>
                            <input type="email" name="email" required value={form.email} onChange={handleChange} placeholder="Your@gmail.com" className="h-12 bg-white/[0.03] border border-white/15 rounded-xl px-4 text-white focus:outline-none focus:border-[#f28b8b] transition-all" />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div className="flex flex-col">
                            <label className="text-gray-300 mb-2 text-sm font-medium">Phone Number</label>
                            <input type="tel" name="phone" required value={form.phone} onChange={handleChange} placeholder="+92 000 000000" className="h-12 bg-white/[0.03] border border-white/15 rounded-xl px-4 text-white focus:outline-none focus:border-[#f28b8b] transition-all" />
                        </div>
                        <div className="flex flex-col">
                            <label className="text-gray-300 mb-2 text-sm font-medium">Portfolio Link</label>
                            <input type="url" name="portfolio" required value={form.portfolio} onChange={handleChange} placeholder="https://.." className="h-12 bg-white/[0.03] border border-white/15 rounded-xl px-4 text-white focus:outline-none focus:border-[#f28b8b] transition-all" />
                        </div>
                    </div>

                    {/* Roles Selector */}
                    <div className="flex flex-col space-y-3">
                        <label className="text-gray-300 text-sm font-medium">Select Your Expertise (Max 3)</label>
                        <div className="flex flex-wrap gap-2">
                            {roleOptions.map((role) => (
                                <button
                                    key={role}
                                    type="button"
                                    onClick={() => handleRoleChange(role)}
                                    className={`px-4 py-2 rounded-md border text-xs transition-all ${form.roles.includes(role)
                                        ? "bg-[#f28b8b] border-[#f28b8b] text-black font-bold "
                                        : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10"
                                        }`}
                                >
                                    {role}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Dynamic Tech Stacks */}
                    <AnimatePresence>
                        {isVideo && (
                            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="p-4 bg-red-500/5 border border-red-500/20 rounded-lg space-y-3 overflow-hidden">
                                <div className="flex items-center gap-2 text-red-400 text-xs font-bold uppercase"><Video size={14} /> Video Software</div>
                                <div className="flex flex-wrap gap-2">
                                    {["Premiere Pro", "After Effects", "Davinci", "CapCut"].map(s => (
                                        <button key={s} type="button" onClick={() => toggleSubSkill("software", s)} className={`px-3 py-1.5 rounded-md text-[10px] border ${form.software.includes(s) ? "bg-red-500 text-white border-red-500" : "border-white/10 text-gray-400"}`}>{s}</button>
                                    ))}
                                </div>
                            </motion.div>
                        )}
                        {isDev && (
                            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="space-y-4 overflow-hidden">
                                <div className="p-4 bg-[#f28b8b]/5 border border-[#f28b8b]/20 rounded-lg space-y-3">
                                    <div className="flex items-center gap-2 text-[#f28b8b] text-xs font-bold uppercase"><Code2 size={14} /> Tech Stack</div>
                                    <div className="flex flex-wrap gap-2">
                                        {[...new Set(["Next.js", "React.js", "Node.js", "Tailwind", "Laravel", "MongoDB"])].map(t => (
                                            <button key={t} type="button" onClick={() => toggleSubSkill("frontendTech", t)} className={`px-3 py-1.5 rounded-md text-[10px] border ${form.frontendTech.includes(t) ? "bg-[#f28b8b] text-black font-bold border-[#f28b8b]" : "border-white/10 text-gray-400"}`}>{t}</button>
                                        ))}
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* About Section - Restricted to 50 Words */}
                    <div className="flex flex-col">
                        <div className="flex justify-between items-center mb-2">
                            <label className="text-gray-300 text-sm font-medium">About Yourself</label>
                            <span className={`text-[10px] px-2 py-0.5 rounded border transition-colors ${currentWordCount >= 50 ? 'text-red-400 border-red-400/30 bg-red-400/5' : 'text-gray-500 border-white/10 bg-white/5'}`}>
                                {currentWordCount} / 50 Words
                            </span>
                        </div>
                        <textarea
                            name="about"
                            required
                            value={form.about}
                            onChange={handleChange}
                            rows="4"
                            placeholder="Tell us about your experience..."
                            className={`bg-white/[0.03] border rounded-xl px-4 py-3 text-white focus:outline-none transition-all resize-none text-sm leading-relaxed ${currentWordCount >= 50 ? 'border-red-500/50' : 'border-white/10 focus:border-[#f28b8b]'}`}
                        />
                        {currentWordCount >= 50 && (
                            <p className="mt-2 text-[10px] text-red-400 flex items-center gap-1 font-medium animate-pulse">
                                <AlertCircle size={12} /> Word limit reached. Please be concise.
                            </p>
                        )}
                    </div>

                    <div className="text-center pt-2">
                        <motion.button
                            whileHover={!loading ? { scale: 1.02 } : {}}
                            whileTap={!loading ? { scale: 0.98 } : {}}
                            type="submit"
                            disabled={loading}
                            className={`h-[52px] w-full rounded-full text-[16px] font-semibold transition-colors duration-300 ${loading ? "cursor-not-allowed bg-white/20 text-white/70" : "bg-white text-[#0b0710] hover:bg-[#f3eef2]"
                                }`}
                        >
                            {loading ? (
                                <div className="flex items-center justify-center gap-2">
                                    <Loader className="w-5 h-5 animate-spin" />
                                    Submitting...
                                </div>
                            ) : (
                                "Submit Application"
                            )}
                        </motion.button>
                    </div>
                </motion.form>
            </div>

            {/* Success Toast */}
            <AnimatePresence>
                {status.message && (
                    <motion.div
                        initial={{ opacity: 0, y: 40 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 40 }}
                        transition={{ duration: 0.3 }}
                        className={`fixed bottom-4 sm:bottom-6 md:bottom-8 left-1/2 transform -translate-x-1/2 px-2 sm:px-6 md:px-8 py-2 sm:py-3 md:py-3 z-50 rounded-full text-white font-semibold text-xs sm:text-sm md:text-base shadow-lg sm:shadow-xl max-w-xs sm:max-w-sm md:max-w-md text-center ${status.type === "success" ? "bg-green-600" : "bg-red-600"
                            }`}
                    >
                        {status.message}
                    </motion.div>
                )}
            </AnimatePresence>

        </div>
    );
};

export default ApplyForm;