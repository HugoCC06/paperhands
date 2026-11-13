(function () {
  'use strict';
  var E = window.Engine, CFG = window.PAPERHANDS_CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var TICK_MS = 280, FAST_MS = 35;
  var C = { ink: '#1C1D4D', line: '#E9DFC6', mint: '#2FD48F', mintSoft: 'rgba(47,212,143,.22)', coral: '#FF5D73', sun: '#FFD23F', lilac: '#8D8FE0' };

  /* ---------- dates ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dayIndex(s) { var p = s.split('-'); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5); }
  function today() { return dateStr(new Date()); }
  function chartNo(s) { return dayIndex(s) - dayIndex(CFG.LAUNCH_DATE) + 1; }
  function shiftDay(s, n) { var p = s.split('-'); return dateStr(new Date(+p[0], +p[1] - 1, +p[2] + n)); }

  /* ---------- storage ---------- */
  var KEY = 'paperhands.v1';
  var store = { days: {}, live: null, practice: { date: '', n: 0 }, pro: false, seenHelp: false };
  try { var raw = localStorage.getItem(KEY); if (raw) store = Object.assign(store, JSON.parse(raw)); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }

  function streak() {
    var d = today();
    if (!store.days[d]) d = shiftDay(d, -1);
    var n = 0;
    while (store.days[d]) { n++; d = shiftDay(d, -1); }
    return n;
  }

  /* ---------- formatting ---------- */
  function pct(x) { return (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(1) + '%'; }
  function money(x) { return '$' + Math.round(x).toLocaleString('en-US'); }

  /* ---------- chart drawing ---------- */
  function fit(cv) {
    var dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }

  // opts: { upto, trades, news, range:{lo,hi}, mystery, compact }
  function draw(cv, prices, opts) {
    var f = fit(cv), ctx = f.ctx, w = f.w, h = f.h;
    var upto = opts.upto, padL = 10, padR = opts.compact ? 12 : 18, padT = opts.compact ? 14 : 58, padB = opts.compact ? 12 : 22;
    var lo = opts.range.lo, hi = opts.range.hi;
    var X = function (i) { return padL + (w - padL - padR) * i / (E.TICKS - 1); };
    var Y = function (p) { return padT + (h - padT - padB) * (1 - (p - lo) / (hi - lo)); };
    ctx.clearRect(0, 0, w, h);

    // graph-paper grid
    ctx.strokeStyle = C.line; ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = 24; gx < w; gx += 24) { ctx.moveTo(gx + .5, 0); ctx.lineTo(gx + .5, h); }
    for (var gy = 24; gy < h; gy += 24) { ctx.moveTo(0, gy + .5); ctx.lineTo(w, gy + .5); }
    ctx.stroke();

    // "play starts here" marker
    if (!opts.compact || opts.mystery) {
      ctx.setLineDash([3, 5]); ctx.strokeStyle = C.lilac; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(X(E.START), padT - 6); ctx.lineTo(X(E.START), h - padB + 6); ctx.stroke();
      ctx.setLineDash([]);
    }

    // shaded stretches where the player is holding
    (opts.trades || []).forEach(function (t) {
      var end = t.s == null ? upto : t.s;
      var win = prices[end] >= prices[t.b];
      ctx.fillStyle = win ? C.mintSoft : 'rgba(255,93,115,.18)';
      ctx.fillRect(X(t.b), 0, Math.max(2, X(end) - X(t.b)), h);
    });

    // price line
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = C.ink; ctx.lineWidth = opts.compact ? 2.5 : 3.5;
    ctx.beginPath();
    for (var i = 0; i <= upto; i++) { if (i === 0) ctx.moveTo(X(i), Y(prices[i])); else ctx.lineTo(X(i), Y(prices[i])); }
    ctx.stroke();

    if (opts.mystery) {
      ctx.setLineDash([2, 9]); ctx.strokeStyle = C.lilac; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(X(upto), Y(prices[upto])); ctx.lineTo(w - padR, Y(prices[upto])); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.ink; ctx.font = '800 30px "Bricolage Grotesque", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('?', (X(upto) + w) / 2, Y(prices[upto]) - 12);
    }

    // news flags along the bottom
    (opts.news || []).forEach(function (n) {
      if (n.at > upto) return;
      ctx.fillStyle = n.good ? C.mint : C.coral;
      ctx.beginPath(); ctx.arc(X(n.at), h - 9, opts.compact ? 4 : 5, 0, 7); ctx.fill();
    });

    // buy / sell markers
    (opts.trades || []).forEach(function (t) {
      marker(ctx, X(t.b), Y(prices[t.b]), 'B', C.mint, C.ink, opts.compact);
      if (t.s != null) marker(ctx, X(t.s), Y(prices[t.s]), 'S', C.coral, '#fff', opts.compact);
    });

    // live dot
    if (!opts.compact && !opts.done) {
      var cx = X(upto), cy = Y(prices[upto]);
      ctx.fillStyle = 'rgba(255,210,63,.45)'; ctx.beginPath(); ctx.arc(cx, cy, 12, 0, 7); ctx.fill();
      ctx.fillStyle = C.sun; ctx.strokeStyle = C.ink; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, 7); ctx.fill(); ctx.stroke();
    }
  }

  function marker(ctx, x, y, letter, bg, fg, compact) {
    var r = compact ? 8 : 12;
    ctx.fillStyle = bg; ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = fg; ctx.font = '800 ' + (compact ? 10 : 14) + 'px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(letter, x, y + .5); ctx.textBaseline = 'alphabetic';
  }

  function rangeOf(prices, upto) {
    var lo = Infinity, hi = -Infinity;
    for (var i = 0; i <= upto; i++) { if (prices[i] < lo) lo = prices[i]; if (prices[i] > hi) hi = prices[i]; }
    var span = Math.max(hi - lo, hi * 0.04);
    return { lo: lo - span * 0.14, hi: hi + span * 0.14 };
  }

  /* ---------- screens ---------- */
  function show(id) {
    ['home', 'game', 'result'].forEach(function (s) { $(s).classList.toggle('hidden', s !== id); });
    window.scrollTo(0, 0);
  }

  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.add('hidden'); }, 1900);
  }

  function openSheet(html) {
    $('sheetBody').innerHTML = html; $('sheetWrap').classList.remove('hidden'); $('sheetClose').focus();
  }
  function closeSheet() { $('sheetWrap').classList.add('hidden'); }

  function countdown() {
    var now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    var s = Math.max(0, Math.floor((next - now) / 1000));
    return Math.floor(s / 3600) + 'h ' + pad(Math.floor(s % 3600 / 60)) + 'm ' + pad(s % 60) + 's';
  }

  /* ---------- home ---------- */
  var loadedDay = today();
  function renderHome() {
    var d = today(), data = E.generate('paperhands-' + d), played = store.days[d];
    $('homeDay').textContent = 'Chart ' + chartNo(d);
    $('homeDate').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    $('streakNum').textContent = streak();
    if (played) {
      $('homeNote').textContent = 'You traded $' + data.ticker + ' today and finished ' + pct(played.ret) + '.';
      $('playBtn').textContent = 'See your result';
      draw($('teaser'), data.prices, { upto: E.TICKS - 1, trades: played.trades, range: rangeOf(data.prices, E.TICKS - 1), compact: true, done: true });
    } else {
      $('homeNote').textContent = "Today's stock is hidden until you start. Everyone in the world gets the same one.";
      $('playBtn').textContent = "Play today's chart";
      draw($('teaser'), data.prices, { upto: E.START, range: rangeOf(data.prices, E.START), compact: true, mystery: true, done: true });
    }
    show('home');
  }

  /* ---------- the run ---------- */
  var run = null;

  function startRun(mode) {
    var d = today();
    var seed = mode === 'daily' ? 'paperhands-' + d : 'practice-' + Date.now() + '-' + Math.random();
    run = {
      mode: mode, date: d, data: E.generate(seed), tick: E.START,
      cash: E.CASH, shares: 0, buys: 0, trades: [], range: null, newsUntil: -1, fast: false
    };
    if (mode === 'daily') { store.live = { date: d, tick: run.tick, trades: [] }; save(); }
    else { if (store.practice.date !== d) store.practice = { date: d, n: 0 }; store.practice.n++; save(); }
    run.range = rangeOf(run.data.prices, run.tick);
    $('gTicker').textContent = '$' + run.data.ticker;
    $('gName').textContent = run.data.name;
    $('gMode').textContent = mode === 'daily' ? 'Chart ' + chartNo(d) : 'Practice';
    $('news').classList.remove('show');
    $('gHint').textContent = 'Tap Buy to put your whole pot in. Tap Sell to cash out.';
    show('game');
    paint();
    schedule();
  }

  function schedule() {
    clearInterval(run.timer);
    run.timer = setInterval(step, run.fast ? FAST_MS : TICK_MS);
  }

  function holding() { return run.shares > 0; }
  function potValue() { return holding() ? run.shares * run.data.prices[run.tick] : run.cash; }

  function step() {
    if (!run) return;
    run.tick++;
    var p = run.data.prices;
    run.data.news.forEach(function (n) {
      if (n.at === run.tick) {
        $('news').innerHTML = n.text + '<small>' + (n.confirmed ? 'Confirmed news is right about 9 times in 10' : 'Rumours are right about 6 times in 10') + '</small>';
        $('news').classList.add('show'); run.newsUntil = run.tick + 15;
      }
    });
    if (run.tick === run.newsUntil) $('news').classList.remove('show');

    // ease the vertical range so the chart never jumps
    var target = rangeOf(p, run.tick);
    run.range.lo += (target.lo - run.range.lo) * 0.35;
    run.range.hi += (target.hi - run.range.hi) * 0.35;
    if (p[run.tick] > run.range.hi) run.range.hi = p[run.tick] * 1.01;
    if (p[run.tick] < run.range.lo) run.range.lo = p[run.tick] * 0.99;

    if (run.mode === 'daily' && run.tick % 5 === 0) { store.live.tick = run.tick; save(); }
    if (run.tick >= E.TICKS - 1) { finish(); return; }
    paint();
  }

  function trade() {
    if (!run || run.tick >= E.TICKS - 1) return;
    var price = run.data.prices[run.tick];
    if (holding()) {
      run.cash = run.shares * price; run.shares = 0;
      var t = run.trades[run.trades.length - 1]; t.s = run.tick;
      var gain = price / run.data.prices[t.b] - 1;
      $('gHint').textContent = 'Sold at ' + price.toFixed(2) + ' for ' + pct(gain) + '.';
      if (run.buys >= E.MAX_BUYS) { run.fast = true; schedule(); $('gHint').textContent += ' No buys left, so skipping to the close.'; }
    } else if (run.buys < E.MAX_BUYS) {
      run.shares = run.cash / price; run.cash = 0; run.buys++;
      run.trades.push({ b: run.tick, s: null });
      $('gHint').textContent = 'Bought at ' + price.toFixed(2) + '. Your pot now moves with the price.';
    } else return;
    if (navigator.vibrate) navigator.vibrate(12);
    if (run.mode === 'daily') { store.live.trades = run.trades; store.live.tick = run.tick; save(); }
    paint();
  }

  function paint() {
    var p = run.data.prices, price = p[run.tick], prev = p[run.tick - 1];
    draw($('chart'), p, { upto: run.tick, trades: run.trades, news: run.data.news, range: run.range });
    var pe = $('gPrice'); pe.textContent = price.toFixed(2);
    pe.className = 'price ' + (price > prev ? 'up' : price < prev ? 'down' : '');
    var v = potValue(), ve = $('gValue');
    ve.textContent = money(v); ve.className = v > E.CASH + .5 ? 'up' : v < E.CASH - .5 ? 'down' : '';
    var dots = '';
    for (var i = 0; i < E.MAX_BUYS; i++) dots += '<i class="' + (i < run.buys ? 'used' : '') + '"></i>';
    $('gBuys').innerHTML = dots;
    var left = Math.ceil((E.TICKS - 1 - run.tick) * TICK_MS / 1000);
    $('gTime').textContent = '0:' + pad(left);
    var b = $('tradeBtn');
    if (holding()) { b.textContent = 'Sell'; b.className = 'big trade sell'; b.disabled = false; }
    else if (run.buys < E.MAX_BUYS) { b.textContent = 'Buy'; b.className = 'big trade buy'; b.disabled = false; }
    else { b.textContent = 'No buys left'; b.className = 'big trade buy'; b.disabled = true; }
  }

  function finish() {
    clearInterval(run.timer);
    var p = run.data.prices, last = E.TICKS - 1;
    if (holding()) { run.cash = run.shares * p[last]; run.shares = 0; run.trades[run.trades.length - 1].s = last; }
    var res = { ret: run.cash / E.CASH - 1, trades: run.trades };
    if (run.mode === 'daily') { store.days[run.date] = res; store.live = null; save(); }
    var mode = run.mode, data = run.data, date = run.date;
    run = null;
    renderResult(mode, date, data, res);
  }

  // If someone closed the tab mid-chart, score it from where they left.
  function settleAbandoned() {
    var L = store.live;
    if (!L) return;
    if (!store.days[L.date]) {
      var p = E.generate('paperhands-' + L.date).prices, mult = 1;
      var trades = (L.trades || []).map(function (t) {
        var s = t.s == null ? Math.max(L.tick, t.b) : t.s; mult *= p[s] / p[t.b]; return { b: t.b, s: s };
      });
      store.days[L.date] = { ret: mult - 1, trades: trades };
    }
    store.live = null; save();
  }

  /* ---------- result ---------- */
  var lastShare = '';
  function renderResult(mode, date, data, res) {
    var p = data.prices, hold = E.holdReturn(p), best = E.perfect(p, E.MAX_BUYS), rk = E.rank(res.ret, best);
    $('rIcon').textContent = rk.icon;
    $('rRank').textContent = rk.name;
    $('rSub').textContent = (mode === 'daily' ? 'Chart ' + chartNo(date) : 'Practice chart') + ', $' + data.ticker + ' ' + data.name;
    var big = $('rRet'); big.textContent = pct(res.ret); big.className = 'res-big ' + (res.ret > 0 ? 'up' : res.ret < 0 ? 'down' : '');
    $('vYou').textContent = pct(res.ret); $('vHold').textContent = pct(hold); $('vBest').textContent = pct(best);
    var w = function (x) { return Math.max(3, Math.min(100, x / best * 100)) + '%'; };
    ['bYou', 'bHold', 'bBest'].forEach(function (id) { $(id).style.width = '0'; });
    setTimeout(function () { $('bYou').style.width = w(res.ret); $('bHold').style.width = w(hold); $('bBest').style.width = '100%'; }, 60);

    var fake = data.news.filter(function (n) { return !n.honest; });
    $('rNews').textContent = fake.length
      ? 'Fake news today: ' + fake.map(function (n) { return '"' + n.text.replace(/^\w+: /, '') + '"'; }).join(' and ') + '. The price went the other way.'
      : 'Every headline today turned out to be true.';

    var squares = res.trades.length ? res.trades.map(function (t) { return p[t.s] >= p[t.b] ? '🟩' : '🟥'; }).join('') : '⬜';
    lastShare = 'Paperhands ' + (mode === 'daily' ? '#' + chartNo(date) : 'practice') + ' ' + rk.icon + '\n' +
      pct(res.ret) + ' (market ' + pct(hold) + ')\n' + squares + ' ' + rk.name + '\n' + location.origin + location.pathname;

    $('streakNum').textContent = streak();
    $('proCard').classList.toggle('hidden', !CFG.PRO_URL || store.pro);
    if (CFG.PRO_URL) { $('proLink').href = CFG.PRO_URL; $('proLink').textContent = 'Get Pro, ' + CFG.PRO_PRICE_LABEL; }
    show('result');
    draw($('resChart'), p, { upto: E.TICKS - 1, trades: res.trades, news: data.news, range: rangeOf(p, E.TICKS - 1), compact: true, done: true });
  }

  function share() {
    if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) { navigator.share({ text: lastShare }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(lastShare).then(function () { toast('Copied. Paste it anywhere.'); }, function () { toast('Could not copy'); });
    else toast('Could not copy');
  }

  /* ---------- practice + Pro ---------- */
  function practice() {
    var d = today(), used = store.practice.date === d ? store.practice.n : 0;
    if (!store.pro && used >= CFG.FREE_PRACTICE_PER_DAY) {
      openSheet('<h2>That\'s today\'s free practice done</h2><p>You get ' + CFG.FREE_PRACTICE_PER_DAY + ' practice charts a day. They reset at midnight, along with a new daily chart.</p>' +
        (CFG.PRO_URL ? '<a class="big mint" target="_blank" rel="noopener" href="' + CFG.PRO_URL + '">Get unlimited practice, ' + CFG.PRO_PRICE_LABEL + '</a><p style="text-align:center;margin-top:10px"><button class="link" data-act="code">I have a code</button></p>' : ''));
      return;
    }
    startRun('practice');
  }

  function codeSheet() {
    openSheet('<h2>Enter your Pro code</h2><p>It came with your receipt.</p><input id="codeIn" autocomplete="off" autocapitalize="characters" placeholder="Your code"><button class="big yellow" data-act="redeem">Unlock Pro</button>');
    $('codeIn').focus();
  }

  function redeem() {
    var code = ($('codeIn').value || '').trim().toUpperCase();
    if (!code || !window.crypto || !crypto.subtle) { toast('Enter the code from your receipt'); return; }
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)).then(function (buf) {
      var hex = Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      if ((CFG.PRO_CODE_HASHES || []).indexOf(hex) >= 0) {
        store.pro = true; save(); closeSheet(); $('proCard').classList.add('hidden'); toast('Pro unlocked');
      } else toast('That code is not valid');
    });
  }

  /* ---------- sheets ---------- */
  function helpSheet() {
    openSheet('<h2>How to play</h2><ul class="how">' +
      '<li><span class="chip">📈</span><span>A stock chart draws itself over 36 seconds. Tap <b>Buy</b> to put your whole $10,000 pot in.</span></li>' +
      '<li><span class="chip">💸</span><span>Tap <b>Sell</b> to cash out. You can buy 3 times per chart, so pick your moments.</span></li>' +
      '<li><span class="chip">📰</span><span>Headlines pop up before the price reacts. Confirmed news is right about 9 times in 10. Rumours only 6 in 10.</span></li>' +
      '<li><span class="chip">🌍</span><span>Everyone gets the same chart each day. A new one arrives at midnight.</span></li>' +
      '</ul><button class="big yellow" data-act="close">Got it</button>');
  }

  function statsSheet() {
    var keys = Object.keys(store.days).sort(), n = keys.length, wins = 0, sum = 0, best = -Infinity, beat = 0, maxS = 0, cur = 0, prev = null;
    keys.forEach(function (k) {
      var r = store.days[k].ret; sum += r; if (r > 0) wins++; if (r > best) best = r;
      if (r > E.holdReturn(E.generate('paperhands-' + k).prices)) beat++;
      cur = prev && dayIndex(k) - dayIndex(prev) === 1 ? cur + 1 : 1; if (cur > maxS) maxS = cur; prev = k;
    });
    openSheet('<h2>Your stats</h2>' + (n ? '<div class="grid4">' +
      '<div><b>' + n + '</b><span>charts played</span></div>' +
      '<div><b>' + Math.round(wins / n * 100) + '%</b><span>finished in profit</span></div>' +
      '<div><b>' + pct(sum / n) + '</b><span>average return</span></div>' +
      '<div><b>' + pct(best) + '</b><span>best day</span></div>' +
      '<div><b>' + Math.round(beat / n * 100) + '%</b><span>beat buy and hold</span></div>' +
      '<div><b>' + streak() + ' / ' + maxS + '</b><span>streak now / longest</span></div></div>'
      : '<p>Play today\'s chart and your numbers show up here.</p>') +
      '<button class="big yellow" data-act="close">Close</button>');
  }

  /* ---------- wiring ---------- */
  $('playBtn').onclick = function () {
    var d = today();
    if (store.days[d]) renderResult('daily', d, E.generate('paperhands-' + d), store.days[d]);
    else startRun('daily');
  };
  $('practiceHomeBtn').onclick = practice;
  $('practiceBtn').onclick = practice;
  $('tradeBtn').onclick = trade;
  $('shareBtn').onclick = share;
  $('helpBtn').onclick = helpSheet;
  $('statsBtn').onclick = statsSheet;
  $('codeBtn').onclick = codeSheet;
  $('sheetClose').onclick = closeSheet;
  $('sheetWrap').addEventListener('click', function (e) {
    if (e.target === $('sheetWrap')) return closeSheet();
    var act = e.target.getAttribute && e.target.getAttribute('data-act');
    if (act === 'close') closeSheet(); else if (act === 'code') codeSheet(); else if (act === 'redeem') redeem();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeSheet();
    if ((e.code === 'Space' || e.key === 'Enter') && run && e.target === document.body) { e.preventDefault(); trade(); }
  });
  window.addEventListener('resize', function () { if (run) paint(); });

  setInterval(function () {
    var txt = 'Next chart in ' + countdown();
    $('homeNext').textContent = txt; $('resNext').textContent = txt;
    // a new day started while the page was open: show the new chart
    if (today() !== loadedDay && !run) { loadedDay = today(); renderHome(); }
  }, 1000);

  settleAbandoned();
  var boot = function () { renderHome(); if (!store.seenHelp) { store.seenHelp = true; save(); helpSheet(); } };
  var booted = false, once = function () { if (!booted) { booted = true; boot(); } };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(once, once);
  setTimeout(once, 1200);
})();
