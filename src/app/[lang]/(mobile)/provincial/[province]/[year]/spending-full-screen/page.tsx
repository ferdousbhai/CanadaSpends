import { SpendingFullScreen } from "@/components/SpendingFullScreen";
import {
  getAvailableYearsForJurisdiction,
  getJurisdictionData,
  getProvincialSlugs,
} from "@/lib/jurisdictions";
import { locales } from "@/lib/constants";

export const dynamicParams = false;

export async function generateStaticParams() {
  const provinces = getProvincialSlugs();

  return locales.flatMap((lang) =>
    provinces.flatMap((province) => {
      const years = getAvailableYearsForJurisdiction(province);
      return years.map((year) => ({
        lang,
        province,
        year,
      }));
    }),
  );
}

export default async function FullPageSpending({
  params,
}: {
  params: Promise<{ province: string; year: string; lang: string }>;
}) {
  const { province, year } = await params;
  const { jurisdiction, sankey } = getJurisdictionData(province, year);

  return <SpendingFullScreen jurisdiction={jurisdiction} sankey={sankey} />;
}
