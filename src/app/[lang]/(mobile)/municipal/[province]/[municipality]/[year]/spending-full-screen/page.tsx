import type { Metadata } from "next";
import { SpendingFullScreen } from "@/components/SpendingFullScreen";
import type { SankeyNode } from "@/components/Sankey/SankeyChartD3";
import { translateDataLabel } from "@/lib/dataLabels";
import {
  getAvailableYearsForJurisdiction,
  getJurisdictionData,
  getMunicipalitiesByProvince,
} from "@/lib/jurisdictions";
import { locales } from "@/lib/constants";

export const dynamicParams = false;

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

function localizeSankeyNode(node: SankeyNode, lang: string): SankeyNode {
  const rawName = (node.displayName || node.name || "").trim();
  let translated = rawName;
  if (lang === "fr" && rawName) {
    if (rawName === "Revenue") translated = "Revenus";
    else if (rawName === "Spending") translated = "Dépenses";
    else translated = translateDataLabel(rawName, lang);
  }
  return {
    ...node,
    displayName: translated,
    ...(node.name ? { name: translated } : {}),
    ...(node.children
      ? {
          children: node.children.map((child) =>
            localizeSankeyNode(child, lang),
          ),
        }
      : {}),
  };
}

export async function generateStaticParams() {
  const municipalitiesByProvince = getMunicipalitiesByProvince();

  return locales.flatMap((lang) =>
    municipalitiesByProvince.flatMap(({ province, municipalities }) =>
      municipalities.flatMap((municipality) => {
        const years = getAvailableYearsForJurisdiction(
          `${province}/${municipality.slug}`,
        );
        return years.map((year) => ({
          lang,
          province,
          municipality: municipality.slug,
          year,
        }));
      }),
    ),
  );
}

export default async function FullPageSpending({
  params,
}: {
  params: Promise<{
    province: string;
    municipality: string;
    year: string;
    lang: string;
  }>;
}) {
  const { province, municipality, year, lang } = await params;
  const jurisdictionSlug = `${province}/${municipality}`;
  const { jurisdiction, sankey } = getJurisdictionData(jurisdictionSlug, year);
  const localizedSankey =
    lang === "fr"
      ? {
          ...sankey,
          revenue_data: localizeSankeyNode(sankey.revenue_data, lang),
          spending_data: localizeSankeyNode(sankey.spending_data, lang),
        }
      : sankey;

  return (
    <SpendingFullScreen jurisdiction={jurisdiction} sankey={localizedSankey} />
  );
}
