# Paperhands

One chart a day. Three trades. A daily browser game: a fictional stock chart draws itself over 36 seconds, headlines pop up (some of them fake), and you get three buys to beat the market. Everyone gets the same chart each day, then shares their score.

No server, no database, no build step, no API keys. It's four static files.

## Put it on GitHub Pages

1. Create a new **public** repository on GitHub (for example `paperhands`).
2. Upload every file in this folder to it (drag and drop on the repo page works), including `.nojekyll`.
3. In the repo go to **Settings → Pages**, set **Source** to "Deploy from a branch", pick `main` and `/ (root)`, and save.
4. After a minute the game is live at `https://YOUR-USERNAME.github.io/paperhands/`.

## How the daily chart updates itself

There is nothing to update. The chart is generated in the player's browser from the date (`engine.js`), so `2026-11-14` always produces the same chart for everyone and a different one from `2026-11-13`. A new chart appears at each player's local midnight, forever.

Don't edit the generator in `engine.js` after launch: changing it changes every past and future chart.

## Settings (`config.js`)

| Setting | What it does |
| --- | --- |
| `LAUNCH_DATE` | Day 1. Chart numbers count from here. |
| `FREE_PRACTICE_PER_DAY` | Free practice charts per day. |
| `PRO_URL` | Your checkout link. Empty hides everything about Pro. |
| `PRO_PRICE_LABEL` | Text on the Pro button. |
| `PRO_CODE_HASHES` | Hashes of unlock codes you give buyers. |

## Getting paid

**Pro (one-time payment).** Create a payment link in Stripe, Lemon Squeezy or Gumroad and paste it into `PRO_URL`. Put an unlock code in the receipt / thank-you page. In `config.js` store only the hash of that code. To make a hash, open the browser console on any page and run:

```js
crypto.subtle.digest('SHA-256', new TextEncoder().encode('YOURCODE'))
  .then(b => console.log([...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')))
```

Codes are compared in capitals, so hash the capitalised version. Pro currently unlocks unlimited practice charts.

Be aware: this is a static site, so the lock is an honesty lock. Someone technical can bypass it. That is normal for small web games at launch. If the game takes off, move the check to a small backend (Supabase works) so codes are verified server-side.

**Ads.** `index.html` has an empty `<div id="ad-slot">` at the bottom of the page for an ad network snippet.

## Files

- `index.html` page structure
- `style.css` the look
- `engine.js` chart generator, scoring, ranks (deterministic)
- `game.js` screens, drawing, saving progress in the browser
- `config.js` settings
