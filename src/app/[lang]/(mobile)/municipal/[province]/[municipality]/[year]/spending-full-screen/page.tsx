import { SpendingFullScreen } from "@/components/SpendingFullScreen";
import {
  getAvailableYearsForJurisdiction,
  getJurisdictionData,
  getMunicipalitiesByProvince,
} from "@/lib/jurisdictions";
import { locales } from "@/lib/constants";

export const dynamicParams = false;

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
  const { province, municipality, year } = await params;
  const jurisdictionSlug = `${province}/${municipality}`;
  const { jurisdiction, sankey } = getJurisdictionData(jurisdictionSlug, year);

  return <SpendingFullScreen jurisdiction={jurisdiction} sankey={sankey} />;
}
