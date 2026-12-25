# Quebec — FY 2023-24 Public Accounts

This dataset was deterministically built from official Public Accounts figures using `scripts/ingest/build-jurisdiction.ts` and verified under strict accounting reconciliation (`<= 0.5%` tolerance).

## Overview

- **Jurisdiction ID:** `provincial/quebec/2024`
- **Level:** provincial
- **Fiscal Year:** 2023-24
- **Source Table Unit:** millions (converted to CAD billions)
- **Accounting Basis:** PSAS Consolidated Financial Statements
- **Population:** 8,948,540

## Official Sources

- [Public Accounts 2023-2024 — Volume 1: Consolidated Financial Statements of the Gouvernement du Québec](https://cdn-contenu.quebec.ca/cdn-contenu/adm/min/finances/publications-adm/Comptes-publics/EN/CPTEN_vol1-2023-2024.pdf) — Audited Consolidated Statement of Operations (p. 81), Financial Position (p. 82), Note 4 Revenue (p. 97), and Appendix 2 Expenditure by Portfolio (p. 187)
- [Gouvernement du Québec — Public Accounts Portal](https://www.quebec.ca/en/government/public-finances/budget-public-accounts/public-accounts) — Official publication portal for Public Accounts volumes

## Accounting Reconciliation

| Metric                          | Reported (CAD B) | Tree / Component Sum (CAD B) |  Drift | Status  |
| ------------------------------- | ---------------: | ---------------------------: | -----: | ------- |
| Total Spending                  |       151.535000 |                   151.535000 | 0.000% | PASS    |
| Total Revenue                   |       145.541000 |                   145.541000 | 0.000% | PASS    |
| Ministries Sum vs Summary Total |       151.535000 |                   151.535000 | 0.000% | PASS    |
| Surplus / (Deficit)             |        -5.994000 |                    -5.994000 |      — | Deficit |

## Key Fiscal Figures

| Metric                    |                     Value |
| ------------------------- | ------------------------: |
| Total Spending            |                  $151.53B |
| Total Revenue             |                  $145.54B |
| Budget Balance            |                   -$5.99B |
| Per-Capita Spending       |                   $16,934 |
| Debt Servicing / Interest | $9.98B (6.86% of revenue) |
| Net Debt                  |                  $220.02B |
| Total Debt                |                  $287.59B |

## Top-Level Spending Breakdown

| Department / Ministry                           | Amount (CAD B) | Formatted | Share |
| ----------------------------------------------- | -------------: | --------: | ----: |
| Health and Social Services                      |      61.000000 |      $61B | 40.3% |
| Education                                       |      20.058000 |   $20.06B | 13.2% |
| Higher Education                                |      10.476000 |   $10.48B |  6.9% |
| Debt Service                                    |       9.982000 |    $9.98B |  6.6% |
| Family                                          |       8.917000 |    $8.92B |  5.9% |
| Transport and Sustainable Mobility              |       6.700000 |    $6.70B |  4.4% |
| Employment and Social Solidarity                |       5.728000 |    $5.73B |  3.8% |
| Municipal Affairs and Housing                   |       4.914000 |    $4.91B |  3.2% |
| Economy, Innovation and Energy                  |       3.830000 |    $3.83B |  2.5% |
| Finance                                         |       3.750000 |    $3.75B |  2.5% |
| Public Security                                 |       2.750000 |    $2.75B |  1.8% |
| Environment, Climate Change, Wildlife and Parks |       2.431000 |    $2.43B |  1.6% |
| Culture and Communications                      |       2.121000 |    $2.12B |  1.4% |
| Justice                                         |       1.903000 |    $1.90B |  1.3% |
| Agriculture, Fisheries and Food                 |       1.502000 |    $1.50B |  1.0% |
| Natural Resources and Forests                   |       1.486000 |    $1.49B |  1.0% |
| Treasury Board and Government Administration    |       1.040000 |    $1.04B |  0.7% |
| Executive Council                               |       0.916000 |     $916M |  0.6% |
| Immigration, Francization and Integration       |       0.562000 |     $562M |  0.4% |
| Tourism                                         |       0.497000 |     $497M |  0.3% |
| Labour                                          |       0.209000 |     $209M |  0.1% |
| Cybersecurity and Digital Affairs               |       0.205000 |     $205M |  0.1% |
| International Relations and La Francophonie     |       0.182000 |     $182M |  0.1% |
| National Assembly                               |       0.181000 |     $181M |  0.1% |
| Persons Designated by the National Assembly     |       0.135000 |     $135M |  0.1% |
| French Language                                 |       0.060000 |      $60M |  0.0% |

## Top-Level Revenue Breakdown

| Revenue Stream                      | Amount (CAD B) | Formatted | Share |
| ----------------------------------- | -------------: | --------: | ----: |
| Income and Property Taxes           |      62.948000 |   $62.95B | 43.3% |
| Federal Government Transfers        |      30.876000 |   $30.88B | 21.2% |
| Consumption Taxes                   |      27.083000 |   $27.08B | 18.6% |
| Miscellaneous Revenue               |      13.505000 |   $13.51B |  9.3% |
| Duties, Permits and Royalties       |       5.888000 |    $5.89B |  4.0% |
| Revenue from Government Enterprises |       5.241000 |    $5.24B |  3.6% |

## Methodology

All revenue, expenditure, portfolio, object, and debt figures are taken directly from the audited Consolidated Financial Statements in the Public Accounts of the Gouvernement du Québec 2023-2024 (Volume 1), prepared under Canadian public sector accounting standards and audited by the Auditor General of Québec. Portfolio spending and object breakdowns (Remuneration, Transfers, Operating, Doubtful Accounts and Other Allowances) come from Appendix 2 (p. 187), Debt Service ($9.982B) comes from Statement of Operations (p. 81), and Net Debt ($220.016B) and Debts ($287.594B) come from Statement of Financial Position (p. 82). Population uses Statistics Canada Table 17-10-0009-01 (2023 Q4 estimate: 8,948,540). All figures reconcile with 0.000% drift.

## Notes

- Audited Consolidated Financial Statements (Volume 1), FY ended March 31, 2024.
- Portfolio names match Quebec FY 2024-25 identically for year-over-year comparison.

## Strict Validation Checks

| Check                             | Severity | Details                                                                                                                                              |
| --------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `metadata_required`               | PASS     | Metadata present (Quebec, FY 2023-24)                                                                                                                |
| `source_url_valid`                | PASS     | Primary source URL verified: https://cdn-contenu.quebec.ca/cdn-contenu/adm/min/finances/publications-adm/Comptes-publics/EN/CPTEN_vol1-2023-2024.pdf |
| `totals_positive`                 | PASS     | Positive totals: spending=$151.535B, revenue=$145.541B                                                                                               |
| `spending_tree_reconciles`        | PASS     | spending_data leaf sum ($151.5350B) vs sankey.spending ($151.5350B): 0% drift                                                                        |
| `revenue_tree_reconciles`         | PASS     | revenue_data leaf sum ($145.5410B) vs sankey.revenue ($145.5410B): 0% drift                                                                          |
| `summary_matches_sankey_spending` | PASS     | summary.totalProvincialSpending ($151.5350B) vs sankey.spending ($151.5350B): 0% drift                                                               |
| `ministries_sum_reconciles`       | PASS     | sum(summary.ministries) ($151.5350B) vs summary.totalProvincialSpending ($151.5350B): 0% drift                                                       |
| `sankey_total_consistent`         | PASS     | sankey.total ($151.535B) consistent with spending/revenue                                                                                            |
| `leaf_nodes_valid`                | PASS     | All spending and revenue leaf nodes have valid labels and finite amounts                                                                             |
| `typed_numeric_totals`            | PASS     | summary.totalProvincialSpending is stored as a JSON number                                                                                           |
