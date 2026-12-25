import { H1, Intro, P, Page, PageContent, Section } from "@/components/Layout";
import { initLingui, PageLangParam } from "@/initLingui";
import { generateHreflangAlternates } from "@/lib/utils";
import { Trans, useLingui } from "@lingui/react/macro";
import { Metadata } from "next";
import { PropsWithChildren } from "react";
import Search from "@/components/Search";

export async function generateMetadata(
  props: PropsWithChildren<PageLangParam>,
): Promise<Metadata> {
  const lang = (await props.params).lang;
  initLingui(lang);
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  return {
    title: t`Contracts and grants | Canada Spends`,
    description: t`Search federal contracts, grants, contributions and research funding by recipient, program or department.`,
    alternates: generateHreflangAlternates(lang, "/search"),
  };
}

export default async function SearchPage(
  props: PropsWithChildren<PageLangParam>,
) {
  const lang = (await props.params).lang;
  initLingui(lang);

  return (
    <Page>
      <PageContent>
        <Section className="mb-4">
          <H1>
            <Trans>Contracts and grants</Trans>
          </H1>
          <Intro>
            <Trans>
              Federal contracts, grants and contributions, Global Affairs
              projects and SSHRC, NSERC and CIHR research funding.
            </Trans>
          </Intro>
        </Section>
        <Section className="mt-6 mb-4">
          <Search />
        </Section>
        <Section className="mb-4">
          <P className="text-[15px] text-charcoal-700">
            <Trans>
              Records come from government disclosures, which can be incomplete
              or wrong.
            </Trans>
          </P>
        </Section>
      </PageContent>
    </Page>
  );
}
