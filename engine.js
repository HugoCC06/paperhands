/* Paperhands engine: everything here is deterministic from a seed string,
   so every player gets the same chart on the same date with no server. */
(function (root) {
  'use strict';

  var TICKS = 150;      // total points on the chart
  var START = 20;       // points already visible when play begins
  var MAX_BUYS = 3;     // round trips allowed per chart
  var CASH = 10000;

  function xmur3(str) {
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    };
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Fictional companies only.
  var COMPANIES = [
    ['MOON', 'Moonbase Logistics'], ['YOLO', 'Yolo Leisure Group'], ['BEAN', 'Bean There Coffee'],
    ['ZAPP', 'Zapp Scooters'], ['NAPS', 'Napster Mattress Co'], ['DOGE', 'Good Boy Pet Foods'],
    ['FOMO', 'Fomo Events'], ['RAMN', 'Midnight Ramen Holdings'], ['SOCK', 'Lost Sock Laundry'],
    ['HYPE', 'Hypebeast Sneakers'], ['TACO', 'Taco Tuesday Inc'], ['WIFI', 'Free Wifi Cafes'],
    ['GOAT', 'Goat Yoga Studios'], ['KALE', 'Kale Me Maybe'], ['NUKE', 'Pocket Reactor Energy'],
    ['BOTS', 'Butler Robotics'], ['SURF', 'Surf Shack Rentals'], ['CHIP', 'Crisp Semiconductors'],
    ['OATS', 'Oat Couture Milk'], ['LAVA', 'Lava Lamp Revival'], ['PLNT', 'Plant Parent Supply'],
    ['DRIP', 'Drip Irrigation Tech'], ['BIKE', 'Tandem Mobility'], ['MEME', 'Meme Archive Media'],
    ['JETS', 'Budget Jetpacks'], ['SNAX', 'Midnight Snax'], ['GLOW', 'Glow Worm Lighting'],
    ['ORCA', 'Orca Shipping Lines'], ['PIXL', 'Pixel Pets Studio'], ['BREW', 'Garage Brew Works'],
    ['TOFU', 'Tofu Dynamics'], ['RAVE', 'Silent Rave Systems'], ['MINT', 'Mint Condition Resale'],
    ['FUSE', 'Fuse Battery Labs'], ['YETI', 'Yeti Cold Storage'], ['KITE', 'Kite Wind Power'],
    ['PAWS', 'Paws & Claws Vets'], ['ECHO', 'Echo Karaoke Bars'], ['RUST', 'Rust Belt Robotics'],
    ['NOVA', 'Nova Space Tours']
  ];

  var GOOD = [
    'takeover bid lands', 'earnings smash forecasts', 'huge new contract signed',
    'product goes viral', 'regulator gives the green light', 'celebrity investor buys in',
    'record sales weekend', 'rival goes bust', 'surprise dividend announced', 'big bank upgrades to buy'
  ];
  var BAD = [
    'earnings miss badly', 'CEO quits suddenly', 'product recall ordered',
    'regulator opens a probe', 'biggest customer walks away', 'factory shut for a month',
    'accounting questions raised', 'short seller publishes report', 'profit warning issued', 'big bank downgrades to sell'
  ];

  function generate(seedStr) {
    var rnd = mulberry32(xmur3(seedStr)());
    var pick = function (arr) { return arr[Math.floor(rnd() * arr.length)]; };
    var gauss = function () { return (rnd() + rnd() + rnd() + rnd() - 2) * 1.7320508; };

    var co = pick(COMPANIES);
    var price = Math.round((8 + rnd() * rnd() * 380) * 100) / 100;

    // Market "moods": stretches with their own trend and choppiness.
    var drift = new Array(TICKS), vol = new Array(TICKS);
    var t = 0;
    while (t < TICKS) {
      var len = 14 + Math.floor(rnd() * 26);
      var d = (rnd() - 0.47) * 0.008;
      var v = 0.006 + rnd() * 0.011;
      for (var i = t; i < Math.min(TICKS, t + len); i++) { drift[i] = d; vol[i] = v; }
      t += len;
    }

    // News: a headline appears, and a few ticks later the price reacts.
    // "Confirmed" news is right 9 times in 10. "Rumour" is right 6 times in 10.
    var news = [];
    var count = 3 + (rnd() < 0.4 ? 1 : 0);
    var slot = (TICKS - START - 24) / count;
    for (var n = 0; n < count; n++) {
      var at = Math.floor(START + 6 + n * slot + rnd() * (slot - 12));
      var good = rnd() < 0.5;
      var confirmed = rnd() < 0.45;
      var honest = rnd() < (confirmed ? 0.9 : 0.6);
      var dir = (good ? 1 : -1) * (honest ? 1 : -1);
      var size = 0.011 + rnd() * 0.012;
      var lag = 3 + Math.floor(rnd() * 3);
      for (var k = at + lag; k < Math.min(TICKS, at + lag + 7); k++) drift[k] += dir * size;
      news.push({
        at: at, good: good, confirmed: confirmed, honest: honest,
        text: (confirmed ? 'Confirmed: ' : 'Rumour: ') + pick(good ? GOOD : BAD)
      });
    }

    var prices = [price];
    for (var j = 1; j < TICKS; j++) {
      price = Math.round(price * (1 + drift[j] + vol[j] * gauss()) * 100) / 100;
      if (price < 0.5) price = 0.5;
      prices.push(price);
    }
    return { ticker: co[0], name: co[1], prices: prices, news: news };
  }

  // Best possible result with at most `k` round trips, trading from START onward.
  function perfect(prices, k) {
    var hold = [], flat = [];
    for (var i = 0; i <= k; i++) { hold.push(0); flat.push(i === 0 ? 1 : 1); }
    // flat[j] = best cash multiple having completed j round trips; hold[j] = best shares while in trip j
    for (var t = START; t < prices.length; t++) {
      var p = prices[t];
      for (var j = k; j >= 1; j--) {
        if (hold[j] * p > flat[j]) flat[j] = hold[j] * p;
        if (flat[j - 1] / p > hold[j]) hold[j] = flat[j - 1] / p;
      }
    }
    return flat[k] - 1;
  }

  function holdReturn(prices) {
    return prices[prices.length - 1] / prices[START] - 1;
  }

  var RANKS = [
    { min: 0.90, name: 'Diamond hands', icon: '💎' },
    { min: 0.72, name: 'Shark', icon: '🦈' },
    { min: 0.52, name: 'Sharp', icon: '🎯' },
    { min: 0.32, name: 'Swing trader', icon: '🏄' },
    { min: 0.14, name: 'Tourist', icon: '📸' },
    { min: 0.0001, name: 'Bag holder', icon: '🎒' }
  ];

  function rank(ret, best) {
    if (ret <= 0) return ret === 0 ? { name: 'Sat on the sidelines', icon: '🪑' } : { name: 'Paper hands', icon: '🧻' };
    var capture = best > 0 ? ret / best : 0;
    for (var i = 0; i < RANKS.length; i++) if (capture >= RANKS[i].min) return RANKS[i];
    return RANKS[RANKS.length - 1];
  }

  var api = {
    TICKS: TICKS, START: START, MAX_BUYS: MAX_BUYS, CASH: CASH,
    generate: generate, perfect: perfect, holdReturn: holdReturn, rank: rank
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
