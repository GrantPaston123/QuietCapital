# Quiet Capital · Deal radar

[Open the dashboard](https://grantpaston123.github.io/QuietCapital/) · [View scan history](https://github.com/GrantPaston123/QuietCapital/actions)

The screen covers 47 selected US-listed issuers, tilted toward consumer names. The default view includes dated equity market caps of $100M–$2B. Manually sourced cap estimates link to Stock Analysis with observation dates. This is a research shortlist and has no order routing, private passenger tracking, real-time prices or verified bid forecasts.

## Data flow

GitHub Actions checks SEC submissions roughly every two hours during US weekday filing hours (12:23–02:23 UTC, eight scheduled scans per US business day). Schedules can be delayed. The FINRA daily CNMS feed is enabled by default. SEC updates need the SEC_AGENT Actions secret with a declared name and monitored contact. The GitHub runner received HTTP 403 on initial SEC requests. Without access, run the scanner locally and import the result or commit snapshot.json. No SEC refresh is assumed. It pauses between requests, aborts on 403/429 and retains the last committed snapshot on broad failure. Individually missing submissions are listed on the page. Balance sheets use matching USD XBRL periods and may predate filing activity. The job checks financials during daytime scans or when a company's latest filing date changes. No credentials are required to browse.

The HTTPS page requests the latest volume.json and snapshot.json from main on load and checks every five minutes while visible. When a new scan appears, select Load new data to preserve your place until ready. Refresh retrieves the latest committed scan, not a direct SEC call. GitHub caching may delay availability. Local files use the embedded fallback until refreshed manually. Saved research stays in local browser storage. A Pages rebuild is unnecessary for data-only commits.

## Statistics

history.py reads SEC quarterly master indexes from 2022 Q3 through 2026 Q3. At each quarter start from 2023 Q1 through 2026 Q3, identify issuers with a recent 10-Q or 10-K and no selected public deal filings in the preceding 180 days. Group by 13D or amendment, at least six 8-Ks, and S-3, S-3ASR or 424B5 activity. Count the fraction with at least one PREM14A, DEFM14A or SC 14D9 over the next 90 calendar days. Eight groups are fixed. No model training on prices. Rate column uses 2023–25, with a separate 2026 Q1–Q3 comparison. The review score is a separate heuristic. See Method in the dashboard.

Historical matches span issuer sizes, sectors and listing statuses. They do not control for valuation or liquidity. An issuer can appear in multiple quarters. Approximate Wilson intervals assume independence. Historical indexes can contain corrections. A 13D can identify an investor or subject. Filings can follow public announcements, cover buyers or involve failed deals. Neither a prediction of a new bid nor a probability of closing can be inferred directly. Check the public news record and latest filings. The scenario lab uses your own assumptions; its example is hypothetical.

## Maintenance

Run with Python 3.10+ in the repo root. Set SEC_AGENT to your organization and monitored contact before running your own instance. See [SEC fair access](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data).

- python3 scan.py updates snapshot.json. Use QC_FACTS=yes to force balance-sheet refresh.
- python3 history.py /path/to/cache rebuilds history.json from about 450 MB of SEC indexes.
- Edit ciks.txt for coverage and caps.json for ticker-specific [USD millions, ISO date]. Unknown caps appear under All sizes.
- python3 embed.py updates the offline HTML after changing caps, history or coverage. Commit the resulting files together.
- pip install playwright followed by playwright install chromium and python3 smoke.py tests the shipped offline baseline and a simulated refresh. Update fixture counts when changing coverage.

FINRA volume.py uses up to 31 trading days of CNMS files, comparing the latest volume with the median of up to 30 prior available sessions, requiring at least five. Short share uses ShortVolume divided by TotalVolume. This excludes exchange activity. It is not short interest and does not affect historical rates.

## Trader tools

Start with Growth + volume. It intersects Growth + cash with the unusual volume screen. One or both lists can be empty. All screens use dated observations, with no inference about trade direction. Volume uses the median of up to 30 preceding available sessions, requiring five. Compare the stock’s ratio with the median across all tracked tickers. Unusual means at least 1.25 times own median and at least 1.15 times that group ratio. A position in either list is not a forecast.

earnings.py compares periods from the same SEC filing, allowing fiscal year shifts of 350–380 days and period lengths within eight days. It looks for quarterly figures on 10-Qs and annual figures on 10-Ks. Cash metrics use fiscal year to date. Missing tags stay missing. Cash after capital spending deducts purchases of property and equipment from operating cash flow, before any financing needs. Dated cap and SEC figures do not update with FINRA.

Test a trade uses manual inputs only. A total loss can exceed your scenario budget. The journal stores hypothetical entries and exits only in the local browser. Clearing browser data deletes those records. No share prices are fetched or orders transmitted.

Edit trader.js and run python3 embed.py to update the single-file build. Smoke tests target the bundled sample data.

## Price scenarios

The Discover screen ranks the $100M–$2B subset by FINRA off-exchange volume vs the median of up to 30 prior sessions. Quiet moves require 1.5× or higher volume and an absolute move below 2% on the same day. Stocktwits discovery uses reported market cap in millions on NYSE, NASDAQ and AMEX from its trending list. Ranks include other asset types. Prices, ranges and session fields come from the Stock Analysis Dec 21, 2026 close. There is no background price subscription. Update prices.json and run python3 embed.py to replace the offline quote set. Keep the time and source for each observation.

Quote & news opens separately sandboxed TradingView quote and headline panels, which can be delayed or unavailable. The chart provider has no access to the scenario form. Direct market links remain available. Optional personal Finnhub quote requests are on demand, sent directly from the visitor's browser. A user-supplied key stays in memory until cleared or reloaded. Check the provider's terms and account permissions. The smoke test mocks that endpoint. HTTPS scripts on this origin must be trusted. Never commit a personal key.

Starting prices can be overridden. Example future price = starting price × (1 + sales change) × (1 + change in the price-to-sales ratio). This assumes constant shares. The base uses the last comparable year-over-year sales change rounded to whole points and capped at ±8%, or zero if unavailable. The other cases add or subtract 10 points of growth and change valuation by ±15%. This is a sensitivity exercise with arbitrary shocks, no assigned probabilities and no backtested target accuracy. The separate buyout slider assumes the selected premium and successful closing. A profit goal is gross and based on fractional shares. The paper journal models whole shares separately.

Edit scenarios.js then run python3 embed.py. Test using python3 smoke.py.

## What’s brewing

Select a company, then What’s brewing. All sources use different observation windows. This is a public-record monitor, with no claim of advance knowledge. Activity does not change the statistical model. Selected case cards suppress filing odds for known public situations. Check newer filings before acting.

- ownership.py uses [EDGAR submissions](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) and public filing XML. Run with a declared SEC_AGENT contact. The last successful ownership snapshot stays visible unless a newer one is available. Hosted SEC requests have been denied before and are disabled without that secret. Never publish the raw local EDGAR cache.
- Purchases and sales count priced P and S non-derivative transactions in original Form 4 filings submitted over 30 calendar days. Not all are exchange trades. Direct buyer counts use the first reporting CIK for direct purchases excluding filings marked 10b5-1. No look-through of joint ownership. Check Form 4/A and transaction notes manually. 144s indicate proposed sales only. 13D and amendments use 90 days and show first party, first reported percentage and selected Item 4 keywords. Terms may be negated or hypothetical.
- pulse.py checks [ApeWisdom](https://apewisdom.io/api/) for WallStreetBets and stocks, Stocktwits trending symbols and company-specific Google News RSS metadata. Run python3 pulse.py --all for a complete pass. The scheduled workflow refreshes social sources and rotates through 12 companies per pass. No ranking means no detected match within the returned pages. Headline keywords can be wrong or stale. The feed keeps at most four matches per issuer from a 30-day search. Unavailable sources retain their prior check time. Check for updates reads GitHub snapshots, not the original providers. Public visitors can read data files. Verify provider permissions before commercial reuse.
- consensus.json records a limited set of public TipRanks forecast observations checked Dec 21, 2026, in order [analyst count, mean, high, low]. No TipRanks API token or continuous access. cases.json contains dated editorial cross-checks. Neither is refreshed automatically.
- Flight activity accepts licensed organization-level aggregates locally only. This optional file is separate from the regional tracker. File format is a JSON array of objects with ticker, organization, month (YYYY-MM), count. Supply seven consecutive completed months per pair. Counts are not proof that a company visit or discussion occurred.
- signals.js, consensus.json, cases.json, pulse.json and ownership.json are bundled by python3 embed.py. Run python3 test_signals.py for the shipped data and browser checks.

## Regional air traffic

aviation.py queries the [ADSB.lol API](https://www.adsb.lol/docs/open-data/api) and FAA NAS status. Aircraft data © ADSB.lol contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derived aggregate dataset is available under the same license in airports.json. Sample counts are aircraft with a position no older than 60 seconds, air pressure altitude between 0 and 12,000 feet, ground speed above 40 knots, and no military flag within a 10 nautical mile circle. A type list estimates the business jet subset. Aircraft can repeat across timestamps. Region names describe sampled areas only. No identifiers, passengers, ownership or meeting inferences. GitHub Actions attempts updates twice per hour. The browser checks the repository every five minutes while visible. Failed regions retain dated samples.

Edit dashboard.js and dashboard.css and run python3 embed.py. Run python3 test_dashboard.py with Playwright Chromium installed.
