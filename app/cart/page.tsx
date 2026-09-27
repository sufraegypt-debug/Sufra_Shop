import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import CartClient from "./CartClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = constructMetadata({
  title: "Shopping Basket",
  noIndex: true,
  slug: "/cart",
});

export default function CartPage() {
  return <CartClient />;
}
