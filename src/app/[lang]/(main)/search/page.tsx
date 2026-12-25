import { H1, Intro, P, Page, PageContent, Section } from "@/components/Layout";
import { PageLangParam } from "@/initLingui";
import { generateHreflangAlternates } from "@/lib/utils";
import { Metadata } from "next";
import { PropsWithChildren } from "react";
import Search from "@/components/Search";

export async function generateMetadata(
  props: PropsWithChildren<PageLangParam>,
): Promise<Metadata> {
  const lang = (await props.params).lang;
  return {
    title: "Contracts and grants | Canada Spends",
    description:
      "Search federal contracts, grants, contributions and research funding by recipient, program or department.",
    alternates: generateHreflangAlternates(lang),
  };
}

export default function SearchPage() {
  return (
    <Page>
      <PageContent>
        <Section className="mb-4">
          <H1>Contracts and grants</H1>
          <Intro>
            Federal contracts, grants and contributions, Global Affairs projects
            and SSHRC, NSERC and CIHR research funding.
          </Intro>
        </Section>
        <Section className="mt-6 mb-4">
          <Search />
        </Section>
        <Section className="mb-4">
          <P className="text-[15px] text-charcoal-700">
            Records come from government disclosures, which can be incomplete or
            wrong.
          </P>
        </Section>
      </PageContent>
    </Page>
  );
}
