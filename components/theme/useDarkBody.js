"use client";
import { useEffect } from "react";

// While a dark shell is open, <body> carries .theme-dark too, so dialogs and menus rendered in a portal match it
// `extra`: an optional palette class that goes with it (the customer dashboard passes "theme-ar")
export function useDarkBody(extra) {
    useEffect(() => {
        const classes = extra ? ["theme-dark", extra] : ["theme-dark"];
        document.body.classList.add(...classes);
        return () => document.body.classList.remove(...classes);
    }, [extra]);
}
