(async () => {
  const $ = id => document.getElementById(id);
  const grid = $('grid'), q = $('q'), count = $('count'), empty = $('empty'), filters = $('filters'), kinds = $('kinds');
  $('yr').textContent = new Date().getFullYear();

  let data;
  try { data = await (await fetch('projects.json', { cache: 'no-cache' })).json(); }
  catch { grid.textContent = 'Could not load projects.'; return; }

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const hue = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  // Brand-correct names (the generic splitter would turn LyricVision into "Lyric Vision").
  const BRAND = { DarkNotepad: 'Dark Notepad', LyricVision: 'LyricVision', litemap: 'LiteMap', GarageIQ: 'GarageIQ',
    ShowTime: 'ShowTime', RTSPanda: 'RTSPanda', rentalos: 'RentalOS', ImgConvert: 'ImgConvert', QwenPad: 'QwenPad' };
  const prettyName = n => BRAND[n] || n.replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
  const pretty = p => p.title || prettyName(p.name);
  const fmtSize = b => !b ? '' : b >= 1048576 ? (b / 1048576).toFixed(b >= 104857600 ? 0 : 1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const projects = data.projects;
  const kindOf = p => p.open ? 'open' : p.fan ? 'fan' : p.client ? 'client' : 'commercial';
  // Project sites that have no in-browser demo (checked 2026-11-17).
  const SITE_ONLY = new Set(['QwenPad', 'LyricVision', 'GarageIQ', 'fortnite-cosmetics-browser']);

  // stats, derived from real data
  const langs = [...new Set(projects.map(p => p.language).filter(Boolean))];
  const stars = projects.reduce((a, p) => a + (p.stars || 0), 0);
  const open = projects.filter(p => p.open).length;
  const stats = [[projects.length, 'Live projects'], [langs.length, 'Languages'],
    [open === projects.length ? '100%' : open + '/' + projects.length, 'Open source']];
  if (stars > 0) stats.push([stars, 'GitHub stars']);
  for (const [v, l] of stats) { const d = el('div'); d.append(el('dt', null, l), el('dd', null, String(v))); $('stats').append(d); }

  const build = (p, tag) => {
    const card = el('article', tag === 'feature' ? 'feature' : 'card');
    card.style.setProperty('--h', hue(p.name));
    const art = el('div', 'art'); art.append(el('span', null, pretty(p).slice(0, 2).toUpperCase()));
    const img = el('img'); img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
    img.width = 1216; img.height = 512;
    img.src = 'assets/banners/' + (p.banner || p.name) + '.webp';
    img.addEventListener('load', () => art.classList.add('has-img'));
    img.addEventListener('error', () => img.remove());
    art.prepend(img);
    art.setAttribute('aria-hidden', 'true');
    const body = el('div', 'body');
    if (tag === 'feature') body.append(el('span', 'tag', 'Flagship project'));
    // Explicit titles are already brand-cased (e.g. "248Tech.com"), so they skip the CSS capitalize.
    body.append(el('h3', p.title ? 'as-is' : null, pretty(p)), el('p', 'desc', p.description || 'No description yet.'));
    const meta = el('div', 'meta');
    if (p.commercial) meta.append(el('span', 'chip', 'Commercial'));
    if (p.fan) meta.append(el('span', 'chip', 'Fan Project'));
    if (p.client) meta.append(el('span', 'chip', p.company ? 'Company Site' : 'Client Work'));
    if (p.language) meta.append(el('span', 'chip', p.language));
    for (const t of (p.topics || []).slice(0, 3)) meta.append(el('span', 'chip dim', t));
    if (p.stars) meta.append(el('span', 'chip dim', '★ ' + p.stars));
    const actions = el('div', 'actions');
    // Sites without an in-browser demo get an honest label; demos use sample data, not a live server.
    // Client work and the company site link the real production site.
    const label = p.client ? 'Visit live site' : SITE_ONLY.has(p.name) ? 'Project site' : 'Try demo';
    const live = el('a', 'btn primary', label); live.href = p.demo || p.site; live.rel = 'noopener';
    // Open-source projects link their repo; commercial products (private source) link their product site.
    // Fan projects and client work (private source) have only the one link, so no second button.
    actions.append(live);
    if (!p.fan && !p.client) {
      const second = el('a', 'btn', p.repo ? 'Source' : 'Product site');
      second.href = p.repo || p.site; second.rel = 'noopener';
      actions.append(second);
    }
    body.append(meta, actions);
    // Latest release download (resolved at build time; absent when there is nothing to download).
    if (p.download) {
      const d = p.download;
      const kind = d.kind === 'source' ? 'source .zip' : '.' + d.file.split('.').pop().toLowerCase();
      const size = fmtSize(d.size);
      const info = [d.version, kind, size].filter(Boolean).join(' · ');
      const dl = el('a', 'btn dl', '↓ Download'); dl.href = d.url; dl.rel = 'noopener';
      dl.append(el('span', 'dlinfo', info));
      dl.title = d.file + (size ? ' · ' + size : '');
      dl.setAttribute('aria-label', 'Download ' + pretty(p) + ' ' + info);
      body.append(dl);
    }
    card.append(art, body);
    return card;
  };

  // flagships: shown in this order above the grid (same three as the GitHub profile)
  const FEATURED = ['Mastermind-7DTD-AI-Server-Manager', 'RTSPanda', 'RentalOS-Showcase'];
  const feats = FEATURED.map(n => projects.find(p => p.name === n)).filter(Boolean);
  if (feats.length) {
    for (const f of feats) $('feature').append(build(f, 'feature'));
    $('featured').hidden = false;
  }

  const rest = projects.filter(p => !feats.includes(p));
  const cards = rest.map(p => {
    const c = build(p);
    c.dataset.lang = p.language || '';
    c.dataset.kind = kindOf(p);
    c.dataset.text = [p.name, p.title || '', p.description, p.language, ...(p.topics || [])].join(' ').toLowerCase();
    grid.append(c);
    return c;
  });

  // license filters: open source (OSI license) vs commercial/proprietary
  let kind = '';
  const KINDS = [['', 'All'], ['open', 'Open source'], ['commercial', 'Commercial'], ['client', 'Websites']];
  const nKind = k => rest.filter(p => !k || kindOf(p) === k).length;
  if (nKind('open') && nKind('commercial')) {
    for (const [k, label] of KINDS) {
      if (k && !nKind(k)) continue;
      const b = el('button', 'fchip', label); b.type = 'button';
      b.append(el('span', 'n', String(nKind(k))));
      b.setAttribute('aria-pressed', String(k === kind));
      b.addEventListener('click', () => {
        kind = k;
        for (const x of kinds.children) x.setAttribute('aria-pressed', String(x === b));
        filter();
      });
      kinds.append(b);
    }
  } else kinds.hidden = true;

  // language filters
  let lang = '';
  const restLangs = [...new Set(rest.map(p => p.language).filter(Boolean))];
  if (restLangs.length > 1) {
    for (const l of ['', ...restLangs]) {
      const b = el('button', 'fchip', l || 'All'); b.type = 'button';
      b.setAttribute('aria-pressed', String(l === lang));
      b.addEventListener('click', () => {
        lang = l;
        for (const x of filters.children) x.setAttribute('aria-pressed', String(x === b));
        filter();
      });
      filters.append(b);
    }
  } else filters.hidden = true;

  function filter() {
    const s = q.value.trim().toLowerCase();
    let n = 0;
    for (const c of cards) {
      const show = (!s || c.dataset.text.includes(s)) && (!lang || c.dataset.lang === lang) && (!kind || c.dataset.kind === kind);
      c.hidden = !show; if (show) n++;
    }
    count.textContent = n + (n === 1 ? ' project' : ' projects');
    empty.hidden = n > 0;
  }
  q.addEventListener('input', filter);
  filter();

  const t = $('gen');
  t.textContent = new Date(data.generated).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  t.dateTime = data.generated;

  // ---- lines of code widget ----
  const loc = data.loc;
  if (loc && loc.total) {
    const sec = document.getElementById('loc'); sec.hidden = false;
    const fmt = n => n.toLocaleString('en-US');
    const repos = Object.entries(loc.repos).sort((a, b) => b[1].total - a[1].total);
    document.getElementById('loc-repos').textContent = repos.length;
    const langs = Object.entries(loc.languages).sort((a, b) => b[1] - a[1]);
    const bar = document.getElementById('loc-bar'), legend = document.getElementById('loc-legend'), segs = [];
    const pct = n => { const p = n / loc.total * 100; return p < 0.1 ? '<0.1%' : p.toFixed(p < 10 ? 1 : 0) + '%'; };
    langs.forEach(([name, n], i) => {
      const color = 'hsl(' + Math.round((i * 137.5 + 215) % 360) + ' 72% 60%)';
      const seg = el('i'); seg.style.background = color; seg.style.flexBasis = '0%'; seg.title = name + ': ' + fmt(n) + ' lines'; seg.dataset.i = i; bar.append(seg); segs.push([seg, n]);
      const li = el('li'); li.style.setProperty('--c', color); li.dataset.i = i;
      const w = el('span', 'w'); const f = el('i'); f.style.width = Math.max(2, n / langs[0][1] * 100) + '%'; w.append(f);
      li.append(el('span', 'dot'), el('span', 'ln', name), el('b', null, pct(n)), w); legend.append(li);
    });
    const hl = i => { bar.classList.toggle('dim', i != null); legend.classList.toggle('dim', i != null);
      document.querySelectorAll('#loc-bar i, #loc-legend li').forEach(x => x.classList.toggle('hot', i != null && x.dataset.i === String(i))); };
    for (const x of [bar, legend]) { x.addEventListener('pointerover', ev => { const t = ev.target.closest('[data-i]'); if (t) hl(t.dataset.i); }); x.addEventListener('pointerleave', () => hl(null)); }
    const list = document.getElementById('loc-list'), max = repos[0][1].total;
    for (const [name, r] of repos) {
      const li = el('li'), tr = el('div', 'tr'), fill = el('i'); fill.style.width = (r.total / max * 100) + '%'; tr.append(fill);
      li.append(el('span', 'nm', name), tr, el('span', 'ct', fmt(r.total))); list.append(li);
    }
    const numEl = document.getElementById('loc-total');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const play = () => {
      segs.forEach(([s, n]) => { s.style.flexBasis = (n / loc.total * 100) + '%'; });
      if (reduce) { numEl.textContent = fmt(loc.total); return; }
      const t0 = performance.now(), dur = 1600;
      const tick = now => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); numEl.textContent = fmt(Math.round(loc.total * e)); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    };
    numEl.textContent = fmt(loc.total);
    if ('IntersectionObserver' in window && !reduce) {
      numEl.textContent = '0';
      new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { play(); o.disconnect(); } }, { threshold: .3 }).observe(sec);
    } else play();
  }
})();
