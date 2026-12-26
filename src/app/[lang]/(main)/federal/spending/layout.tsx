import { getFederalBudgetSnapshot } from "@/lib/budgets/loader";
import { budgetCardImagePath } from "@/lib/share";
import { resolveOriginFromHeaders } from "@/lib/siteUrl";
import { generateHreflangAlternates } from "@/lib/utils";
import { initLingui, PageLangParam } from "@/initLingui";
import { useLingui } from "@lingui/react/macro";
import { headers } from "next/headers";
import { PropsWithChildren } from "react";

export async function generateMetadata(
  props: PropsWithChildren<PageLangParam>,
) {
  const lang = (await props.params).lang;
  initLingui(lang);

  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  const origin = resolveOriginFromHeaders(await headers());
  const title = t`Federal Government Spending | Canada Spends`;
  const description = t`Federal revenue and spending by department and program.`;
  const latestFederalId = getFederalBudgetSnapshot().id;
  const ogImage = `${origin}${budgetCardImagePath(latestFederalId, lang)}`;

  return {
    title,
    description,
    alternates: generateHreflangAlternates(lang, "/federal/spending"),
    openGraph: {
      title,
      description,
      siteName: "Canada Spends",
      type: "website",
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
