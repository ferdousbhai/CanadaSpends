"use client";

import { useLingui } from "@lingui/react/macro";
import { translateDataLabel } from "@/lib/dataLabels";
import { formatShare } from "@/lib/format";

export interface CombinedSpendingItem {
  name: string;
  federalAmount: number;
  provincialAmount: number;
  totalAmount: number;
  formattedTotal: string;
}

interface CombinedSpendingChartProps {
  data: CombinedSpendingItem[];
  totalAmount: number;
}

const SPENDING_CATEGORY_FR: Record<string, string> = {
  Health: "Santé",
  "Retirement Benefits": "Prestations de retraite",
  "Children, Community and Social Services":
    "Services à l'enfance, communautaires et sociaux",
  "Transfer to Ontario": "Transfert à l'Ontario",
  "Transfer to Alberta": "Transfert à l'Alberta",
  "Transfers to Other Provinces": "Transferts aux autres provinces",
  "Interest on Debt": "Intérêts sur la dette",
  "Indigenous Priorities": "Priorités autochtones",
  Defence: "Défense",
  "Public Safety": "Sécurité publique",
  "International Affairs": "Affaires internationales",
  "Standard of Living": "Niveau de vie et soutiens aux ménages",
  "Standard of Living, including training, carbon tax rebate, and other supports":
    "Niveau de vie, formation, remise carbone et autres soutiens",
  "Innovation and Research": "Innovation et recherche",
  Infrastructure: "Infrastructures",
  Transportation: "Transports",
  "Natural Resources": "Ressources naturelles",
  "Fisheries and Agriculture": "Pêches et agriculture",
  Environment: "Environnement",
  "K-12 Education": "Éducation primaire et secondaire",
  "Colleges and Universities": "Collèges et universités",
  Energy: "Énergie",
  "Attorney and Solicitor General": "Procureur général et Solliciteur général",
  "Long-Term Care": "Soins de longue durée",
  Finance: "Finances",
  "Tourism, Culture, and Sport": "Tourisme, culture et sport",
  "Municipal Affairs and Housing": "Affaires municipales et logement",
  "Labour and Skills Development": "Travail et développement des compétences",
  "Treasury Board Secretariat": "Secrétariat du Conseil du Trésor",
  "Economic Development and Trade": "Développement économique et commerce",
  "Forestry and Parks": "Forêts et parcs",
  Other: "Autres",
};

function formatLocalizedCurrency(
  amount: number,
  locale: string,
  decimals: number,
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function CombinedSpendingChart({
  data,
  totalAmount,
}: CombinedSpendingChartProps) {
  const { i18n } = useLingui();
  const lang = i18n.locale === "fr" ? "fr" : "en";
  const isFr = lang === "fr";
  const intlLocale = isFr ? "fr-CA" : "en-CA";
  const maxAmount = Math.max(...data.map((item) => item.totalAmount), 1);
  const dollars = (amount: number) =>
    formatLocalizedCurrency(Math.round(amount), intlLocale, 0);

  const labelFor = (name: string) => {
    if (!isFr) return name;
    return SPENDING_CATEGORY_FR[name] ?? translateDataLabel(name, "fr");
  };

  return (
    <div>
      <div className="flex items-center gap-6 border-b border-foreground pb-3 text-[15px]">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3 bg-primary" />
          {isFr ? "Fédéral" : "Federal"}
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3 bg-lake-500" />
          Provincial
        </span>
      </div>

      <ul>
        {data.map((item) => {
          const parts = [
            {
              label: isFr ? "Fédéral" : "Federal",
              amount: item.federalAmount,
              className: "bg-primary",
            },
            {
              label: "Provincial",
              amount: item.provincialAmount,
              className: "bg-lake-500",
            },
          ].filter((part) => part.amount > 0);
          return (
            <li
              key={item.name}
              className="group relative grid grid-cols-[minmax(0,1fr)_auto_3.75rem] items-center gap-x-4 gap-y-1.5 border-b border-border py-2.5 hover:bg-linen-50 md:grid-cols-[minmax(0,19rem)_minmax(0,1fr)_5rem_3.75rem]"
            >
              <span className="leading-snug">{labelFor(item.name)}</span>
              <span className="flex h-2.5 gap-0.5 max-md:order-last max-md:col-span-3">
                {parts.map((part) => (
                  <span
                    key={part.label}
                    className={part.className}
                    style={{ width: `${(part.amount / maxAmount) * 100}%` }}
                  />
                ))}
              </span>
              <span className="figures text-right">
                {dollars(item.totalAmount)}
              </span>
              <span className="figures text-right text-charcoal-700">
                {formatShare(
                  totalAmount > 0 ? (item.totalAmount / totalAmount) * 100 : 0,
                  lang,
                )}
              </span>
              {parts.length > 1 && (
                <span className="pointer-events-none absolute bottom-full left-1/2 z-10 -translate-x-1/2 bg-foreground px-3 py-1.5 text-sm whitespace-nowrap text-card opacity-0 group-hover:opacity-100">
                  {parts
                    .map((part) => `${part.label} ${dollars(part.amount)}`)
                    .join(" · ")}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
