import {
  ExternalLink,
  H1,
  Intro,
  Page,
  PageContent,
  Section,
} from "@/components/Layout";
import { initLingui, PageLangParam } from "@/initLingui";
import { generateHreflangAlternates } from "@/lib/utils";
import { Trans, useLingui } from "@lingui/react/macro";
import { PropsWithChildren } from "react";

export async function generateMetadata(
  props: PropsWithChildren<PageLangParam>,
) {
  const lang = (await props.params).lang;
  initLingui(lang);

  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useLingui();
  return {
    title: t`Contact`,
    description: t`Email hi@buildcanada.com or message @canada_spends on X.`,
    alternates: generateHreflangAlternates(lang),
  };
}

export default async function Contact(props: PropsWithChildren<PageLangParam>) {
  const lang = (await props.params).lang;
  initLingui(lang);

  return (
    <Page>
      <PageContent>
        <Section>
          <H1>
            <Trans>Contact</Trans>
          </H1>
          <Intro>
            <Trans>
              Email{" "}
              <ExternalLink href="mailto:hi@buildcanada.com">
                hi@buildcanada.com
              </ExternalLink>{" "}
              or message{" "}
              <ExternalLink href="https://x.com/canada_spends">
                @canada_spends
              </ExternalLink>{" "}
              on X.
            </Trans>
          </Intro>
        </Section>
      </PageContent>
    </Page>
  );
}
