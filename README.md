# Paperhands

Daily stock-guessing game. You see a company's share price chart and time frame; each wrong guess unlocks a hint (sector, CEO, HQ & founded, what they do, ticker). Six guesses.

- `index.html` + `bank.json` — the whole game. Turn on GitHub Pages (Settings → Pages → deploy from `main`, root).
- The daily puzzle is picked from the date, so a new company appears every midnight with no server. When the bank runs out it reshuffles with new time frames.
- `.github/workflows/refresh-data.yml` rebuilds `bank.json` every Monday with the latest prices.
- To add or fix a company, edit `build/meta_current.txt` (`TICKER|CEO|description`) or `build/meta_removed.txt`. New S&P 500 members need a line in `meta_current.txt` before they show up.

Price data: Yahoo Finance via the public `leofabien/sp500-data` repo (weekly closes, adjusted for splits and dividends). HQ and founding year: `datasets/s-and-p-500-companies`.
