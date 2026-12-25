# British Columbia — FY 2023-24 Public Accounts

This dataset was deterministically built from official Public Accounts figures using `scripts/ingest/build-jurisdiction.ts` and verified under strict accounting reconciliation (`<= 0.5%` tolerance).

## Overview

- **Jurisdiction ID:** `provincial/british-columbia/2024`
- **Level:** provincial
- **Fiscal Year:** 2023-24
- **Source Table Unit:** thousands (converted to CAD billions)
- **Accounting Basis:** Consolidated Revenue Fund (CRF) Supplementary Schedules (matching BC 2024-25 basis)
- **Population:** 5,581,127

## Official Sources

- [Consolidated Revenue Fund (CRF) Supplementary Schedules (FY 2023/24)](https://www2.gov.bc.ca/assets/gov/british-columbians-our-governments/government-finances/public-accounts/2023-24/pa-2023-24-crf-supplementary-schedules.pdf) — Schedule of Net Revenue by Source (p. 5) and Schedule of Expense by Group Account Classification (p. 8)
- [Summary Financial Statements (FY 2023/24)](https://www2.gov.bc.ca/assets/gov/british-columbians-our-governments/government-finances/public-accounts/2023-24/pa-2023-24-summary-financial-statements.pdf) — Audited Consolidated Statement of Financial Position (p. 41) and Statement of Operations (p. 42) for debt and interest figures

## Accounting Reconciliation

| Metric                          | Reported (CAD B) | Tree / Component Sum (CAD B) |  Drift | Status  |
| ------------------------------- | ---------------: | ---------------------------: | -----: | ------- |
| Total Spending                  |        71.537270 |                    71.537270 | 0.000% | PASS    |
| Total Revenue                   |        62.458382 |                    62.458382 | 0.000% | PASS    |
| Ministries Sum vs Summary Total |        71.537270 |                    71.537270 | 0.000% | PASS    |
| Surplus / (Deficit)             |        -9.078888 |                    -9.078888 |      — | Deficit |

## Key Fiscal Figures

| Metric                    |                     Value |
| ------------------------- | ------------------------: |
| Total Spending            |                   $71.54B |
| Total Revenue             |                   $62.46B |
| Budget Balance            |                   -$9.08B |
| Per-Capita Spending       |                   $12,818 |
| Debt Servicing / Interest | $3.29B (5.27% of revenue) |
| Net Debt                  |                   $71.26B |
| Total Debt                |                  $106.97B |

## Top-Level Spending Breakdown

| Department / Ministry                                  | Amount (CAD B) | Formatted | Share |
| ------------------------------------------------------ | -------------: | --------: | ----: |
| Ministry of Health                                     |      30.467597 |   $30.47B | 42.6% |
| Ministry of Education and Child Care                   |       9.161743 |    $9.16B | 12.8% |
| Other Appropriations                                   |       6.451024 |    $6.45B |  9.0% |
| Ministry of Social Development and Poverty Reduction   |       4.745096 |    $4.75B |  6.6% |
| Ministry of Post-Secondary Education and Future Skills |       3.321869 |    $3.32B |  4.6% |
| Ministry of Finance                                    |       3.149425 |    $3.15B |  4.4% |
| Ministry of Children and Family Development            |       2.150133 |    $2.15B |  3.0% |
| Ministry of Forests                                    |       1.736355 |    $1.74B |  2.4% |
| Management of Public Funds and Debt                    |       1.556251 |    $1.56B |  2.2% |
| Ministry of Public Safety and Solicitor General        |       1.082452 |    $1.08B |  1.5% |
| Ministry of Transportation and Infrastructure          |       1.072115 |    $1.07B |  1.5% |
| Ministry of Attorney General                           |       1.068457 |    $1.07B |  1.5% |
| Ministry of Housing                                    |       0.914928 |   $914.9M |  1.3% |
| Ministry of Environment and Climate Change Strategy    |       0.784440 |   $784.4M |  1.1% |
| Ministry of Citizens' Services                         |       0.732232 |   $732.2M |  1.0% |
| Ministry of Emergency Management and Climate Readiness |       0.593444 |   $593.4M |  0.8% |
| Ministry of Water, Land and Resource Stewardship       |       0.437992 |     $438M |  0.6% |
| Ministry of Indigenous Relations and Reconciliation    |       0.371082 |   $371.1M |  0.5% |
| Ministry of Energy, Mines and Low Carbon Innovation    |       0.349831 |   $349.8M |  0.5% |
| Ministry of Municipal Affairs                          |       0.309587 |   $309.6M |  0.4% |
| Ministry of Agriculture and Food                       |       0.258879 |   $258.9M |  0.4% |
| Ministry of Tourism, Arts, Culture and Sport           |       0.251746 |   $251.7M |  0.4% |
| Ministry of Jobs, Economic Development and Innovation  |       0.209720 |   $209.7M |  0.3% |
| Officers of the Legislature                            |       0.110734 |   $110.7M |  0.2% |
| Legislative Assembly                                   |       0.100301 |   $100.3M |  0.1% |
| Ministry of Mental Health and Addictions               |       0.088495 |    $88.5M |  0.1% |
| Ministry of Labour                                     |       0.045670 |    $45.7M |  0.1% |
| Office of the Premier                                  |       0.015672 |    $15.7M |  0.0% |

## Top-Level Revenue Breakdown

| Revenue Stream                            | Amount (CAD B) | Formatted | Share |
| ----------------------------------------- | -------------: | --------: | ----: |
| Taxation Revenue                          |      45.408644 |   $45.41B | 72.7% |
| Contributions from the Federal Government |      10.137854 |   $10.14B | 16.2% |
| Natural Resource Revenue                  |       2.463438 |    $2.46B |  3.9% |
| Dividends                                 |       2.373796 |    $2.37B |  3.8% |
| Other Revenue                             |       2.074650 |    $2.07B |  3.3% |

## Methodology

Revenue ($62.458B) and ministry expenses ($71.537B) come from the Province of British Columbia Public Accounts 2023/24 Consolidated Revenue Fund (CRF) Supplementary Schedules (Schedule of Net Revenue by Source, p. 5; Schedule of Expense by Group Account Classification, p. 8), matching the exact CRF basis used for British Columbia FY 2024-25 so year-over-year comparisons are apples-to-apples. Debt and interest figures come from the audited Summary Financial Statements (Auditor General report dated August 15, 2024): Net Liabilities/Net Debt $71.257B and Total Provincial Debt $106.971B (Taxpayer-supported $76.002B + Self-supported $30.969B) on Statement of Financial Position (p. 41), and consolidated Interest Expense $3.292B on Statement of Operations (p. 42; CRF Management of Public Funds and Debt is $1.556B). Population is 5,581,127 (Statistics Canada Table 17-10-0009-01, 2023 Q4 estimate). All figures reconcile with 0.000% drift.

## Notes

- CRF Supplementary Schedules (FY 2023/24) aligned with BC FY 2024-25 basis.
- Note: Several BC ministries were renamed/reorganized in late 2024 (e.g., Housing + Municipal Affairs merged; Environment & Energy portfolios split).

## Strict Validation Checks

| Check                             | Severity | Details                                                                                                                                                                                  |
| --------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `metadata_required`               | PASS     | Metadata present (British Columbia, FY 2023-24)                                                                                                                                          |
| `source_url_valid`                | PASS     | Primary source URL verified: https://www2.gov.bc.ca/assets/gov/british-columbians-our-governments/government-finances/public-accounts/2023-24/pa-2023-24-crf-supplementary-schedules.pdf |
| `totals_positive`                 | PASS     | Positive totals: spending=$71.537B, revenue=$62.458B                                                                                                                                     |
| `spending_tree_reconciles`        | PASS     | spending_data leaf sum ($71.5373B) vs sankey.spending ($71.5373B): 0% drift                                                                                                              |
| `revenue_tree_reconciles`         | PASS     | revenue_data leaf sum ($62.4584B) vs sankey.revenue ($62.4584B): 0% drift                                                                                                                |
| `summary_matches_sankey_spending` | PASS     | summary.totalProvincialSpending ($71.5373B) vs sankey.spending ($71.5373B): 0% drift                                                                                                     |
| `ministries_sum_reconciles`       | PASS     | sum(summary.ministries) ($71.5373B) vs summary.totalProvincialSpending ($71.5373B): 0% drift                                                                                             |
| `sankey_total_consistent`         | PASS     | sankey.total ($71.537B) consistent with spending/revenue                                                                                                                                 |
| `leaf_nodes_valid`                | PASS     | All spending and revenue leaf nodes have valid labels and finite amounts                                                                                                                 |
| `typed_numeric_totals`            | PASS     | summary.totalProvincialSpending is stored as a JSON number                                                                                                                               |
