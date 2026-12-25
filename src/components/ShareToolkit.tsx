"use client";

import { useState } from "react";
import { Trans, useLingui } from "@lingui/react/macro";
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Quote,
} from "lucide-react";
import { BASE_URL } from "@/lib/constants";
import { buildIframeSnippet } from "@/lib/share";
import { cn } from "@/lib/utils";

interface ShareToolkitProps {
  /** Root-relative path for the shareable page URL, e.g. /en/leads?id=... */
  sharePath: string;
  /** Root-relative path for the downloadable PNG card, e.g. /en/og/budget?id=...&download=1 */
  pngPath: string;
  /** Root-relative path for the frameless embed page, e.g. /en/embed/budget?id=... */
  embedPath: string;
  /** Accessible title used inside the iframe embed snippet */
  embedTitle: string;
  /** Suggested iframe height in pixels */
  embedHeight?: number;
  /** Plain-text fact + official source lines; the share URL is appended automatically */
  citationBody: string;
  /** Optional smaller inline styling for dense rows */
  compact?: boolean;
  className?: string;
}

export function ShareToolkit({
  sharePath,
  pngPath,
  embedPath,
  embedTitle,
  embedHeight = 460,
  citationBody,
  compact = false,
  className,
}: ShareToolkitProps) {
  const { t } = useLingui();
  const [copied, setCopied] = useState<"link" | "cite" | "embed" | null>(null);
  const [showEmbed, setShowEmbed] = useState(false);

  const getOrigin = () =>
    typeof window !== "undefined" ? window.location.origin : BASE_URL;

  const toAbsolute = (path: string) =>
    path.startsWith("http") ? path : `${getOrigin()}${path}`;

  const copyValue = async (key: "link" | "cite" | "embed", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => {
        setCopied((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleCopyLink = () => {
    const abs = toAbsolute(sharePath);
    // Warm the PNG card cache in the background so social crawlers get a fast hit.
    const ogWarmPath = pngPath.replace(/[&?]download=1/g, "");
    fetch(ogWarmPath).catch(() => {});
    void copyValue("link", abs);
  };

  const handleCopyCitation = () => {
    const abs = toAbsolute(sharePath);
    const full = `${citationBody.trim()}\nCanada Spends: ${abs}`;
    void copyValue("cite", full);
  };

  const embedUrl = toAbsolute(embedPath);
  const iframeCode = buildIframeSnippet(embedUrl, embedTitle, embedHeight);

  const btnClass = cn(
    "inline-flex cursor-pointer items-center gap-1.5 border border-border bg-transparent text-charcoal-800 transition-colors hover:border-foreground hover:bg-linen-50 hover:text-foreground",
    compact ? "px-2.5 py-1 text-[13px]" : "px-3 py-1.5 text-sm",
  );

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleCopyLink} className={btnClass}>
          {copied === "link" ? (
            <Check className="size-3.5 text-pine-700" aria-hidden="true" />
          ) : (
            <Link2 className="size-3.5" aria-hidden="true" />
          )}
          {copied === "link" ? <Trans>Copied</Trans> : <Trans>Copy link</Trans>}
        </button>

        <a href={pngPath} download className={btnClass}>
          <Download className="size-3.5" aria-hidden="true" />
          <Trans>PNG card</Trans>
        </a>

        <button
          type="button"
          aria-expanded={showEmbed}
          onClick={() => setShowEmbed((prev) => !prev)}
          className={cn(
            btnClass,
            showEmbed &&
              "border-foreground bg-foreground text-linen-50 hover:bg-foreground hover:text-linen-50",
          )}
        >
          <Code2 className="size-3.5" aria-hidden="true" />
          <Trans>Embed</Trans>
        </button>

        <button type="button" onClick={handleCopyCitation} className={btnClass}>
          {copied === "cite" ? (
            <Check className="size-3.5 text-pine-700" aria-hidden="true" />
          ) : (
            <Quote className="size-3.5" aria-hidden="true" />
          )}
          {copied === "cite" ? <Trans>Copied</Trans> : <Trans>Cite</Trans>}
        </button>
      </div>

      {showEmbed && (
        <div className="border border-border bg-linen-50 p-3.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-charcoal-700">
              {t`HTML embed`}
            </span>
            <div className="flex items-center gap-4 text-[13px]">
              <a
                href={embedPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-charcoal-800 underline decoration-border underline-offset-4 hover:text-primary"
              >
                <Trans>Open preview</Trans>
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => void copyValue("embed", iframeCode)}
                className="inline-flex cursor-pointer items-center gap-1 text-primary hover:underline"
              >
                {copied === "embed" ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
                {copied === "embed" ? (
                  <Trans>Copied</Trans>
                ) : (
                  <Trans>Copy code</Trans>
                )}
              </button>
            </div>
          </div>
          <pre className="overflow-x-auto bg-plate px-3 py-2.5 text-xs leading-5 break-all whitespace-pre-wrap text-linen-100">
            {iframeCode}
          </pre>
        </div>
      )}
    </div>
  );
}
