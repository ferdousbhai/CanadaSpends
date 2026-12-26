import fs from "fs";
import path from "path";
import {
  DEFAULT_WEEKLY_DIGEST_LIMIT,
  buildWeeklyDigest,
  detectMacroAnomalies,
  formatXPost,
} from "@/lib/anomalies";
import { JurisdictionLevel } from "@/lib/budgets/schema";
import { BASE_URL } from "@/lib/constants";
import {
  outlierCardImagePath,
  outlierEmbedPath,
  outlierSharePath,
} from "@/lib/share";

type BriefFormat = "newsletter" | "x" | "json";

interface CliOptions {
  format: BriefFormat;
  lang: "en" | "fr";
  limit: number;
  level?: JurisdictionLevel;
  origin: string;
  out?: string;
  help: boolean;
}

const VALID_FORMATS = new Set<BriefFormat>(["newsletter", "x", "json"]);
const VALID_LEVELS = new Set<JurisdictionLevel>([
  "federal",
  "provincial",
  "municipal",
]);

function printHelp(): void {
  console.log(`Usage: pnpm brief:weekly [options]

Options:
  --format <newsletter|x|json>          Output format (default: newsletter)
  --lang <en|fr>                        Language (default: en)
  --limit <n>                           Maximum digest leads (default: ${DEFAULT_WEEKLY_DIGEST_LIMIT})
  --level <federal|provincial|municipal> Filter by government level
  --origin <url>                        Canonical site origin (default: ${BASE_URL})
  --out <path>                          Write output to a file instead of stdout
  -h, --help                            Show this help text`);
}

function readArgValue(
  argv: string[],
  index: number,
  inlineValue: string | undefined,
  flag: string,
): { value: string; nextIndex: number } {
  if (inlineValue !== undefined) {
    if (!inlineValue) throw new Error(`Missing value for ${flag}.`);
    return { value: inlineValue, nextIndex: index };
  }
  const value = argv[index + 1];
  if (!value) throw new Error(`Missing value after ${flag}.`);
  return { value, nextIndex: index + 1 };
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    format: "newsletter",
    lang: "en",
    limit: DEFAULT_WEEKLY_DIGEST_LIMIT,
    origin: BASE_URL,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const rawArg = argv[i];
    if (rawArg === "-h" || rawArg === "--help") {
      opts.help = true;
      return opts;
    }

    const eqIdx = rawArg.indexOf("=");
    const flag = eqIdx >= 0 ? rawArg.slice(0, eqIdx) : rawArg;
    const inlineValue = eqIdx >= 0 ? rawArg.slice(eqIdx + 1) : undefined;

    if (flag === "--format") {
      const { value, nextIndex } = readArgValue(argv, i, inlineValue, flag);
      i = nextIndex;
      const normalized = value.trim().toLowerCase() as BriefFormat;
      if (!VALID_FORMATS.has(normalized)) {
        throw new Error(
          `Invalid --format "${value}". Use newsletter, x, or json.`,
        );
      }
      opts.format = normalized;
      continue;
    }

    if (flag === "--lang") {
      const { value, nextIndex } = readArgValue(argv, i, inlineValue, flag);
      i = nextIndex;
      const normalized = value.trim().toLowerCase();
      if (normalized !== "en" && normalized !== "fr") {
        throw new Error(`Invalid --lang "${value}". Use en or fr.`);
      }
      opts.lang = normalized;
      continue;
    }

    if (flag === "--limit") {
      const { value, nextIndex } = readArgValue(argv, i, inlineValue, flag);
      i = nextIndex;
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50) {
        throw new Error(
          `Invalid --limit "${value}". Provide an integer between 1 and 50.`,
        );
      }
      opts.limit = parsed;
      continue;
    }

    if (flag === "--level") {
      const { value, nextIndex } = readArgValue(argv, i, inlineValue, flag);
      i = nextIndex;
      const normalized = value.trim().toLowerCase() as JurisdictionLevel;
      if (!VALID_LEVELS.has(normalized)) {
        throw new Error(
          `Invalid --level "${value}". Use federal, provincial, or municipal.`,
        );
      }
      opts.level = normalized;
      continue;
    }

    if (flag === "--origin") {
      const { value, nextIndex } = readArgValue(argv, i, inlineValue, flag);
      i = nextIndex;
      const cleaned = value.trim().replace(/\/+$/, "");
      if (!/^https?:\/\/.+/.test(cleaned)) {
        throw new Error(
          `Invalid --origin "${value}". Provide an http(s) origin URL.`,
        );
      }
      opts.origin = cleaned;
      continue;
    }

    if (flag === "--out") {
      const { value, nextIndex } = readArgValue(argv, i, inlineValue, flag);
      i = nextIndex;
      opts.out = value;
      continue;
    }

    throw new Error(`Unknown option "${rawArg}". Run with --help for usage.`);
  }

  return opts;
}

function main(): void {
  let opts: CliOptions;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  if (opts.help) {
    printHelp();
    return;
  }

  const anomalies = detectMacroAnomalies({
    level: opts.level,
    lang: opts.lang,
  });
  const generatedAt = new Date().toISOString();
  const digest = buildWeeklyDigest(anomalies, {
    lang: opts.lang,
    origin: opts.origin,
    limit: opts.limit,
    generatedAt,
  });

  let output: string;
  if (opts.format === "x") {
    output = digest.xThread ? `${digest.xThread}\n` : "";
  } else if (opts.format === "json") {
    const leads = digest.leads.map((lead) => ({
      ...lead,
      shareUrl: `${digest.origin}${outlierSharePath(lead.id, digest.lang)}`,
      cardImageUrl: `${digest.origin}${outlierCardImagePath(lead.id, digest.lang)}`,
      embedUrl: `${digest.origin}${outlierEmbedPath(lead.id, digest.lang)}`,
      xPost: formatXPost(lead, { lang: digest.lang, origin: digest.origin }),
    }));
    const payload = {
      title: digest.title,
      lang: digest.lang,
      origin: digest.origin,
      generatedAt,
      filters: {
        level: opts.level ?? null,
        limit: opts.limit,
      },
      count: leads.length,
      posts: digest.posts,
      xThread: digest.xThread,
      markdown: digest.markdown,
      leads,
    };
    output = `${JSON.stringify(payload, null, 2)}\n`;
  } else {
    output = digest.markdown;
  }

  if (opts.out) {
    const outPath = path.resolve(process.cwd(), opts.out);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, output, "utf8");
    console.error(
      `Wrote ${digest.leads.length} digest lead(s) (${opts.format}, ${opts.lang}) to ${outPath}`,
    );
  } else {
    process.stdout.write(output);
  }
}

main();
