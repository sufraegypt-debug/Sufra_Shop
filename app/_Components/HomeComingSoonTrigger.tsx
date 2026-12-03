"use client";

import React, { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ComingSoonModal, { type ComingSoonDictionary } from "./ComingSoonModal";
import type { Locale } from "@/lib/i18n.shared";

interface HomeComingSoonTriggerProps {
  locale: Locale;
  dict?: ComingSoonDictionary;
}

export default function HomeComingSoonTrigger({ locale, dict }: HomeComingSoonTriggerProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [dismissed, setDismissed] = useState(false);

  const isOpen = searchParams.get("comingSoon") === "1" && !dismissed;

  const handleClose = () => {
    setDismissed(true);
    router.replace(locale === "ar" ? "/ar" : "/en", { scroll: false });
  };

  return (
    <ComingSoonModal
      isOpen={isOpen}
      onClose={handleClose}
      locale={locale}
      dict={dict}
    />
  );
}
