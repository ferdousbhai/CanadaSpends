import { useLingui } from "@lingui/react/macro";

/**
 * Translates names that come from budget data. Names without an entry, such as
 * provincial ministries, stay as the source publishes them.
 */
export function useDataLabels(): (name: string) => string {
  const { t } = useLingui();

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

  return (name) => labels[name] ?? name;
}
