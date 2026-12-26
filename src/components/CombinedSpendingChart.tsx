"use client";

import React, { useState } from "react";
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
  title?: string;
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
  title,
  totalAmount,
}: CombinedSpendingChartProps) {
  const { i18n } = useLingui();
  const lang = i18n.locale === "fr" ? "fr" : "en";
  const isFr = lang === "fr";
  const intlLocale = isFr ? "fr-CA" : "en-CA";
  const maxAmount = Math.max(...data.map((item) => item.totalAmount), 1);
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);

  const labelFor = (name: string) => {
    if (!isFr) return name;
    return SPENDING_CATEGORY_FR[name] ?? translateDataLabel(name, "fr");
  };

  return (
    <div className="bg-card p-6 rounded-lg shadow-sm border">
      {title && (
        <h3 className="text-lg font-semibold text-foreground mb-6">{title}</h3>
      )}

      {/* Legend */}
      <div className="flex items-center gap-6 mb-6">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-sm bg-chart-1" />
          <span className="text-sm font-medium text-foreground/70">
            {isFr ? "Fédéral" : "Federal"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-sm bg-chart-3" />
          <span className="text-sm font-medium text-foreground/70">
            {isFr ? "Provincial" : "Provincial"}
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {data.map((item) => {
          const totalBarWidth = (item.totalAmount / maxAmount) * 100;
          const federalWidth =
            item.totalAmount > 0
              ? (item.federalAmount / item.totalAmount) * totalBarWidth
              : 0;
          const provincialWidth =
            item.totalAmount > 0
              ? (item.provincialAmount / item.totalAmount) * totalBarWidth
              : 0;
          const percentageOfTotalTax =
            totalAmount > 0 ? (item.totalAmount / totalAmount) * 100 : 0;
          return (
            <div key={item.name} className="space-y-2">
              {/* Category name and amount row */}
              <div className="flex justify-between items-center">
                <div className="text-sm font-medium text-gray-900 flex-1 pr-4">
                  {labelFor(item.name)}
                </div>
                <div className="text-sm font-semibold text-gray-900 whitespace-nowrap">
                  {formatLocalizedCurrency(
                    Math.round(item.totalAmount),
                    intlLocale,
                    0,
                  )}{" "}
                  ({formatShare(percentageOfTotalTax, lang)})
                </div>
              </div>

              {/* Stacked Bar */}
              <div
                className="w-full bg-foreground/20 rounded-sm h-4 relative group cursor-pointer"
                onMouseEnter={() => setHoveredItem(item.name)}
                onMouseLeave={() => setHoveredItem(null)}
              >
                {/* Federal portion (blue) */}
                {item.federalAmount > 0 && (
                  <div
                    className="h-4 absolute left-0 top-0 bg-chart-1"
                    style={{
                      width: `${federalWidth}%`,
                      borderRadius:
                        item.provincialAmount > 0 ? "2px 0 0 2px" : "2px",
                    }}
                  />
                )}

                {/* Provincial portion (orange) */}
                {item.provincialAmount > 0 && (
                  <div
                    className="h-4 absolute top-0 bg-chart-3"
                    style={{
                      left: `${federalWidth}%`,
                      width: `${provincialWidth}%`,
                      borderRadius:
                        item.federalAmount > 0 ? "0 2px 2px 0" : "2px",
                    }}
                  />
                )}

                {/* Tooltip */}
                {hoveredItem === item.name && (
                  <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 bg-foreground text-card text-xs rounded py-2 px-3 whitespace-nowrap z-10 shadow-lg">
                    <div className="space-y-1">
                      {item.federalAmount > 0 && (
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-sm bg-chart-1" />
                          <span>
                            {isFr ? "Fédéral :" : "Federal:"}{" "}
                            {formatLocalizedCurrency(
                              item.federalAmount,
                              intlLocale,
                              2,
                            )}
                          </span>
                        </div>
                      )}
                      {item.provincialAmount > 0 && (
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-sm bg-chart-3" />
                          <span>
                            {isFr ? "Provincial :" : "Provincial:"}{" "}
                            {formatLocalizedCurrency(
                              item.provincialAmount,
                              intlLocale,
                              2,
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                    {/* Arrow */}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-foreground" />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {totalAmount > 0 && (
        <div className="mt-6 pt-4 border-t border-border">
          <div className="flex justify-between items-center">
            <div className="text-base font-semibold text-foreground">
              {isFr
                ? "Total des impôts et cotisations salariales :"
                : "Total tax & payroll contributions:"}
            </div>
            <div className="text-base font-bold text-foreground">
              {formatLocalizedCurrency(totalAmount, intlLocale, 2)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
