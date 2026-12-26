"use client";

import { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useLingui, Trans } from "@lingui/react/macro";

import { CombinedSpendingChart } from "@/components/CombinedSpendingChart";
import { JurisdictionComparisonChart } from "@/components/JurisdictionComparisonChart";
import { H1, H2, PageContent, Section } from "@/components/Layout";
import { StatCard } from "@/components/StatCard";
import { isTerritorySlug } from "@/lib/budgets/schema";
import { formatShare } from "@/lib/format";
import { calculatePersonalTaxBreakdown } from "@/lib/personalTaxBreakdown";
import {
  calculateDetailedTax,
  type CreditLine,
  type TaxReductionLine,
  type DetailedTaxCalculation,
  CODE_TO_PROVINCE,
  getBracketTaxBreakdown,
  getDefaultYear,
  getSupportedYears,
  getTaxConfig,
  PROVINCE_NAMES,
  provinceName as localProvinceName,
  PROVINCE_TO_CODE,
  type ScenarioLang,
  SupportedYear,
  type TaxBracket,
  TaxYearProvinceConfig,
  toScenarioLang,
} from "@/lib/tax";

function fmtCurrency(amount: number, lang: ScenarioLang): string {
  return new Intl.NumberFormat(lang === "fr" ? "fr-CA" : "en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function fmtWhole(amount: number, lang: ScenarioLang): string {
  return new Intl.NumberFormat(lang === "fr" ? "fr-CA" : "en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

function fmtPercent(rate: number, lang: ScenarioLang): string {
  const pct = rate * 100;
  const digits = pct % 1 === 0 ? 0 : 2;
  const formatted = new Intl.NumberFormat(lang === "fr" ? "fr-CA" : "en-CA", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(pct);
  return lang === "fr" ? `${formatted}\u00a0%` : `${formatted}%`;
}

const TAX_NAME_FR: Record<string, string> = {
  "Federal Income Tax": "Impôt fédéral sur le revenu",
  "Ontario Surtax": "Surtaxe de l'Ontario",
  "Ontario Health Premium": "Contribution-santé de l'Ontario",
  "Quebec Abatement": "Abattement du Québec",
  "Canada Pension Plan": "Régime de pensions du Canada",
  "CPP Second Additional": "Deuxième cotisation supplémentaire au RPC",
  "Québec Pension Plan": "Régime de rentes du Québec",
  "QPP Second Additional": "Deuxième cotisation supplémentaire au RRQ",
  "Employment Insurance": "Assurance-emploi",
  "Employment Insurance (Quebec)": "Assurance-emploi (Québec)",
  "Québec Parental Insurance Plan": "Régime québécois d'assurance parentale",
  CPP: "RPC",
  CPP2: "RPC2",
  QPP: "RRQ",
  QPP2: "RRQ2",
  EI: "AE",
  QPIP: "RQAP",
};

function localizeTaxName(
  name: string,
  lang: ScenarioLang,
  provinceSlug?: string,
): string {
  if (lang !== "fr") return name;
  if (TAX_NAME_FR[name]) return TAX_NAME_FR[name];
  if (provinceSlug && name.endsWith(" Income Tax")) {
    return `Impôt sur le revenu — ${localProvinceName(provinceSlug, "fr")}`;
  }
  return name;
}

interface TaxCalculatorFormProps {
  income: number;
  setIncome: (income: number) => void;
  province: string;
  setProvince: (province: string) => void;
  year: SupportedYear;
  setYear: (year: SupportedYear) => void;
  lang: ScenarioLang;
}

function TaxCalculatorForm({
  income,
  setIncome,
  province,
  setProvince,
  year,
  setYear,
  lang,
}: TaxCalculatorFormProps) {
  const { t } = useLingui();
  const isFr = lang === "fr";
  const supportedYears = getSupportedYears();
  const provinceOptions = useMemo(
    () =>
      Object.keys(PROVINCE_NAMES)
        .map((slug): [string, string] => [slug, localProvinceName(slug, lang)])
        .sort((a, b) => a[1].localeCompare(b[1], isFr ? "fr-CA" : "en-CA")),
    [lang, isFr],
  );

  return (
    <div className="bg-card p-6 rounded-lg shadow-sm border">
      <H2>{t`Calculate Your Tax Contribution`}</H2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
        <div>
          <label
            htmlFor="income"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            {t`Annual Income (CAD)`}
          </label>
          <input
            type="text"
            id="income"
            value={
              income ? income.toLocaleString(isFr ? "fr-CA" : "en-CA") : ""
            }
            onChange={(e) => {
              const value = e.target.value.replace(/[\s,\u00a0\u202f]/g, "");
              const numericValue = Number(value);
              if (!isNaN(numericValue) || value === "") {
                setIncome(numericValue);
              }
            }}
            placeholder={isFr ? "100\u00a0000" : "100,000"}
            className="w-full bg-transparent px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div>
          <label
            htmlFor="province"
            className="block text-sm font-medium text-muted-foreground mb-2"
          >
            {t`Province/Territory`}
          </label>
          <select
            id="province"
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            className="w-full px-3 py-2 border border-border bg-transparent rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {provinceOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="year"
            className="block text-sm font-medium text-muted-foreground mb-2"
          >
            {t`Tax Year`}
          </label>
          <select
            id="year"
            value={year}
            onChange={(e) => setYear(e.target.value as SupportedYear)}
            className="w-full px-3 py-2 border border-border bg-transparent rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {supportedYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

interface TaxSummaryProps {
  taxCalculation: DetailedTaxCalculation;
  province: string;
  lang: ScenarioLang;
}

function TaxSummary({ taxCalculation, province, lang }: TaxSummaryProps) {
  const isFr = lang === "fr";
  const isTerritory = isTerritorySlug(province);

  const regionalTitle = isTerritory
    ? isFr
      ? "Impôt territorial"
      : "Territorial Tax"
    : province === "quebec"
      ? isFr
        ? "Impôt et cotisations (Québec)"
        : "Quebec Tax & Payroll"
      : province === "ontario"
        ? isFr
          ? "Impôt provincial et contribution-santé"
          : "Provincial Tax & Premium"
        : isFr
          ? "Impôt provincial"
          : "Provincial Tax";

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        title={isFr ? "Impôt et cotisations fédéraux" : "Federal Tax & Payroll"}
        value={fmtCurrency(taxCalculation.federalTax, lang)}
        subtitle={null}
      />
      <StatCard
        title={regionalTitle}
        value={fmtCurrency(taxCalculation.provincialTax, lang)}
        subtitle={null}
      />
      <StatCard
        title={
          isFr
            ? "Total des impôts et cotisations"
            : "Total Tax & Payroll Contributions"
        }
        value={fmtCurrency(taxCalculation.totalTax, lang)}
        subtitle={null}
      />
      <StatCard
        title={isFr ? "Taux effectif" : "Effective Rate"}
        value={formatShare(taxCalculation.effectiveTaxRate, lang)}
        subtitle={null}
      />
    </div>
  );
}

function useTaxLabels(lang: ScenarioLang) {
  const { t } = useLingui();
  const isFr = lang === "fr";
  const credits: Record<CreditLine["id"], string> = {
    basicPersonalAmount: t`Basic personal amount credit`,
    payrollContributions: t`CPP/QPP and EI contributions credit`,
    employmentAmount: t`Canada employment amount credit`,
  };
  const lowIncome = t`Low-income tax reduction`;
  const reductions: Record<string, string> = {
    "bc-tax-reduction": t`BC tax reduction credit`,
    "ontario-tax-reduction": t`Ontario Tax Reduction`,
    "ontario-lift": t`Low-income Individuals and Families Tax (LIFT) credit`,
    "nb-low-income": lowIncome,
    "ns-low-income": lowIncome,
    "pe-low-income": lowIncome,
    "nl-low-income": lowIncome,
  };
  return {
    credit: (credit: CreditLine) => credits[credit.id] ?? credit.name,
    reduction: (reduction: TaxReductionLine) =>
      reductions[reduction.id] ?? (isFr ? lowIncome : reduction.name),
    workersDeduction: t`Deduction for workers`,
  };
}

function IncomeTaxBracketsSection({
  title,
  brackets,
  taxableIncome,
  credits,
  tax,
  lang,
}: {
  title: string;
  brackets: TaxBracket[];
  taxableIncome: number;
  credits: CreditLine[];
  tax: number;
  lang: ScenarioLang;
}) {
  const isFr = lang === "fr";
  const labels = useTaxLabels(lang);
  const breakdown = getBracketTaxBreakdown(taxableIncome, brackets);
  const creditRate = brackets[0]?.rate ?? 0;

  return (
    <div>
      <h4 className="font-semibold text-base mb-3">{title}</h4>
      <table className="w-full text-left">
        <thead>
          <tr>
            <th className="pb-2 font-medium text-sm text-muted-foreground">
              <Trans>Tax bracket</Trans>
            </th>
            <th className="pb-2 font-medium text-sm text-muted-foreground text-right w-20">
              <Trans>Rate</Trans>
            </th>
            <th className="pb-2 font-medium text-sm text-muted-foreground text-right w-24">
              <Trans>Tax</Trans>
            </th>
          </tr>
        </thead>
        <tbody className="text-card-foreground/80 text-sm">
          {breakdown.map((item, index) => (
            <tr
              key={index}
              className={item.taxAmount === 0 ? "opacity-40" : ""}
            >
              <td className="py-1">
                {item.bracket.max === null
                  ? isFr
                    ? `Plus de ${fmtWhole(item.bracket.min, lang)}`
                    : `More than ${fmtWhole(item.bracket.min, lang)}`
                  : index === 0
                    ? isFr
                      ? `Premiers ${fmtWhole(item.bracket.max, lang)}`
                      : `First ${fmtWhole(item.bracket.max, lang)}`
                    : `${fmtWhole(item.bracket.min, lang)} – ${fmtWhole(item.bracket.max, lang)}`}
              </td>
              <td className="py-1 text-right">
                {fmtPercent(item.bracket.rate, lang)}
              </td>
              <td className="py-1 text-right font-medium">
                {fmtWhole(item.taxAmount, lang)}
              </td>
            </tr>
          ))}
          {credits.map((credit, index) => (
            <tr
              key={credit.id}
              className={index === 0 ? "border-t border-border" : ""}
            >
              <td className="py-1 text-muted-foreground text-xs" colSpan={2}>
                {labels.credit(credit)} ({fmtWhole(credit.amount, lang)} ×{" "}
                {fmtPercent(creditRate, lang)})
              </td>
              <td className="py-1 text-right font-medium text-red-600">
                -{fmtWhole(credit.value, lang)}
              </td>
            </tr>
          ))}
          <tr className="font-semibold">
            <td className="py-1" colSpan={2}>
              <Trans>Total</Trans>
            </td>
            <td className="py-1 text-right">{fmtWhole(tax, lang)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

interface DeductionItem {
  label: string;
  sublabel?: string;
  amount: number;
}

interface TaxableIncomeBreakdown {
  grossIncome: number;
  taxableIncome: number;
  deductionTotal: number;
  deductionItems: DeductionItem[];
}

function getTaxableIncomeBreakdown(
  calculation: DetailedTaxCalculation,
  config: TaxYearProvinceConfig,
  lang: ScenarioLang,
): TaxableIncomeBreakdown {
  const isFr = lang === "fr";
  const pensionConfig =
    config.provincial.pensionPlanOverride ?? config.federal.cpp;
  const pensionAdditionalConfig =
    config.provincial.pensionPlanAdditionalOverride ?? config.federal.cpp2;
  const enhancedPortion = calculation.cppQppEnhancedPortion;
  const pensionAdditionalAmount = calculation.cpp2Contribution;
  const pensionShort = localizeTaxName(pensionConfig.shortName, lang);
  const pensionAddShort = localizeTaxName(
    pensionAdditionalConfig.shortName,
    lang,
  );

  const deductionItems: DeductionItem[] = [];
  if (enhancedPortion > 0 && pensionConfig.baseRate !== undefined) {
    deductionItems.push({
      label: isFr
        ? `Première cotisation supplémentaire au ${pensionShort} (ligne 22215)`
        : `${pensionShort} first additional portion (line 22215)`,
      sublabel: isFr
        ? `${fmtPercent(pensionConfig.rate - pensionConfig.baseRate, lang)} des gains ouvrant droit à pension`
        : `${fmtPercent(pensionConfig.rate - pensionConfig.baseRate, lang)} of pensionable earnings`,
      amount: enhancedPortion,
    });
  }
  if (pensionAdditionalAmount > 0) {
    deductionItems.push({
      label: isFr
        ? `${pensionAddShort} (ligne 22215, entièrement déductible)`
        : `${pensionAddShort} (line 22215, fully deductible)`,
      amount: pensionAdditionalAmount,
    });
  }

  return {
    grossIncome: calculation.grossIncome,
    taxableIncome: calculation.taxableIncome,
    deductionTotal: calculation.cppQppEnhancedDeduction,
    deductionItems,
  };
}

function TaxableIncomeSection({
  breakdown,
  lang,
}: {
  breakdown: TaxableIncomeBreakdown;
  lang: ScenarioLang;
}) {
  const isFr = lang === "fr";
  const {
    grossIncome: income,
    taxableIncome,
    deductionItems,
    deductionTotal,
  } = breakdown;
  const hasDeduction = deductionTotal > 0;

  return (
    <div className="mb-6">
      <div className="flex justify-between items-baseline">
        <h4 className="font-semibold text-base">
          <Trans>Total Taxable Income</Trans>
        </h4>
        <span className="font-semibold text-base">
          {fmtWhole(taxableIncome, lang)}
        </span>
      </div>
      {hasDeduction && (
        <details className="mt-2 group">
          <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground select-none">
            {isFr
              ? `${fmtWhole(income, lang)} de revenu brut moins ${fmtWhole(deductionTotal, lang)} de déduction supplémentaire du RPC/RRQ (ligne 22215)`
              : `${fmtWhole(income, lang)} gross income less ${fmtWhole(deductionTotal, lang)} CPP/QPP additional deduction (line 22215)`}
          </summary>
          <table className="w-full text-left text-sm mt-2">
            <tbody>
              <tr>
                <td className="py-1 text-muted-foreground">
                  <Trans>Gross employment income</Trans>
                </td>
                <td className="py-1 text-right font-medium w-28">
                  {fmtWhole(income, lang)}
                </td>
              </tr>
              {deductionItems.map((item, index) => (
                <tr key={index}>
                  <td className="py-1 text-muted-foreground">
                    <div>{item.label}</div>
                    {item.sublabel && (
                      <div className="text-xs text-muted-foreground/70">
                        {item.sublabel}
                      </div>
                    )}
                  </td>
                  <td className="py-1 text-right font-medium align-top w-28 text-red-600">
                    -{fmtWhole(item.amount, lang)}
                  </td>
                </tr>
              ))}
              <tr className="font-semibold border-t border-border">
                <td className="py-1">
                  <Trans>Taxable income</Trans>
                </td>
                <td className="py-1 text-right w-28">
                  {fmtWhole(taxableIncome, lang)}
                </td>
              </tr>
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}

interface FederalTaxCardProps {
  config: TaxYearProvinceConfig["federal"];
  provincialConfig: TaxYearProvinceConfig["provincial"];
  taxableBreakdown: TaxableIncomeBreakdown;
  calculation: DetailedTaxCalculation;
  lang: ScenarioLang;
}

function FederalTaxCard({
  config,
  provincialConfig,
  taxableBreakdown,
  calculation,
  lang,
}: FederalTaxCardProps) {
  const isFr = lang === "fr";
  const eiConfig = provincialConfig.eiOverride ?? config.ei;
  const hasProvincialPension = !!provincialConfig.pensionPlanOverride;
  const cppAmount = hasProvincialPension ? 0 : calculation.cppContribution;
  const cpp2Amount = hasProvincialPension ? 0 : calculation.cpp2Contribution;
  const eiAmount = calculation.eiContribution;
  const payrollTotal = cppAmount + cpp2Amount + eiAmount;

  const { taxableIncome } = taxableBreakdown;
  const incomeTaxAmount = calculation.federalIncomeTax;

  const federalAbatementConfig = provincialConfig.federalAbatement;
  const federalAbatementAmount = calculation.federalAbatement;

  const totalFederalTax = calculation.federalTax;

  return (
    <div className="bg-card rounded-lg shadow-sm border p-6 flex flex-col">
      <div className="flex-grow">
        <h3 className="font-bold text-lg mb-4">
          {isFr ? "Impôt et cotisations fédéraux" : "Federal Tax & Payroll"}
        </h3>

        <TaxableIncomeSection breakdown={taxableBreakdown} lang={lang} />

        <IncomeTaxBracketsSection
          title={localizeTaxName(config.incomeTax.name, lang)}
          brackets={config.incomeTax.brackets}
          taxableIncome={taxableIncome}
          credits={calculation.federalCredits}
          tax={incomeTaxAmount}
          lang={lang}
        />

        {federalAbatementConfig && federalAbatementAmount > 0 && (
          <div className="mt-6 pt-4 border-t border-border">
            <h4 className="font-semibold text-base mb-2">
              {localizeTaxName(federalAbatementConfig.name, lang)}
            </h4>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">
                {isFr
                  ? `${fmtPercent(federalAbatementConfig.rate, lang)} de l'impôt fédéral sur le revenu`
                  : `${fmtPercent(federalAbatementConfig.rate, lang)} of federal income tax`}
              </span>
              <span className="font-medium text-red-600">
                -{fmtWhole(federalAbatementAmount, lang)}
              </span>
            </div>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-border">
          <h4 className="font-semibold text-base mb-3">
            <Trans>Payroll Contributions</Trans>
          </h4>
          <table className="w-full text-left text-sm">
            <tbody>
              {!hasProvincialPension && (
                <>
                  <tr>
                    <td className="py-1 text-muted-foreground">
                      <div>{localizeTaxName(config.cpp.shortName, lang)}</div>
                      <div className="text-xs text-muted-foreground/70">
                        {fmtWhole(config.cpp.exemption, lang)} –{" "}
                        {fmtWhole(config.cpp.maxEarnings, lang)}
                      </div>
                    </td>
                    <td className="py-1 text-right align-top w-20">
                      {fmtPercent(config.cpp.rate, lang)}
                    </td>
                    <td className="py-1 text-right font-medium align-top w-24">
                      {fmtWhole(cppAmount, lang)}
                    </td>
                  </tr>
                  <tr className={cpp2Amount === 0 ? "opacity-40" : ""}>
                    <td className="py-1 text-muted-foreground">
                      <div>{localizeTaxName(config.cpp2.shortName, lang)}</div>
                      <div className="text-xs text-muted-foreground/70">
                        {fmtWhole(config.cpp2.ympe, lang)} –{" "}
                        {fmtWhole(config.cpp2.yampe, lang)}
                      </div>
                    </td>
                    <td className="py-1 text-right align-top w-20">
                      {fmtPercent(config.cpp2.rate, lang)}
                    </td>
                    <td className="py-1 text-right font-medium align-top w-24">
                      {fmtWhole(cpp2Amount, lang)}
                    </td>
                  </tr>
                </>
              )}
              <tr>
                <td className="py-1 text-muted-foreground">
                  <div>{localizeTaxName(eiConfig.shortName, lang)}</div>
                  <div className="text-xs text-muted-foreground/70">
                    {isFr
                      ? `Premiers ${fmtWhole(eiConfig.maxEarnings, lang)}`
                      : `First ${fmtWhole(eiConfig.maxEarnings, lang)}`}
                  </div>
                </td>
                <td className="py-1 text-right align-top w-20">
                  {fmtPercent(eiConfig.rate, lang)}
                </td>
                <td className="py-1 text-right font-medium align-top w-24">
                  {fmtWhole(eiAmount, lang)}
                </td>
              </tr>
              <tr className="font-semibold border-t border-border">
                <td className="py-1" colSpan={2}>
                  <Trans>Total</Trans>
                </td>
                <td className="py-1 text-right w-24">
                  {fmtWhole(payrollTotal, lang)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6 pt-4 border-t-2 border-border">
        <div className="flex justify-between items-center text-lg font-bold">
          <span>{isFr ? "Total fédéral" : "Total Federal Tax & Payroll"}</span>
          <span>{fmtWhole(totalFederalTax, lang)}</span>
        </div>
      </div>
    </div>
  );
}

interface ProvincialTaxCardProps {
  provinceSlug: string;
  provinceName: string;
  config: TaxYearProvinceConfig["provincial"];
  taxableBreakdown: TaxableIncomeBreakdown;
  calculation: DetailedTaxCalculation;
  lang: ScenarioLang;
}

function ProvincialTaxCard({
  provinceSlug,
  provinceName,
  config,
  taxableBreakdown,
  calculation,
  lang,
}: ProvincialTaxCardProps) {
  const isFr = lang === "fr";
  const labels = useTaxLabels(lang);
  const healthPremiumAmount = calculation.healthPremium;
  const parentalInsuranceAmount = calculation.parentalInsuranceContribution;
  const provincialPensionAmount = config.pensionPlanOverride
    ? calculation.cppContribution
    : 0;
  const provincialPensionAdditionalAmount = config.pensionPlanAdditionalOverride
    ? calculation.cpp2Contribution
    : 0;

  const taxableIncome = calculation.provincialTaxableIncome;
  const employmentDeduction = calculation.provincialEmploymentDeduction;
  const provincialTax = calculation.provincialIncomeTax;
  const surtaxAmount = calculation.surtax;
  const taxReductions = calculation.provincialTaxReductions;

  const totalProvincialTax = calculation.provincialTax;

  return (
    <div className="bg-card rounded-lg shadow-sm border p-6 flex flex-col">
      <div className="flex-grow">
        <h3 className="font-bold text-lg mb-4">
          {isFr ? `Impôts — ${provinceName}` : `${provinceName} Taxes`}
        </h3>

        <TaxableIncomeSection breakdown={taxableBreakdown} lang={lang} />

        {employmentDeduction > 0 && config.employmentDeduction && (
          <div className="-mt-4 mb-6 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {labels.workersDeduction}
              </span>
              <span className="font-medium text-red-600">
                -{fmtWhole(employmentDeduction, lang)}
              </span>
            </div>
            <div className="flex justify-between font-semibold">
              <span>
                {isFr
                  ? `Revenu imposable (${provinceName})`
                  : `${provinceName} taxable income`}
              </span>
              <span>{fmtWhole(taxableIncome, lang)}</span>
            </div>
          </div>
        )}

        <IncomeTaxBracketsSection
          title={localizeTaxName(config.incomeTax.name, lang, provinceSlug)}
          brackets={config.incomeTax.brackets}
          taxableIncome={taxableIncome}
          credits={calculation.provincialCredits}
          tax={provincialTax}
          lang={lang}
        />

        {config.surtax && (
          <div className="mt-6 pt-4 border-t border-border">
            <h4 className="font-semibold text-base mb-2">
              {localizeTaxName(config.surtax.name, lang)}
            </h4>
            <p className="text-xs text-muted-foreground mb-2">
              {isFr
                ? `Appliquée à l'impôt provincial de ${fmtWhole(provincialTax, lang)}`
                : `Applied to provincial tax of ${fmtWhole(provincialTax, lang)}`}
            </p>
            <table className="w-full text-left text-sm">
              <tbody>
                {calculation.surtaxTiers.map((tier) => (
                  <tr
                    key={tier.threshold}
                    className={tier.amount === 0 ? "opacity-40" : ""}
                  >
                    <td className="py-1 text-muted-foreground">
                      {isFr
                        ? `Au-delà de ${fmtWhole(tier.threshold, lang)}`
                        : `Above ${fmtWhole(tier.threshold, lang)}`}
                    </td>
                    <td className="py-1 text-right w-20">
                      {fmtPercent(tier.rate, lang)}
                    </td>
                    <td className="py-1 text-right font-medium w-24">
                      {fmtWhole(tier.amount, lang)}
                    </td>
                  </tr>
                ))}
                <tr className="font-semibold border-t border-border">
                  <td className="py-1" colSpan={2}>
                    <Trans>Total</Trans>
                  </td>
                  <td className="py-1 text-right w-24">
                    {fmtWhole(surtaxAmount, lang)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {taxReductions.length > 0 && (
          <div className="mt-6 pt-4 border-t border-border">
            <h4 className="font-semibold text-base mb-2">
              <Trans>Low-income tax reductions</Trans>
            </h4>
            <table className="w-full text-left text-sm">
              <tbody>
                {taxReductions.map((reduction) => (
                  <tr key={reduction.id}>
                    <td className="py-1 text-muted-foreground">
                      {labels.reduction(reduction)}
                    </td>
                    <td className="py-1 text-right font-medium text-red-600 w-24">
                      -{fmtWhole(reduction.amount, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {config.healthPremium && (
          <div className="mt-6 pt-4 border-t border-border">
            <h4 className="font-semibold text-base mb-2">
              {localizeTaxName(config.healthPremium.name, lang)}
            </h4>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">
                {isFr
                  ? `Selon un revenu imposable de ${fmtWhole(taxableIncome, lang)}`
                  : `Based on taxable income of ${fmtWhole(taxableIncome, lang)}`}
              </span>
              <span className="font-medium">
                {fmtWhole(healthPremiumAmount, lang)}
              </span>
            </div>
          </div>
        )}

        {config.pensionPlanOverride && (
          <div className="mt-6 pt-4 border-t border-border">
            <h4 className="font-semibold text-base mb-3">
              {localizeTaxName(config.pensionPlanOverride.name, lang)}
            </h4>
            <table className="w-full text-left text-sm">
              <tbody>
                <tr>
                  <td className="py-1 text-muted-foreground">
                    <div>
                      {localizeTaxName(
                        config.pensionPlanOverride.shortName,
                        lang,
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground/70">
                      {fmtWhole(config.pensionPlanOverride.exemption, lang)} –{" "}
                      {fmtWhole(config.pensionPlanOverride.maxEarnings, lang)}
                    </div>
                  </td>
                  <td className="py-1 text-right align-top w-20">
                    {fmtPercent(config.pensionPlanOverride.rate, lang)}
                  </td>
                  <td className="py-1 text-right font-medium align-top w-24">
                    {fmtWhole(provincialPensionAmount, lang)}
                  </td>
                </tr>
                {config.pensionPlanAdditionalOverride && (
                  <tr
                    className={
                      provincialPensionAdditionalAmount === 0
                        ? "opacity-40"
                        : ""
                    }
                  >
                    <td className="py-1 text-muted-foreground">
                      <div>
                        {localizeTaxName(
                          config.pensionPlanAdditionalOverride.shortName,
                          lang,
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground/70">
                        {fmtWhole(
                          config.pensionPlanAdditionalOverride.ympe,
                          lang,
                        )}{" "}
                        –{" "}
                        {fmtWhole(
                          config.pensionPlanAdditionalOverride.yampe,
                          lang,
                        )}
                      </div>
                    </td>
                    <td className="py-1 text-right align-top w-20">
                      {fmtPercent(
                        config.pensionPlanAdditionalOverride.rate,
                        lang,
                      )}
                    </td>
                    <td className="py-1 text-right font-medium align-top w-24">
                      {fmtWhole(provincialPensionAdditionalAmount, lang)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {config.parentalInsurance && (
          <div className="mt-6 pt-4 border-t border-border">
            <h4 className="font-semibold text-base mb-3">
              {localizeTaxName(config.parentalInsurance.name, lang)}
            </h4>
            <table className="w-full text-left text-sm">
              <tbody>
                <tr>
                  <td className="py-1 text-muted-foreground">
                    <div>
                      {localizeTaxName(
                        config.parentalInsurance.shortName,
                        lang,
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground/70">
                      {isFr
                        ? `Premiers ${fmtWhole(config.parentalInsurance.maxEarnings, lang)}`
                        : `First ${fmtWhole(config.parentalInsurance.maxEarnings, lang)}`}
                    </div>
                  </td>
                  <td className="py-1 text-right align-top w-20">
                    {fmtPercent(config.parentalInsurance.rate, lang)}
                  </td>
                  <td className="py-1 text-right font-medium align-top w-24">
                    {fmtWhole(parentalInsuranceAmount, lang)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-6 pt-4 border-t-2 border-border">
        <div className="flex justify-between items-center text-lg font-bold">
          <span>
            {isFr ? `Total — ${provinceName}` : `Total ${provinceName} Tax`}
          </span>
          <span>{fmtWhole(totalProvincialTax, lang)}</span>
        </div>
      </div>
    </div>
  );
}

interface TaxDetailsProps {
  config: TaxYearProvinceConfig;
  calculation: DetailedTaxCalculation;
  lang: ScenarioLang;
}

function TaxDetails({ config, calculation, lang }: TaxDetailsProps) {
  const isFr = lang === "fr";
  const displayProvinceName = localProvinceName(config.province, lang);
  const taxableBreakdown = getTaxableIncomeBreakdown(calculation, config, lang);

  return (
    <div id="tax-details" className="mt-12 scroll-mt-8">
      <h2 className="text-2xl font-bold text-center mb-6">
        {isFr
          ? `Détail des impôts et cotisations — ${displayProvinceName} (${config.year})`
          : `Tax & Payroll Breakdown for ${displayProvinceName} (${config.year})`}
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <FederalTaxCard
          config={config.federal}
          provincialConfig={config.provincial}
          taxableBreakdown={taxableBreakdown}
          calculation={calculation}
          lang={lang}
        />
        <ProvincialTaxCard
          provinceSlug={config.province}
          provinceName={displayProvinceName}
          config={config.provincial}
          taxableBreakdown={taxableBreakdown}
          calculation={calculation}
          lang={lang}
        />
      </div>
    </div>
  );
}

const DEFAULT_INCOME = 100000;
const DEFAULT_PROVINCE = "ontario";
const DEFAULT_YEAR: SupportedYear = getDefaultYear();

function TaxCalculatorContent() {
  const { t, i18n } = useLingui();
  const lang = toScenarioLang(i18n.locale);
  const isFr = lang === "fr";
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialIncome = (() => {
    const incomeParam = searchParams.get("income");
    if (incomeParam) {
      const parsed = Number(incomeParam);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    return DEFAULT_INCOME;
  })();

  const initialProvince = (() => {
    const provinceParam = searchParams.get("province")?.toUpperCase();
    if (provinceParam && CODE_TO_PROVINCE[provinceParam]) {
      return CODE_TO_PROVINCE[provinceParam];
    }
    return DEFAULT_PROVINCE;
  })();

  const initialYear = (() => {
    const yearParam = searchParams.get("year");
    const supportedYears = getSupportedYears();
    if (yearParam && supportedYears.includes(yearParam as SupportedYear)) {
      return yearParam as SupportedYear;
    }
    return DEFAULT_YEAR;
  })();

  const [income, setIncome] = useState<number>(initialIncome);
  const [province, setProvince] = useState<string>(initialProvince);
  const [year, setYear] = useState<SupportedYear>(initialYear);

  useEffect(() => {
    const params = new URLSearchParams();
    params.set("province", PROVINCE_TO_CODE[province] || "ON");
    params.set("income", income.toString());
    params.set("year", year);

    const newUrl = `${window.location.pathname}?${params.toString()}`;
    router.replace(newUrl, { scroll: false });
  }, [income, province, year, router]);

  const taxConfig = useMemo(() => {
    return getTaxConfig(year, province);
  }, [year, province]);

  const detailedCalculation = useMemo(() => {
    if (income <= 0) return null;
    return calculateDetailedTax(income, province, year);
  }, [income, province, year]);

  const breakdown = useMemo(() => {
    if (!detailedCalculation) return null;
    return calculatePersonalTaxBreakdown(detailedCalculation, province, year);
  }, [detailedCalculation, province, year]);

  const displayProvinceName = localProvinceName(province, lang);

  return (
    <PageContent>
      <Section>
        <div className="text-center mb-8">
          <H1>{t`Where Your Tax Dollars Go`}</H1>
          <p className="text-lg text-foreground/60 mt-4 max-w-3xl mx-auto">
            {t`Enter your income to see what your taxes pay for.`}
          </p>
        </div>

        <TaxCalculatorForm
          income={income}
          setIncome={setIncome}
          province={province}
          setProvince={setProvince}
          year={year}
          setYear={setYear}
          lang={lang}
        />

        {detailedCalculation && (
          <>
            <div className="mt-8">
              <TaxSummary
                taxCalculation={detailedCalculation}
                province={province}
                lang={lang}
              />
            </div>

            {breakdown ? (
              <div className="mt-10">
                <CombinedSpendingChart
                  data={breakdown.combinedChartData}
                  title={t`Where Your Tax Dollars Go`}
                  totalAmount={breakdown.taxCalculation.totalTax}
                />
                <p className="mt-3 text-xs text-foreground/60 leading-relaxed">
                  {isFr
                    ? `Basé sur un revenu d'emploi et les paliers fédéraux et provinciaux de ${year} (hors REER, CELIAPP, revenus de placement et gains en capital). La répartition des dépenses reflète les budgets de 2023-2024; les postes de moins de 20\u00a0$ sont regroupés sous «\u00a0Autres\u00a0».`
                    : `Based on employment income using ${year} federal and provincial tax brackets (excluding RRSP/FHSA deductions, investment income, and capital gains). Program allocations reflect FY 2023-24 government spending; categories under $20 are grouped into "Other".`}
                </p>
              </div>
            ) : (
              <p className="mt-6 text-sm text-foreground/70 bg-card border border-border rounded-lg px-4 py-3">
                {isFr
                  ? `La répartition des dépenses par programme est actuellement disponible pour l'Ontario et l'Alberta; le détail des impôts et la comparaison canadienne pour ${displayProvinceName} figurent ci-dessous.`
                  : `Program-level spending breakdown is currently available for Ontario and Alberta; detailed tax breakdown and cross-Canada comparison for ${displayProvinceName} appear below.`}
              </p>
            )}
          </>
        )}
      </Section>

      {taxConfig && detailedCalculation && (
        <TaxDetails
          config={taxConfig}
          calculation={detailedCalculation}
          lang={lang}
        />
      )}

      {detailedCalculation && (
        <Section>
          <JurisdictionComparisonChart
            income={income}
            year={year}
            selectedProvince={province}
          />
        </Section>
      )}
    </PageContent>
  );
}

export default function TaxCalculatorPage() {
  return (
    <Suspense fallback={null}>
      <TaxCalculatorContent />
    </Suspense>
  );
}
