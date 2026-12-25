"use client";
import {
  InstantSearch,
  SearchBox,
  Hits,
  Pagination,
  HitsPerPage,
  useInstantSearch,
  useInstantSearchContext,
  useSortBy,
} from "react-instantsearch";
import "./search.css";
import TypesenseInstantSearchAdapter from "typesense-instantsearch-adapter";
import { useMemo, useState, useCallback } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import { Share, X, Linkedin, Facebook, Copy } from "lucide-react";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/dropdown-menu";
import { RefinementListCombobox } from "./RefinementListCombobox";
import { DownloadResultsButton } from "./DownloadResultsButton";
import { HitCard } from "./HitCard";
import { ResultsTable } from "./ResultsTable";
import { IndividualRefinementChips } from "./IndividualRefinementChips";
import { SearchErrorBanner } from "./search/SearchErrorBanner";
import { SearchInsightsBar } from "./search/SearchInsightsBar";
import { hasActiveSearch } from "./search/insights";
import {
  TYPESENSE_RETRY_CONFIG,
  deriveSearchErrorBannerState,
  triggerSearchRetry,
} from "./search/searchError";
import {
  MAIN_INDEX_NAME,
  SORT_BY_WIDGET_ITEMS,
  SORT_OPTIONS,
  type SortOptionValue,
  applySortToIndexUiState,
  createSearchStateMapping,
  indexNameToSortOption,
} from "./search/sortState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/select";

const TypesenseAdapterCtor =
  typeof TypesenseInstantSearchAdapter === "function"
    ? TypesenseInstantSearchAdapter
    : (
        TypesenseInstantSearchAdapter as unknown as {
          default: typeof TypesenseInstantSearchAdapter;
        }
      ).default;

// Define adapter, client, and index name outside components and export needed constants
const typesenseAdapter = new TypesenseAdapterCtor({
  server: {
    apiKey: "YpZamILESYThUVYZZ87dIBuJorHtRPfa",
    nodes: [
      { host: "search.canadasbuilding.com", port: 443, protocol: "https" },
    ],
    ...TYPESENSE_RETRY_CONFIG,
  },
  additionalSearchParameters: {
    query_by: "recipient,program,description",
    query_by_weights: "4,2,1",
  },
});
export const searchClient = typesenseAdapter.searchClient;
export const mainIndexName = MAIN_INDEX_NAME;

