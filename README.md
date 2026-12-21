# Quiet Capital

Open index.html directly in a browser. No install, account, database, API key or recurring cost is needed to explore the included snapshot. Use the ticker buttons to inspect flags, open original records, check alternative explanations and model a trade. Watchlist, assumptions and checks are browser-local and may be unavailable in private browsing. Imported scans last until reload.

## Lovable and GitHub

1. At https://lovable.dev choose Import project, then Upload code and select QuietCapital.zip. Ask Lovable to preserve the static index.html and the embedded data markers, with no backend. Preview before publishing. Lovable may transform source files during import.
2. Connect GitHub through the project's Git sync settings. First connection creates a new repo. Check the synced files against this ZIP. If Lovable changes the HTML structure, keep the scanner in a separate local copy and use Load SEC scan with the resulting snapshot.json. Lovable may omit dotfolders and Python. Publishing updates may require publishing again.
3. For a direct GitHub route, extract the ZIP into a fresh repository including .github. For personal, noncommercial research you can use GitHub Pages from main and /(root) on a public repository. All committed data becomes public. Keep credentials outside the repo. Check hosting terms before commercial use.
4. Docs https://docs.lovable.dev/features/projects/import-project and https://docs.lovable.dev/integrations/github

## Refresh the filing feed

With Python 3.10+ in this directory on macOS or Linux, replace the example contact with your actual name and monitored email.

    SEC_AGENT='Your Organization your@email.example' python3 scan.py

The script fetches SEC submissions with spacing between calls. It updates snapshot.json and embeds the snapshot and caps into index.html. Keep the original HTML markers. Inspect any missing CIKs. Errors can reduce coverage. A 403 or 429 stops the run. Respect SEC fair access and do not run overlapping jobs. Read https://www.sec.gov/search-filings/edgar-application-programming-interfaces

The optional .github/workflows/scan.yml runs manually or on weekdays at 23:17 UTC. In a direct copy of the repository, set an Actions repository secret named SEC_AGENT with the same contact string. Enable Actions and allow the job to write to the branch. Test with Actions → Refresh SEC snapshot → Run workflow. Without the secret the refresh step skips. Branch protection may prevent push. Check Actions quotas and disable scheduling if needed. A bot commit may not trigger a Pages build. Use the updated snapshot.json from GitHub with Load SEC scan or redeploy manually. The hosted dashboard shows its snapshot date.

Edit ciks.txt to change the universe using numeric SEC CIKs. Maintain caps.json by hand as ticker mapped to [USD market cap in millions, "YYYY-MM-DD"]. The scanner does not fetch market prices. It uses the first ticker returned by the SEC. Check share classes and symbol changes yourself. Unknown sizes appear under All sizes. Rounded starter figures from Stock Analysis link to each company's market-cap page. Verify updated values and redistribution rights before public use. The scan date records retrieval, not a guarantee of up-to-date upstream records.

## Research safeguards

The filing score is a heuristic queue, with exact weights and decay shown under Method. It reads form and item metadata only, one category per filing. Amendments can repeat old information. Read the full text including exhibits. Check both issuer and filer in EDGAR if a filing index link is unavailable. Transaction flags may refer to announced deals. No live aircraft, hedge fund trading, options, market quotes, trained probabilities or automated trading. Small companies can be illiquid. Allow for spreads, gaps, commissions and delays.

Scenario assumptions use three mutually exclusive 90-day outcomes. Use the conditional failure field for bids that do not close by the horizon, including pending deals marked at their horizon value. The example inputs are arbitrary for every ticker. Break-even refers to expected return versus zero. At a flat payoff changing bid odds has no effect. This calculator models unleveraged shares, not options.

Before estimating probabilities, archive dated snapshots, label first public bid announcements within 90 days and include companies with no deal and delisted companies. Exclude already announced bids, separate overlapping windows and test on later years. Compare against size and sector baselines. Report precision, calibration, false positives and net returns after realistic costs. This starter list is too small for validation.

## Smoke test

Open index.html. On the original snapshot expect 12 default rows, 4 below $100M and 16 under All sizes. Save a company and toggle Watchlist. Load snapshot.json and try the example in the scenario lab. Expected return should be −2.65%, break-even odds 24.1%. Test invalid odds above 100. Clear the example before entering your estimates.

Optional automated checks for the original snapshot require Playwright. Run pip install playwright, playwright install chromium, then python smoke.py in the extracted directory.
