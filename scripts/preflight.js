// Preflight for yubozhao.github.io: run before every push.  node scripts/preflight.js
// Checks the racing rules in the simulation, that the scene really draws, and that every
// chapter panel fits the screen on common sizes. Exits non-zero on any failure.
const path = require('path'), http = require('http'), fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const ROOT = path.resolve(__dirname, '..'), PORT = 8791, SHOTS = process.env.SHOTS || path.join(require('os').tmpdir(), 'preflight');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const SCREENS = [['laptop-13', 1280, 720], ['laptop-14', 1512, 982], ['desktop', 1440, 900], ['wide', 1920, 1080], ['ipad-land', 1180, 820], ['ipad-port', 820, 1180], ['phone', 390, 844]];
(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep) || f === ROOT) f = path.join(ROOT, 'index.html');
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(PORT);
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const fails = [], note = (ok, m) => { console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok) fails.push(m); };
  for (const [name, w, h] of SCREENS) {
    const p = await b.newPage({ viewport: { width: w, height: h } }), errs = [];
    p.on('pageerror', x => errs.push(x.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.text())) errs.push(m.text()); });
    await p.goto('http://localhost:' + PORT + '/'); await p.waitForTimeout(1500);
    if (name === 'desktop') {
      const r = await p.evaluate(() => { const n = race.sample(0).boats.length, rd = race.rounds(), wind = [], off = [];
        for (let i = 0; i < n; i++) { let w = 0, prev = null, best = 1e9; for (let T = rd[i][0] - 90; T < rd[i][0] + 40; T += .25) { const q = race.sample(T).boats[i], a = Math.atan2(q[1] - 640, q[0]); best = Math.min(best, Math.hypot(q[0], q[1] - 640)); if (prev != null) { let d = a - prev; w += Math.atan2(Math.sin(d), Math.cos(d)); } prev = a; } wind.push(Math.round(w * 57.3)); off.push(+best.toFixed(1)); }
        let clr = 1e9; if (race.marks) for (let T = 0; T < race.dur; T += .5) race.sample(T).boats.forEach(q => { for (const m of [race.marks.pin, race.marks.committee]) clr = Math.min(clr, Math.hypot(q[0] - m[0], q[1] - m[1])); });
        let camc = 1e9, camT = 0; for (let T = 0; T < race.dur; T += .5) { const S = race.sample(T); S.boats.forEach(q => { const d = Math.hypot(q[0] - S.cam[0], q[1] - S.cam[1]); if (d < camc) { camc = d; camT = T; } }); }
        const s = race.minSep(); return { n, wind, off, clr, camc, camT, sep: s.min, fin: race.finish, dur: race.dur, fleet: document.getElementById('sea').getAttribute('aria-label') }; });
      note(r.n === 8, 'fleet of ' + r.n);
      note(r.sep >= 12, 'closest two boats ever get: ' + (+r.sep).toFixed(1) + ' m (hull length 10.5 m)');
      note(r.wind.every(x => x > 60), 'all boats leave the mark to port, turning ' + r.wind.join('/') + ' deg around it');
      note(r.off.every(x => x >= 4.5 && x < 25), 'rounding distance off the mark: ' + r.off.join('/') + ' m');
      note(r.fin < r.dur, 'race finishes inside the timeline');
      // desktop: at every chapter's point in the race, no boat or mark sits on the text side of the screen
      await p.evaluate(() => { const f = race.setT; window.__f = f; race.setT = v => f(window.FT != null ? window.FT : v); });
      const lefts = []; for (const K of await p.evaluate(() => race.keys())) { await p.evaluate(K => { window.FT = K; }, K); await p.waitForTimeout(3500); const st = await p.evaluate(() => race.frameStats()); lefts.push(st.left + '/' + st.visible); }
      await p.evaluate(() => { window.FT = null; });
      note(lefts.every(x => x.startsWith('0/') && +x.split('/')[1] >= 2), 'per chapter, boats and marks on the text side / in the open water: ' + lefts.join(' '));
      note(r.camc >= 24, 'closest a boat comes to the camera: ' + r.camc.toFixed(1) + ' m (at ' + Math.round(r.camT) + ' s)');
      note(r.clr >= 9, 'closest any boat passes the finish pin or committee boat: ' + r.clr.toFixed(1) + ' m');
    }
    const fit = await p.evaluate(() => [...document.querySelectorAll('.ch')].map(s => [s.id, Math.round(s.querySelector('.box').getBoundingClientRect().height)]));
    if (h < w) { const lim = h - 56, over = fit.filter(x => x[1] > lim); note(!over.length, name + ' ' + w + 'x' + h + ': panels fit (' + (over.length ? 'too tall: ' + over.map(x => x.join(' ')).join(', ') + ' > ' + lim : 'tallest ' + Math.max(...fit.map(x => x[1]))) + ')'); }
    // the scene draws: boats put bright and dark pixels along the horizon band of the canvas
    for (const i of [0, 3, 5]) {
      await p.evaluate(i => { const e = document.querySelectorAll('.ch')[i]; scrollTo(0, e.offsetTop + e.offsetHeight * .5 - innerHeight / 2); }, i); await p.waitForTimeout(2600);
      await p.screenshot({ path: path.join(SHOTS, name + '-' + i + '.jpg'), quality: 80, type: 'jpeg' });
    }
    { const m = await p.evaluate(() => { const e = document.getElementById('map'), r = e.getBoundingClientRect(), q = document.getElementById('rail').getBoundingClientRect(), c = e.querySelector('canvas'); let ink = 0; if (r.width) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) ink++; } return { w: Math.round(r.width), clear: !r.width || r.top >= q.bottom + 4 || r.right < q.left, inside: !r.width || (r.bottom <= innerHeight && r.right <= innerWidth), ink }; });
      const want = w >= 900 && w > h; note(want ? m.w > 80 && m.clear && m.inside && m.ink > 150 : m.w === 0, name + ': course map ' + (want ? 'shown, clear of the chapter list, drawn (' + m.w + ' px wide)' : 'hidden')); }
    note(!errs.length, name + ': no page errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));
    await p.close();
  }
  await b.close();
  // a browser with no WebGL still gets the whole page, over a still frame
  const b2 = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu', '--disable-3d-apis'] });
  { const p = await b2.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('pageerror', x => errs.push(x.message));
    await p.goto('http://localhost:' + PORT + '/'); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => ({ still: document.getElementById('sea').classList.contains('still'), h1: (document.querySelector('h1') || {}).textContent, ch: document.querySelectorAll('.ch').length, play: getComputedStyle(document.getElementById('play')).display }));
    note(r.still && r.h1 === 'Bo Yu' && r.ch === 7 && r.play === 'none' && !errs.length, 'no WebGL: still frame, all ' + r.ch + ' chapters, no errors' + (errs.length ? ' — ' + errs.join(' | ') : ''));
    await p.screenshot({ path: path.join(SHOTS, 'no-webgl.jpg'), quality: 80, type: 'jpeg' }); await p.close(); }
  await b2.close(); srv.close();
  console.log(fails.length ? '\n' + fails.length + ' check(s) failed' : '\nall checks passed; screenshots in ' + SHOTS);
  process.exit(fails.length ? 1 : 0);
})();
