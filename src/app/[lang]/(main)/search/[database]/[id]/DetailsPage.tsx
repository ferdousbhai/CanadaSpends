import { ReactNode } from "react";
import { Trans } from "@lingui/react/macro";
import { Badge } from "@/components/badge";
import { formatSignedCurrency } from "@/components/search/insights";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import BackButton from "./BackButton";

interface DetailsPageProps {
  type: string;
  program: string;
  award_amount: number;
  source_url: string;
  fiscal_year: string;
  title: string;
  recipient: string;
  summary: string;
  children: ReactNode;
  keywords?: string[];
  reference_number?: string;
  database?: string;
  vendor_name?: string;
  lang?: string;
}

export async function DetailsPage({
  type,
  summary,
  program,
  title,
  award_amount,
  fiscal_year,
  source_url,
  recipient,
  keywords = [],
  children = null,
  reference_number,
  database,
  vendor_name,
  lang = "en",
}: DetailsPageProps) {
  let finalSourceUrl = source_url;

  if (database === "contracts-over-10k" && reference_number && vendor_name) {
    const encodedRef = encodeURIComponent(reference_number);
    // Double-encode vendor_name because the API's `filters` parameter
    // is URL-encoded as a whole, and nested values must be pre-encoded
    // to preserve reserved characters (e.g., "|", ":").
    const encodedVendor = encodeURIComponent(encodeURIComponent(vendor_name));
    const filters = `reference_number%3A${encodedRef}%7Cvendor_name%3A${encodedVendor}`;
    finalSourceUrl = `${source_url}?filters=${filters}`;
  }

  const displayProgram = decodeHtmlEntities(program);
  const displayRecipient = decodeHtmlEntities(recipient);
  const displayTitle = decodeHtmlEntities(title);
  const displaySummary = decodeHtmlEntities(summary);
  const cleanKeywords = keywords
    .map((kw) => decodeHtmlEntities(kw).trim())
    .filter(Boolean);

  return (
    <main className="max-w-4xl mx-auto p-4">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-xl font-semibold leading-tight max-w-2xl">
          {type}: {displayProgram}
        </h1>
        <BackButton />
      </div>
      <div className="rounded-2xl border p-6 shadow-sm bg-card">
        <div className="flex justify-between items-start mb-2">
          <h2 className="text-2xl font-bold">{displayRecipient}</h2>
          <div className="text-right text-lg font-bold text-primary whitespace-nowrap tabular-nums">
            {formatSignedCurrency(Number(award_amount), lang)}
          </div>
        </div>
        <h3 className="text-xl font-bold">{displayTitle}</h3>
        <p className="text-xs text-muted-foreground mb-4 font-bold">
          <Trans>FY</Trans> {fiscal_year}
        </p>
        <div className="font-bold text-foreground">
          <Trans>Summary</Trans>
        </div>
        <div className="text-sm text-muted-foreground mb-4 whitespace-pre-wrap">
          {displaySummary || "—"}
        </div>
        <div className="grid md:grid-cols-2 grid-cols-1 gap-x-8 gap-y-2 text-sm">
          {children}
        </div>
        {cleanKeywords.length > 0 && (
          <>
            <div className="font-bold text-foreground mt-2">
              <Trans>Keywords</Trans>
            </div>
            <div>
              {cleanKeywords.map((kw: string, idx: number) => (
                <Badge className="mr-1" variant="outline" key={`${kw}-${idx}`}>
                  {kw}
                </Badge>
              ))}
            </div>
          </>
        )}
        {finalSourceUrl && (
          <div className="mt-6">
            <a
              href={finalSourceUrl}
              className="link underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Trans>View source data</Trans>
            </a>
          </div>
        )}
      </div>
    </main>
  );
}
