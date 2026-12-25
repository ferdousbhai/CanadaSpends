# Newfoundland and Labrador — FY 2024-25 Public Accounts

This dataset was deterministically built from official Public Accounts figures using `scripts/ingest/build-jurisdiction.ts` and verified under strict accounting reconciliation (`<= 0.5%` tolerance).

## Overview

- **Jurisdiction ID:** `provincial/newfoundland-and-labrador/2025`
- **Level:** provincial
- **Fiscal Year:** 2024-25
- **Source Table Unit:** thousands (converted to CAD billions)
- **Accounting Basis:** PSAS Consolidated Summary Financial Statements
- **Population:** 545,247

## Official Sources

- [Province of Newfoundland and Labrador Consolidated Summary Financial Statements (FY ended March 31, 2025)](https://www.gov.nl.ca/exec/tbs/files/Consolidated-Summary-Financial-Statements-March-31-2025-FINAL.pdf) — Audited Consolidated Statement of Financial Position (p. 61), Statement of Operations (p. 63), Schedule 3/4 GBEs (p. 105), Schedule 11 Revenue by Source (p. 119), Schedule 12 Expenses by Department (p. 120), Schedule 13 Expenses by Object (p. 121)
- [Province of Newfoundland and Labrador Consolidated Summary Financial Statements (FY ended March 31, 2026 — restated 2025 department comparative)](https://www.gov.nl.ca/exec/tbs/files/Consolidated-Summary-Financial-Statements-March-31-2026-Web.pdf) — Restated 2025 Schedule 12 department alignment for YoY comparability (p. 124; identical $10,661,939K total)

## Accounting Reconciliation

| Metric                          | Reported (CAD B) | Tree / Component Sum (CAD B) |  Drift | Status  |
| ------------------------------- | ---------------: | ---------------------------: | -----: | ------- |
| Total Spending                  |        10.661939 |                    10.661939 | 0.000% | PASS    |
| Total Revenue                   |        10.365302 |                    10.365302 | 0.000% | PASS    |
| Ministries Sum vs Summary Total |        10.661939 |                    10.661939 | 0.000% | PASS    |
| Surplus / (Deficit)             |        -0.296637 |                    -0.296637 |      — | Deficit |

## Key Fiscal Figures

| Metric                    |                      Value |
| ------------------------- | -------------------------: |
| Total Spending            |                    $10.66B |
| Total Revenue             |                    $10.37B |
| Budget Balance            |                   -$296.6M |
| Per-Capita Spending       |                    $19,554 |
| Debt Servicing / Interest | $1.17B (11.31% of revenue) |
| Net Debt                  |                    $18.44B |
| Total Debt                |                    $22.50B |

## Top-Level Spending Breakdown

| Department / Ministry                         | Amount (CAD B) | Formatted | Share |
| --------------------------------------------- | -------------: | --------: | ----: |
| Health and Community Services                 |       4.523237 |    $4.52B | 42.4% |
| Education and Early Childhood Development     |       1.728543 |    $1.73B | 16.2% |
| Transportation and Infrastructure             |       1.047383 |    $1.05B |  9.8% |
| Consolidated Fund Services                    |       0.738818 |   $738.8M |  6.9% |
| Social Supports and Well-Being                |       0.497336 |   $497.3M |  4.7% |
| Finance                                       |       0.426207 |   $426.2M |  4.0% |
| Justice and Public Safety                     |       0.363082 |   $363.1M |  3.4% |
| Jobs, Growth and Rural Development            |       0.266850 |   $266.8M |  2.5% |
| Executive Council                             |       0.261888 |   $261.9M |  2.5% |
| Newfoundland and Labrador Housing Corporation |       0.210478 |   $210.5M |  2.0% |
| Forestry, Agriculture and Lands               |       0.147561 |   $147.6M |  1.4% |
| Environment, Conservation and Climate Change  |       0.113431 |   $113.4M |  1.1% |
| Tourism, Culture, Arts and Recreation         |       0.108576 |   $108.6M |  1.0% |
| Municipal and Community Affairs               |       0.069211 |    $69.2M |  0.6% |
| Energy and Mines                              |       0.043499 |    $43.5M |  0.4% |
| Government Services                           |       0.041780 |    $41.8M |  0.4% |
| Legislature                                   |       0.028820 |    $28.8M |  0.3% |
| Labrador Affairs                              |       0.016575 |    $16.6M |  0.2% |
| Fisheries and Aquaculture                     |       0.012124 |    $12.1M |  0.1% |
| Public Service Commission                     |       0.011901 |    $11.9M |  0.1% |
| Public Procurement Agency                     |       0.002685 |     $2.7M |  0.0% |
| Seniors                                       |       0.001954 |       $2M |  0.0% |

## Top-Level Revenue Breakdown

| Revenue Stream                                | Amount (CAD B) | Formatted | Share |
| --------------------------------------------- | -------------: | --------: | ----: |
| Taxation                                      |       4.793259 |    $4.79B | 46.2% |
| Federal Sources                               |       1.886603 |    $1.89B | 18.2% |
| Offshore Royalties                            |       1.360410 |    $1.36B | 13.1% |
| Net Income of Government Business Enterprises |       0.842038 |     $842M |  8.1% |
| Miscellaneous Revenue                         |       0.655796 |   $655.8M |  6.3% |
| Fees and Fines                                |       0.590303 |   $590.3M |  5.7% |
| Investment Income                             |       0.236893 |   $236.9M |  2.3% |

## Methodology

All revenue, departmental expense, debt expense, and net debt figures are extracted from the audited Consolidated Summary Financial Statements of Newfoundland and Labrador for the fiscal year ended March 31, 2025 (unmodified opinion by the Auditor General of Newfoundland and Labrador dated September 5, 2025). Departmental classifications reflect the restated 2025 comparative column in Schedule 12 of the 2025-26 Consolidated Summary Financial Statements (total expense unchanged at $10,661,939K) so year-over-year changes between 2024-25 and 2025-26 compare identical department portfolios. Debt expenses ($1,172.6M) come from Schedule 13 (Expenses by Object); Total Debt reflects gross Borrowings ($22.498B, carrying value $22.027B after unamortized discounts) and Net Debt is $18.436B from Statement of Financial Position. Population is 545,247 (Statistics Canada Table 17-10-0009-01, 2024 estimate). All figures reconcile with 0.000% drift.

## Notes

- Audited Consolidated Summary Financial Statements (PSAS), FY ended March 31, 2025.
- Debt expenses ($1,172,591K) are reported on Schedule 13 (Expenses by Object) and allocated across Consolidated Fund Services and entities.

## Strict Validation Checks

| Check                             | Severity | Details                                                                                                                             |
| --------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `metadata_required`               | PASS     | Metadata present (Newfoundland and Labrador, FY 2024-25)                                                                            |
| `source_url_valid`                | PASS     | Primary source URL verified: https://www.gov.nl.ca/exec/tbs/files/Consolidated-Summary-Financial-Statements-March-31-2025-FINAL.pdf |
| `totals_positive`                 | PASS     | Positive totals: spending=$10.662B, revenue=$10.365B                                                                                |
| `spending_tree_reconciles`        | PASS     | spending_data leaf sum ($10.6619B) vs sankey.spending ($10.6619B): 0% drift                                                         |
| `revenue_tree_reconciles`         | PASS     | revenue_data leaf sum ($10.3653B) vs sankey.revenue ($10.3653B): 0% drift                                                           |
| `summary_matches_sankey_spending` | PASS     | summary.totalProvincialSpending ($10.6619B) vs sankey.spending ($10.6619B): 0% drift                                                |
| `ministries_sum_reconciles`       | PASS     | sum(summary.ministries) ($10.6619B) vs summary.totalProvincialSpending ($10.6619B): 0% drift                                        |
| `sankey_total_consistent`         | PASS     | sankey.total ($10.662B) consistent with spending/revenue                                                                            |
| `leaf_nodes_valid`                | PASS     | All spending and revenue leaf nodes have valid labels and finite amounts                                                            |
| `typed_numeric_totals`            | PASS     | summary.totalProvincialSpending is stored as a JSON number                                                                          |
