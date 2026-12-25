import { H1, H2, Intro, Page, PageContent, Section } from "@/components/Layout";
import { initLingui, PageLangParam } from "@/initLingui";
import { generateHreflangAlternates } from "@/lib/utils";
import { Trans, useLingui } from "@lingui/react/macro";
import { PropsWithChildren } from "react";
import { Contributors } from "./contributors";
import FAQ from "./faq";

export async function generateMetadata(
  props: PropsWithChildren<PageLangParam>,
) {
  const lang = (await props.params).lang;
  initLingui(lang);

  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  return {
    title: t`About Us | Canada Spends`,
    description: t`Canada Spends turns public accounts, audited city statements and federal contract disclosures into budgets you can search and compare.`,
    alternates: generateHreflangAlternates(lang),
  };
}

export default async function About(props: PropsWithChildren<PageLangParam>) {
  const lang = (await props.params).lang;
  initLingui(lang);

  return (
    <Page>
      <PageContent>
        <Section>
          <H1>
            <Trans>About Canada Spends</Trans>
          </H1>
          <Intro>
            <Trans>
              Canada Spends turns public accounts, audited city statements and
              federal contract disclosures into budgets you can search and
              compare. It takes no position on whether spending is good or bad.
            </Trans>
          </Intro>
        </Section>

        <Section>
          <H2>
            <Trans>Contributors / Supporters</Trans>
          </H2>

          <Contributors />
        </Section>

        <Section>
          <H2>
            <Trans>Frequently Asked Questions</Trans>
          </H2>
          <FAQ />
        </Section>
      </PageContent>
    </Page>
  );
}
