# CanadaSpends

Bilingual (EN/FR) Canadian public-spending explorer built with Vite 8, React 19, Tailwind CSS 4, Lingui, and `vinext` on Cloudflare Workers (`canadaspends` Worker, live at https://canadaspends.ferdousbhai.com).

## Commands

- `pnpm dev` / `pnpm generate-statics` - run local dev server or rebuild bundled static budget, MDX, and OG assets.
- `pnpm test` - run the Vitest suite.
- `pnpm lint` - run `oxlint --deny-warnings`.
- `pnpm lint:prose` - run `slop-detector --max-warnings=0`.
- `pnpm typecheck` - type-check TypeScript (needs a `pnpm build` first in a fresh clone).
- `pnpm extract` - extract Lingui EN/FR `.po` catalogs.
- `pnpm fetch:functions` - refresh Statistics Canada spending by function (the home page's "What $100 pays for"). Run it and deploy when table 10-10-0005-01 gets a new year.
- `pnpm build` - bundle statics and build production output.
- `pnpm run deploy` - build and deploy to Cloudflare Workers (never `pnpm deploy` built-in).

## Audit, UI & Ship Rules

- **Scales & comparisons**: keep the 4 government tiers (federal, provincial, territorial, municipal) strictly separated across scales, medians, and peer rankings; never mix incomparable tiers or units on one axis, use diverging center-zero bars for signed (+/-) values, and never floor bar scales at an arbitrary constant.
- **Subtractive UI & clean copy**: cut redundant sections, controls, and filler; never repeat a CTA, link, or logo already visible on the same screen; merge overlapping inputs/views; drop restating subtitles and defensive hedges.
- **Security & SEO**: never trust raw `X-Forwarded-Host`/`Proto` on cached responses; ship security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `CSP frame-ancestors`), set shared lifetimes as `s-maxage` (`src/worker.ts` turns it into the Workers Cache header; errors and unlabelled responses are never stored), keep explicit per-page `canonical`/`hreflang`/OG tags, and maintain `0` missing FR strings via `pnpm extract`.
- **Verify locally**: pass `pnpm test`, `pnpm lint`, `pnpm lint:prose`, `pnpm typecheck`, `pnpm build`, and headless desktop (`1440x900`) + mobile (`390x844`) visual checks using an isolated `agent-browser --session canadaspends` with `trap` cleanup.
- **Ship means live**: push `main`, watch GitHub Actions CI green, run `pnpm run deploy` (CI does not auto-deploy), and verify `https://canadaspends.ferdousbhai.com` live (HTTP 200, security headers, locale redirects, OG cards, and `/api/v1/*`).

## Decisions

- **No visitor analytics** (2026-12-28): Simple Analytics and PostHog were removed under the no-third-party-JS rule, so there are no visitor statistics.
- **No First Nations section** (2026-12-28): its upstream database (`api.buildcanada.com`) fails with Cloudflare error 1014, and the only other source found is individual PDFs. Old URLs redirect (307) to the official filings. The code is in git history before `6424cd5`; restore it only with a working, complete dataset.
