import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import LoginClient from "./LoginClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = constructMetadata({
  title: "Account Login",
  noIndex: true,
  slug: "/login",
});

export default function LoginPage() {
  return <LoginClient />;
}
