import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/Accordion";
import { ExternalLink, P } from "@/components/Layout";

export default function FAQ({ lang = "en" }: { lang?: string }) {
  const isFr = lang === "fr";

  const faqs = isFr
    ? [
        {
          question:
            "D'où proviennent les données et quelle est votre méthodologie ?",
          answer: (
            <P>
              Canada Spends s'appuie sur les{" "}
              <ExternalLink href="https://www.canada.ca/fr/services-publics-approvisionnement/services/paiements-comptabilite/comptes-publics.html">
                Comptes publics du Canada
              </ExternalLink>{" "}
              vérifiés du receveur général ainsi que sur les états financiers
              officiels et bases ouvertes publiés par les gouvernements fédéral,
              provinciaux, territoriaux et municipaux. Chaque jeu de données
              passe par un contrôle automatisé de rapprochement avant
              publication.
            </P>
          ),
        },
        {
          question: "Pourquoi avoir lancé ce projet ?",
          answer: (
            <P>
              Les données sur les dépenses publiques sont dispersées dans des
              rapports et des bases de données difficiles à lire et à comparer.
              Nous les rassemblons au même endroit pour que chacun puisse
              consulter les chiffres, sans prendre position sur les choix
              budgétaires.
            </P>
          ),
        },
        {
          question:
            "Êtes-vous un groupe de pression et quel est votre lien avec Build Canada ?",
          answer: (
            <P>
              Non. Canada Spends est un projet non partisan de Build Canada :
              nous ne sommes ni un groupe de pression ni mandatés par des
              intérêts particuliers. La participation à Build Canada n'implique
              pas de participation à Canada Spends, et inversement.
            </P>
          ),
        },
        {
          question: "Êtes-vous un équivalent de DOGE ?",
          answer: (
            <P>
              Non, nous ne reproduisons pas le modèle américain DOGE. Nous
              rendons accessibles les faits sur les dépenses publiques afin que
              les Canadiens puissent débattre de ces choix budgétaires avec
              leurs élus sur une base factuelle.
            </P>
          ),
        },
        {
          question: "Puis-je faire un don ?",
          answer: (
            <P>
              Canada Spends est financé par des dons de notre réseau de
              bâtisseurs. Vous pouvez{" "}
              <ExternalLink href="https://buy.stripe.com/3cI5kCdi8a2K2xY2bgdZ600">
                faire un don ici
              </ExternalLink>{" "}
              pour appuyer notre mission.
            </P>
          ),
        },
        {
          question: "Comment puis-je m'impliquer ?",
          answer: (
            <P>
              Si vous souhaitez contribuer par vos compétences ou aider à faire
              connaître le projet,{" "}
              <ExternalLink href="https://buildcanada.com/get-involved">
                manifestez votre intérêt ici
              </ExternalLink>
              .
            </P>
          ),
        },
      ]
    : [
        {
          question:
            "Where does the data come from and what is your methodology?",
          answer: (
            <P>
              Canada Spends uses audited{" "}
              <ExternalLink href="https://www.canada.ca/en/public-services-procurement/services/payments-accounting/public-accounts.html">
                Public Accounts of Canada
              </ExternalLink>{" "}
              from the Receiver General alongside official financial statements
              and open disclosures from provincial, territorial, and municipal
              governments. Every budget snapshot passes an automated
              reconciliation audit before publishing.
            </P>
          ),
        },
        {
          question: "Why did you start this project?",
          answer: (
            <P>
              Government spending is published in separate reports and databases
              that are hard to read and harder to compare. We put it in one
              place so anyone can look up what governments spend and on what,
              without taking a position on the figures.
            </P>
          ),
        },
        {
          question:
            "Are you a lobby group, and what is your affiliation with Build Canada?",
          answer: (
            <P>
              No. We are not a lobby group and do not represent any special
              interest groups. Canada Spends is a project of Build Canada;
              involvement in Build Canada does not imply involvement in Canada
              Spends and vice versa.
            </P>
          ),
        },
        {
          question: "Are you DOGE?",
          answer: (
            <P>
              No, we are not copying the US DOGE playbook. We publish verified
              facts about Canadian government spending so citizens can engage in
              informed budget conversations with elected officials.
            </P>
          ),
        },
        {
          question: "Can I donate?",
          answer: (
            <P>
              Canada Spends is funded through donations from our builder
              network. You can{" "}
              <ExternalLink href="https://buy.stripe.com/3cI5kCdi8a2K2xY2bgdZ600">
                donate here
              </ExternalLink>{" "}
              to support our work.
            </P>
          ),
        },
        {
          question: "Can I get involved?",
          answer: (
            <P>
              Whether you want to contribute technical skills or help with
              outreach, you can{" "}
              <ExternalLink href="https://buildcanada.com/get-involved">
                get involved here
              </ExternalLink>
              .
            </P>
          ),
        },
      ];

  return (
    <Accordion
      type="single"
      collapsible
      className="w-full bg-card/50 px-8 py-6"
    >
      {faqs.map((faq) => (
        <AccordionItem
          key={faq.question}
          value={faq.question}
          className="bg-card text-card-foreground px-4 py-2 my-2"
        >
          <AccordionTrigger>
            <strong>{faq.question}</strong>
          </AccordionTrigger>
          <AccordionContent>{faq.answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
