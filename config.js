/* Settings you can change without touching the game code. */
window.PAPERHANDS_CONFIG = {
  // Day 1 of the game. Chart numbers count up from here. Don't change after launch.
  LAUNCH_DATE: '2026-11-13',

  // Free practice charts per day (after the daily chart is played).
  FREE_PRACTICE_PER_DAY: 3,

  // --- Getting paid ---
  // Paste a Stripe Payment Link / Lemon Squeezy / Gumroad checkout URL here
  // and a "Get Pro" button appears. Leave empty to hide everything about Pro.
  PRO_URL: '',
  PRO_PRICE_LABEL: '£4 once',

  // Unlock codes you give to buyers. Store only the SHA-256 hash of each code
  // (see README for the one-liner to make a hash). Anyone entering a matching
  // code gets Pro on that device.
  PRO_CODE_HASHES: []
};