// --- SearchControls Component ---
function SearchControls() {
  const { t, i18n } = useLingui();
  const lang = i18n.locale;

  const {
    results,
    uiState,
    indexUiState,
    setIndexUiState,
    status,
    error,
    refresh,
  } = useInstantSearch({ catchError: true });
  const searchInstance = useInstantSearchContext();
  const { currentRefinement: currentSortRefinement } = useSortBy({
    items: SORT_BY_WIDGET_ITEMS,
  });

  const isSearchActive = useMemo(
    () => hasActiveSearch(indexUiState),
    [indexUiState],
  );

  const errorState = useMemo(
    () => deriveSearchErrorBannerState(status, error),
    [status, error],
  );

  const handleRetry = useCallback(() => {
    triggerSearchRetry(errorState.isRetrying, refresh);
  }, [errorState.isRetrying, refresh]);

  const totalHits = results?.nbHits ?? 0;
  const isLoading = status === "loading" || status === "stalled";

  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  );

  const sortLabels: Record<SortOptionValue, string> = {
    relevance: t`Relevance`,
    amount_desc: t`Amount (High to Low)`,
    amount_asc: t`Amount (Low to High)`,
  };

  const getCurrentUrl = useCallback(() => {
    try {
      const liveUrl = searchInstance.createURL(uiState);
      if (liveUrl && liveUrl !== "#") {
        return liveUrl;
      }
    } catch {
      // Fall back to window.location.href if InstantSearch has not started yet.
    }
    return window.location.href;
  }, [searchInstance, uiState]);

  const shareOnPlatform = useCallback(
    (platform: "x" | "facebook" | "linkedin") => {
      const url = getCurrentUrl();
      let shareUrl = "";
      const text = encodeURIComponent(
        t`Check out these Canadian government spending results:`,
      );

      switch (platform) {
        case "x":
          shareUrl = `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${text}`;
          break;
        case "facebook":
          shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
          break;
        case "linkedin":
          shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
          break;
      }
      if (shareUrl) {
        window.open(shareUrl, "_blank", "noopener,noreferrer");
      }
    },
    [getCurrentUrl, i18n],
  );

  const handleCopyLink = useCallback(() => {
    const url = getCurrentUrl();
    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(url)
        .then(() => {
          setCopyState("copied");
          setTimeout(() => setCopyState("idle"), 2000);
        })
        .catch(() => {
          setCopyState("error");
          setTimeout(() => setCopyState("idle"), 2000);
        });
    } else {
      try {
        const textArea = document.createElement("textarea");
        textArea.value = url;
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
        setCopyState("copied");
        setTimeout(() => setCopyState("idle"), 2000);
      } catch {
        setCopyState("error");
        setTimeout(() => setCopyState("idle"), 2000);
      }
    }
  }, [getCurrentUrl]);

  const handleSortChange = useCallback(
    (value: string) => {
      setIndexUiState((prevUiState) =>
        applySortToIndexUiState(prevUiState, value),
      );
    },
    [setIndexUiState],
  );

  const currentSortValueForSelect = useMemo(
    () => indexNameToSortOption(currentSortRefinement || indexUiState.sortBy),
    [currentSortRefinement, indexUiState.sortBy],
  );

  const copyLabel =
    copyState === "copied"
      ? t`Copied!`
      : copyState === "error"
        ? t`Error`
        : t`Copy Link`;

  const hitsPerPageItems = [
    { label: t`10 per page`, value: 10 },
    { label: t`25 per page`, value: 25, default: true },
    { label: t`50 per page`, value: 50 },
    { label: t`100 per page`, value: 100 },
  ];

  return (
    <>
      <div>
        <SearchBox
          placeholder={t`Search federal spending…`}
          classNames={{
            root: "mb-4 relative",
            form: "",
            input: "",
            submit: "",
            reset: "",
          }}
        />
      </div>
      <div className="mt-2 w-full border-b border-border pb-3">
        <div className="flex flex-wrap gap-2">
          <RefinementListCombobox
            attribute="payer"
            placeholder={t`Department`}
            width="w-[145px]"
            sortBy={["name:asc"]}
          />
          <RefinementListCombobox
            attribute="fiscal_year"
            placeholder={t`Fiscal Year`}
            width="w-[145px]"
            sortBy={["name:desc"]}
          />
          <RefinementListCombobox
            attribute="recipient"
            placeholder={t`Recipient`}
            width="w-[140px]"
            sortBy={["name:asc"]}
          />
          <RefinementListCombobox
            attribute="province"
            placeholder={t`Province`}
            width="w-[120px]"
          />
          <RefinementListCombobox
            attribute="country"
            placeholder={t`Country`}
            width="w-[115px]"
            sortBy={["name:asc"]}
          />
          <RefinementListCombobox
            attribute="program"
            placeholder={t`Program`}
            width="w-[208px]"
            sortBy={["name:asc"]}
          />
          <RefinementListCombobox
            attribute="award_type"
            placeholder={t`Type`}
            width="w-[100px]"
            popoverWidth="w-[200px]"
            sortBy={["name:asc"]}
          />
        </div>
      </div>

      <IndividualRefinementChips />

      <div>
        <div className="flex flex-col gap-2 mt-4">
          <SearchErrorBanner
            status={status}
            error={error}
            onRetry={handleRetry}
            className="mb-2"
          />

          {isSearchActive ? (
            <>
              {/* --- Results Header Area --- */}
              <div className="flex flex-wrap justify-between items-center mb-4 gap-y-2 border-b border-border pb-4">
                <div className="flex items-center h-9">
                  {!errorState.isVisible && (
                    <span className="flex items-baseline gap-2">
                      <span className="figures text-2xl">
                        {formatCount(totalHits, lang)}
                      </span>
                      {totalHits === 1 ? t`record` : t`records`}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center mr-2">
                    <span className="text-sm text-foreground mr-2 shrink-0">
                      <Trans>Sort by</Trans>
                    </span>
                    <Select
                      value={currentSortValueForSelect}
                      onValueChange={handleSortChange}
                    >
                      <SelectTrigger className="w-45 h-9 text-sm">
                        <SelectValue placeholder={t`Relevance`} />
                      </SelectTrigger>
                      <SelectContent>
                        {SORT_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {sortLabels[option.value]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {!errorState.isVisible && totalHits > 0 && (
                    <DownloadResultsButton />
                  )}

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="h-9">
                        <Share className="h-4 w-4 mr-2" />
                        <span className="hidden sm:inline">
                          <Trans>Share</Trans>
                        </span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => shareOnPlatform("x")}>
                        <X className="mr-2 h-4 w-4" />
                        <span>
                          <Trans>Share on X</Trans>
                        </span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => shareOnPlatform("facebook")}
                      >
                        <Facebook className="mr-2 h-4 w-4" />
                        <span>
                          <Trans>Share on Facebook</Trans>
                        </span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => shareOnPlatform("linkedin")}
                      >
                        <Linkedin className="mr-2 h-4 w-4" />
                        <span>
                          <Trans>Share on LinkedIn</Trans>
                        </span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleCopyLink}>
                        <Copy className="mr-2 h-4 w-4" />
                        <span>{copyLabel}</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <div className="border-l border-charcoal-200 pl-2 ml-2 h-6 hidden sm:block"></div>

                  <div className="flex border border-foreground">
                    <Button
                      variant={viewMode === "table" ? "secondary" : "ghost"}
                      className={cn(
                        "h-9 rounded-none",
                        viewMode === "table" &&
                          "bg-foreground text-background hover:bg-foreground hover:text-background",
                      )}
                      size="sm"
                      onClick={() => setViewMode("table")}
                    >
                      <Trans>Table</Trans>
                    </Button>
                    <Button
                      variant={viewMode === "cards" ? "secondary" : "ghost"}
                      className={cn(
                        "h-9 rounded-none",
                        viewMode === "cards" &&
                          "bg-foreground text-background hover:bg-foreground hover:text-background",
                      )}
                      size="sm"
                      onClick={() => setViewMode("cards")}
                    >
                      <Trans>Cards</Trans>
                    </Button>
                  </div>
                </div>
              </div>
              {/* --- End Results Header Area --- */}

              {!errorState.isVisible && <SearchInsightsBar />}

              {!errorState.isVisible && !isLoading && totalHits === 0 && (
                <div className="my-8">
                  <p>
                    <Trans>No records match.</Trans>
                  </p>
                </div>
              )}

              {!errorState.isVisible &&
                (viewMode === "table" ? (
                  <ResultsTable />
                ) : (
                  <Hits hitComponent={HitCard} />
                ))}

              {!errorState.isVisible && totalHits > 0 && (
                <div className="flex justify-center items-center gap-4 mt-6">
                  <Pagination
                    classNames={{
                      root: "flex list-none p-0",
                      list: "flex list-none p-0 items-center",
                      item: "mx-1",
                      link: "block px-3 py-1 border border-charcoal-300 rounded-md hover:bg-linen-200 text-charcoal-1000",
                      selectedItem: "bg-primary text-background border-primary",
                      disabledItem: "opacity-50 cursor-not-allowed",
                      previousPageItem: "mr-2",
                      nextPageItem: "ml-2",
                    }}
                  />
                  <HitsPerPage
                    items={hitsPerPageItems}
                    classNames={{
                      root: "flex items-center",
                      select:
                        "h-9 px-3 py-1 border border-charcoal-300 rounded-md bg-background text-charcoal-1000 text-sm cursor-pointer hover:bg-linen-200",
                    }}
                  />
                </div>
              )}
            </>
          ) : (
            <p className="mt-8 text-lg">
              <Trans>
                Try{" "}
                <a
                  className="text-primary underline underline-offset-4"
                  href="?records%5Bquery%5D=Management%20Consulting&records%5BrefinementList%5D%5Bfiscal_year%5D%5B0%5D=2024-2025&records%5BrefinementList%5D%5Bfiscal_year%5D%5B1%5D=2020-2021&records%5BrefinementList%5D%5Bfiscal_year%5D%5B2%5D=2023-2024&records%5BrefinementList%5D%5Bfiscal_year%5D%5B3%5D=2021-2022&records%5BrefinementList%5D%5Bfiscal_year%5D%5B4%5D=2022-2023"
                >
                  management consulting since 2020
                </a>{" "}
                or{" "}
                <a
                  href="?records%5Bquery%5D=GC%20Strategies"
                  className="text-primary underline underline-offset-4"
                >
                  GC Strategies
                </a>
              </Trans>
            </p>
          )}
        </div>
      </div>
    </>
  );
}

// --- Main Search Component ---
export default function Search() {
  const routing = useMemo(
    () => ({
      stateMapping: createSearchStateMapping(MAIN_INDEX_NAME),
    }),
    [],
  );

  return (
    <InstantSearch
      searchClient={searchClient}
      indexName={mainIndexName}
      routing={routing}
      future={{
        preserveSharedStateOnUnmount: true,
      }}
    >
      <SearchControls />
    </InstantSearch>
  );
}
