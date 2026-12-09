"use client";

import React from "react";
import { trackEvent } from "@/lib/analytics/trackEvent";

interface TrackedEmailLinkProps {
  email: string;
  className?: string;
  dir?: "ltr" | "rtl";
}

export default function TrackedEmailLink({ email, className, dir = "ltr" }: TrackedEmailLinkProps) {
  return (
    <a
      href={`mailto:${email}`}
      dir={dir}
      onClick={() => trackEvent({ name: "contact_clicked", params: { channel: "email", destination: email } })}
      className={className}
    >
      {email}
    </a>
  );
}
