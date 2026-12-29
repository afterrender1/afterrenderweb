"use client";
import { useEffect, useState } from "react";

// True once the element is within `margin` of the viewport (and stays true). Used to hold back
// below-the-fold posters until the visitor scrolls near them, so they don't compete with the hero.
export default function useNear(ref, margin = "600px") {
    const [near, setNear] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el || near) return;
        const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { rootMargin: margin });
        io.observe(el);
        return () => io.disconnect();
    }, [ref, margin, near]);
    return near;
}
