import React from "react";
import { redirect } from "next/navigation";
import PaymentClient from "./PaymentClient";
import { constructMetadata } from "@/lib/seo/metadata";
import { ORDERS_ENABLED } from "@/lib/config/features";

export const metadata = constructMetadata({
  title: "Payment — Sufra",
  description: "Complete your meal kit order with Cash on Delivery, Card, Sufra Wallet, or E-Wallet transfer.",
});

export default function PaymentPage() {
  if (!ORDERS_ENABLED) {
    redirect("/en?comingSoon=1");
  }
  return <PaymentClient />;
}
