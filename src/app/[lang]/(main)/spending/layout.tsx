import { initLingui } from "@/initLingui";

import { PageLangParam } from "@/initLingui";
import { generateHreflangAlternates } from "@/lib/utils";
import { useLingui } from "@lingui/react/macro";
import { PropsWithChildren } from "react";

export async function generateMetadata(
  props: PropsWithChildren<PageLangParam>,
) {
  const lang = (await props.params).lang;
  initLingui(lang);

  const { t } = useLingui();
  return {
    title: t`Federal workforce and spending`,
    description: t`Federal public service headcount, spending by department, and debt.`,
    alternates: generateHreflangAlternates(lang),
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <main>{children}</main>;
}
