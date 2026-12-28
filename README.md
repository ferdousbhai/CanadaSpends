# Canada Spends

_A Build Canada Project_

Canada Spends organizes audited Public Accounts across Canada's federal, provincial, territorial, and city governments alongside 2.5M+ federal contract and grant disclosures so anyone can look up, compare, and cite public spending in minutes.

Live Cloudflare Workers build: **https://canadaspends.ferdousbhai.com**

## Coverage

- **28 active budgets (53 audited snapshots, $1.26T+ tracked):**
  - **Federal:** Government of Canada (`2025-26`, `2024-25`, `2023-24` Public Accounts)
  - **Provinces & Territories (13/13 with multi-year YoY):** ON, QC, BC, AB, MB, SK, NS, NB, NL, PE, YT, NT, NU
  - **Cities (14 major cities, 10 with multi-year YoY):** Toronto, Montreal, Calgary, Ottawa, Edmonton, Vancouver, Hamilton, Quebec City, Winnipeg, Halifax, Mississauga, Surrey, Brampton, Gatineau
- **Searchable disclosures:** 2.5M+ federal grants, contributions, and proactive disclosure contracts (`/search`) plus First Nations financial transparency records (`/first-nations`).
- **Content & distribution tools:**
  - Spending outliers radar (`/en/leads`, `/fr/leads`) and side-by-side comparison (`/compare`)
  - Bilingual weekly X thread and Substack Markdown exporter (`pnpm brief:weekly` and `GET /api/v1/briefing`)
  - Dynamic 1200x630 PNG social cards (`/en/og/*`), frameless embeds (`/en/embed/*`), and RSS (`/feeds/outliers.xml`)
  - Open Data REST API (`/api/v1/*`), OpenAPI 3.1 spec (`/api/v1/openapi.json`), `/llms.txt`, and Streamable HTTP MCP server (`/api/mcp`)

## Stack

Built with **Vite 8**, **React 19**, **Tailwind CSS 4**, **Lingui** (complete EN/FR parity), and **vinext** deployed directly to **Cloudflare Workers** (`@cloudflare/vite-plugin` + `@vinext/cloudflare`). Static budget JSONs, MDX articles, and OG assets are bundled at build time via `scripts/generate-statics.ts`.

## Getting Started

```bash
pnpm install
pnpm generate-statics
pnpm dev
```

## Commands

```bash
pnpm build                              # Bundle static datasets + Vite production build
pnpm run deploy                         # Build and deploy to Cloudflare Workers
pnpm test                               # Run Vitest suite
pnpm lint                               # oxlint (--deny-warnings)
pnpm lint:prose                         # slop-detector (--max-warnings=0)
pnpm format                             # Prettier formatting
pnpm extract                            # Extract Lingui EN/FR .po catalogs
pnpm audit:budgets --strict --fail-on-warn  # Reconcile all 53 budget snapshots
pnpm fetch:functions                    # Refresh spending by purpose (StatCan 10-10-0005)
pnpm brief:weekly --format newsletter   # Generate weekly newsletter Markdown (or --format x|json)
pnpm mcp                                # Run local stdio MCP server
```
