import {
  ExternalLink,
  H1,
  H2,
  Intro,
  P,
  Page,
  PageContent,
  Section,
} from "@/components/Layout";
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
    alternates: generateHreflangAlternates(lang, "/about"),
  };
}

export default async function About(props: PropsWithChildren<PageLangParam>) {
  const lang = (await props.params).lang;
  const isFr = lang === "fr";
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
          <FAQ lang={lang} />
        </Section>

        <Section id="contact" className="scroll-mt-8">
          <H2>{isFr ? "Nous joindre" : "Contact"}</H2>
          <P>
            {isFr ? (
              <>
                Questions, corrections de données ou demandes médias : écrivez à{" "}
                <a
                  href="mailto:hi@buildcanada.com"
                  className="text-primary underline hover:text-auburn-900"
                >
                  hi@buildcanada.com
                </a>
                .
              </>
            ) : (
              <>
                Questions, data corrections, or media inquiries: email{" "}
                <a
                  href="mailto:hi@buildcanada.com"
                  className="text-primary underline hover:text-auburn-900"
                >
                  hi@buildcanada.com
                </a>
                .
              </>
            )}
          </P>
        </Section>

        <Section id="whistleblowers" className="scroll-mt-8">
          <H2>{isFr ? "Lanceurs d'alerte" : "Whistleblowers"}</H2>
          <P>
            {isFr ? (
              <>
                Vous avez des documents ou des signalements d'intérêt public
                concernant les dépenses gouvernementales ? Soumettez-les de
                façon anonyme sur notre{" "}
                <ExternalLink href="https://whistleblowers.canadaspends.com">
                  portail sécurisé pour lanceurs d'alerte
                </ExternalLink>
                .
              </>
            ) : (
              <>
                Have public-interest tips or documents on government spending?
                Submit them anonymously through our{" "}
                <ExternalLink href="https://whistleblowers.canadaspends.com">
                  secure whistleblower portal
                </ExternalLink>
                .
              </>
            )}
          </P>
        </Section>
      </PageContent>
    </Page>
  );
}
