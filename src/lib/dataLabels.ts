import { useLingui } from "@lingui/react/macro";
import { FR_DATA_LABELS } from "./dataLabelsFr";

/**
 * Translates jurisdiction, ministry, and revenue names that come from English
 * budget data. Safe to call in both Server and Client Components.
 */
export function translateDataLabel(name: string, lang: string): string {
  if (lang === "fr") {
    return FR_DATA_LABELS[name] ?? name;
  }
  return name;
}

/**
 * Translates names that come from budget data. Names without an entry stay as
 * the source publishes them.
 */
export function useDataLabels(): (name: string) => string {
  const { t, i18n } = useLingui();

  const labels: Record<string, string> = {
    "Government of Canada": t`Government of Canada`,
    "British Columbia": t`British Columbia`,
    "Nova Scotia": t`Nova Scotia`,
    Quebec: t`Quebec`,
    Montreal: t`Montreal`,

    "Transfers to Persons (OAS, EI, CCB)": t`Transfers to Persons (OAS, EI, CCB)`,
    "Transfers to Provinces & Territories (CHT, CST, Equalization)": t`Transfers to Provinces & Territories (CHT, CST, Equalization)`,
    "Public Debt Charges": t`Public Debt Charges`,
    "Economy, Innovation, Infrastructure & Transport": t`Economy, Innovation, Infrastructure & Transport`,
    "Indigenous Services & Reconciliation": t`Indigenous Services & Reconciliation`,
    "National Defence & Veterans": t`National Defence & Veterans`,
    "Health, Public Safety & Justice": t`Health, Public Safety & Justice`,
    "General Government, CRA & Other Programs": t`General Government, CRA & Other Programs`,
    "International Affairs": t`International Affairs`,

    "Individual Income Taxes": t`Individual Income Taxes`,
    "Corporate Income Taxes": t`Corporate Income Taxes`,
    "Goods and Services Tax (GST)": t`Goods and Services Tax (GST)`,
    "Other Non-tax Revenue": t`Other Non-tax Revenue`,
    "Employment Insurance Premiums": t`Employment Insurance Premiums`,
    "Other Taxes, Excise & Customs Duties": t`Other Taxes, Excise & Customs Duties`,
    "Non-resident Income Taxes": t`Non-resident Income Taxes`,
    "Carbon Taxes": t`Carbon Taxes`,
  };

  return (name) => labels[name] ?? translateDataLabel(name, i18n.locale);
}
