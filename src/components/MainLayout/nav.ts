import { useLingui } from "@lingui/react/macro";
import { useDataLabels } from "@/lib/dataLabels";
import { provinceNames } from "@/lib/provinceNames";
import { localizedPath } from "@/lib/utils";

const TERRITORY_SLUGS = new Set(["yukon", "northwest-territories", "nunavut"]);

interface MunicipalitiesOfProvince {
  province: string;
  municipalities: Array<{ slug: string; name: string }>;
}

export interface NavProps {
  pathname: string;
  provinces: string[];
  municipalitiesByProvince: MunicipalitiesOfProvince[];
}

export interface NavLinkItem {
  label: string;
  href: string;
  active: boolean;
}

export interface NavGroup {
  label: string;
  links: NavLinkItem[];
}

/** The site's links, shared by the desktop and mobile menus. */
export function useNavigation({
  pathname,
  provinces,
  municipalitiesByProvince,
}: NavProps) {
  const { t, i18n } = useLingui();
  const place = useDataLabels();

  const link = (label: string, path: string): NavLinkItem => {
    const href = localizedPath(path, i18n.locale);
    return {
      label,
      href,
      active: pathname === href || pathname.startsWith(`${href}/`),
    };
  };

  const provinceSlugs = provinces.filter((slug) => !TERRITORY_SLUGS.has(slug));
  const territorySlugs = provinces.filter((slug) => TERRITORY_SLUGS.has(slug));

  const budgets: NavGroup[] = [
    {
      label: t`Federal`,
      links: [
        link(t`Spending`, "/federal/spending"),
        link(t`Budget 2025`, "/federal/budget"),
      ],
    },
    {
      label: t`Provinces`,
      links: provinceSlugs.map((slug) =>
        link(place(provinceNames[slug] ?? slug), `/provincial/${slug}`),
      ),
    },
    ...(territorySlugs.length > 0
      ? [
          {
            label: t`Territories`,
            links: territorySlugs.map((slug) =>
              link(place(provinceNames[slug] ?? slug), `/provincial/${slug}`),
            ),
          },
        ]
      : []),
    {
      label: t`Cities`,
      links: municipalitiesByProvince
        .flatMap(({ province, municipalities }) =>
          municipalities.map((m) =>
            link(place(m.name), `/municipal/${province}/${m.slug}`),
          ),
        )
        .sort((a, b) => a.label.localeCompare(b.label)),
    },
  ];

  const firstNations = link(t`Overview`, "/first-nations");
  const remuneration = link(t`Remuneration`, "/first-nations/remuneration");

  const otherLocale = i18n.locale === "fr" ? "en" : "fr";

  return {
    budgets,
    compare: link(t`Compare`, "/compare"),
    outliers: link(t`Outliers`, "/leads"),
    search: link(t`Contracts and grants`, "/search"),
    taxes: {
      label: t`Taxes`,
      links: [
        link(t`Tax visualizer`, "/tax-visualizer"),
        link(t`Tax simulator`, "/tax/simulator"),
      ],
    },
    firstNations: {
      label: t`First Nations`,
      links: [
        {
          ...firstNations,
          active: firstNations.active && !remuneration.active,
        },
        remuneration,
      ],
    },
    about: {
      label: t`About`,
      links: [
        link(t`About Us`, "/about"),
        link(t`Contact`, "/contact"),
        link(t`Whistleblowers`, "/whistleblowers"),
      ],
    },
    language: {
      code: otherLocale,
      label: otherLocale === "fr" ? "Français" : "English",
      href: localizedPath(pathname, otherLocale),
    },
  };
}
