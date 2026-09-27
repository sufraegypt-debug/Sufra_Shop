import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import SignUpClient from "./SignUpClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = constructMetadata({
  title: "Create Account",
  noIndex: true,
  slug: "/signup",
});

export default function SignUpPage() {
  return <SignUpClient />;
}
