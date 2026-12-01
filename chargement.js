/* Life RPG — écran de chargement « Braises » (v2.10).
   La nuit au feu de camp devant la cabane : chaque braise s'envole et allume un pixel du titre LIFE RPG.
   Le titre n'existe pas avant ; quand il est complet, l'écran s'efface et le jeu apparaît.
   Autonome : chargé avant les autres scripts, il ne dépend ni d'app.js ni de monde.js.
   Progression réelle = fichiers chargés + événement load ; durée minimale MIN_BUILD pour que le titre ait le temps de se créer.
   Toucher l'écran passe directement au jeu. */
(function(){
  const MIN_BUILD = 1.3;   // s : temps minimal de création du titre (ajustable)
  const FLIGHT = .55;      // s : vol d'une braise
  const HOLD = .35;        // s : titre complet affiché avant de s'effacer
  const FADE = .4;         // s : fondu de sortie

  const wrap = document.createElement('div');
  wrap.id = 'chargement';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b1030;transition:opacity ' + FADE + 's ease;touch-action:none';
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;image-rendering:crisp-edges';
  const cap = document.createElement('div');
  cap.style.cssText = "position:absolute;left:0;right:0;text-align:center;font-family:'Press Start 2P',monospace;font-size:9px;line-height:1.9;color:#fff6e0;text-shadow:2px 2px 0 #1a1222;pointer-events:none;padding:0 16px";
  wrap.appendChild(cv); wrap.appendChild(cap);
  (document.body || document.documentElement).appendChild(wrap);
  const ctx = cv.getContext('2d');

  let W = 135, H = 260, S = 3;
  function resize(){ S = (window.innerWidth || 390) / W; H = Math.max(200, Math.round((window.innerHeight || 844) / S)); cv.width = W; cv.height = H; layout = null; }

  const R = Math.round;
  const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(R(x), R(y), Math.max(0, R(w)), Math.max(0, R(h))); };
  const hex = c => [1,3,5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => { t = Math.max(0, Math.min(1, t)); const A = hex(a), B = hex(b); return '#' + A.map((v, i) => R(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  function rng(seed){ let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function disc(x, y, r, c){ for (let dy = -r; dy <= r; dy++){ const w = Math.floor(Math.sqrt(r * r - dy * dy + r * .6)); px(x - w, y + dy, 2 * w + 1, 1, c); } }
  const ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;

  // Police pixel du logo (5×7)
  const GL = {
    L:['#....','#....','#....','#....','#....','#....','#####'],
    I:['#####','..#..','..#..','..#..','..#..','..#..','#####'],
    F:['#####','#....','#....','####.','#....','#....','#....'],
    E:['#####','#....','#....','####.','#....','#....','#####'],
    R:['####.','#...#','#...#','####.','#.#..','#..#.','#...#'],
    P:['####.','#...#','#...#','####.','#....','#....','#....'],
    G:['.####','#....','#....','#.###','#...#','#...#','.###.'],
  };
  function titlePix(cx, ty, k){
    const out = [];
    ['LIFE', 'RPG'].forEach((ln, li) => {
      const x0 = R(cx - (ln.length * 6 - 1) * k / 2), y0 = ty + li * 9 * k;
      [...ln].forEach((ch, ci) => GL[ch].forEach((row, r) => [...row].forEach((c, col) => { if (c === '#') out.push({x: x0 + (ci * 6 + col) * k, y: y0 + r * k, r, k}); })));
    });
    return out;
  }
  const goldRow = r => r < 2 ? '#ffe98a' : r < 5 ? '#ffd23f' : '#f0a020';

  function ridge(x, seed){ return .55 * Math.sin(x / 17 + seed) + .3 * Math.sin(x / 7.3 + seed * 2) + .15 * Math.sin(x / 3.1 + seed * 3); }
  function pine(x, y, h, c, cd){ px(x, y - 2, 1, 2, cd); for (let i = 0; i < h; i++){ const hw = Math.floor(i * .42); px(x - hw, y - 2 - h + i, 2 * hw + 1, 1, i % 3 === 2 ? cd : c); } }

  // Héros assis (profil droit), mêmes couleurs que dans l'appli
  const PAL = {h:'#5a3a22', s:'#f0c090', S:'#d8a070', e:'#2a1a12', p:'#ff6b9a', P:'#d84a78', w:'#ffffff'};
  const TOP = ['.hhhh..','hhhhhh.','hhssss.','hsssess','.sssss.','..sss..','.ssss..','.sSss..','.sSss..','.sSss..'];
  const SIT = ['.pppsss','..PP.s.','.....s.','.....ww'];
  function sprite(rows, x, y){ rows.forEach((row, r) => [...row].forEach((c, i) => { if (c !== '.') px(x + i, y + r, 1, 1, mix(PAL[c], '#ff8a3a', .18)); })); }

  // État
  const r0 = rng(5);
  const stars = Array.from({length: 60}, () => [r0(), r0() * .55, r0() * 6]);
  const trees = Array.from({length: 5}, (_, i) => [.78 + i * .052 + r0() * .03, 12 + (r0() * 8 | 0)]);
  let layout = null, pix = [], order = [], lit = [], ph = [], next = 0, fly = [], amb = [], smoke = [];
  function doLayout(){
    const k = 3, ty = R(H * .09);
    pix = titlePix(W / 2, ty, k);
    const r = rng(9);
    order = pix.map((_, i) => i).sort(() => r() - .5);
    lit = pix.map(() => null); ph = pix.map(() => r() * 6.28); next = 0; fly = [];
    layout = {titleBottom: ty + 16 * k};
  }

  // Progression réelle : ressources chargées / attendues, puis window.load
  const expected = 5;   // maplibre, sons, monde, app + polices
  let loaded = 0, pageLoaded = false;
  document.addEventListener('load', e => { const n = e.target && e.target.tagName; if (n === 'SCRIPT' || n === 'LINK') loaded++; }, true);
  window.addEventListener('load', () => { pageLoaded = true; });
  const real = () => pageLoaded ? 1 : Math.min(.92, .1 + loaded / expected);

  let t = 0, last = performance.now(), p = 0, tDone = null, leaving = false, skipped = false;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  wrap.addEventListener('click', () => { skipped = true; });

  function leave(){
    if (leaving) return; leaving = true;
    wrap.style.opacity = '0'; wrap.style.pointerEvents = 'none';
    setTimeout(() => { wrap.remove(); window.removeEventListener('resize', resize); }, FADE * 1000 + 50);
  }

  function frame(now){
    if (leaving) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    if (!layout) doLayout();
    if (skipped || reduce && pageLoaded){ leave(); return; }
    // le titre avance au rythme du vrai chargement, jamais plus vite que MIN_BUILD
    p = Math.min(real(), t / MIN_BUILD, 1);
    draw(dt);
    requestAnimationFrame(frame);
  }

  function draw(dt){
    const N = pix.length, hz = R(H * .64), G = R(H * .78), fx = R(W * .6), fy = G + 8;
    for (let y = 0; y < hz + 10; y += 2) px(0, y, W, 2, mix('#0b1030', '#3a2440', Math.floor(y / (hz + 10) * 8) / 8));
    for (const [x, y, s] of stars){ ctx.globalAlpha = .4 + .6 * Math.abs(Math.sin(t * .8 + s)); px(x * W, y * H, 1, 1, s < 1.5 ? '#ffe9a8' : '#ffffff'); }
    ctx.globalAlpha = 1;
    disc(R(W * .88), R(H * .06), 5, '#f4f1d8'); disc(R(W * .88) + 3, R(H * .06) - 2, 4, '#0b1030');
    // montagnes enneigées, collines, sol
    for (let x = 0; x < W; x++){
      const y = R(hz - 13 * (ridge(x, .4) + 1) / 2 * 1.6);
      px(x, y, 1, H - y, '#2c2e58'); px(x, y, 1, 1, '#4a4c80');
      const snow = R(hz - 13 * 1.05) + (x * 7 % 3); if (y < snow) px(x, y, 1, snow - y, '#8a90b8');
    }
    for (let x = 0; x < W; x++){ const y = R(hz + 8 + 3 * Math.sin(x / 15) + 2 * Math.sin(x / 6)); px(x, y, 1, G - y, '#1c3326'); px(x, y, 1, 1, '#2a4a36'); }
    px(0, G, W, H - G, '#1f3a24'); px(0, G, W, 1, '#2f5234');
    for (let x = 3; x < W; x += 7) px(x + (x % 3), G + 4 + (x * 5) % Math.max(1, H - G - 6), 1, 1, '#2f5234');
    for (const [x, h] of trees) pine(R(x * W), G + 1, h, '#14261c', '#0e1c14');
    // cabane, fenêtre allumée, fumée
    const c0 = R(W * .05), cw = 30, gy = G + 2;
    px(c0, gy - 15, cw, 15, '#4a2e1a'); for (let y = gy - 15; y < gy; y += 3) px(c0, y, cw, 1, '#5e3a22');
    for (let i = 0; i < 10; i++) px(c0 - 3 + i, gy - 16 - i, cw + 6 - 2 * i, 1, i % 3 ? '#5a1e14' : '#46160e');
    px(c0 + 22, gy - 27, 4, 8, '#3e3832');
    px(c0 + 4, gy - 10, 6, 10, '#2a1a10');
    px(c0 + 16, gy - 11, 8, 6, '#ffd98a'); px(c0 + 19, gy - 11, 1, 6, '#4a2e1a'); px(c0 + 16, gy - 8, 8, 1, '#4a2e1a');
    ctx.globalAlpha = .18; px(c0 + 14, gy - 5, 12, 3, '#ffd98a'); ctx.globalAlpha = 1;
    if (Math.random() < dt * 3) smoke.push({x: c0 + 24, y: gy - 28, l: 2.5});
    smoke = smoke.filter(s => (s.l -= dt) > 0);
    for (const s of smoke){ s.y -= dt * 6; s.x += Math.sin(s.l * 2) * dt * 3; ctx.globalAlpha = s.l / 2.5 * .5; px(s.x, s.y, 2, 2, '#6a6478'); }
    ctx.globalAlpha = 1;
    // halo du feu
    const fl = (Math.sin(t * 9) + Math.sin(t * 13.7)) * 1.2, flare = tDone !== null ? Math.max(0, 1 - (t - tDone) / .8) : 0;
    for (const [r, a] of [[34, .07], [22, .09], [13, .12]]){ ctx.globalAlpha = a + flare * .1; disc(fx, fy - 4, R(r + fl + flare * 12), '#ff9a4a'); }
    ctx.globalAlpha = 1;
    // héros sur sa bûche
    px(fx - 24, G + 4, 12, 4, '#3a2210'); px(fx - 24, G + 4, 12, 1, '#6e4220'); px(fx - 13, G + 4, 1, 4, '#8a5a2b');
    sprite(TOP, fx - 22, G - 6); sprite(SIT, fx - 22, G + 4);
    // feu
    px(fx - 7, fy - 1, 14, 2, '#3a1e0e'); px(fx - 6, fy - 3, 12, 2, '#6e4220'); px(fx - 6, fy - 3, 12, 1, '#8a5a2b');
    const f = (t * 8 | 0) % 2, big = flare * 4 | 0;
    px(fx - 4, fy - 7 - big, 8, 4 + big, '#d9472b'); px(fx - 3, fy - 9 - big, 6, 2, '#e8602b');
    px(fx - 2 + f, fy - 12 - f - big, 2, 4, '#e8602b'); px(fx + 1 - f, fy - 11 - big, 2, 3, '#d9472b');
    px(fx - 2, fy - 8, 4, 4, '#f6a43a'); px(fx - 1, fy - 10 + f, 2, 3, '#f6a43a'); px(fx - 1, fy - 6, 2, 2, '#ffe9a8');
    // braises d'ambiance
    if (Math.random() < dt * 5) amb.push({x: fx + (Math.random() - .5) * 4, y: fy - 10, vx: (Math.random() - .5) * 6, l: .8 + Math.random() * .8});
    amb = amb.filter(s => (s.l -= dt) > 0);
    for (const s of amb){ s.y -= dt * 18; s.x += s.vx * dt + Math.sin(s.l * 9) * .15; px(s.x, s.y, 1, 1, s.l > .6 ? '#ffd23f' : '#d9472b'); }
    // braises qui créent le titre
    const launched = Math.floor(p * N);
    while (next < launched){ const i = order[next++], q = pix[i];
      fly.push({i, t0: t, sx: fx + (Math.random() - .5) * 4, sy: fy - 11, cx: fx + (Math.random() - .5) * 70, cy: lerp(fy, q.y, .45) + (Math.random() - .5) * 20, ex: q.x + 1, ey: q.y + 1}); }
    const color = j => { const l = lit[j]; if (l === null) return null; if (t - l < .1) return '#ffffff';
      if (tDone !== null && t - tDone < .2) return '#fff6d0';
      return mix(goldRow(pix[j].r), '#ffe98a', (Math.sin(t * 5 + ph[j]) + 1) / 4); };
    for (let j = 0; j < N; j++) if (lit[j] !== null){ const q = pix[j]; px(q.x - 1, q.y - 1, q.k + 2, q.k + 2, '#5a1a10'); }
    for (let j = 0; j < N; j++){ const c = color(j); if (c){ const q = pix[j]; px(q.x, q.y, q.k, q.k, c); } }
    fly = fly.filter(s => {
      const u = Math.min(1, (t - s.t0) / FLIGHT);
      const at = v => { const e = ease(v); return [(1 - e) * (1 - e) * s.sx + 2 * (1 - e) * e * s.cx + e * e * s.ex, (1 - e) * (1 - e) * s.sy + 2 * (1 - e) * e * s.cy + e * e * s.ey]; };
      for (const [d, c] of [[.12, '#d9472b'], [.06, '#f6a43a'], [0, '#fff2b0']]){ if (u - d < 0) continue; const [x, y] = at(u - d); px(x, y, 1, 1, c); }
      if (u >= 1){ lit[s.i] = t; return false; }
      return true;
    });
    if (tDone === null && N && lit.every(x => x !== null)) tDone = t;
    const html = tDone !== null ? 'Le feu est prêt.' : 'Les braises montent…';
    if (cap.textContent !== html) cap.textContent = html;
    cap.style.top = ((layout.titleBottom + 8) * S) + 'px';
    if (tDone !== null && t - tDone > HOLD) leave();
  }

  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);
})();
