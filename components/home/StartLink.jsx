"use client";

import Link from "next/link";
import { authClient } from "@/app/lib/authClient";

// Every "$15" button. The $15 test edit is ordered from the client dashboard, so visitors sign up
// first and signed-in clients go straight to it (the dashboard decides whether they qualify).
export default function StartLink({ className = "", children, ...props }) {
  const { data } = authClient.useSession();
  const href = data?.user ? "/dashboard/test-edit" : "/signup";
  return (
    <Link href={href} className={className} {...props}>
      {children}
    </Link>
  );
}
