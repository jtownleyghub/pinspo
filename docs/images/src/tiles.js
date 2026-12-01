// Draws made-up "pin" thumbnails for the README images.
// They are abstract landing pages, not real Pins, so no one else's work ends up in the repo.
(function () {
  const PALETTES = [
    { bg: '#111318', fg: '#F3F4F6', a: '#E5484D', s: '#2A2E37' },
    { bg: '#F1EEE8', fg: '#1D1B18', a: '#B85A2B', s: '#DED6C8' },
    { bg: '#FFFFFF', fg: '#0F1218', a: '#2F5BFF', s: '#E6EAF3' },
    { bg: '#0E1A14', fg: '#E9F2EC', a: '#7BD88F', s: '#22352A' },
    { bg: '#F7F7F5', fg: '#111111', a: '#111111', s: '#E2E2DD' },
    { bg: '#1B1033', fg: '#F1ECFF', a: '#B69CFF', s: '#33245C' },
    { bg: '#FFF3EA', fg: '#2A160C', a: '#FF6A2B', s: '#F4D9C6' },
    { bg: '#E8EDF2', fg: '#16202B', a: '#3D7A99', s: '#CFD9E2' },
  ];

  function rng(seed) {
    let s = (seed * 2654435761) >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  const bar = (w, h, c, extra = '') => `<i style="display:block;width:${w}%;height:${h}%;background:${c};border-radius:999px;${extra}"></i>`;
  const block = (h, bg, extra = '') => `<i style="display:block;width:100%;height:${h}%;background:${bg};border-radius:4%;${extra}"></i>`;

  function body(n, p, r) {
    const img = `linear-gradient(${Math.floor(r() * 360)}deg, ${p.a}, ${p.s})`;
    const nav = `<b style="display:flex;justify-content:space-between;align-items:center;height:5%">${bar(14, 70, p.fg)}<b style="display:flex;gap:6%;width:40%;height:100%;align-items:center">${bar(30, 45, p.s)}${bar(30, 45, p.s)}${bar(30, 45, p.s)}</b></b>`;
    const lines = (k, w0) => Array.from({ length: k }, (_, i) => bar(w0 - i * 9 - r() * 10, 2.4, p.s, 'margin-top:3%')).join('');
    const btn = `<i style="display:block;width:30%;height:5%;background:${p.a};border-radius:999px;margin-top:6%"></i>`;
    const v = n % 3;
    if (v === 0) {
      return nav + `<b style="display:block;height:5%"></b>` + bar(88, 6, p.fg) + bar(64, 6, p.fg, 'margin-top:3%') + lines(3, 80) + btn +
        `<b style="display:block;height:6%"></b>` + block(38, img);
    }
    if (v === 1) {
      return nav + `<b style="display:block;height:4%"></b>` + block(44, img) +
        bar(80, 5.5, p.fg, 'margin-top:7%') + bar(56, 5.5, p.fg, 'margin-top:3%') + lines(2, 74) + btn;
    }
    const cell = `<i style="display:block;height:100%;background:${p.s};border-radius:6%"></i>`;
    return nav + `<b style="display:block;height:5%"></b>` +
      `<b style="display:grid;grid-template-columns:1.1fr 1fr;gap:6%;height:44%"><b style="display:flex;flex-direction:column;justify-content:center">${bar(96, 10, p.fg)}${bar(70, 10, p.fg, 'margin-top:8%')}${bar(80, 5, p.s, 'margin-top:10%')}${bar(60, 5, p.s, 'margin-top:6%')}</b>${block(100, img)}</b>` +
      `<b style="display:grid;grid-template-columns:1fr 1fr;gap:6%;height:30%;margin-top:8%">${cell}${cell}${cell}${cell}</b>`;
  }

  // n: tile number. opts.pick: highlight it. opts.source: 'P' (Pinterest) or 'M' (Mobbin).
  window.pinTile = function (n, opts = {}) {
    const r = rng(n + 7);
    const p = PALETTES[(n * 5 + 3) % PALETTES.length];
    const cls = 'tile' + (opts.pick ? ' pick' : '');
    return `<div class="${cls}"><div class="tile-page" style="background:${p.bg}">${body(n, p, r)}</div>` +
      `<span class="num">${n}</span><span class="src">${opts.source || 'P'}</span></div>`;
  };

  window.fillSheet = function (el, { count = 24, picks = [], mobbin = [] } = {}) {
    el.innerHTML = Array.from({ length: count }, (_, i) => {
      const n = i + 1;
      return window.pinTile(n, { pick: picks.includes(n), source: mobbin.includes(n) ? 'M' : 'P' });
    }).join('');
  };
})();
