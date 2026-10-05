import React from "react";
import PaymentClient from "./PaymentClient";
import { constructMetadata } from "@/lib/seo/metadata";

export const metadata = constructMetadata({
  title: "Payment — Sufra",
  description: "Complete your meal kit order with Cash on Delivery, Card, Sufra Wallet, or E-Wallet transfer.",
});

export default function PaymentPage() {
  return <PaymentClient />;
}
