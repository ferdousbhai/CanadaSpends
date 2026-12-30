"use client";

import { useHits } from "react-instantsearch";
import { Trans, useLingui } from "@lingui/react/macro";
import Link from "next/link";
import { SearchResult } from "../types/search";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import { localizedPath } from "@/lib/utils";
import { formatSignedCurrency } from "./search/insights";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/table";
import { Button } from "@/components/button";

// --- ResultsTable Component ---
export function ResultsTable() {
  const { items: hits } = useHits<SearchResult>();
  const { i18n } = useLingui();
  const lang = i18n.locale;

  if (hits.length === 0) {
    return null;
  }

  return (
    <div className="border border-charcoal-200 rounded-md overflow-hidden mb-8">
      <Table className="table-fixed w-full">
        <TableHeader>
          <TableRow className="bg-linen-200/60 hover:bg-linen-200/60">
            <TableHead className="w-[40%] pl-4 pr-2 sm:pl-6 text-charcoal-1000">
              <Trans>Recipient / Department</Trans>
            </TableHead>
            <TableHead className="w-[27%] hidden md:table-cell px-2 text-charcoal-1000">
              <Trans>Program</Trans>
            </TableHead>
            <TableHead className="w-[8%] hidden sm:table-cell px-2 text-charcoal-1000">
              <Trans>Fiscal Year</Trans>
            </TableHead>
            <TableHead className="w-[15%] text-right px-2 text-charcoal-1000">
              <Trans>Amount</Trans>
            </TableHead>
            <TableHead className="w-[10%] text-center px-2 pr-4 sm:pr-6 text-charcoal-1000">
              <Trans>Action</Trans>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {hits.map((hit) => {
            const typeSlug = hit.type?.split("/")[1] ?? "unknown";
            const href = localizedPath(
              `/search/${typeSlug}/${hit.key || hit.objectID}`,
              lang,
            );
            const displayRecipient = decodeHtmlEntities(
              hit.vendor_name || hit.recipient,
            );
            const displayPayer = decodeHtmlEntities(hit.payer);
            const displayProgram = decodeHtmlEntities(hit.program);
            const formattedAmount = formatSignedCurrency(hit.amount, lang);

            return (
              <TableRow key={hit.objectID} className="hover:bg-linen-50">
                <TableCell className="pl-4 pr-2 sm:pl-6">
                  <div className="max-w-md truncate">
                    <div
                      className="font-medium truncate text-charcoal-1000"
                      title={displayRecipient}
                    >
                      {displayRecipient}
                    </div>
                    <div
                      className="text-sm text-charcoal-700 truncate"
                      title={displayPayer}
                    >
                      {displayPayer}
                    </div>
                  </div>
                </TableCell>
                <TableCell
                  className="hidden md:table-cell max-w-[200px] truncate px-2 text-charcoal-900"
                  title={displayProgram}
                >
                  {displayProgram}
                </TableCell>
                <TableCell className="hidden sm:table-cell px-2 text-charcoal-900 tabular-nums">
                  {hit.fiscal_year}
                </TableCell>
                <TableCell className="text-right font-medium text-auburn-800 px-2 tabular-nums">
                  {formattedAmount}
                </TableCell>
                <TableCell className="text-center px-2 pr-4 sm:pr-6">
                  {!hit.is_aggregated ? (
                    <Link href={href} legacyBehavior={false}>
                      <Button variant="ghost" size="sm" className="h-8 px-2">
                        <Trans>View</Trans>
                      </Button>
                    </Link>
                  ) : hit.source_url ? (
                    <a
                      href={hit.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button variant="ghost" size="sm" className="h-8 px-2">
                        <Trans>View</Trans>
                      </Button>
                    </a>
                  ) : (
                    <span className="text-charcoal-400 text-sm">
                      <Trans>N/A</Trans>
                    </span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
