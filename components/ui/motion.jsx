"use client";
// Shared motion primitives (motion / Framer Motion). Fast, transform/opacity only; users who ask for reduced
// motion get none (MotionProvider sets reducedMotion="user" for the whole app).
import React, { useId } from "react";
import { MotionConfig, AnimatePresence, motion, useReducedMotion } from "motion/react";

export { AnimatePresence, motion };

// Snappy spring for sliding indicators (~250ms, no overshoot you can see)
export const SPRING = { type: "spring", stiffness: 520, damping: 44, mass: 0.7 };
export const EASE_OUT = [0.22, 1, 0.36, 1];

export function MotionProvider({ children }) {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

// One id per tab group, so two groups on the same page never glide into each other
export const usePillGroup = () => `pill-${useId()}`;

// The active background (or underline) that glides between the options of one group. Render it inside the active
// option only; the option needs `relative isolate` so the pill sits behind its label.
// Works on its own (public pages have no MotionProvider): reduced motion makes it jump instead of glide.
export function ActivePill({ layoutId, className = "absolute inset-0 -z-10 rounded-[inherit]" }) {
    const reduce = useReducedMotion();
    return <motion.span layoutId={layoutId} aria-hidden="true" transition={reduce ? { duration: 0 } : SPRING} className={className} />;
}

// Drawers and menus whose open state the component owns (so they can also animate out)
export const backdropFade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.18, ease: "easeOut" } };
export const drawerSlide = (from = "left") => ({
    initial: { x: from === "left" ? "-100%" : "100%" },
    animate: { x: 0 },
    exit: { x: from === "left" ? "-100%" : "100%" },
    transition: { duration: 0.26, ease: EASE_OUT },
});
export const dropIn = { initial: { opacity: 0, y: -6, scale: 0.98 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: -4, scale: 0.98 }, transition: { duration: 0.16, ease: EASE_OUT } };

// Height collapse for accordions (content stays mounted only while open)
export function Collapse({ open, children, className = "" }) {
    const reduce = useReducedMotion();
    return (
        <AnimatePresence initial={false}>
            {open && (
                <motion.div
                    key="collapse"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={reduce ? { duration: 0 } : { duration: 0.24, ease: EASE_OUT }}
                    className={`overflow-hidden ${className}`}
                >
                    {children}
                </motion.div>
            )}
        </AnimatePresence>
    );
}
