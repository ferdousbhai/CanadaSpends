# Newfoundland and Labrador — FY 2025-26 Public Accounts

This dataset was deterministically built from official Public Accounts figures using `scripts/ingest/build-jurisdiction.ts` and verified under strict accounting reconciliation (`<= 0.5%` tolerance).

## Overview

- **Jurisdiction ID:** `provincial/newfoundland-and-labrador/2026`
- **Level:** provincial
- **Fiscal Year:** 2025-26
- **Source Table Unit:** thousands (converted to CAD billions)
- **Accounting Basis:** PSAS Consolidated Summary Financial Statements
- **Population:** 545,247

## Official Sources

- [Province of Newfoundland and Labrador Consolidated Summary Financial Statements (FY ended March 31, 2026)](https://www.gov.nl.ca/exec/tbs/files/Consolidated-Summary-Financial-Statements-March-31-2026-Web.pdf) — Audited Consolidated Statement of Financial Position (p. 65), Statement of Operations (p. 67), Schedule 3/4 GBEs (p. 109), Schedule 11 Revenue by Source (p. 123), Schedule 12 Expenses by Department (p. 124), Schedule 13 Expenses by Object (p. 125)
- [Government of Newfoundland and Labrador Treasury Board Secretariat — Public Accounts Portal](https://www.gov.nl.ca/exec/tbs/public-accounts-and-other-financial-reports/) — Official Public Accounts publication index

## Accounting Reconciliation

| Metric                          | Reported (CAD B) | Tree / Component Sum (CAD B) |  Drift | Status  |
| ------------------------------- | ---------------: | ---------------------------: | -----: | ------- |
| Total Spending                  |        11.468574 |                    11.468574 | 0.000% | PASS    |
| Total Revenue                   |        11.091027 |                    11.091027 | 0.000% | PASS    |
| Ministries Sum vs Summary Total |        11.468574 |                    11.468574 | 0.000% | PASS    |
| Surplus / (Deficit)             |        -0.377547 |                    -0.377547 |      — | Deficit |

## Key Fiscal Figures

| Metric                    |                      Value |
| ------------------------- | -------------------------: |
| Total Spending            |                    $11.47B |
| Total Revenue             |                    $11.09B |
| Budget Balance            |                   -$377.5M |
| Per-Capita Spending       |                    $21,034 |
| Debt Servicing / Interest | $1.19B (10.69% of revenue) |
| Net Debt                  |                    $19.02B |
| Total Debt                |                    $24.97B |

## Top-Level Spending Breakdown

| Department / Ministry                         | Amount (CAD B) | Formatted | Share |
| --------------------------------------------- | -------------: | --------: | ----: |
| Health and Community Services                 |       5.004657 |       $5B | 43.6% |
| Education and Early Childhood Development     |       1.844044 |    $1.84B | 16.1% |
| Consolidated Fund Services                    |       1.110396 |    $1.11B |  9.7% |
| Transportation and Infrastructure             |       1.073832 |    $1.07B |  9.4% |
| Social Supports and Well-Being                |       0.509466 |   $509.5M |  4.4% |
| Justice and Public Safety                     |       0.489124 |   $489.1M |  4.3% |
| Executive Council                             |       0.284903 |   $284.9M |  2.5% |
| Jobs, Growth and Rural Development            |       0.223692 |   $223.7M |  2.0% |
| Forestry, Agriculture and Lands               |       0.182867 |   $182.9M |  1.6% |
| Newfoundland and Labrador Housing Corporation |       0.163494 |   $163.5M |  1.4% |
| Energy and Mines                              |       0.104756 |   $104.8M |  0.9% |
| Tourism, Culture, Arts and Recreation         |       0.103816 |   $103.8M |  0.9% |
| Environment, Conservation and Climate Change  |       0.096455 |    $96.5M |  0.8% |
| Municipal and Community Affairs               |       0.091543 |    $91.5M |  0.8% |
| Finance                                       |       0.061379 |    $61.4M |  0.5% |
| Government Services                           |       0.043831 |    $43.8M |  0.4% |
| Legislature                                   |       0.035133 |    $35.1M |  0.3% |
| Labrador Affairs                              |       0.017301 |    $17.3M |  0.2% |
| Public Service Commission                     |       0.012650 |    $12.7M |  0.1% |
| Fisheries and Aquaculture                     |       0.010097 |    $10.1M |  0.1% |
| Seniors                                       |       0.002852 |     $2.9M |  0.0% |
| Public Procurement Agency                     |       0.002286 |     $2.3M |  0.0% |

## Top-Level Revenue Breakdown

| Revenue Stream                                | Amount (CAD B) | Formatted | Share |
| --------------------------------------------- | -------------: | --------: | ----: |
| Taxation                                      |       5.198583 |    $5.20B | 46.9% |
| Federal Sources                               |       2.217006 |    $2.22B | 20.0% |
| Offshore Royalties                            |       1.710076 |    $1.71B | 15.4% |
| Miscellaneous Revenue                         |       0.643513 |   $643.5M |  5.8% |
| Fees and Fines                                |       0.623072 |   $623.1M |  5.6% |
| Net Income of Government Business Enterprises |       0.464837 |   $464.8M |  4.2% |
| Investment Income                             |       0.233940 |   $233.9M |  2.1% |

## Methodology

All revenue, departmental expense, debt expense, and net debt figures are extracted from the audited Consolidated Summary Financial Statements of Newfoundland and Labrador for the fiscal year ended March 31, 2026 (unmodified opinion by the Auditor General of Newfoundland and Labrador dated October 2, 2026). Revenue comes from Schedule 11 (p. 123) and Schedule 3/4 GBEs (p. 109). Departmental expenses come from Schedule 12 (p. 124). Debt expenses ($1,185.5M) come from Schedule 13 (p. 125). Total Debt reflects gross Borrowings ($24.966B, carrying value $24.485B after unamortized discounts) and Net Debt is $19.015B from Statement of Financial Position (p. 65). Population is 545,247 (Statistics Canada Table 17-10-0009-01, 2024 estimate). All figures reconcile with 0.000% drift.

## Notes

- Audited Consolidated Summary Financial Statements (PSAS), FY ended March 31, 2026.
- Note: Finance ($426.2M in 2024-25 -> $61.4M in 2025-26) and Consolidated Fund Services ($738.8M -> $1,110.4M) reflect reclassification/contingency allocations across central accounts.

## Strict Validation Checks

| Check                             | Severity | Details                                                                                                                           |
| --------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `metadata_required`               | PASS     | Metadata present (Newfoundland and Labrador, FY 2025-26)                                                                          |
| `source_url_valid`                | PASS     | Primary source URL verified: https://www.gov.nl.ca/exec/tbs/files/Consolidated-Summary-Financial-Statements-March-31-2026-Web.pdf |
| `totals_positive`                 | PASS     | Positive totals: spending=$11.469B, revenue=$11.091B                                                                              |
| `spending_tree_reconciles`        | PASS     | spending_data leaf sum ($11.4686B) vs sankey.spending ($11.4686B): 0% drift                                                       |
| `revenue_tree_reconciles`         | PASS     | revenue_data leaf sum ($11.0910B) vs sankey.revenue ($11.0910B): 0% drift                                                         |
| `summary_matches_sankey_spending` | PASS     | summary.totalProvincialSpending ($11.4686B) vs sankey.spending ($11.4686B): 0% drift                                              |
| `ministries_sum_reconciles`       | PASS     | sum(summary.ministries) ($11.4686B) vs summary.totalProvincialSpending ($11.4686B): 0% drift                                      |
| `sankey_total_consistent`         | PASS     | sankey.total ($11.469B) consistent with spending/revenue                                                                          |
| `leaf_nodes_valid`                | PASS     | All spending and revenue leaf nodes have valid labels and finite amounts                                                          |
| `typed_numeric_totals`            | PASS     | summary.totalProvincialSpending is stored as a JSON number                                                                        |
