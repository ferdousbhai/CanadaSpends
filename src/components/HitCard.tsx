"use client";

import Link from "next/link";
import { useLingui } from "@lingui/react/macro";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import { cn, localizedPath } from "@/lib/utils";
import { SearchResult } from "../types/search";
import { formatSignedCurrency } from "./search/insights";

export function HitCard({ hit }: { hit: SearchResult }) {
  const { i18n } = useLingui();
  const lang = i18n.locale;
  const typeSlug = hit.type?.split("/")[1] ?? "unknown";
  const href = localizedPath(
    `/search/${typeSlug}/${hit.key || hit.objectID}`,
    lang,
  );
  const displayRecipient = decodeHtmlEntities(hit.vendor_name || hit.recipient);
  const displayPayer = decodeHtmlEntities(hit.payer);
  const displayProgram = decodeHtmlEntities(hit.program);
  const displayDescription = decodeHtmlEntities(hit.description).replace(
    /\\n/g,
    "\n\n",
  );
  const formattedAmount = formatSignedCurrency(hit.amount, lang);
  const isAggregated = hit.is_aggregated;

  const cardContent = (
    <Card
      className={cn(
        "w-full mb-4 transition-shadow duration-200",
        (href || hit.source_url) && "hover:shadow-md",
      )}
    >
      <CardHeader>
        <CardTitle className="flex justify-between text-lg">
          <h2>{displayRecipient}</h2>
          <b className="link tabular-nums">{formattedAmount}</b>
        </CardTitle>
        <p className="text-sm text-foreground">{displayPayer}</p>
        <p className="text-sm text-dmuted-foreground">
          {displayProgram} {hit.timestamp && <span>({hit.timestamp})</span>}
        </p>
      </CardHeader>
      <CardContent>
        <p className="whitespace-pre-wrap line-clamp-6 text-foreground">
          {displayDescription}
        </p>
      </CardContent>
    </Card>
  );

  if (isAggregated) {
    return hit.source_url ? (
      <a
        href={hit.source_url}
        target="_blank"
        rel="noopener noreferrer"
        className="block"
      >
        {cardContent}
      </a>
    ) : (
      cardContent
    );
  }
  return <Link href={href}>{cardContent}</Link>;
}
