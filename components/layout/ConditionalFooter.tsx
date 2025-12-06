"use client";

import { usePathname } from "next/navigation";
import Footer from "./Footer";

export default function ConditionalFooter() {
    const pathname = usePathname();

    // Don't show footer on the marketing landing root
    if (!pathname) return null;
    if (pathname === "/") return null;

    return <Footer />;
}
