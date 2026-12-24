"use client";
import { useEffect } from "react";

// While a dark shell is open, <body> carries .theme-dark too, so dialogs and menus rendered in a portal match it
export function useDarkBody() {
    useEffect(() => {
        document.body.classList.add("theme-dark");
        return () => document.body.classList.remove("theme-dark");
    }, []);
}
