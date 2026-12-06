import { permanentRedirect, notFound } from "next/navigation";

export default async function LocaleSubscriptionRedirectPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();
  permanentRedirect(`/${lang}/plans`);
}
