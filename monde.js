/* Life RPG — le monde : ciel jour / nuit, paysage du jour (onglet Quêtes) et demeure (onglet Fiche).
   Tout est dessiné en pixel art sur un canvas basse résolution, agrandi sans lissage.
   Le paysage dépend de la date : chaque jour un nouvel endroit du monde du logo. */

// Moment du ciel : nuit, aube (6h45-7h15), jour (7h15-17h45), crépuscule (17h45-18h15)
function skyMood(d = new Date()){
  const m = d.getHours() * 60 + d.getMinutes();
  if (m >= 405 && m < 435) return 'aube';
  if (m >= 435 && m < 1065) return 'jour';
  if (m >= 1065 && m < 1095) return 'crep';
  return 'nuit';
}
const isDay = (d = new Date()) => { const m = skyMood(d); return m === 'jour' || m === 'aube'; };
const tintOf = mood => mood === 'nuit' ? (c => mix(c, '#0b1030', .55)) : mood === 'jour' ? (c => c) : (c => mix(mix(c, '#ff8a5a', .2), '#2a1d3a', .15));

// Générateur pseudo-aléatoire à graine (même date → même paysage)
function seeded(str){
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++){ h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const hex = c => [1,3,5].map(i => parseInt(c.slice(i,i+2),16));
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v,i) => Math.round(v + (B[i]-v)*t).toString(16).padStart(2,'0')).join(''); };

// Biomes du monde (couleurs de jour ; la nuit les assombrit)
const BIOMES = {
  prairie: {name:'Prairie',          far:'#7f9fd0', mid:'#5fae4a', mid2:'#4a9a3c', grass:'#6cc24a', grass2:'#4f9e38', tree:'#2f7d32', trunk:'#7a4b28', flowers:['#ff6b8a','#ffd23f','#ffffff']},
  fleurs:  {name:'Vallée fleurie',   far:'#8aa6d8', mid:'#6cbf52', mid2:'#58a844', grass:'#78cc54', grass2:'#5aad3e', tree:'#33853a', trunk:'#7a4b28', flowers:['#ff5d73','#ffd23f','#b388ff','#ffffff','#ff9f43']},
  foret:   {name:'Forêt',            far:'#6f8cc0', mid:'#3f8a3a', mid2:'#2f7430', grass:'#4fa83e', grass2:'#3a8a30', tree:'#1f5e2a', trunk:'#5e3a1e', flowers:['#ffffff']},
  automne: {name:'Bois d\'automne',  far:'#9a9ac8', mid:'#c08a3a', mid2:'#a8742e', grass:'#b8a040', grass2:'#9a8632', tree:'#d0602a', trunk:'#6a3e20', flowers:['#ffd23f','#ff7a3a']},
  neige:   {name:'Col enneigé',      far:'#a8b8e0', mid:'#dfe8f2', mid2:'#c8d4e4', grass:'#eef4fb', grass2:'#cdd9e8', tree:'#2f6a4a', trunk:'#5e3a1e', flowers:[]},
  lande:   {name:'Lande',            far:'#8c94c0', mid:'#8a9a5a', mid2:'#76864c', grass:'#9aaa62', grass2:'#7e8e50', tree:'#4e6e3a', trunk:'#5e3a1e', flowers:['#b388ff','#ffffff']},
};

function dayWorld(dateStr){
  const r = seeded('monde-' + dateStr);
  const keys = Object.keys(BIOMES);
  const biome = keys[Math.floor(r() * keys.length)];
  return {
    r, biome,
    river: r() < .38, castle: r() < .3, fire: r() < .5, snow: biome === 'neige' || r() < .25,
    trees: Math.floor(r() * 7), rocks: Math.floor(r() * 4), riverX: .15 + r() * .7, fireX: .5 + r() * .08,
  };
}

// ---------- Dessin ----------
function px(ctx, x, y, w, h, c){ ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

function drawTree(ctx, x, y, s, B, kind, night){
  const leaf = night ? mix(B.tree, '#0b1030', .5) : B.tree, dark = mix(leaf, '#000000', .25), trunk = night ? mix(B.trunk, '#0b1030', .5) : B.trunk;
  if (kind === 'pin'){
    px(ctx, x, y - 2*s, s, 2*s, trunk);
    for (let i = 0; i < 4*s; i++){ const w = Math.max(1, Math.round((i+1) / 2)); px(ctx, x - w + Math.ceil(s/2), y - 2*s - 4*s + i, 2*w - Math.ceil(s/2) + 1 - (s>1?0:1) + s - 1, 1, i % 3 === 2 ? dark : leaf); }
  } else {
    px(ctx, x, y - 3*s, s, 3*s, trunk);
    const rr = 2*s + 1;
    for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) if (dx*dx + dy*dy <= rr*rr) px(ctx, x + dx, y - 3*s - rr + dy, 1, 1, (dx + dy > rr/2) ? dark : leaf);
  }
}
function drawRock(ctx, x, y, s, night){
  const c = night ? '#4a4c66' : '#8f949e', d = night ? '#35364a' : '#6c7079', l = night ? '#5e6080' : '#b4b8c0';
  px(ctx, x, y - 2*s, 4*s, 2*s, c); px(ctx, x + s, y - 3*s, 2*s, s, c); px(ctx, x + s, y - 3*s, s, s, l); px(ctx, x + 3*s, y - s, s, s, d);
}
function drawCastle(ctx, x, y, c, flag){   // silhouette au loin (le château du logo)
  px(ctx, x, y - 6, 9, 6, c); px(ctx, x - 2, y - 9, 3, 9, c); px(ctx, x + 8, y - 9, 3, 9, c); px(ctx, x + 3, y - 11, 3, 5, c);
  px(ctx, x - 2, y - 10, 1, 1, c); px(ctx, x, y - 10, 1, 1, c); px(ctx, x + 8, y - 10, 1, 1, c); px(ctx, x + 10, y - 10, 1, 1, c);
  px(ctx, x + 4, y - 14, 1, 3, c); px(ctx, x + 5, y - 14, 2, 1, flag);
}
function drawFire(ctx, x, y, t){
  px(ctx, x - 3, y - 1, 7, 1, '#6a3e20'); px(ctx, x - 2, y - 2, 5, 1, '#8a5a2b');
  const f = t % 2;
  px(ctx, x - 1, y - 4, 3, 2, '#d9472b'); px(ctx, x, y - 6 - f, 1, 2 + f, '#d9472b'); px(ctx, x - 1 + f, y - 5, 1, 1, '#f6a43a');
  px(ctx, x, y - 4, 1, 2, '#f6a43a'); px(ctx, x, y - 3, 1, 1, '#ffe9a8');
}

// v2.3 : paysage du jour en résolution fine (1 pixel ≈ 1,1 pt). Toujours tiré de la date.
function drawCastleFine(ctx, x, y, c, flag){
  const cd = mix(c, '#000000', .25), cl = mix(c, '#ffffff', .12);
  px(ctx, x, y - 12, 18, 12, c); px(ctx, x - 4, y - 18, 6, 18, c); px(ctx, x + 16, y - 18, 6, 18, cd); px(ctx, x + 6, y - 22, 6, 10, c);
  px(ctx, x - 4, y - 18, 1, 18, cl); px(ctx, x + 6, y - 22, 1, 10, cl);
  for (const [tx, tw] of [[x - 4, 6], [x + 16, 6], [x + 6, 6]]) for (let k = 0; k < tw; k += 2) px(ctx, tx + k, (tx === x + 6 ? y - 24 : y - 20), 1, 2, c);
  px(ctx, x + 8, y - 29, 1, 7, cd); px(ctx, x + 9, y - 29, 4, 2, flag);
  px(ctx, x + 7, y - 6, 4, 6, cd); px(ctx, x - 2, y - 14, 1, 2, cd); px(ctx, x + 18, y - 14, 1, 2, cd);
}
function drawFire(ctx, x, y, t){   // feu de camp (résolution fine)
  px(ctx, x - 7, y - 1, 14, 2, '#5a3418'); px(ctx, x - 6, y - 3, 12, 2, '#8a5a2b'); px(ctx, x - 6, y - 3, 12, 1, '#a8703e');
  px(ctx, x - 8, y, 3, 1, '#6e6a66'); px(ctx, x + 5, y, 3, 1, '#6e6a66');
  const f = t % 2, fl = [[-3, 4, 5, '#d9472b'], [-2, 7 + f, 4, '#e8602b'], [-1, 10 + f * 2, 2, '#f6a43a'], [0, 6 - f, 1, '#ffe9a8']];
  px(ctx, x - 4, y - 7, 8, 4, '#d9472b'); px(ctx, x - 3, y - 9, 6, 2, '#e8602b');
  px(ctx, x - 2 + f, y - 12 - f, 2, 4, '#e8602b'); px(ctx, x + 1 - f, y - 11, 2, 3, '#d9472b');
  px(ctx, x - 2, y - 8, 4, 4, '#f6a43a'); px(ctx, x - 1, y - 10 + f, 2, 3, '#f6a43a'); px(ctx, x - 1, y - 6, 2, 2, '#ffe9a8');
  if (f) px(ctx, x + 2, y - 15, 1, 1, '#f6a43a'); else px(ctx, x - 3, y - 14, 1, 1, '#f6a43a');
}
function landscape(canvas, dateStr, mood, lift = 0){
  const night = mood === 'nuit';
  const W = canvas.width, H = canvas.height - lift, ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, canvas.height);
  const w = dayWorld(dateStr), r = w.r, B = BIOMES[w.biome], N = tintOf(mood), r2 = seeded('ciel-' + dateStr);
  fSky(ctx, W, H, mood, r2, N, false);
  sunMoon(ctx, mood, Math.round(W * .84), 16, H, W, 4/3, 2);
  // montagnes au loin (versants éclairés, neige)
  const fh = fRidge(ctx, W, H - 22, H - 82, 46, r, B.far, mix(B.far, '#ffffff', .25), N, w.snow);
  if (w.castle){ const cx = Math.round(W * (.2 + r() * .6)); drawCastleFine(ctx, cx, Math.round(fh(cx + 8)) + 6, N(mix(B.far, '#1b2040', .45)), N('#ff5d5d')); }
  // collines
  const a1 = r() * 6, a2 = r() * 6, hill = x => H - 32 - 8 * Math.sin(x / 34 + a1) - 4 * Math.sin(x / 14 + a2);
  for (let x = 0; x < W; x++){ const y = Math.round(hill(x)); for (let yy = y; yy < H; yy++) px(ctx, x, yy, 1, 1, N(yy < y + 2 ? mix(B.mid, '#ffffff', .15) : yy < y + 6 ? B.mid : mix(B.mid2, '#1a3a10', Math.min(.3, (yy - y) / 60)))); }
  for (let i = 0; i < W * 1.2; i++){ const x = Math.floor(r() * W), y = Math.round(hill(x)) + 3 + Math.floor(r() * 14); px(ctx, x, y, 1, 1, N(r() < .5 ? B.mid2 : mix(B.mid, '#ffffff', .1))); }
  for (let i = 0; i < w.trees; i++){ const x = Math.round(r() * W), y = Math.round(hill(x)) + 3; if (r() < .5) fPine(ctx, x, y, 9 + Math.floor(r() * 5), B.tree, N); else fTree(ctx, x, y, 14 + Math.floor(r() * 5), B.tree, N, r); }
  // sol
  const gy = H - 20; fGrass(ctx, 0, gy, W, H - gy, B.grass, r, N); px(ctx, 0, gy, W, 1, N(B.grass2));
  // rivière
  if (w.river){
    let x = Math.round(w.riverX * W);
    for (let y = H - 30; y < H; y++){
      const wd = 4 + Math.floor((y - (H - 30)) / 2.2);
      if (y % 2 === 0) x += (r() < .5 ? -1 : 1) * (r() < .5 ? 1 : 0);
      px(ctx, x - Math.floor(wd / 2) - 1, y, wd + 2, 1, N('#c9b07a'));
      px(ctx, x - Math.floor(wd / 2), y, wd, 1, night ? '#24407a' : mix('#4fa8e0', '#2a78b8', (y - H + 30) / 30));
      if (r() < .45) px(ctx, x - Math.floor(wd / 2) + 1 + Math.floor(r() * (wd - 2)), y, Math.min(3, wd - 2), 1, night ? '#6f86c0' : '#bfe6ff');
    }
  }
  if (B.flowers.length) fFlowers(ctx, 0, gy + 3, W, H - gy - 6, Math.round(W / (w.biome === 'fleurs' ? 6 : 16)), r, N, B.flowers);
  for (let i = 0; i < w.rocks; i++) fRock(ctx, Math.round(6 + r() * (W - 12)), H - 3 - Math.floor(r() * 6), 4 + Math.floor(r() * 3), 5 + Math.floor(r() * 3), N, '#8f949e');
  const nearT = Math.floor(r() * 3);
  for (let i = 0; i < nearT; i++){ const x = r() < .5 ? 8 + Math.round(r() * W * .2) : Math.round(W * .82 + r() * W * .15);
    if (w.biome === 'neige' || r() < .4) fPine(ctx, x, H - 2, 34 + Math.floor(r() * 10), B.tree, N); else fTree(ctx, x, H - 2, 44 + Math.floor(r() * 10), B.tree, N, r); }
  if (lift) fGrass(ctx, 0, H, W, lift, B.grass, r, N, false);
  return w;
}

// ---------- Demeure (onglet Fiche) : cabane → château, une amélioration tous les 2 niveaux ----------
const HOMES = ['Cabane', 'Chalet', 'Maison de pierre', 'Manoir', 'Tour fortifiée', 'Château'];
const homeStage = () => 0;   // v1.7 : la cabane ne change plus d'aspect, on la meuble de l'intérieur
const HOME_H = [16, 21, 25, 28, 38, 56];   // hauteur de chaque demeure (pixels du dessin)

function drawHome(ctx, cx, gy, st, night, N){
  const wood = N('#9a6234'), woodD = N('#6e4220'), roof = N('#b8432e'), roofD = N('#8a2e20'), stone = N('#a7a3a0'), stoneD = N('#7c7874'), stoneL = N('#c9c5c0');
  const win = night ? '#ffd98a' : '#7fc8f0', door = N('#5a3418'), gold = '#ffd23f', flag = N('#ff5d5d');
  const box = (x, y, w, h, c) => px(ctx, cx + x, gy - y - h, w, h, c);   // repère : x depuis le centre, y depuis le sol
  const roofTri = (x0, w, y, h, c, c2) => { for (let i = 0; i < h; i++){ const ww = w - 2 * Math.round(i * (w/2) / h); box(x0 + (w - ww)/2, y + i, Math.max(1, ww), 1, i % 2 ? c2 : c); } };
  const bricks = (x, y, w, h) => { box(x, y, w, h, stone); for (let j = 1; j < h; j += 3) for (let i = (j % 2 ? 0 : 2); i < w; i += 4) box(x + i, y + j, 1, 1, stoneD); box(x, y + h - 1, w, 1, stoneL); };
  const crenel = (x, y, w, c) => { for (let i = 0; i < w; i += 2) box(x + i, y, 1, 2, c); };
  const window1 = (x, y) => { box(x, y, 3, 3, win); box(x + 1, y, 1, 3, N('#3a2a1a')); };
  if (st === 0){   // cabane sobre
    box(-8, 0, 16, 9, wood); for (let j = 1; j < 9; j += 2) box(-8, j, 16, 1, woodD);
    roofTri(-10, 20, 9, 7, roof, roofD); box(-2, 0, 4, 6, door); window1(4, 3);
  } else if (st === 1){   // chalet : plus grand, cheminée, deux fenêtres
    box(-12, 0, 24, 11, wood); for (let j = 1; j < 11; j += 2) box(-12, j, 24, 1, woodD);
    roofTri(-14, 28, 11, 10, roof, roofD); box(6, 15, 3, 6, stone); box(-2, 0, 4, 7, door); window1(-9, 4); window1(6, 4); box(-1, 13, 3, 3, win);
  } else if (st === 2){   // maison de pierre
    bricks(-14, 0, 28, 14); roofTri(-16, 32, 14, 11, roof, roofD); box(9, 19, 3, 6, stoneD);
    box(-2, 0, 5, 8, door); box(0, 8, 1, 1, gold); window1(-10, 6); window1(7, 6); window1(-1, 16);
  } else if (st === 3){   // manoir : corps + deux ailes
    bricks(-22, 0, 10, 12); bricks(12, 0, 10, 12); bricks(-12, 0, 24, 18);
    roofTri(-24, 14, 12, 7, roof, roofD); roofTri(10, 14, 12, 7, roof, roofD); roofTri(-14, 28, 18, 10, roof, roofD);
    box(-3, 0, 6, 9, door); box(-3, 9, 6, 1, gold); [-9, 5].forEach(x => { window1(x, 5); window1(x, 12); }); window1(-19, 5); window1(16, 5); window1(-1, 20);
  } else if (st === 4){   // tour fortifiée : muraille + donjon
    bricks(-24, 0, 48, 10); crenel(-24, 10, 48, stone);
    bricks(-8, 0, 16, 30); crenel(-8, 30, 16, stone); box(-3, 0, 6, 9, door); box(-3, 8, 6, 1, N('#3a2a1a'));
    window1(-2, 14); window1(-2, 22); box(0, 32, 1, 6, woodD); box(1, 35, 4, 3, flag); window1(-19, 4); window1(16, 4);
  } else {   // château (niveau 10)
    bricks(-30, 0, 60, 14); crenel(-30, 14, 60, stone);
    [-30, 22].forEach(x => { bricks(x, 0, 8, 24); crenel(x, 24, 8, stone); roofTri(x - 1, 10, 26, 8, roof, roofD); window1(x + 2, 16); });
    bricks(-11, 0, 22, 30); crenel(-11, 30, 22, stone); bricks(-5, 30, 10, 10); roofTri(-7, 14, 40, 10, roof, roofD);
    box(0, 50, 1, 6, woodD); box(1, 53, 5, 3, flag); box(-4, 0, 8, 11, door); box(-4, 10, 8, 1, gold);
    window1(-8, 18); window1(5, 18); window1(-1, 33); for (let i = -26; i < 26; i += 9) if (Math.abs(i) > 12) window1(i, 6);
  }
}
// Ciel peint dans la bande (net, en paliers de pixels), raccord avec le ciel de l'écran
const SKY = {jour:['#9cd1f9','#b9e2ff'], nuit:['#281b33','#2b1d2a'], aube:['#e0909a','#ffb070'], crep:['#d46d6a','#ff8a4a']};
function skyBand(ctx, W, H, mood){
  const [a, b] = SKY[mood], n = 6;
  for (let i = 0; i < n; i++) px(ctx, 0, Math.floor(i * H / n), W, Math.ceil(H / n) + 1, mix(a, b, i / (n - 1)));
  if (mood === 'nuit'){ const r = seeded('etoiles'); for (let i = 0; i < W / 9; i++) px(ctx, Math.floor(r() * W), Math.floor(r() * H * .5), 1, 1, r() < .3 ? '#ffe9a8' : '#ffffff'); }
}
function disc(ctx, cx, cy, rad, c){ for (let dy = -rad; dy <= rad; dy++){ const w = Math.round(Math.sqrt(rad*rad - dy*dy)); px(ctx, cx - w, cy + dy, 2*w + 1, 1, c); } }
// Soleil (ou lune) en second plan : dessiné avant le paysage, donc derrière les montagnes
function sunMoon(ctx, mood, x, y, H, W, k = 1, u = 1){   // k : facteur de taille (même taille à l'écran sur les deux onglets)
  if (mood === 'nuit'){ disc(ctx, x, y + 1, Math.round(5 * k), '#f4f1d8'); disc(ctx, x + Math.round(3 * k), y - 1, Math.round(4 * k), SKY.nuit[0]); return; }
  // Le soleil suit l'heure : il sort de derrière les collines à 6h45, monte jusqu'à midi et demi, redescend et disparaît à 18h15
  const d = new Date(), m = d.getHours() * 60 + d.getMinutes();
  const top = 7 * u, hz = H - 9 * u, rise = H - 27 * u;   // rise : hauteur à la fin de l'aube, au-dessus des montagnes
  let xx, yy;
  if (m < 435){ const k = Math.max(0, (m - 405) / 30); xx = .1 + .08 * k; yy = hz - (hz - rise) * k; }              // aube : il sort de derrière l'horizon
  else if (m < 1065){ const k = (m - 435) / 630; xx = .18 + .64 * k; yy = rise - (rise - top) * Math.sin(Math.PI * k); }   // jour : arc dans le ciel
  else { const k = Math.min(1, (m - 1065) / 30); xx = .82 + .08 * k; yy = rise + (hz - rise) * k; }                // crépuscule : il se couche
  xx = W ? Math.round(W * xx) : x; yy = Math.round(yy);
  const low = mood !== 'jour';
  disc(ctx, xx, yy, Math.round(8 * k), low ? '#ffb070' : '#fff2b0');
  disc(ctx, xx, yy, Math.round(6 * k), low ? '#ff8a3a' : '#ffe27a');
}

// Cabane vue de dehors (Fiche), en résolution fine : rondins, bardeaux, cheminée, fenêtre éclairée la nuit
function drawCabinFine(ctx, cx, gy, night, N){
  const x0 = cx - 18, h = 18;
  px(ctx, x0 - 3, gy, 42, 2, N('#3a5a2a'));
  for (let y = 0; y < h; y += 3){ px(ctx, x0, gy - h + y, 36, 3, N('#8a5630')); px(ctx, x0, gy - h + y, 36, 1, N('#b07a44')); px(ctx, x0, gy - h + y + 2, 36, 1, N('#5a3418'));
    px(ctx, x0 - 2, gy - h + y + 1, 3, 2, N('#c8945a')); px(ctx, x0 + 35, gy - h + y + 1, 3, 2, N('#a8703e')); }
  px(ctx, x0 + 27, gy - h - 16, 5, 12, N('#7a7268')); px(ctx, x0 + 27, gy - h - 16, 5, 1, N('#a8a090')); px(ctx, x0 + 31, gy - h - 15, 1, 11, N('#5a524a'));
  for (let i = 0; i < 15; i++){ const y = gy - h - 1 - i, ww = 22 - i * 1.45; fRow(ctx, Math.round(cx - ww), Math.round(cx + ww), y, N(i % 3 === 0 ? '#8a3220' : '#b8432e'));
    px(ctx, Math.round(cx - ww), y, 2, 1, N('#d8634e')); px(ctx, Math.round(cx + ww) - 1, y, 2, 1, N('#5a1a10')); }
  fRow(ctx, cx - 23, cx + 22, gy - h - 1, N('#5a1a10'));
  px(ctx, x0 + 5, gy - 13, 8, 13, N('#3a2210')); px(ctx, x0 + 6, gy - 12, 6, 12, N('#6e4220')); px(ctx, x0 + 8, gy - 12, 1, 12, N('#5a3418')); px(ctx, x0 + 10, gy - 6, 1, 1, N('#d9a35a'));
  px(ctx, x0 + 20, gy - 14, 10, 8, N('#3a2210')); px(ctx, x0 + 21, gy - 13, 8, 6, night ? '#ffd98a' : N('#8fd0ff')); px(ctx, x0 + 24, gy - 13, 1, 6, N('#3a2210')); px(ctx, x0 + 21, gy - 10, 8, 1, N('#3a2210'));
  if (!night) px(ctx, x0 + 22, gy - 13, 2, 2, '#d8f0ff');
  px(ctx, x0 + 19, gy - 6, 12, 2, N('#5a3418'));
}
function homeScene(canvas, lvl, mood){
  const night = mood === 'nuit';
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const B = BIOMES.prairie, N = tintOf(mood), r = seeded('maison');
  fSky(ctx, W, H, mood, seeded('ciel-maison'), N, false);
  sunMoon(ctx, mood, 44, 24, H, W, 2, 2);
  fRidge(ctx, W, H - 34, H - 74, 30, r, B.far, mix(B.far, '#ffffff', .25), N, false);
  const a = 1.3;
  for (let x = 0; x < W; x++){ const y = Math.round(H - 44 - 6 * Math.sin(x / 38 + a)); for (let yy = y; yy < H; yy++) px(ctx, x, yy, 1, 1, N(yy < y + 2 ? mix(B.mid, '#ffffff', .15) : yy < y + 6 ? B.mid : B.mid2)); }
  const gy = H - 28; fGrass(ctx, 0, gy, W, H - gy, B.grass, r, N); px(ctx, 0, gy, W, 1, N(B.grass2));
  fFlowers(ctx, 0, gy + 3, W, H - gy - 6, Math.round(W / 8), r, N, B.flowers);
  fTree(ctx, 32, gy + 2, 40, B.tree, N, r); fPine(ctx, W - 40, gy + 2, 32, B.tree, N);
  drawCabinFine(ctx, Math.round(W / 2), gy + 2, night, N);
  return 0;
}

// ---------- Petites phrases (écrites pour toi, selon l'heure, l'endroit et la journée) ----------
function bubbleLine(w, done, total, night, name){
  const h = new Date().getHours(), r = seeded('phrase-' + today() + '-' + done);
  const pick = a => a[Math.floor(r() * a.length)];
  const place = BIOMES[w.biome].name.toLowerCase();
  if (done >= total) return pick([`Tout est fait. On peut souffler.`, `Journée bouclée. Fier de toi, ${name}.`, `Plus rien à cocher. Profite du ${w.fire ? 'feu' : 'calme'}.`]);
  if (h < 7) return pick([`Debout avant le soleil ? Respect.`, `Il fait encore nuit. Doucement.`]);
  if (h < 11 && done === 0) return pick([`Nouveau jour, nouvel endroit : ${place}.`, w.river ? `Une rivière ce matin. On la longe ?` : `Bien dormi ? On commence par quoi ?`, w.castle ? `Le château se voit d'ici. On avance.` : `Café, puis la première quête.`]);
  if (night && done === 0) return pick([`Il reste la soirée. Une quête, juste une ?`, `Pas grave si la journée a filé. On en fait une ?`]);
  if (total - done === 1) return pick([`Plus qu'une. Tu l'as.`, `Une dernière et c'est plié.`]);
  if (w.fire && night) return pick([`On se pose cinq minutes près du feu ?`, `${done} sur ${total}. Le feu tient bon, toi aussi.`]);
  return pick([`${done} sur ${total}. Ça avance.`, `Encore ${total - done} quêtes et la journée est pliée.`, `Belle ${place} aujourd'hui. On continue ?`]);
}

// ---------- Intérieur de la cabane (v1.7) : pièce en rondins, meublée selon les objets ajoutés ----------
function cabinInterior(canvas, items, mood){   // v2.3 : 320 × 200, résolution fine
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d'), night = mood === 'nuit', r = seeded('cabane-int');
  const dim = c => night ? mix(c, '#140c24', .38) : c;
  const fy = H - 52;                                   // ligne du sol
  // Mur en rondins : chaque rondin a un dessus éclairé, un veinage et une ombre
  for (let y = 0, k = 0; y < fy; y += 12, k++){
    for (let i = 0; i < 12; i++) px(ctx, 0, y + i, W, 1, dim(mix('#a8703e', '#5a3418', Math.pow(Math.abs(i - 4) / 8, 1.3))));
    px(ctx, 0, y + 11, W, 1, dim('#2e1a0c'));
    for (let n = 0; n < 9; n++){ const x = Math.floor(r() * W), l = 10 + Math.floor(r() * 30); px(ctx, x, y + 3 + Math.floor(r() * 6), l, 1, dim('#7a4a24')); }
    for (let x = (k % 2) * 40 + 16; x < W; x += 80){ disc(ctx, x, y + 6, 2, dim('#4a2c16')); px(ctx, x - 1, y + 5, 1, 1, dim('#8a5630')); }
  }
  // Poutre et plafond
  px(ctx, 0, 0, W, 8, dim('#4a2c16')); px(ctx, 0, 6, W, 1, dim('#5a3418')); px(ctx, 0, 8, W, 2, dim('#2e1a0c'));
  // Plancher
  for (let y = fy, k = 0; y < H; y += 10, k++){
    for (let i = 0; i < 10; i++) px(ctx, 0, y + i, W, 1, dim(mix('#b07a44', '#7a4a24', i / 10)));
    px(ctx, 0, y + 9, W, 1, dim('#4a2c16'));
    for (let x = (k % 2) * 34 + 12; x < W; x += 68) px(ctx, x, y, 1, 9, dim('#4a2c16'));
    for (let n = 0; n < 6; n++) px(ctx, Math.floor(r() * W), y + 2 + Math.floor(r() * 6), 6 + Math.floor(r() * 14), 1, dim('#9a6234'));
  }
  px(ctx, 0, fy - 3, W, 3, dim('#3a2210')); px(ctx, 0, fy - 3, W, 1, dim('#6e4220'));   // plinthe
  // Fenêtre (le ciel suit l'heure), rideaux
  const wx = Math.round(W / 2 - 28), wy = 26, ww = 56, wh = 44;
  px(ctx, wx - 6, wy - 6, ww + 12, wh + 12, '#3a2210'); px(ctx, wx - 5, wy - 5, ww + 10, 1, '#6e4220');
  const sc = document.createElement('canvas'); sc.width = ww; sc.height = wh; const sctx = sc.getContext('2d');
  fSky(sctx, ww, wh, mood, seeded('fenetre'), c => c, true);
  if (!night){ for (let y = wh - 12; y < wh; y++) px(sctx, 0, y, ww, 1, mix('#7cc060', '#4f9a40', (y - wh + 12) / 12)); fPine(sctx, 12, wh - 6, 14, '#2f6b3a', c => c); fPine(sctx, 44, wh - 6, 10, '#2f6b3a', c => c); }
  ctx.drawImage(sc, wx, wy);
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(wx + 3, wy + 3, 10, 4);
  px(ctx, wx + ww / 2 - 2, wy, 4, wh, '#5a3418'); px(ctx, wx, wy + wh / 2 - 2, ww, 4, '#5a3418'); px(ctx, wx + ww / 2 - 2, wy, 1, wh, '#8a5630');
  px(ctx, wx - 8, wy + wh + 6, ww + 16, 6, '#6e4220'); px(ctx, wx - 8, wy + wh + 6, ww + 16, 1, '#a8703e');   // rebord
  for (const [cx0, dir] of [[wx - 10, 1], [wx + ww - 2, -1]]) for (let i = 0; i < 12; i++) px(ctx, cx0 + i, wy - 8, 1, wh + 10 - Math.round(Math.abs(i - 6) * .8), dim(i % 3 === 0 ? '#8a2228' : i % 3 === 1 ? '#b8323a' : '#c8424a'));
  px(ctx, wx - 14, wy - 10, ww + 28, 3, dim('#4a2c16'));                       // tringle
  // Porte à droite : planches, ferrures, poignée
  const dx = W - 68; px(ctx, dx - 4, fy - 88, 52, 88, '#2e1a0c'); px(ctx, dx, fy - 84, 44, 84, dim('#7a4a24'));
  for (let x = dx; x < dx + 44; x += 11){ px(ctx, x, fy - 84, 1, 84, dim('#4a2c16')); px(ctx, x + 1, fy - 84, 2, 84, dim('#9a6234')); }
  [fy - 66, fy - 22].forEach(y => { px(ctx, dx + 2, y, 40, 4, dim('#3a3a40')); px(ctx, dx + 2, y, 40, 1, dim('#6a6a72')); for (let x = dx + 6; x < dx + 40; x += 10) px(ctx, x, y + 1, 2, 2, dim('#8a8a92')); });
  disc(ctx, dx + 36, fy - 44, 2, '#d9a35a'); px(ctx, dx + 35, fy - 45, 1, 1, '#ffe08a');
  // Lumière chaude la nuit
  if (night){ ctx.fillStyle = 'rgba(255,190,90,.10)'; ctx.fillRect(0, 0, W, H); }
  // ---- Objets ----
  if (items.tableau){   // tableau : paysage encadré, au-dessus du lit
    const x0 = 44, y0 = 30, w = 46, h = 30; px(ctx, x0 - 4, y0 - 4, w + 8, h + 8, '#8a6420'); px(ctx, x0 - 3, y0 - 3, w + 6, 1, '#e0b84a'); px(ctx, x0 - 3, y0 - 3, 1, h + 6, '#e0b84a');
    const pc = document.createElement('canvas'); pc.width = w; pc.height = h; const p2 = pc.getContext('2d'), rr = seeded('tableau');
    fSky(p2, w, h, 'jour', rr, c => c, false); fRidge(p2, w, h - 6, 6, 12, rr, '#7a88a8', '#a8b4cc', c => c, true); fGrass(p2, 0, h - 8, w, 8, '#6cae4a', rr, c => c, false);
    disc(p2, 36, 7, 3, '#ffe27a'); ctx.drawImage(pc, x0, y0); if (night){ ctx.fillStyle = 'rgba(20,12,36,.35)'; ctx.fillRect(x0, y0, w, h); }
  }
  if (items.lit){   // lit à gauche : cadre en bois, matelas, oreiller, édredon rouge à carreaux
    const bx = 18, bw = 118, by = fy + 12;
    px(ctx, bx, by - 62, 10, 62, '#4a2c16'); px(ctx, bx + 1, by - 62, 2, 62, '#6e4220'); px(ctx, bx - 2, by - 66, 14, 5, '#6e4220'); px(ctx, bx - 2, by - 66, 14, 1, '#a8703e');
    px(ctx, bx + bw - 8, by - 34, 8, 34, '#4a2c16'); px(ctx, bx + bw - 7, by - 34, 2, 34, '#6e4220'); px(ctx, bx + bw - 10, by - 38, 12, 5, '#6e4220'); px(ctx, bx + bw - 10, by - 38, 12, 1, '#a8703e');
    px(ctx, bx + 8, by - 24, bw - 16, 12, '#6e4220'); px(ctx, bx + 8, by - 24, bw - 16, 2, '#9a6234'); px(ctx, bx + 8, by - 13, bw - 16, 1, '#3a2210');
    px(ctx, bx + 10, by - 34, bw - 20, 10, '#f3ecd8'); px(ctx, bx + 10, by - 34, bw - 20, 1, '#ffffff'); px(ctx, bx + 10, by - 25, bw - 20, 1, '#c8bfa8');
    px(ctx, bx + 12, by - 44, 26, 12, '#fff7e6'); px(ctx, bx + 12, by - 44, 26, 2, '#ffffff'); px(ctx, bx + 12, by - 33, 26, 1, '#d8cfc0'); px(ctx, bx + 36, by - 42, 2, 9, '#e8e0d0');
    const qx = bx + 38, qw = bw - 48;
    for (let y = 0; y < 18; y++) for (let x = 0; x < qw; x++){ const ch = (Math.floor(x / 6) + Math.floor(y / 6)) % 2; px(ctx, qx + x, by - 38 + y, 1, 1, dim(y === 0 ? '#e85a62' : ch ? '#b8323a' : '#8a2228')); }
    px(ctx, qx, by - 32, qw, 1, dim('#f3ecd8')); px(ctx, qx, by - 21, qw, 1, dim('#5a1a1e'));
    px(ctx, bx + 10, by - 12, 4, 12, '#3a2210'); px(ctx, bx + bw - 14, by - 12, 4, 12, '#3a2210');
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(bx + 4, by, bw - 4, 4);
  }
  if (items.tapis){   // tapis tressé au centre, franges
    const tx = 108, ty = fy + 16, tw = 88, th = 22;
    px(ctx, tx, ty, tw, th, '#6e2218'); px(ctx, tx + 3, ty + 3, tw - 6, th - 6, '#c9603a'); px(ctx, tx + 6, ty + 6, tw - 12, th - 12, '#a8432e');
    for (let x = tx + 8; x < tx + tw - 8; x += 8){ px(ctx, x, ty + 9, 4, 4, '#f2c94c'); px(ctx, x + 1, ty + 10, 2, 2, '#ffe08a'); }
    for (let y = ty + 2; y < ty + th - 2; y += 3){ px(ctx, tx - 4, y, 4, 1, '#f3ecd8'); px(ctx, tx + tw, y, 4, 1, '#f3ecd8'); }
  }
  if (items.plante){   // plante en pot près de la porte
    const x0 = 150, y0 = fy - 2;
    px(ctx, x0, y0 - 16, 18, 16, '#a85a1a'); px(ctx, x0 + 1, y0 - 16, 4, 16, '#c97a3a'); px(ctx, x0 + 14, y0 - 16, 4, 16, '#7a3a10'); px(ctx, x0 - 2, y0 - 19, 22, 4, '#c97a3a'); px(ctx, x0 - 2, y0 - 19, 22, 1, '#e8a060');
    px(ctx, x0 + 8, y0 - 42, 2, 24, '#2f6b3a');
    [[-2, -38, 8, 5], [9, -46, 8, 5], [-1, -28, 7, 5], [10, -32, 9, 5], [3, -50, 6, 4]].forEach(([ox, oy, w, h], i) => { const x = x0 + ox, y = y0 + oy;
      for (let k = 0; k < h; k++) px(ctx, x + Math.abs(k - h / 2) | 0, y + k, w - 2 * Math.abs(k - h / 2) | 0, 1, dim(k < h / 2 ? '#6fc050' : '#3f8a3a')); });
  }
  if (items.bureau){   // bureau entre la fenêtre et la porte : plateau, tiroir, chaise, livre ouvert, plume, bougie
    const x0 = 194, top = fy - 4;
    px(ctx, x0 + 4, top - 28, 4, 28, '#4a2c16'); px(ctx, x0 + 44, top - 28, 4, 28, '#4a2c16'); px(ctx, x0 + 5, top - 28, 1, 28, '#6e4220');
    px(ctx, x0 + 8, top - 28, 36, 10, '#6e4220'); px(ctx, x0 + 22, top - 24, 8, 2, '#d9a35a');                         // tiroir
    px(ctx, x0, top - 34, 52, 6, '#8a5630'); px(ctx, x0, top - 34, 52, 1, '#b07a44'); px(ctx, x0, top - 29, 52, 1, '#4a2c16');   // plateau
    px(ctx, x0 + 8, top - 42, 24, 8, '#f3ecd8'); px(ctx, x0 + 20, top - 42, 1, 8, '#c9bda8'); px(ctx, x0 + 8, top - 42, 24, 1, '#ffffff');
    for (let i = 0; i < 3; i++){ px(ctx, x0 + 10, top - 40 + i * 2, 8, 1, '#9a8e7a'); px(ctx, x0 + 22, top - 40 + i * 2, 8, 1, '#9a8e7a'); }
    for (let i = 0; i < 12; i++) px(ctx, x0 + 30 - Math.round(i * .3), top - 42 - i, 1, 1, '#e8e0d0'); px(ctx, x0 + 26, top - 56, 3, 4, '#f3ecd8');   // plume
    px(ctx, x0 + 40, top - 46, 5, 12, '#f3ecd8'); px(ctx, x0 + 40, top - 46, 1, 12, '#ffffff'); px(ctx, x0 + 38, top - 35, 9, 2, '#d9a35a');   // bougie
    px(ctx, x0 + 42, top - 52, 1, 6, night ? '#ffd23f' : '#ffb070'); px(ctx, x0 + 42, top - 50, 1, 2, '#fff2b0');
    if (night){ ctx.fillStyle = 'rgba(255,200,90,.14)'; ctx.beginPath(); ctx.arc(x0 + 42, top - 48, 28, 0, 7); ctx.fill(); }
    px(ctx, x0 - 16, top - 44, 5, 44, '#5a3418'); px(ctx, x0 - 15, top - 44, 1, 44, '#8a5630'); px(ctx, x0 - 16, top - 20, 18, 4, '#6e4220'); px(ctx, x0 - 16, top - 20, 18, 1, '#a8703e');   // chaise
    px(ctx, x0 - 14, top - 16, 3, 16, '#4a2c16'); px(ctx, x0 - 2, top - 16, 3, 16, '#4a2c16');
  }
  if (items.chat){   // chat roux endormi sur le tapis
    const x0 = 140, y0 = fy + 28, o = '#e08a2a', od = '#a85a1a', ol = '#f0b060';
    for (let k = 0; k < 10; k++) px(ctx, x0 + Math.abs(k - 5) * .6 | 0, y0 - 10 + k, 26 - Math.abs(k - 5) * 1.2 | 0, 1, k < 3 ? ol : k > 7 ? od : o);
    for (let x = x0 + 4; x < x0 + 22; x += 5) px(ctx, x, y0 - 8, 2, 6, od);
    px(ctx, x0 + 20, y0 - 14, 11, 10, o); px(ctx, x0 + 20, y0 - 14, 11, 2, ol); px(ctx, x0 + 20, y0 - 17, 3, 3, o); px(ctx, x0 + 28, y0 - 17, 3, 3, o); px(ctx, x0 + 21, y0 - 16, 1, 1, '#f0a8c8'); px(ctx, x0 + 29, y0 - 16, 1, 1, '#f0a8c8');
    px(ctx, x0 + 22, y0 - 9, 3, 1, '#1a1222'); px(ctx, x0 + 27, y0 - 9, 3, 1, '#1a1222'); px(ctx, x0 + 25, y0 - 7, 2, 1, '#f0a8c8');
    for (let i = 0; i < 9; i++) px(ctx, x0 - 2 - i, y0 - 3 - Math.round(Math.sin(i / 3) * 2), 3, 3, i % 3 ? o : od);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x0 - 4, y0, 34, 2);
    px(ctx, x0 + 34, y0 - 24, 2, 1, '#f3ecd8'); px(ctx, x0 + 35, y0 - 23, 1, 1, '#f3ecd8'); px(ctx, x0 + 34, y0 - 22, 2, 1, '#f3ecd8');
    px(ctx, x0 + 39, y0 - 31, 3, 1, '#f3ecd8'); px(ctx, x0 + 40, y0 - 30, 1, 1, '#f3ecd8'); px(ctx, x0 + 39, y0 - 29, 3, 1, '#f3ecd8');
  }
}

/* ================= v2.3 : pixel art FIN =================
   Norme commune : 1 pixel du dessin ≈ 1,1 point d'écran sur iPhone (deux fois plus fin qu'avant).
   Les scènes sont dessinées directement à cette résolution, avec dégradés, ombres et lumière venant de la gauche. */
const fRow = (ctx, x0, x1, y, c) => { if (x1 >= x0) px(ctx, x0, y, x1 - x0 + 1, 1, c); };
// Ciel en dégradé lisse, nuages doux le jour, étoiles la nuit
function fSky(ctx, W, H, mood, r, N, sun = true){
  const [a, b] = SKY[mood], top = mood === 'jour' ? '#6fb6f0' : mood === 'nuit' ? '#171026' : mix(a, '#5a3a6a', .35);
  for (let y = 0; y < H; y++) px(ctx, 0, y, W, 1, y < H * .5 ? mix(top, a, y / (H * .5)) : mix(a, b, (y - H * .5) / (H * .5)));
  if (mood === 'nuit'){ for (let i = 0; i < W * H / 260; i++) px(ctx, Math.floor(r() * W), Math.floor(r() * H * .8), 1, 1, r() < .25 ? '#ffe9a8' : r() < .5 ? '#9a9ac8' : '#ffffff');
    if (sun){ const mx = Math.round(W * .8), my = Math.round(H * .3); disc(ctx, mx, my, 8, '#3a3050'); disc(ctx, mx, my, 6, '#f4f1d8'); px(ctx, mx - 2, my - 1, 2, 2, '#d8d2b8'); px(ctx, mx + 2, my + 2, 1, 1, '#d8d2b8'); } return; }
  if (sun){ const sx = Math.round(W * (mood === 'aube' ? .15 : mood === 'crep' ? .85 : .78)), sy = Math.round(H * (mood === 'jour' ? .3 : .75));
    disc(ctx, sx, sy, 11, mix(b, '#fff2b0', .35)); disc(ctx, sx, sy, 8, mood === 'jour' ? '#fff2b0' : '#ffb070'); disc(ctx, sx, sy, 6, mood === 'jour' ? '#ffe27a' : '#ff8a3a'); }
  const nc = mood === 'jour' ? 3 : 2;
  for (let i = 0; i < nc; i++){ const cx = Math.floor(r() * W), cy = Math.floor(H * (.15 + r() * .35)), w = 18 + Math.floor(r() * 22);
    for (let k = 0; k < 5; k++){ const ox = cx + Math.round((k - 2) * w / 5), rad = 3 + Math.round(r() * 4); disc(ctx, ox, cy, rad, mood === 'jour' ? '#ffffff' : mix(b, '#ffffff', .45)); }
    fRow(ctx, cx - w / 2 - 3, cx + w / 2 + 3, cy + 3, mood === 'jour' ? '#dbe9f5' : mix(a, '#ffffff', .2)); }
}
// Chaîne de montagnes : versant éclairé à gauche, ombre à droite, neige au sommet
function fRidge(ctx, W, base, top, amp, r, c, cl, N, snow = false){
  const ph = [r() * 6, r() * 6, r() * 6], f = [30 + r() * 20, 11 + r() * 5, 4 + r() * 2];
  const h = x => top + amp * (.5 - .3 * Math.sin(x / f[0] + ph[0]) - .15 * Math.sin(x / f[1] + ph[1]) - .05 * Math.sin(x / f[2] + ph[2]));
  for (let x = 0; x < W; x++){
    const y0 = Math.round(h(x)), sl = (h(x + 2) - h(x - 2)) / 4, k = Math.max(0, Math.min(1, .5 + sl * 1.2)), lit = k > .5;
    for (let y = y0; y < base; y++){ const d = (y - y0) / Math.max(1, base - y0); px(ctx, x, y, 1, 1, N(mix(mix(c, cl, k), mix(c, '#2a3048', .25), d * .5))); }
    if (snow && y0 < top + amp * .32){ const d = Math.round(top + amp * .32 - y0 + 2 * Math.sin(x * 1.3)) + 1; px(ctx, x, y0, 1, Math.max(1, d), N(mix('#c8d4e4', '#f4f8fc', k))); }
    px(ctx, x, y0, 1, 1, N(mix(lit ? cl : c, '#ffffff', .15)));
  }
  return h;
}
// Sapin fin : étages, côté gauche éclairé
function fPine(ctx, x, base, h, c, N){
  const cd = mix(c, '#0a1a10', .35), cl = mix(c, '#c8f0a0', .18), tier = Math.max(3, Math.round(h / 3.2));
  px(ctx, x, base - 2, 1, 3, N('#4a2c16')); px(ctx, x + 1, base - 2, 1, 3, N('#2e1a0c'));
  for (let i = 0; i < h; i++){
    const y = base - 2 - h + i, k = (i % tier) / tier, w = Math.max(0, Math.round((h * .1 + i * .2) * (.45 + .55 * k)));
    fRow(ctx, x - w, x, y, N(k < .3 ? cl : c)); fRow(ctx, x + 1, x + 1 + w, y, N(cd));
  }
  px(ctx, x, base - 3 - h, 2, 1, N(cl));
}
// Feuillu fin : houppier en boules, lumière en haut à gauche
function fTree(ctx, x, base, h, c, N, r){
  const cd = mix(c, '#0a1a10', .35), cl = mix(c, '#e8ffb0', .22), tr = Math.round(h * .38), cr = Math.round(h * .34);
  px(ctx, x - 1, base - tr, 3, tr, N('#5a3418')); px(ctx, x + 1, base - tr, 1, tr, N('#3a2210'));
  const cy = base - tr - cr + 2, blobs = [[0, 0, cr], [-cr * .6, cr * .35, cr * .7], [cr * .6, cr * .35, cr * .7], [0, -cr * .4, cr * .7]];
  blobs.forEach(([dx, dy, rr]) => disc(ctx, Math.round(x + dx), Math.round(cy + dy + 1), Math.round(rr), N(cd)));
  blobs.forEach(([dx, dy, rr]) => disc(ctx, Math.round(x + dx - 1), Math.round(cy + dy), Math.round(rr * .85), N(c)));
  blobs.forEach(([dx, dy, rr]) => disc(ctx, Math.round(x + dx - rr * .3), Math.round(cy + dy - rr * .3), Math.max(1, Math.round(rr * .4)), N(cl)));
  for (let i = 0; i < h; i++) px(ctx, Math.round(x - cr + r() * cr * 2), Math.round(cy - cr * .8 + r() * cr * 1.6), 1, 1, N(r() < .5 ? cl : cd));
}
// Herbe fine : fond, taches, brins
function fGrass(ctx, x0, y0, w, h, c, r, N, blades = true){
  for (let y = y0; y < y0 + h; y++) px(ctx, x0, y, w, 1, N(mix(c, '#1a3a10', Math.min(.25, (y - y0) / h * .25))));
  for (let i = 0; i < w * h / 6; i++) px(ctx, x0 + Math.floor(r() * w), y0 + Math.floor(r() * h), 1 + (r() < .3 ? 1 : 0), 1, N(r() < .5 ? mix(c, '#000000', .14) : mix(c, '#ffffff', .14)));
  if (blades) for (let i = 0; i < w * h / 20; i++){ const x = x0 + Math.floor(r() * w), y = y0 + 2 + Math.floor(r() * (h - 2)), l = 2 + Math.floor(r() * 3); px(ctx, x, y - l, 1, l, N(mix(c, '#d8ff90', .25))); }
}
function fFlowers(ctx, x0, y0, w, h, n, r, N, cols = ['#ff6b8a','#ffd23f','#ffffff','#b388ff']){
  for (let i = 0; i < n; i++){ const x = x0 + Math.floor(r() * w), y = y0 + Math.floor(r() * h), c = cols[i % cols.length];
    px(ctx, x, y + 1, 1, 2, N('#3a7a2a')); px(ctx, x - 1, y, 3, 1, N(c)); px(ctx, x, y - 1, 1, 3, N(c)); px(ctx, x, y, 1, 1, N('#ffe08a')); }
}
// Eau : dégradé, reflets, rides
function fWater(ctx, x0, y0, w, h, r, N, sky){
  for (let y = y0; y < y0 + h; y++) px(ctx, x0, y, w, 1, N(mix(mix(sky, '#3f8fd0', .55), '#1f5a90', (y - y0) / h)));
  for (let i = 0; i < w * h / 40; i++){ const y = y0 + Math.floor(r() * h), l = 2 + Math.floor(r() * 6 * (.4 + (y - y0) / h)); px(ctx, x0 + Math.floor(r() * w), y, l, 1, N(r() < .7 ? '#a8dcff' : '#ffffff')); }
}
function fRock(ctx, x, base, w, h, N, c = '#8a8a90'){
  for (let i = 0; i < h; i++){ const k = i / h, ww = Math.round(w * (.55 + .45 * Math.sin(Math.PI * Math.min(1, k * 1.1 + .1)))), y = base - h + i;
    fRow(ctx, x - ww, x - 1, y, N(i < h * .4 ? mix(c, '#ffffff', .2) : c)); fRow(ctx, x, x + ww, y, N(mix(c, '#1a1222', .3))); }
}
/* ---- Paysages des missions (300 × 120) ---- */
const MIS_SCENES = {
  peche(ctx, W, H, mood, r, N){
    const hz = 46; fSky(ctx, W, hz + 2, mood, r, N);
    fRidge(ctx, W, hz, 8, 26, r, '#6a7ea8', '#94a8cc', N, true);
    for (let x = 2; x < W; x += 4 + Math.floor(r() * 3)) fPine(ctx, x, hz + 3, 7 + Math.floor(r() * 6), '#2f5a3a', N);
    fWater(ctx, 0, hz + 2, W, H - hz - 2, r, N, SKY[mood][1]);
    for (let x = 0; x < W; x += 2) if (r() < .6) px(ctx, x, hz + 3 + Math.floor(r() * 4), 2, 1, N('#2a5a4a'));   // reflet des sapins
    // rive à droite (herbe), chaise pliante, canne plantée, seau, roseaux
    for (let y = 54; y < H; y++){ const xl = Math.round(206 - (y - 54) * 1.1 + Math.sin(y / 4) * 2); px(ctx, xl, y, W - xl, 1, N(mix('#6cae4a', '#3f7a2e', (y - 54) / (H - 54)))); px(ctx, xl - 1, y, 2, 1, N('#c9b07a')); }
    fGrass(ctx, 200, 56, 100, 30, '#5fa040', r, N, true);
    for (let i = 0; i < 9; i++){ const x = 196 + i * 3 + Math.floor(r() * 2), l = 8 + Math.floor(r() * 6); px(ctx, x, 62 - l, 1, l, N('#4a7a30')); px(ctx, x, 62 - l - 3, 1, 3, N('#7a4a28')); }
    const cx = 248, cb = 76;   // chaise
    px(ctx, cx, cb - 10, 14, 3, N('#2f6aa8')); px(ctx, cx, cb - 10, 14, 1, N('#5f9ad8'));
    px(ctx, cx + 11, cb - 22, 3, 12, N('#2f6aa8')); px(ctx, cx + 12, cb - 22, 1, 12, N('#5f9ad8'));
    for (let i = 0; i < 9; i++){ px(ctx, cx + 1 + i, cb - 7 + i * .8, 1, 1, N('#c8c8d0')); px(ctx, cx + 12 - i, cb - 7 + i * .8, 1, 1, N('#8a8a96')); }
    px(ctx, cx + 13, cb - 23, 1, 16, N('#8a8a96'));
    // canne : de la rive vers le lac, fil jusqu'au bouchon
    const ax = 232, ay = 72, bx = 176, by = 22;
    for (let t = 0; t <= 1; t += .012) px(ctx, Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t), 1, 1, N(t < .25 ? '#3a2210' : '#8a5630'));
    px(ctx, ax - 6, ay - 7, 3, 3, N('#c8c8d0')); px(ctx, ax - 5, ay - 6, 1, 1, N('#4a4a52'));
    for (let t = 0; t <= 1; t += .01){ const x = bx + (128 - bx) * t, y = by + (64 - by) * (t * t); px(ctx, Math.round(x), Math.round(y), 1, 1, N('#e8eef4')); }
    px(ctx, 127, 62, 3, 2, N('#e83a3a')); px(ctx, 127, 64, 3, 1, N('#ffffff'));
    [[6, 1], [10, 2]].forEach(([rx, ry]) => { for (let a = 0; a < 6.28; a += .25) px(ctx, Math.round(128 + rx * Math.cos(a)), Math.round(66 + ry * Math.sin(a)), 1, 1, N('#cfeaff')); });
    px(ctx, 270, cb - 9, 9, 9, N('#8a93a3')); px(ctx, 270, cb - 9, 9, 1, N('#c8d0dc')); px(ctx, 271, cb - 13, 7, 1, N('#4a4a52')); px(ctx, 272, cb - 8, 4, 2, N('#5fc8e0'));   // seau
  },
  grotte(ctx, W, H, mood, r, N){
    fSky(ctx, W, 50, mood, r, N); fRidge(ctx, W, 50, 18, 22, r, '#6a7090', '#8e94b4', N);
    fGrass(ctx, 0, 48, W, H - 48, '#5a8a3a', r, N);
    // falaise
    const ct = x => 6 + 10 * Math.sin(x / 23) + 4 * Math.sin(x / 7);
    for (let x = 70; x < W; x++){ const y0 = Math.round(ct(x)) + Math.max(0, 70 - (x - 70) * 2.2) * 0; const edge = x < 90 ? Math.round((90 - x) * 2.6) : 0;
      for (let y = y0 + edge; y < 92; y++){ const n = Math.sin(x * .9 + y * .3) + Math.sin(y * 1.7) * .6; px(ctx, x, y, 1, 1, N(n > .9 ? '#9a9298' : n < -1 ? '#4e4650' : (y % 9 === 0 ? '#5a525c' : '#76707a'))); } }
    for (let i = 0; i < 60; i++){ const x = 70 + Math.floor(r() * 230), y = 10 + Math.floor(r() * 60); px(ctx, x, y, 2 + Math.floor(r() * 3), 1, N('#5a8a3a')); }   // mousse
    // entrée de la grotte
    const gx = 190, gb = 92, gw = 32, gh = 56;
    for (let y = 0; y < gh; y++){ const k = y / gh, w = Math.round(gw * Math.sqrt(Math.min(1, (y + 4) / 20)) * (1 - k * .05)); fRow(ctx, gx - w - 2, gx + w + 2, gb - gh + y, N('#3a323c')); fRow(ctx, gx - w, gx + w, gb - gh + y, mix('#2a1f33', '#0a0610', Math.min(1, y / 20))); }
    for (let i = 0; i < 8; i++){ const x = gx - 24 + i * 7, l = 3 + Math.floor(r() * 6); for (let j = 0; j < l; j++) px(ctx, x + (j > l / 2 ? 1 : 0), gb - gh + 6 + j, Math.max(1, 3 - Math.floor(j / 2)), 1, N('#5a525c')); }
    // torche à gauche
    px(ctx, 150, 52, 2, 14, N('#5a3418')); disc(ctx, 151, 49, 3, '#ff8a3a'); disc(ctx, 151, 48, 2, '#ffd23f'); px(ctx, 151, 45, 1, 2, '#fff2b0');
    ctx.fillStyle = 'rgba(255,170,80,.12)'; ctx.beginPath(); ctx.arc(151, 50, 22, 0, 7); ctx.fill();
    // chemin de pierres
    for (let i = 0; i < 14; i++){ const t = i / 13, x = Math.round(gx - 40 * t + Math.sin(i) * 6), y = Math.round(gb + 2 + t * 26); px(ctx, x, y, 7, 3, N('#9a9298')); px(ctx, x, y, 7, 1, N('#c0b8bc')); px(ctx, x, y + 2, 7, 1, N('#5a525c')); }
    // chauves-souris
    for (let i = 0; i < 5; i++){ const x = gx - 30 + Math.floor(r() * 60), y = 18 + Math.floor(r() * 18);
      px(ctx, x, y, 2, 2, N('#1a1222')); px(ctx, x - 3, y - 1, 3, 1, N('#1a1222')); px(ctx, x + 2, y - 1, 3, 1, N('#1a1222')); px(ctx, x - 4, y - 2, 1, 1, N('#1a1222')); px(ctx, x + 5, y - 2, 1, 1, N('#1a1222')); }
    for (let x = 10; x < 70; x += 12) fPine(ctx, x + Math.floor(r() * 4), 60 + Math.floor(r() * 6), 14 + Math.floor(r() * 8), '#2f6b3a', N);
  },
  herbes(ctx, W, H, mood, r, N){
    fSky(ctx, W, 44, mood, r, N);
    for (let x = -6; x < W + 6; x += 11 + Math.floor(r() * 5)) fTree(ctx, x, 54 + Math.floor(r() * 4), 32 + Math.floor(r() * 12), r() < .5 ? '#3f8a3a' : '#4f9a40', N, r);
    fGrass(ctx, 0, 54, W, H - 54, '#7cc055', r, N);
    if (mood === 'jour'){ ctx.fillStyle = 'rgba(255,250,200,.10)'; for (let i = 0; i < 4; i++){ ctx.beginPath(); const x = 60 + i * 60; ctx.moveTo(x, 0); ctx.lineTo(x + 14, 0); ctx.lineTo(x + 44, 120); ctx.lineTo(x + 26, 120); ctx.fill(); } }
    fFlowers(ctx, 0, 58, W, 50, 70, r, N);
    for (let i = 0; i < 8; i++){ const x = 30 + Math.floor(r() * 240), y = 62 + Math.floor(r() * 20); for (let j = 0; j < 5; j++) px(ctx, x + j - 2, y - Math.abs(j - 2) - 3, 1, 3 + (2 - Math.abs(j - 2)), N(j % 2 ? '#3f8a3a' : '#6fc050')); }
    // panier d'herbes
    const bx = 214, by = 76; px(ctx, bx - 12, by - 9, 24, 10, N('#a8743e')); for (let i = 0; i < 24; i += 3) px(ctx, bx - 12 + i, by - 9, 1, 10, N('#7a4a24')); px(ctx, bx - 12, by - 5, 24, 1, N('#7a4a24'));
    px(ctx, bx - 12, by - 9, 24, 1, N('#c8945a')); for (let a = 3.3; a < 6.1; a += .08) px(ctx, Math.round(bx + 11 * Math.cos(a)), Math.round(by - 9 + 9 * Math.sin(a)), 1, 1, N('#7a4a24'));
    for (let i = 0; i < 9; i++) px(ctx, bx - 9 + i * 2, by - 13 + Math.floor(r() * 3), 2, 4, N(i % 3 ? '#4f9a40' : '#b388ff'));
    // papillons
    for (let i = 0; i < 3; i++){ const x = 80 + Math.floor(r() * 160), y = 30 + Math.floor(r() * 20), c = ['#ffd23f','#ff9fc0','#ffffff'][i]; px(ctx, x - 2, y, 2, 2, N(c)); px(ctx, x + 1, y, 2, 2, N(c)); px(ctx, x, y, 1, 2, N('#1a1222')); }
  },
  ruines(ctx, W, H, mood, r, N){
    fSky(ctx, W, 52, mood, r, N); fRidge(ctx, W, 52, 26, 18, r, '#7a8ab0', '#9aa8c8', N);
    fGrass(ctx, 0, 50, W, H - 50, '#78a84a', r, N);
    for (let y = 72; y < 92; y += 5) for (let x = 120 + (y / 5 % 2) * 6; x < 290; x += 12) if (r() < .7){ px(ctx, x, y, 11, 4, N('#a8a090')); px(ctx, x, y, 11, 1, N('#c8c0b0')); }   // dallage
    const col = (x, base, h, broken) => { px(ctx, x - 6, base - 4, 13, 4, N('#9a9282')); px(ctx, x - 6, base - 4, 13, 1, N('#c8c0b0'));
      for (let y = base - 4 - h; y < base - 4; y++){ fRow(ctx, x - 4, x - 1, y, N('#d0c8b8')); fRow(ctx, x, x + 4, y, N('#a8a090')); px(ctx, x - 2, y, 1, 1, N('#b8b0a0')); px(ctx, x + 2, y, 1, 1, N('#8a8272')); }
      if (!broken){ px(ctx, x - 6, base - 8 - h, 13, 4, N('#c8c0b0')); px(ctx, x - 6, base - 5 - h, 13, 1, N('#8a8272')); }
      else for (let i = 0; i < 4; i++) px(ctx, x - 4 + i * 2, base - 5 - h - (i % 2) * 2, 2, 2 + (i % 2) * 2, N('#d0c8b8'));
      for (let i = 0; i < h / 3; i++) px(ctx, x - 4 + Math.round(4 * Math.sin(i)), base - 6 - i * 3, 2, 2, N(i % 2 ? '#3f8a3a' : '#5fa04e')); };
    col(150, 80, 40, false); col(186, 80, 26, true); col(250, 82, 48, false); col(280, 84, 14, true);
    // arche
    for (let i = 0; i < 6; i++){ const x = 196 + i * 9 + Math.floor(r() * 4), y = 86 + Math.floor(r() * 10); fRock(ctx, x, y, 3 + Math.floor(r() * 2), 4, N, '#b8b0a0'); }   // pierres tombées
    // colonne couchée
    px(ctx, 40, 76, 50, 9, N('#b8b0a0')); px(ctx, 40, 76, 50, 2, N('#d8d0c0')); px(ctx, 40, 83, 50, 2, N('#8a8272')); for (let x = 46; x < 90; x += 8) px(ctx, x, 77, 1, 7, N('#9a9282'));
    disc(ctx, 40, 80, 5, N('#a8a090')); disc(ctx, 39, 80, 3, N('#c8c0b0'));
    for (let x = 0; x < 100; x += 14) fTree(ctx, x, 60, 22, '#4f8a3a', N, r);
  },
  col(ctx, W, H, mood, r, N){
    fSky(ctx, W, 60, mood, r, N);
    fRidge(ctx, W, 70, 4, 40, r, '#6a7898', '#9aa8c4', N, true);
    fRidge(ctx, W, 90, 30, 30, r, '#5a6478', '#848ea4', N, true);
    // nuages bas
    for (let i = 0; i < 6; i++){ const x = Math.floor(r() * W), y = 64 + Math.floor(r() * 10); for (let k = 0; k < 4; k++) disc(ctx, x + k * 6, y, 4 + Math.floor(r() * 3), N(mood === 'jour' ? '#f4f8fc' : '#c8c0d0')); }
    // sentier rocheux au premier plan
    for (let y = 80; y < H; y++) px(ctx, 0, y, W, 1, N(mix('#7a7268', '#4e4840', (y - 80) / 40)));
    for (let i = 0; i < 40; i++){ const x = Math.floor(r() * W), y = 82 + Math.floor(r() * 36); px(ctx, x, y, 3, 2, N('#9a9288')); px(ctx, x, y + 2, 3, 1, N('#3a342e')); }
    for (let i = 0; i < 20; i++){ const t = i / 19, x = Math.round(60 + 180 * t + 12 * Math.sin(t * 9)), y = Math.round(118 - 36 * t); px(ctx, x, y, 6, 2, N('#b8a890')); }
    // cairn et fanion
    const kx = 232, kb = 84; [[10, 4], [8, 4], [6, 3], [4, 3]].forEach(([w, h], i) => { const y = kb - 4 * i - h; px(ctx, kx - w / 2, y, w, h, N(i % 2 ? '#9a9288' : '#b0a89c')); px(ctx, kx - w / 2, y, w, 1, N('#d0c8bc')); });
    px(ctx, kx + 4, kb - 34, 1, 22, N('#5a3418')); px(ctx, kx + 5, kb - 34, 9, 5, N('#c8323a')); px(ctx, kx + 5, kb - 30, 7, 1, N('#8a1a22'));
    // aigle
    const ex = 90, ey = 26; px(ctx, ex - 6, ey, 13, 1, N('#2a1f1a')); px(ctx, ex - 4, ey - 1, 2, 1, N('#2a1f1a')); px(ctx, ex + 3, ey - 1, 2, 1, N('#2a1f1a')); px(ctx, ex, ey + 1, 1, 1, N('#f3ecd8'));
  },
  loup(ctx, W, H, mood, r, N){
    fSky(ctx, W, 52, mood, r, N); fRidge(ctx, W, 52, 20, 22, r, '#5a6a90', '#7e8eb0', N, true);
    for (let y = 50; y < H; y++) px(ctx, 0, y, W, 1, N(mix('#e8eef6', '#c4d0e0', (y - 50) / 70)));   // neige
    for (let i = 0; i < 120; i++) px(ctx, Math.floor(r() * W), 52 + Math.floor(r() * 66), 2, 1, N(r() < .5 ? '#ffffff' : '#b8c4d8'));
    for (let x = 2; x < W; x += 5 + Math.floor(r() * 4)) { const h = 14 + Math.floor(r() * 10); fPine(ctx, x, 58, h, '#24503a', N); px(ctx, x - 2, 58 - h + 2, 4, 1, N('#f4f8fc')); }
    for (let x = -4; x < 70; x += 14) { fPine(ctx, x, 110, 40 + Math.floor(r() * 10), '#1f4a32', N); }
    // traces de pattes
    for (let i = 0; i < 12; i++){ const t = i / 11, x = Math.round(80 + 120 * t), y = Math.round(112 - 44 * t) + (i % 2 ? 2 : -2); px(ctx, x, y, 2, 2, N('#7a88a4')); px(ctx, x - 1, y - 1, 1, 1, N('#7a88a4')); px(ctx, x + 2, y - 1, 1, 1, N('#7a88a4')); }
    // rocher et loup (premier plan)
    fRock(ctx, 214, 96, 30, 20, N, '#7a8090'); px(ctx, 186, 76, 56, 2, N('#f4f8fc'));
    const L = (x, y, w, h, c) => px(ctx, 196 + x * 2, 74 + y * 2, w * 2, h * 2, N(c)), g1 = '#6a6e7a', g2 = '#9aa0ae', g3 = '#4e525e';
    L(2, -4, 14, 5, g1); L(2, -4, 14, 1, g2); L(4, 0, 10, 1, '#c8ccd4');                       // corps, ventre clair
    L(14, -9, 5, 6, g1); L(14, -9, 5, 1, g2); L(18, -7, 3, 2, g1); L(20, -7, 1, 1, '#1a1222');  // tête, museau, truffe
    L(14, -11, 1, 2, g1); L(17, -11, 1, 2, g1); L(16, -8, 1, 1, '#ffd23f');                     // oreilles, œil
    L(3, 1, 1, 4, g1); L(5, 1, 1, 4, g3); L(12, 1, 1, 4, g1); L(14, 1, 1, 4, g3);              // pattes
    for (let i = 0; i < 6; i++) L(1 - i * .7, -3 + i * .5, 1.5, 1.5, i < 4 ? g1 : g2);          // queue touffue
  },
};
/* ---- v2.13 : scènes des missions de la vraie vie ---- */
// Maison à colombages (villes, marché) : mur éclairé à gauche, poutres, toit pentu, fenêtres à volets (allumées la nuit)
function fHouse(ctx, x, base, w, h, wall, roof, N, r, night){
  const wd = mix(wall, '#3a2a30', .22), tim = '#4a2c1a', rh = Math.round(w * .55);
  for (let y = base - h; y < base; y++){ fRow(ctx, x, x + Math.round(w * .3), y, N(mix(wall, '#ffffff', .1))); fRow(ctx, x + Math.round(w * .3) + 1, x + w - 1, y, N(wall)); }
  px(ctx, x + w - 3, base - h, 3, h, N(wd));
  const fl = Math.round(h / 2); px(ctx, x, base - h, w, 2, N(tim)); px(ctx, x, base - fl, w, 2, N(tim)); px(ctx, x, base - h, 2, h, N(tim)); px(ctx, x + w - 2, base - h, 2, h, N(tim));
  for (let i = 0; i < fl - 2; i++){ px(ctx, x + 2 + Math.round(i * (w * .22) / fl), base - h + 2 + i, 2, 1, N(tim)); px(ctx, x + w - 4 - Math.round(i * (w * .22) / fl), base - h + 2 + i, 2, 1, N(tim)); }
  for (let i = 0; i <= rh; i++){ const ww = Math.round((w / 2 + 3) * (1 - i / rh)), cx = x + w / 2, y = base - h - i;
    fRow(ctx, Math.round(cx - ww), Math.round(cx) - 1, y, N(i === 0 ? mix(roof, '#000000', .35) : (i % 3 ? roof : mix(roof, '#000000', .18)))); fRow(ctx, Math.round(cx), Math.round(cx + ww), y, N(mix(roof, '#000000', i === 0 ? .45 : .28))); }
  const win = (wx, wy) => { px(ctx, wx - 2, wy, 2, 8, N('#3f7a4a')); px(ctx, wx + 6, wy, 2, 8, N('#3f7a4a')); px(ctx, wx, wy, 6, 8, night ? '#ffd27a' : N('#33476e')); px(ctx, wx + 2, wy, 1, 8, N(tim)); if (!night) px(ctx, wx + 1, wy + 1, 1, 2, N('#a8c8f0')); px(ctx, wx - 1, wy + 8, 8, 1, N('#e8dcc8')); };
  for (let wx = x + 6; wx + 8 < x + w - 2; wx += 14) win(wx, base - h + 5);
  const dx = x + Math.round(w / 2) - 4 + (r() < .5 ? -6 : 6); px(ctx, dx, base - 14, 9, 14, N('#5a3418')); px(ctx, dx, base - 14, 9, 1, N('#2e1a0c')); px(ctx, dx + 6, base - 7, 1, 1, N('#d9a35a'));
  if (r() < .6) win(dx + (dx > x + w / 2 ? -14 : 14), base - fl + 4);
}
function fCobbles(ctx, y0, W, H, N, r, c = '#8a8078'){
  for (let y = y0; y < H; y++) px(ctx, 0, y, W, 1, N(mix(c, '#3a3430', (y - y0) / (H - y0) * .5)));
  for (let y = y0 + 1, k = 0; y < H; y += 3 + Math.floor((y - y0) / 12), k++) for (let x = (k % 2) * 4; x < W; x += 8 + Math.floor((y - y0) / 8)){ px(ctx, x, y, 5 + Math.floor((y - y0) / 10), 1, N(mix(c, '#ffffff', .2))); px(ctx, x - 1, y + 1, 1, 1, N(mix(c, '#000000', .35))); }
}
function fLamp(ctx, x, base, N, night){
  px(ctx, x, base - 30, 2, 30, N('#2a2430')); px(ctx, x - 2, base - 2, 6, 2, N('#2a2430')); px(ctx, x - 3, base - 38, 8, 8, N('#2a2430')); px(ctx, x - 2, base - 37, 6, 6, night ? '#ffd27a' : N('#c8d4e0'));
  if (night){ ctx.fillStyle = 'rgba(255,200,110,.16)'; ctx.beginPath(); ctx.arc(x + 1, base - 34, 20, 0, 7); ctx.fill(); }
}
// Fond de pièce en planches (intérieur, taverne, écritoire)
function fPlanks(ctx, W, y1, c, r, N){
  for (let x = 0; x < W; x += 14){ for (let y = 0; y < y1; y++) px(ctx, x, y, 14, 1, N(mix(c, '#2e1a0c', .1 + .1 * Math.sin(y / 9 + x)))); px(ctx, x, 0, 1, y1, N(mix(c, '#1a0e06', .5))); px(ctx, x + 1, 0, 1, y1, N(mix(c, '#ffffff', .1))); }
  for (let i = 0; i < W / 4; i++) px(ctx, Math.floor(r() * W), Math.floor(r() * y1), 1, 4 + Math.floor(r() * 10), N(mix(c, '#2e1a0c', .3)));
}
function fWindow(ctx, x, y, w, h, mood, r){
  px(ctx, x - 3, y - 3, w + 6, h + 6, '#3a2210'); const sc = document.createElement('canvas'); sc.width = w; sc.height = h; const s = sc.getContext('2d');
  fSky(s, w, h, mood, r, c => c, true); if (mood !== 'nuit'){ for (let yy = h - 8; yy < h; yy++) px(s, 0, yy, w, 1, mix('#7cc060', '#4f9a40', (yy - h + 8) / 8)); fPine(s, Math.round(w * .3), h - 4, 10, '#2f6b3a', c => c); }
  ctx.drawImage(sc, x, y); px(ctx, x + w / 2 - 1, y, 3, h, '#5a3418'); px(ctx, x, y + h / 2 - 1, w, 3, '#5a3418'); px(ctx, x - 5, y + h + 3, w + 10, 3, '#6e4220');
}
function fCandle(ctx, x, base, N, glow = true){
  px(ctx, x - 4, base - 2, 9, 2, N('#8a8a96')); px(ctx, x - 1, base - 12, 3, 10, '#f3ecd8'); px(ctx, x - 1, base - 12, 1, 10, '#ffffff'); px(ctx, x, base - 14, 1, 2, '#2a1f1a');
  px(ctx, x, base - 18, 1, 4, '#ffd23f'); px(ctx, x - 1, base - 16, 3, 2, '#ff8a3a'); px(ctx, x, base - 19, 1, 1, '#fff2b0');
  if (glow){ ctx.fillStyle = 'rgba(255,190,90,.14)'; ctx.beginPath(); ctx.arc(x, base - 16, 26, 0, 7); ctx.fill(); }
}
function fMug(ctx, x, base, N){ px(ctx, x, base - 8, 6, 8, N('#a8743e')); px(ctx, x, base - 8, 6, 1, N('#c8945a')); px(ctx, x + 6, base - 6, 2, 4, N('#7a4a24')); px(ctx, x, base - 10, 6, 2, N('#fff7e6')); px(ctx, x + 1, base - 5, 4, 1, N('#7a4a24')); }
function fBarrel(ctx, x, base, w, h, N){
  for (let y = 0; y < h; y++){ const k = Math.sin(Math.PI * (y + .5) / h), ww = Math.round(w / 2 * (.82 + .18 * k)); fRow(ctx, x - ww, x - 1, base - h + y, N('#9a6234')); fRow(ctx, x, x + ww, base - h + y, N('#6e4220')); px(ctx, x - ww + 2, base - h + y, 1, 1, N('#b8804a')); }
  [3, Math.round(h / 2), h - 4].forEach(y => fRow(ctx, x - w / 2, x + w / 2, base - h + y, N('#3a3a40')));
}
function fBooks(ctx, x, base, n, r, N){ const C = ['#8a2228','#2f5a8a','#3f7a4a','#7a5a2a','#5a3a7a','#b8823a'];
  for (let i = 0, xx = x; i < n; i++){ const w = 3 + Math.floor(r() * 3), h = 12 + Math.floor(r() * 6), c = C[Math.floor(r() * C.length)]; px(ctx, xx, base - h, w, h, N(c)); px(ctx, xx, base - h, 1, h, N(mix(c, '#ffffff', .25))); px(ctx, xx, base - h + 3, w, 1, N('#e0b84a')); xx += w + 1; } }
Object.assign(MIS_SCENES, {
  ville(ctx, W, H, mood, r, N){
    const night = mood === 'nuit'; fSky(ctx, W, 60, mood, r, N); fRidge(ctx, W, 60, 14, 26, r, '#7a88b0', '#a0acd0', N, true);
    // clocher au fond
    const tx = 40 + Math.floor(r() * 220); px(ctx, tx, 22, 14, 50, N('#c8bca8')); px(ctx, tx + 9, 22, 5, 50, N('#9a8e7a')); for (let i = 0; i < 16; i++) fRow(ctx, tx - 1 + Math.round(i * .45), tx + 14 - Math.round(i * .45), 21 - i, N(i < 2 ? '#3a5a4a' : '#4f7a5a')); disc(ctx, tx + 7, 32, 3, N('#fff7e6')); px(ctx, tx + 7, 30, 1, 3, N('#2a1f1a'));
    const C = [['#f0dcb0','#a8462e'],['#e8c8a0','#8a3a2a'],['#f4ead8','#7a4a3a'],['#e0b888','#a85a2e'],['#f0e0c8','#6a3a3a']];
    for (let x = -10, i = 0; x < W; i++){ const w = 34 + Math.floor(r() * 18), h = 34 + Math.floor(r() * 20), c = C[Math.floor(r() * C.length)]; fHouse(ctx, x, 84, w, h, c[0], c[1], N, r, night); x += w + 1; }
    fCobbles(ctx, 84, W, H, N, r);
    // fontaine
    const fx = 70 + Math.floor(r() * 160); px(ctx, fx - 18, 98, 36, 8, N('#9a9288')); px(ctx, fx - 18, 98, 36, 2, N('#c0b8b0')); px(ctx, fx - 16, 96, 32, 2, N('#5fa8d8'));
    px(ctx, fx - 2, 80, 4, 18, N('#b0a89c')); px(ctx, fx - 6, 78, 12, 3, N('#c0b8b0')); for (let i = 0; i < 6; i++){ px(ctx, fx - 6 - i, 81 + i * 2, 1, 2, N('#a8dcff')); px(ctx, fx + 5 + i, 81 + i * 2, 1, 2, N('#a8dcff')); }
    fLamp(ctx, fx < 150 ? 250 : 40, 104, N, night);
    for (let i = 0; i < 3; i++){ const x = 20 + Math.floor(r() * 260), y = 30 + Math.floor(r() * 10); px(ctx, x, y, 3, 1, N('#2a1f1a')); px(ctx, x - 2, y - 1, 2, 1, N('#2a1f1a')); px(ctx, x + 3, y - 1, 2, 1, N('#2a1f1a')); }   // oiseaux
  },
  interieur(ctx, W, H, mood, r, N){
    const fy = 78; fPlanks(ctx, W, fy, '#a8703e', r, c => c);
    px(ctx, 0, 0, W, 6, '#4a2c16'); px(ctx, 0, 6, W, 2, '#2e1a0c');
    for (let y = fy; y < H; y++) px(ctx, 0, y, W, 1, mix('#b07a44', '#6e4220', (y - fy) / (H - fy))); for (let y = fy + 6; y < H; y += 8) px(ctx, 0, y, W, 1, '#5a3418');
    px(ctx, 0, fy - 3, W, 3, '#3a2210');
    fWindow(ctx, 126, 16, 48, 36, mood, r);
    // âtre et marmite à gauche
    px(ctx, 14, 22, 70, fy - 22, '#8a8278'); for (let y = 24; y < fy; y += 6) for (let x = 14 + (y / 6 % 2) * 6; x < 84; x += 12) px(ctx, x, y, 11, 5, '#a8a090');
    px(ctx, 28, 44, 42, fy - 44, '#1a1018'); px(ctx, 10, 40, 78, 5, '#5a3418'); px(ctx, 10, 40, 78, 1, '#8a5630');
    drawFire(ctx, 49, fy - 1, 0); px(ctx, 38, 52, 22, 12, '#2a2a30'); px(ctx, 38, 52, 22, 2, '#4a4a52'); px(ctx, 48, 46, 2, 6, '#3a3a40');
    for (let i = 0; i < 3; i++) px(ctx, 42 + i * 6, 44 - i * 3, 2, 3, 'rgba(240,240,250,.5)');
    // étagère, livres et pot à droite
    px(ctx, 212, 30, 74, 3, '#5a3418'); px(ctx, 212, 52, 74, 3, '#5a3418'); fBooks(ctx, 216, 30, 8, r, c => c); fBooks(ctx, 250, 52, 6, r, c => c);
    px(ctx, 218, 44, 10, 8, '#c8945a'); px(ctx, 216, 42, 14, 2, '#a8743e'); px(ctx, 222, 36, 2, 6, '#4f9a40'); px(ctx, 219, 37, 3, 2, '#6fc050'); px(ctx, 224, 35, 3, 2, '#6fc050');
    // table au premier plan
    px(ctx, 96, 92, 120, 6, '#7a4a24'); px(ctx, 96, 92, 120, 1, '#a8703e'); px(ctx, 104, 98, 5, 22, '#4a2c16'); px(ctx, 203, 98, 5, 22, '#4a2c16');
    px(ctx, 120, 86, 22, 6, '#f3ecd8'); px(ctx, 122, 84, 18, 2, '#d8cfc0'); px(ctx, 126, 82, 10, 3, '#c8823a');   // bol
    px(ctx, 156, 84, 18, 8, '#c8945a'); px(ctx, 156, 84, 18, 2, '#e0b070'); for (let i = 0; i < 3; i++) px(ctx, 159 + i * 5, 85, 2, 1, '#8a5a2a');   // pain
    fCandle(ctx, 194, 92, c => c, mood === 'nuit' || mood === 'crep');
    if (mood === 'nuit'){ ctx.fillStyle = 'rgba(255,190,90,.08)'; ctx.fillRect(0, 0, W, H); }
  },
  taverne(ctx, W, H, mood, r, N){
    const fy = 84; for (let y = 0; y < 40; y++) px(ctx, 0, y, W, 1, mix('#5a3418', '#3a2210', y / 40));
    for (let y = 40; y < fy; y += 7) for (let x = (y / 7 % 2) * 7; x < W; x += 14){ px(ctx, x, y, 13, 6, mix('#7a6e64', '#5a5048', r())); px(ctx, x, y, 13, 1, '#9a8e82'); }
    for (let x = 30; x < W; x += 80){ px(ctx, x, 0, 6, fy, '#3a2210'); px(ctx, x, 0, 1, fy, '#6e4220'); }
    px(ctx, 0, 8, W, 5, '#2e1a0c');
    // étagère de chopes et bouteilles
    px(ctx, 150, 30, 140, 3, '#6e4220'); for (let x = 156; x < 284; x += 12){ if (r() < .5) fMug(ctx, x, 30, c => c); else { const c = ['#3f7a4a','#8a2228','#5a3a7a'][Math.floor(r() * 3)]; px(ctx, x + 1, 20, 4, 10, c); px(ctx, x + 2, 16, 2, 4, c); px(ctx, x + 1, 22, 1, 6, mix(c, '#ffffff', .3)); } }
    // cheminée à gauche
    px(ctx, 8, 28, 64, fy - 28, '#6a625a'); px(ctx, 20, 48, 40, fy - 48, '#140a10'); px(ctx, 4, 24, 72, 5, '#4a2c16');
    drawFire(ctx, 40, fy - 2, 1); drawFire(ctx, 32, fy - 2, 0);
    ctx.fillStyle = 'rgba(255,150,60,.16)'; ctx.beginPath(); ctx.arc(40, 70, 46, 0, 7); ctx.fill();
    // lanternes suspendues
    [110, 230].forEach(x => { px(ctx, x, 13, 1, 10, '#2a2430'); px(ctx, x - 3, 23, 7, 8, '#2a2430'); px(ctx, x - 2, 24, 5, 6, '#ffd27a'); ctx.fillStyle = 'rgba(255,200,110,.14)'; ctx.beginPath(); ctx.arc(x, 28, 22, 0, 7); ctx.fill(); });
    // tonneaux
    fBarrel(ctx, 100, fy, 20, 26, c => c); fBarrel(ctx, 124, fy, 20, 26, c => c); fBarrel(ctx, 112, fy - 26, 20, 22, c => c);
    // comptoir
    px(ctx, 140, 60, W - 140, 4, '#9a6234'); px(ctx, 140, 60, W - 140, 1, '#c8945a'); px(ctx, 142, 64, W - 142, fy - 64, '#6e4220'); for (let x = 150; x < W; x += 16) px(ctx, x, 66, 1, fy - 66, '#4a2c16');
    fMug(ctx, 190, 60, c => c); fMug(ctx, 204, 60, c => c);
    for (let y = fy; y < H; y++) px(ctx, 0, y, W, 1, mix('#7a4a24', '#3a2210', (y - fy) / (H - fy))); for (let y = fy + 7; y < H; y += 9) px(ctx, 0, y, W, 1, '#2e1a0c');
    // table au premier plan : deux chopes, un jeu de cartes
    px(ctx, 50, 100, 150, 6, '#8a5630'); px(ctx, 50, 100, 150, 1, '#b8804a'); px(ctx, 60, 106, 6, 14, '#4a2c16'); px(ctx, 184, 106, 6, 14, '#4a2c16');
    fMug(ctx, 80, 100, c => c); fMug(ctx, 164, 100, c => c);
    for (let i = 0; i < 3; i++){ px(ctx, 112 + i * 9, 95 - (i % 2), 8, 5, '#fff7e6'); px(ctx, 114 + i * 9, 96 - (i % 2), 2, 2, i % 2 ? '#1a1222' : '#c8323a'); }
  },
  arene(ctx, W, H, mood, r, N){
    fSky(ctx, W, 56, mood, r, N); fRidge(ctx, W, 56, 18, 22, r, '#7a88b0', '#9eaacc', N, true);
    for (let x = 0; x < W; x += 7){ const h = 26 + (x / 7 % 2) * 2; px(ctx, x, 62 - h, 6, h, N('#8a5630')); px(ctx, x, 62 - h, 2, h, N('#a8703e')); fRow(ctx, x + 1, x + 4, 61 - h, N('#6e4220')); }   // palissade
    px(ctx, 0, 44, W, 2, N('#4a2c16'));
    for (let y = 62; y < H; y++) px(ctx, 0, y, W, 1, N(mix('#d8b878', '#a88850', (y - 62) / (H - 62))));
    for (let i = 0; i < 200; i++) px(ctx, Math.floor(r() * W), 62 + Math.floor(r() * 58), 1, 1, N(r() < .5 ? '#c0a060' : '#ecd49a'));
    // bannières
    [[40, '#c8323a'], [258, '#2f5a8a']].forEach(([x, c]) => { px(ctx, x, 6, 2, 52, N('#4a2c16')); for (let y = 0; y < 22; y++) px(ctx, x + 2, 8 + y, 14 - (y > 16 ? (y - 16) * 2 : 0), 1, N(y % 8 < 1 ? mix(c, '#ffffff', .3) : c)); px(ctx, x + 6, 14, 4, 4, N('#ffd23f')); });
    // mannequin d'entraînement
    const mx = 150; px(ctx, mx - 1, 58, 3, 48, N('#5a3418')); px(ctx, mx - 16, 70, 34, 3, N('#6e4220'));
    for (let y = 0; y < 22; y++){ const w = 9 - Math.abs(y - 11) / 3; fRow(ctx, Math.round(mx - w), Math.round(mx + w), 66 + y, N(y % 4 ? '#d8b860' : '#b89840')); }
    disc(ctx, mx, 58, 7, N('#d8b860')); px(ctx, mx - 3, 56, 2, 2, N('#3a2210')); px(ctx, mx + 2, 56, 2, 2, N('#3a2210')); disc(ctx, mx, 76, 4, N('#c8323a')); disc(ctx, mx, 76, 2, N('#fff7e6'));
    // râtelier d'armes
    px(ctx, 210, 70, 50, 3, N('#5a3418')); px(ctx, 210, 96, 50, 3, N('#5a3418')); px(ctx, 212, 66, 3, 36, N('#4a2c16')); px(ctx, 255, 66, 3, 36, N('#4a2c16'));
    for (let i = 0; i < 4; i++){ const x = 220 + i * 9; px(ctx, x, 54, 2, 44, N('#8a5630')); px(ctx, x - 1, 54, 4, 6, N(i % 2 ? '#c8ccd4' : '#9aa0ae')); }
    // poids de pierre et corde à sauter
    [[60, 104], [84, 108]].forEach(([x, y]) => { disc(ctx, x, y, 7, N('#7a7268')); disc(ctx, x - 2, y - 2, 3, N('#a8a090')); px(ctx, x - 3, y - 9, 6, 2, N('#3a3430')); });
    for (let t = 0; t <= 1; t += .02) px(ctx, Math.round(100 + 40 * t), Math.round(112 - 10 * Math.sin(t * Math.PI)), 1, 1, N('#c8323a'));
  },
  nuit(ctx, W, H, mood, r, N){
    fSky(ctx, W, 74, 'nuit', r, N); const M = tintOf('nuit');
    ctx.fillStyle = 'rgba(180,170,255,.06)'; for (let i = 0; i < 3; i++){ ctx.fillRect(0, 20 + i * 6, W, 3); }   // voie lactée
    fRidge(ctx, W, 74, 40, 20, r, '#3a3a6a', '#5a5a8a', c => c, false);
    const hill = x => 74 - 6 * Math.sin(x / 40 + 1) - 3 * Math.sin(x / 13);
    for (let x = 0; x < W; x++){ const y = Math.round(hill(x)); for (let yy = y; yy < H; yy++) px(ctx, x, yy, 1, 1, M(mix('#4f8a3a', '#1a3a20', Math.min(1, (yy - y) / 40)))); }
    for (let x = 4; x < W; x += 16 + Math.floor(r() * 10)) fPine(ctx, x, Math.round(hill(x)) + 2, 10 + Math.floor(r() * 8), '#1f4a32', M);
    // chemin et banc
    for (let i = 0; i < 18; i++){ const t = i / 17, x = Math.round(150 + 80 * Math.sin(t * 2.4) * (1 - t * .3)), y = Math.round(H - 2 - 40 * t); px(ctx, x - 6 + Math.round(t * 4), y, 12 - Math.round(t * 8), 2, M('#a89070')); }
    px(ctx, 60, 96, 34, 3, M('#8a5630')); px(ctx, 60, 90, 34, 2, M('#8a5630')); px(ctx, 62, 99, 2, 8, M('#5a3418')); px(ctx, 90, 99, 2, 8, M('#5a3418'));
    fLamp(ctx, 238, 104, c => c, true);
    for (let i = 0; i < 14; i++){ const x = Math.floor(r() * W), y = 70 + Math.floor(r() * 46); px(ctx, x, y, 1, 1, '#e8ff9a'); if (r() < .4){ ctx.fillStyle = 'rgba(232,255,154,.25)'; ctx.fillRect(x - 1, y - 1, 3, 3); } }   // lucioles
    // hibou sur une branche
    px(ctx, 270, 46, 30, 3, M('#4a2c16')); px(ctx, 278, 34, 9, 12, M('#7a6a5a')); px(ctx, 279, 35, 3, 3, '#ffd23f'); px(ctx, 283, 35, 3, 3, '#ffd23f'); px(ctx, 280, 36, 1, 1, '#1a1222'); px(ctx, 284, 36, 1, 1, '#1a1222'); px(ctx, 282, 39, 1, 2, M('#d8a040'));
  },
  marche(ctx, W, H, mood, r, N){
    const night = mood === 'nuit'; fSky(ctx, W, 50, mood, r, N);
    for (let x = -6; x < W; ){ const w = 30 + Math.floor(r() * 14); fHouse(ctx, x, 70, w, 30 + Math.floor(r() * 10), ['#f0dcb0','#e8c8a0','#f4ead8'][Math.floor(r() * 3)], ['#a8462e','#8a3a2a','#7a4a3a'][Math.floor(r() * 3)], N, r, night); x += w + 2; }
    fCobbles(ctx, 70, W, H, N, r, '#9a9088');
    const ST = [['#c8323a','#fff7e6'],['#2f5a8a','#fff7e6'],['#3f7a4a','#ffd23f']], GOODS = [['#d83a3a','#ff6a5a'],['#ff9f43','#ffc070'],['#5fa040','#8ad060'],['#ffd23f','#fff0a0'],['#8a4ac8','#b08ae0']];
    for (let s = 0; s < 3; s++){ const x = 14 + s * 98, [c1, c2] = ST[(s + Math.floor(r() * 3)) % 3];
      px(ctx, x, 68, 3, 40, N('#5a3418')); px(ctx, x + 78, 68, 3, 40, N('#5a3418'));
      for (let i = 0; i < 82; i++) for (let y = 0; y < 12; y++) px(ctx, x - 1 + i, 60 + y + Math.round(i % 14 > 10 ? 1 : 0), 1, 1, N(Math.floor(i / 7) % 2 ? c1 : c2));
      for (let i = 0; i < 82; i += 7) disc(ctx, x + 2 + i, 73, 3, N(Math.floor(i / 7) % 2 ? c1 : c2));
      px(ctx, x - 2, 92, 86, 4, N('#8a5630')); px(ctx, x - 2, 92, 86, 1, N('#b8804a')); px(ctx, x, 96, 82, 12, N('#6e4220'));
      for (let b = 0; b < 4; b++){ const bx = x + 2 + b * 20, [g1, g2] = GOODS[Math.floor(r() * GOODS.length)]; px(ctx, bx, 84, 18, 8, N('#a8743e')); px(ctx, bx, 84, 18, 1, N('#c8945a'));
        for (let k = 0; k < 6; k++){ const gx = bx + 3 + (k % 3) * 5, gy = 82 - Math.floor(k / 3) * 3; disc(ctx, gx, gy, 2, N(g1)); px(ctx, gx - 1, gy - 1, 1, 1, N(g2)); } } }
    for (let i = 0; i < 3; i++) fBarrel(ctx, 30 + i * 110 + Math.floor(r() * 30), 118, 14, 16, N);
  },
  foret(ctx, W, H, mood, r, N){
    fSky(ctx, W, 40, mood, r, N);
    for (let x = -4; x < W; x += 5 + Math.floor(r() * 4)) fPine(ctx, x, 70, 30 + Math.floor(r() * 14), '#1f4a32', N);
    for (let y = 66; y < H; y++) px(ctx, 0, y, W, 1, N(mix('#3f6a2e', '#1f3a1a', (y - 66) / (H - 66))));
    // chemin qui s'enfonce
    for (let y = 70; y < H; y++){ const k = (y - 70) / (H - 70), cx = 150 + 20 * Math.sin(k * 3), w = 6 + k * 46; fRow(ctx, Math.round(cx - w), Math.round(cx + w), y, N(mix('#8a7050', '#6a5038', r() * .4))); }
    // grands troncs
    [[22, 14], [92, 10], [226, 12], [284, 16]].forEach(([x, w]) => { for (let y = 0; y < 112; y++){ fRow(ctx, x - w / 2, x - 1, y, N('#5a3a22')); fRow(ctx, x, x + w / 2, y, N('#3a2412')); if (y % 7 === 0) px(ctx, x - w / 2 + 2 + (y % 3), y, 2, 3, N('#7a5232')); }
      px(ctx, x - w / 2 - 4, 108, w + 8, 4, N('#3a2412')); });
    for (let i = 0; i < 6; i++){ const cx = Math.floor(r() * W); disc(ctx, cx, Math.floor(r() * 14), 18 + Math.floor(r() * 10), N(i % 2 ? '#1f5a2a' : '#2a6a32')); }   // feuillage haut
    if (mood !== 'nuit'){ ctx.fillStyle = 'rgba(255,250,200,.12)'; for (let i = 0; i < 3; i++){ ctx.beginPath(); const x = 110 + i * 40; ctx.moveTo(x, 0); ctx.lineTo(x + 10, 0); ctx.lineTo(x + 40, 120); ctx.lineTo(x + 24, 120); ctx.fill(); } }
    // fougères et champignons
    for (let i = 0; i < 16; i++){ const x = Math.floor(r() * W), y = 80 + Math.floor(r() * 36); if (Math.abs(x - 150) < 30) continue; for (let j = 0; j < 5; j++) px(ctx, x + j * 2 - 4, y - 4 + Math.abs(j - 2), 2, 4, N(j % 2 ? '#3f8a3a' : '#5fae4a')); }
    for (let i = 0; i < 5; i++){ const x = 40 + Math.floor(r() * 220), y = 96 + Math.floor(r() * 18); px(ctx, x, y - 4, 2, 4, N('#f3ecd8')); fRow(ctx, x - 3, x + 4, y - 5, N('#c8323a')); fRow(ctx, x - 2, x + 3, y - 6, N('#c8323a')); px(ctx, x - 1, y - 6, 1, 1, N('#ffffff')); px(ctx, x + 2, y - 5, 1, 1, N('#ffffff')); }
    // écureuil
    const ex = 232, ey = 60; px(ctx, ex, ey, 5, 6, N('#c8682a')); px(ctx, ex + 3, ey - 3, 4, 4, N('#c8682a')); px(ctx, ex + 5, ey - 2, 1, 1, N('#1a1222')); px(ctx, ex - 4, ey - 6, 4, 10, N('#d8783a')); px(ctx, ex - 4, ey - 6, 2, 3, N('#e8a060'));
  },
  ecrit(ctx, W, H, mood, r, N){
    fPlanks(ctx, W, 70, '#7a4a24', r, c => c); fWindow(ctx, 22, 12, 40, 32, mood, r);
    px(ctx, 200, 18, 90, 3, '#4a2c16'); fBooks(ctx, 204, 18, 12, r, c => c);
    // carte accrochée
    px(ctx, 90, 10, 50, 36, '#e8d8b0'); px(ctx, 90, 10, 50, 1, '#fff2d0'); for (let i = 0; i < 40; i++) px(ctx, 94 + Math.floor(r() * 42), 14 + Math.floor(r() * 28), 2, 1, ['#6a9a4a','#5a8ac8','#a8743e'][i % 3]); px(ctx, 120, 26, 3, 3, '#c8323a'); px(ctx, 114, 8, 2, 3, '#8a8a96');
    // bureau
    for (let y = 70; y < H; y++) px(ctx, 0, y, W, 1, mix('#9a6234', '#5a3418', (y - 70) / (H - 70))); px(ctx, 0, 70, W, 2, '#c8945a');
    for (let i = 0; i < 30; i++) px(ctx, Math.floor(r() * W), 74 + Math.floor(r() * 44), 10 + Math.floor(r() * 30), 1, '#7a4a24');
    // parchemin déroulé, lignes d'écriture
    const px0 = 96, pw = 110; px(ctx, px0, 78, pw, 36, '#f3e4c0'); px(ctx, px0, 78, pw, 1, '#fff6dc'); px(ctx, px0 - 4, 76, 6, 40, '#d8c090'); px(ctx, px0 + pw - 2, 76, 6, 40, '#d8c090'); px(ctx, px0 - 4, 76, 2, 40, '#a88850');
    for (let y = 84, k = 0; y < 110; y += 4, k++){ let x = px0 + 6; const end = px0 + pw - 8 - (k === 5 ? 50 : Math.floor(r() * 14)); while (x < end){ const l = 3 + Math.floor(r() * 9); px(ctx, x, y, Math.min(l, end - x), 1, '#3a2a40'); x += l + 2; } }
    px(ctx, px0 + 70, 104, 9, 9, '#a8232a'); disc(ctx, px0 + 74, 108, 4, '#c8323a'); px(ctx, px0 + 73, 106, 2, 2, '#e85a62');   // sceau
    // encrier et plume
    px(ctx, 226, 92, 14, 12, '#1a1a2a'); px(ctx, 228, 90, 10, 2, '#3a3a52'); px(ctx, 227, 93, 2, 8, '#4a4a6a');
    for (let i = 0; i < 26; i++){ const x = 234 + i, y = 92 - i * 1.4; px(ctx, x, Math.round(y), 1, 1, '#4a3a2a'); if (i > 6){ px(ctx, x - 2, Math.round(y) - 1, 2, 1, '#fff7e6'); px(ctx, x + 1, Math.round(y) + 1, 2, 1, '#d8d0c0'); } }
    fCandle(ctx, 60, 100, c => c, true);
    fBooks(ctx, 266, 108, 3, r, c => c);
    if (mood === 'nuit'){ ctx.fillStyle = 'rgba(255,190,90,.08)'; ctx.fillRect(0, 0, W, H); }
  },
  route(ctx, W, H, mood, r, N){
    fSky(ctx, W, 56, mood, r, N); fRidge(ctx, W, 56, 12, 30, r, '#7080a8', '#98a6c8', N, true);
    const hz = 56; for (let y = hz; y < H; y++) px(ctx, 0, y, W, 1, N(mix('#8ac060', '#4f8a38', (y - hz) / (H - hz))));
    for (let y = hz + 4; y < H; y += 6) for (let x = 0; x < W; x += 2) if (r() < .25) px(ctx, x, y, 2, 1, N(y % 12 < 6 ? '#d8c060' : '#6aa848'));   // champs
    // route en perspective
    for (let y = hz; y < H; y++){ const k = (y - hz) / (H - hz), cx = 160 + 30 * Math.sin(k * 2.2 + .5) * k, w = 2 + k * k * 60; fRow(ctx, Math.round(cx - w - 1), Math.round(cx + w + 1), y, N('#8a7050')); fRow(ctx, Math.round(cx - w), Math.round(cx + w), y, N(mix('#d8c090', '#b8a070', r() * .5))); }
    for (let i = 0; i < 40; i++){ const y = hz + 8 + Math.floor(r() * 56), k = (y - hz) / (H - hz), cx = 160 + 30 * Math.sin(k * 2.2 + .5) * k; px(ctx, Math.round(cx - k * k * 50 + r() * k * k * 100), y, 2, 1, N('#a89070')); }
    for (let i = 0; i < 7; i++){ const k = .15 + i * .12, y = Math.round(hz + k * (H - hz)), cx = 160 + 30 * Math.sin(k * 2.2 + .5) * k, w = 2 + k * k * 60; fTree(ctx, Math.round(cx - w - 10 - k * 30), y, Math.round(8 + k * 26), '#3f8a3a', N, r); if (i % 2) fTree(ctx, Math.round(cx + w + 12 + k * 30), y, Math.round(8 + k * 22), '#4f9a40', N, r); }
    // panneau à deux flèches et borne
    const sx = 238; px(ctx, sx, 66, 3, 44, N('#5a3418')); px(ctx, sx + 1, 66, 1, 44, N('#8a5630'));
    for (let i = 0; i < 2; i++){ const y = 70 + i * 12, d = i ? -1 : 1, x0 = d > 0 ? sx + 3 : sx - 28; px(ctx, x0, y, 28, 7, N('#a8743e')); px(ctx, x0, y, 28, 1, N('#c8945a')); for (let j = 0; j < 4; j++) px(ctx, d > 0 ? x0 + 28 + j : x0 - 1 - j, y + j, 1, 7 - 2 * j, N('#a8743e')); for (let j = 0; j < 4; j++) px(ctx, x0 + 5 + j * 5, y + 3, 3, 1, N('#4a2c16')); }
    px(ctx, 80, 100, 8, 12, N('#c0b8b0')); disc(ctx, 84, 100, 4, N('#c0b8b0')); px(ctx, 80, 100, 2, 12, N('#e0d8d0')); px(ctx, 82, 103, 4, 1, N('#5a525c'));
  },
});
function missionScene(canvas, k, mood, seed){
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, r = seeded('scene-' + k + '-' + (seed || '')), N = tintOf(mood);
  ctx.clearRect(0, 0, W, H); (MIS_SCENES[k] || MIS_SCENES.herbes)(ctx, W, H, mood, r, N);
  if (mood === 'nuit'){ ctx.fillStyle = 'rgba(10,10,40,.12)'; ctx.fillRect(0, 0, W, H); }
}
/* Cabane en perspective (v2.14) : 188 × 288, vue depuis la porte. */
function cabin3D(canvas, mood, opts = {}){
  const it = opts.items || {lit: true, bureau: true};
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d'), night = mood === 'nuit', r = seeded('cab3d');
  const EYE = .8, CEIL = 1.15, CX = W / 2, HY = Math.round(H * .35), KY = (H - HY) / EYE, KX = W / 2;
  const kz = Z => 1 / (1 + .62 * Z);
  const P = (X, Y, Z) => { const k = kz(Z); return [CX + X * KX * k, HY + (EYE - Y) * KY * k]; };
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  // lumière : bougie du bureau, lanterne au plafond, fenêtre
  const LIGHTS = [[0, .95, .48, night ? .9 : .45], [-.88, .82, .62, night ? .7 : .35], [.88, .82, .5, night ? .7 : .35], [-.88, .82, .14, night ? .6 : .3]].concat(it.bureau ? [[.78, .5, .6, night ? 1.1 : .6]] : []);
  const lightAt = (X, Y, Z) => { let l = night ? .38 : .62; for (const [lx, ly, lz, s] of LIGHTS){ const d = (X - lx) ** 2 + (Y - ly) ** 2 * 1.2 + (Z - lz) ** 2 * 2.2; l += s * Math.exp(-d * 2.6); }
    if (!night && !opts.rain && Y < .01 && Z > .5 && Z < .9 && Math.abs(X - (Z - .5) * .2) < .34) l += .35;   // tache de soleil
    return Math.min(1.5, l); };
  const img = ctx.createImageData(W, H), D = img.data;
  const grade = (c, l) => { const w = night ? [1.04, .86, .7] : [1.05, .93, .8], v = c.map((x, j) => x * l * w[j]), g = (v[0] + v[1] + v[2]) / 3, sh = Math.max(0, 1 - g / 120) * .35, M = [70, 48, 96];
    return v.map((x, j) => { x = g + (x - g) * .74; return x * (1 - sh) + M[j] * sh; }); };
  const put = (x, y, c, l) => { const i = (y * W + x) * 4, v = grade(c, l), n = (hash(x * 3.1 + y * 17.7) - .5) * 7; for (let j = 0; j < 3; j++) D[i + j] = Math.max(0, Math.min(255, v[j] + n)); D[i + 3] = 255; };
  const log = (Y, Z, side) => {   // rondins horizontaux
    const j = Math.floor(Y / .1), v = Y / .1 - j, base = rgb(hash(j * 7 + side) < .5 ? '#a8703e' : '#9a6436');
    let f = .62 + .5 * Math.sin(Math.PI * Math.min(1, v * 1.05)) ** .6; if (v < .1) f = .32; if (v > .9) f *= .8;
    f *= .92 + .1 * Math.sin(Z * 37 + j * 3) + .05 * Math.sin(Z * 131 + j);
    if (hash(Math.floor(Z * 9) * 13 + j * 5 + side) < .08 && Math.abs(v - .5) < .18 && Math.abs((Z * 9) % 1 - .5) < .06) f *= .55;   // nœud
    return [base.map(x => x * f), f]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
    let c, L;
    const kb = kz(1), bx0 = CX - KX * kb, bx1 = CX + KX * kb, by0 = HY + (EYE - CEIL) * KY * kb, by1 = HY + EYE * KY * kb;
    if (x >= bx0 && x < bx1 && y >= by0 && y < by1){ const X = (x - CX) / (KX * kb), Y = EYE - (y - HY) / (KY * kb); [c] = log(Y, X * .6 + 5, 3); L = lightAt(X, Y, 1) * .92; }
    else {
      const dx = (x + .5 - CX) / KX, dyF = (y + .5 - HY) / (KY * EYE), dyC = (HY - y - .5) / (KY * (CEIL - EYE));
      const kW = Math.abs(dx), kF = dyF, kC = dyC;
      // la surface la plus proche est celle avec le plus grand k (la plus loin de l'horizon)
      let best = null;
      if (kF > 0){ const Z = (1 / kF - 1) / .62, X = dx / kF; if (Z >= 0 && Z <= 1 && Math.abs(X) <= 1) best = ['f', X, 0, Z]; }
      if (!best && kC > 0){ const Z = (1 / kC - 1) / .62, X = dx / kC; if (Z >= 0 && Z <= 1 && Math.abs(X) <= 1) best = ['c', X, CEIL, Z]; }
      if (!best && kW > 0){ const Z = Math.max(0, (1 / kW - 1) / .62), Y = EYE - (y + .5 - HY) / (KY * kW); best = ['w', Math.sign(dx), Y, Z]; }
      const [s, X, Y, Z] = best;
      if (s === 'f'){ const i = Math.floor((X + 1) * 6), u = (X + 1) * 6 - i, zz = Z * 3 + hash(i) * 3, seg = Math.floor(zz), base = rgb(['#b07a44','#a06a3a','#b8844c','#9a6436'][Math.floor(hash(i * 3 + seg) * 4)]);
        let f = 1 + .06 * Math.sin(Z * 90 + i * 5) + .04 * Math.sin(Z * 230 + i); if (u < .07 || u > .97) f = .45; if (zz - seg < .015) f = .5;
        c = base.map(v => v * f); L = lightAt(X, 0, Z); }
      else if (s === 'c'){ const i = Math.floor(Z * 14), base = rgb('#6e4220'); let f = .8 + .1 * Math.sin(X * 30 + i); if ((Z * 14) % 1 < .1) f = .45; c = base.map(v => v * f); L = lightAt(X, CEIL, Z) * .75; }
      else { [c] = log(Y, Z, X > 0 ? 1 : 2); L = lightAt(X, Y, Z) * (X > 0 ? .78 : 1); }
    }
    put(x, y, c, L);
  }
  ctx.putImageData(img, 0, 0);
  // ---- outils de dessin en 3D ----
  const poly = (pts, col) => { const y0 = Math.floor(Math.min(...pts.map(p => p[1]))), y1 = Math.ceil(Math.max(...pts.map(p => p[1])));
    for (let y = y0; y <= y1; y++){ const yc = y + .5, xs = []; for (let i = 0; i < pts.length; i++){ const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) fRow(ctx, Math.round(xs[i]), Math.round(xs[i + 1]) - 1, y, col); } };
  const lit = (c, X, Y, Z, k = 1) => '#' + grade(rgb(c), lightAt(X, Y, Z) * k).map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  // pavé : faces visibles (côté vers le centre, devant, dessus si sous l'œil, dessous si au-dessus)
  const box = (x0, x1, y0, y1, z0, z1, c, o = {}) => { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, mz = (z0 + z1) / 2;
    if (x1 < 0) poly([P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0)], lit(o.side || mix(c, '#000000', .22), x1, my, mz));
    if (x0 > 0) poly([P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0)], lit(o.side || mix(c, '#000000', .3), x0, my, mz));
    if (y1 < EYE) poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], lit(o.top || mix(c, '#ffffff', .12), mx, y1, mz));
    if (y0 > EYE) poly([P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], lit(mix(c, '#000000', .4), mx, y0, mz));
    poly([P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0)], lit(o.front || c, mx, my, z0)); };
  // surface texturée (u, v dans [0,1]) : échantillonnage fin
  const tex = (f, fn, n = 160) => { for (let a = 0; a < n; a++) for (let b = 0; b < n; b++){ const u = (a + .5) / n, v = (b + .5) / n, [X, Y, Z] = f(u, v), p = P(X, Y, Z), cc = fn(u, v); if (cc) px(ctx, Math.floor(p[0]), Math.floor(p[1]), 1, 1, lit(cc, X, Y, Z)); } };
  const glow = (x, y, rad, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(255,200,110,${a})`); g.addColorStop(1, 'rgba(255,200,110,0)'); ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
  // poutres du plafond
  [.22, .55, .86].forEach(z => box(-1, 1, CEIL - .07, CEIL, z, z + .06, '#4a2c16'));
  // ---- fenêtre du fond, rideaux, rebord, plante ----
  const w0 = P(-.3, .78, 1), w1 = P(.3, .36, 1), ww = Math.round(w1[0] - w0[0]), wh = Math.round(w1[1] - w0[1]);
  px(ctx, Math.round(w0[0]) - 3, Math.round(w0[1]) - 3, ww + 6, wh + 6, lit('#3a2210', 0, .6, 1));
  const sc = document.createElement('canvas'); sc.width = ww; sc.height = wh; const s2 = sc.getContext('2d');
  fSky(s2, ww, wh, mood, seeded('fen3d'), c => c, true);
  const N = tintOf(mood); for (let y = wh - 10; y < wh; y++) px(s2, 0, y, ww, 1, N(mix('#7cc060', '#3f7a2e', (y - wh + 10) / 10)));
  fRidge(s2, ww, wh - 9, wh - 22, 10, seeded('fr3d'), '#7a88b0', '#a0acd0', N, true); for (let y = wh - 10; y < wh; y++) px(s2, 0, y, ww, 1, N(mix('#7cc060', '#3f7a2e', (y - wh + 10) / 10)));
  fPine(s2, Math.round(ww * .25), wh - 5, 12, '#2f6b3a', N); fPine(s2, Math.round(ww * .8), wh - 4, 9, '#2f6b3a', N);
  if (opts.rain){ s2.fillStyle = 'rgba(70,80,110,.35)'; s2.fillRect(0, 0, ww, wh); const rr = seeded('pluie' + (opts.t || 0)); for (let i = 0; i < ww * wh / 30; i++){ const x = Math.floor(rr() * ww), y = Math.floor(rr() * wh), l = 2 + Math.floor(rr() * 3); for (let k = 0; k < l; k++) px(s2, x - Math.floor(k / 2), y + k, 1, 1, 'rgba(200,215,240,.55)'); }
    for (let i = 0; i < 10; i++){ const x = Math.floor(rr() * ww), y = Math.floor(rr() * wh); px(s2, x, y, 2, 2, 'rgba(220,230,250,.7)'); px(s2, x, y + 2, 1, 3 + Math.floor(rr() * 5), 'rgba(220,230,250,.45)'); } }
  ctx.drawImage(sc, Math.round(w0[0]), Math.round(w0[1]));
  const fx = Math.round(w0[0]), fy0 = Math.round(w0[1]); px(ctx, fx + ww / 2 - 1, fy0, 2, wh, '#4a2c16'); px(ctx, fx, fy0 + wh / 2 - 1, ww, 2, '#4a2c16');
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(fx + 2, fy0 + 2, 6, 3); ctx.fillRect(fx + ww / 2 + 2, fy0 + wh / 2 + 2, 4, 2);
  box(-.36, .36, .33, .36, .93, 1, '#8a5630');   // rebord
  // pot de fleurs sur le rebord
  { const p = P(.2, .36, .96); px(ctx, Math.round(p[0]) - 3, Math.round(p[1]) - 5, 6, 5, lit('#c8693a', .2, .4, .96)); px(ctx, Math.round(p[0]) - 4, Math.round(p[1]) - 6, 8, 1, lit('#a8562e', .2, .4, .96));
    [[-2, -9, '#d84a6a'], [1, -11, '#ffd23f'], [3, -8, '#d84a6a']].forEach(([dx, dy, cc]) => { px(ctx, Math.round(p[0]) + dx, Math.round(p[1]) + dy + 2, 1, 4 - (dy + 9) / 2, '#3f8a3a'); px(ctx, Math.round(p[0]) + dx - 1, Math.round(p[1]) + dy, 3, 2, cc); }); }
  // rideaux rouges plissés et tringle
  for (const [a, b] of [[-.44, -.27], [.27, .44]]) tex((u, v) => [a + (b - a) * u, .84 - v * .58, .985], (u, v) => { const k = Math.sin(u * Math.PI * 4); return k > .4 ? '#c8424a' : k > -.3 ? '#a8323a' : '#7a1e26'; }, 60);
  box(-.5, .5, .84, .86, .97, .99, '#3a2210');
  // poussière dans la lumière (le jour)
  if (!night && !opts.rain) for (let i = 0; i < 16; i++){ const p = P(-.3 + .6 * r(), .2 + .6 * r(), .7 + .25 * r()); px(ctx, Math.round(p[0]), Math.round(p[1]), 1, 1, 'rgba(255,246,210,.6)'); }
  // ---- emplacements libres (pointillés en 3D) ----
  const dash = (pts) => { for (let i = 0; i < 4; i++){ const a = pts[i], b = pts[(i + 1) % 4]; for (let t = 0; t <= 1; t += .01){ if (Math.floor(t * 30) % 2) continue; const q = P(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); px(ctx, Math.round(q[0]), Math.round(q[1]), 1, 1, 'rgba(255,240,200,.75)'); } } };
  const slot = pts => { dash(pts); const m = pts.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]), q = P(...m); px(ctx, Math.round(q[0]) - 3, Math.round(q[1]), 7, 1, 'rgba(255,240,200,.85)'); px(ctx, Math.round(q[0]), Math.round(q[1]) - 3, 1, 7, 'rgba(255,240,200,.85)'); };
  if (opts.slots){
    slot([[.5, .3, 1], [.92, .3, 1], [.92, .85, 1], [.5, .85, 1]]);           // mur du fond, à droite de la fenêtre
    slot([[-.35, 0, .08], [.35, 0, .08], [.35, 0, .3], [-.35, 0, .3]]);        // sol, au premier plan
    slot([[-1, .3, .02], [-1, .3, .24], [-1, .85, .24], [-1, .85, .02]]);      // mur de gauche, près de la porte
  }
  const BX0 = -1, BX1 = -.36, BZ0 = .34, BZ1 = .96;
  if (it.lit){
  // ---- lit (mur de gauche, tête au fond) ----
  box(BX0, BX1, 0, .5, BZ1 - .04, BZ1, '#5a3418', {front: '#6e4220'});                        // tête de lit
  box(BX0, BX0 + .05, 0, .54, BZ1 - .05, BZ1, '#4a2c16'); box(BX1 - .05, BX1, 0, .56, BZ1 - .05, BZ1, '#4a2c16');
  box(BX1 - .05, BX1, .5, .58, BZ1 - .05, BZ1, '#8a5630');                                      // pommeau
  box(BX0, BX1, .08, .16, BZ0, BZ1 - .04, '#6e4220');                                           // cadre
  box(BX0, BX1, .16, .22, BZ0 + .01, BZ1 - .05, '#f3ecd8');                                      // matelas
  box(BX0 + .04, BX1 - .06, .22, .28, BZ1 - .2, BZ1 - .06, '#fff7e6', {top: '#ffffff'});         // oreiller
  const chk = (u, v) => { const a = Math.floor(u * 6) + Math.floor(v * 8); return v > .96 ? '#e85a62' : a % 2 ? '#b8323a' : '#8a2228'; };
  tex((u, v) => [BX0 + (BX1 - BX0 + .02) * u, .245, BZ0 - .01 + (BZ1 - .23 - BZ0) * (1 - v)], (u, v) => (Math.floor(u * 6) + Math.floor(v * 9)) % 2 ? '#b8323a' : '#8a2228', 120);                  // édredon (dessus)
  tex((u, v) => [BX1 + .02, .245 - .14 * v, BZ0 - .01 + (BZ1 - .23 - BZ0) * u], (u, v) => (Math.floor(u * 9) + Math.floor(v * 2)) % 2 ? '#a02a34' : '#7a1e26', 90);                         // retombée côté
  tex((u, v) => [BX0 + (BX1 - BX0 + .02) * u, .245 - .14 * v, BZ0 - .01], (u, v) => (Math.floor(u * 6) + Math.floor(v * 2)) % 2 ? '#b8323a' : '#8a2228', 90);                               // retombée devant
  box(BX0, BX0 + .05, 0, .36, BZ0 - .02, BZ0 + .03, '#4a2c16'); box(BX1 - .05, BX1, 0, .38, BZ0 - .02, BZ0 + .03, '#4a2c16');   // pieds avant
  box(BX1 - .05, BX1, .36, .42, BZ0 - .02, BZ0 + .03, '#8a5630');
  box(BX0 + .02, BX1 - .02, .26, .3, BZ1 - .3, BZ1 - .2, '#e8d8b0', {top: '#f3e4c0'});            // couverture pliée
  }
  const DX0 = .5, DX1 = 1, DZ0 = .36, DZ1 = .8, DT = .38;
  if (it.bureau){
  // ---- bureau (mur de droite) ----
  box(DX1 - .06, DX1, 0, DT, DZ1 - .05, DZ1, '#4a2c16'); box(DX0, DX0 + .05, 0, DT, DZ1 - .05, DZ1, '#4a2c16');
  box(DX1 - .06, DX1, 0, DT, DZ0, DZ0 + .05, '#4a2c16'); box(DX0, DX0 + .05, 0, DT, DZ0, DZ0 + .05, '#4a2c16');
  box(DX0, DX1, DT - .08, DT - .03, DZ0, DZ1, '#6e4220', {side: '#7a4a24'});                      // ceinture + tiroir
  { const q = P(DX0, DT - .055, (DZ0 + DZ1) / 2); px(ctx, Math.round(q[0]) - 1, Math.round(q[1]) - 1, 2, 2, '#e0b070'); }
  box(DX0 - .03, DX1, DT - .03, DT, DZ0 - .03, DZ1 + .02, '#9a6234', {top: '#b07a44'});          // plateau
  // livre ouvert
  tex((u, v) => [.58 + .26 * u, DT + .005, .46 + .16 * (1 - v)], (u, v) => { if (Math.abs(u - .5) < .03) return '#a89070'; const lv = (v * 9) % 1; return lv < .18 && v > .12 && v < .9 && (u < .44 || u > .56) && ((u * 12 + Math.floor(v * 9)) % 3 > .5) ? '#4a3a40' : '#f6ead0'; }, 90);
  box(.6, .82, DT, DT + .01, .45, .46, '#7a2a2a');
  // encrier + plume
  box(.88, .95, DT, DT + .05, .62, .67, '#1a1a2a', {top: '#3a3a52'});
  { const a = P(.91, DT + .05, .645), b = P(.86, DT + .2, .66); for (let t = 0; t <= 1; t += .04){ const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; px(ctx, Math.round(x), Math.round(y), 1, 1, '#f3ecd8'); if (t > .3) px(ctx, Math.round(x) + 1, Math.round(y), 1, 1, '#d8d0c0'); } }
  // pile de livres
  box(.82, .98, DT, DT + .04, .38, .46, '#2f5a8a', {top: '#e8dcc0'}); box(.84, .97, DT + .04, DT + .08, .39, .45, '#8a2228', {top: '#e8dcc0'}); box(.83, .96, DT + .08, DT + .11, .395, .455, '#3f7a4a', {top: '#e8dcc0'});
  // bougie
  box(.74, .8, DT, DT + .015, .66, .72, '#8a8a96'); box(.755, .785, DT + .015, DT + .11, .675, .705, '#f3ecd8', {top: '#ffffff'});
  { const q = P(.77, DT + .11, .69); px(ctx, Math.round(q[0]), Math.round(q[1]) - 4, 1, 4, '#ffd23f'); px(ctx, Math.round(q[0]) - 1, Math.round(q[1]) - 2, 3, 2, '#ff8a3a'); px(ctx, Math.round(q[0]), Math.round(q[1]) - 5, 1, 1, '#fff2b0'); glow(q[0], q[1] - 3, night ? 40 : 26, night ? .35 : .22); }
  // chaise
  box(.3, .34, 0, .62, .52, .55, '#5a3418'); box(.3, .34, 0, .62, .66, .69, '#5a3418'); box(.3, .33, .4, .58, .55, .66, '#7a4a24');   // dossier
  box(.42, .46, 0, .2, .52, .55, '#4a2c16'); box(.42, .46, 0, .2, .66, .69, '#4a2c16');
  box(.3, .47, .2, .24, .51, .7, '#8a5630', {top: '#a8703e'});
  }
  // ---- décorations du marché ----
  if (it.tableau){ box(.5, .9, .4, .76, .985, 1, '#8a6420', {front: '#a87a2a'}); const a = P(.53, .73, .984), b = P(.87, .43, .984), w = Math.round(b[0] - a[0]), h = Math.round(b[1] - a[1]);
    const pc = document.createElement('canvas'); pc.width = Math.max(4, w); pc.height = Math.max(4, h); const p2 = pc.getContext('2d'), rr = seeded('tableau');
    fSky(p2, pc.width, pc.height, 'crep', rr, c => c, false); fRidge(p2, pc.width, pc.height - 3, 2, 8, rr, '#7a6a98', '#a898c0', c => c, true); px(p2, 0, pc.height - 4, pc.width, 4, '#5a8a4a'); ctx.globalAlpha = .85; ctx.drawImage(pc, Math.round(a[0]), Math.round(a[1])); ctx.globalAlpha = 1; }
  if (it.tapis) tex((u, v) => [-.4 + .8 * u, .003, .06 + .28 * (1 - v)], (u, v) => { const d = Math.hypot(u - .5, (v - .5) * 1.1); if (d > .5) return null; const ring = Math.floor(d * 14); return d > .47 ? '#e8d0a0' : ['#a8462e', '#d8a050', '#7a5a8a', '#c8704a'][ring % 4]; }, 140);
  if (it.plante){ const X = -.84, Z = .12; box(X - .08, X + .08, 0, .16, Z - .05, Z + .05, '#b8704a', {top: '#4a3020'}); const q = P(X, .16, Z), rr = seeded('monstera');
    for (let k = 0; k < 11; k++){ const ang = -2.6 + k * .45 + rr() * .2, len = 16 + rr() * 16; let x = q[0], y = q[1]; for (let j = 0; j < len; j++){ x += Math.cos(ang) * .9; y += Math.sin(ang) * .9 - .25; px(ctx, Math.round(x), Math.round(y), 1, 1, lit('#3f6a32', X, .5, Z)); }
      disc(ctx, Math.round(x), Math.round(y), 4 + Math.floor(rr() * 2), lit(k % 2 ? '#4f8a3e' : '#5f9a48', X, .6, Z)); px(ctx, Math.round(x) - 1, Math.round(y) - 2, 2, 1, lit('#8ac070', X, .6, Z)); } }
  if (it.chat){ const q = it.tapis ? P(.05, 0, .2) : it.lit ? P(-.66, .3, .55) : P(.05, 0, .25), x = Math.round(q[0]), y = Math.round(q[1]);
    px(ctx, x - 9, y - 6, 16, 6, '#d8783a'); px(ctx, x - 8, y - 7, 14, 1, '#e8985a'); px(ctx, x + 4, y - 9, 6, 6, '#d8783a'); px(ctx, x + 4, y - 11, 2, 2, '#d8783a'); px(ctx, x + 8, y - 11, 2, 2, '#d8783a');
    px(ctx, x + 5, y - 7, 2, 1, '#3a2210'); px(ctx, x + 8, y - 7, 1, 1, '#3a2210'); px(ctx, x - 11, y - 3, 6, 2, '#c8682a'); for (let i = 0; i < 4; i++) px(ctx, x - 6 + i * 3, y - 6, 1, 3, '#b8582a');
    for (let i = 0; i < 3; i++) px(ctx, x + 10 + i * 2, y - 14 - i * 3, 2, 1, 'rgba(255,246,220,.7)'); }
  // ---- lanterne suspendue ----
  { const a = P(0, CEIL - .07, .55), b = P(0, .98, .55); px(ctx, Math.round(a[0]), Math.round(a[1]), 1, Math.round(b[1] - a[1]), '#2a2430');
    box(-.05, .05, .86, .98, .52, .58, '#2a2430'); box(-.035, .035, .88, .96, .515, .525, '#ffd27a'); const q = P(0, .92, .55); glow(q[0], q[1], night ? 46 : 30, night ? .38 : .2); }
  // appliques murales à bougies (mur de gauche au-dessus du lit, mur de droite au-dessus du bureau)
  for (const [X, Z] of [[-1, .62], [1, .5], [-1, .14]]){ const d = X < 0 ? 1 : -1, q = P(X, .74, Z), sc = kz(Z);
    box(Math.min(X, X + d * .02), Math.max(X, X + d * .02), .66, .82, Z - .04, Z + .04, '#3a2a24');           // plaque de fer
    box(Math.min(X, X + d * .12), Math.max(X, X + d * .12), .7, .72, Z - .015, Z + .015, '#4a3a30');          // bras
    box(Math.min(X + d * .08, X + d * .15), Math.max(X + d * .08, X + d * .15), .72, .735, Z - .035, Z + .035, '#8a7a5a');   // coupelle
    box(Math.min(X + d * .1, X + d * .13), Math.max(X + d * .1, X + d * .13), .735, .82, Z - .015, Z + .015, '#f3ecd8', {top: '#ffffff'});
    const f = P(X + d * .115, .82, Z), fx = Math.round(f[0]), fy = Math.round(f[1]), u = Math.max(1, Math.round(3 * sc));
    glow(f[0], f[1] - u, night ? 34 * sc + 8 : 22 * sc + 6, night ? .42 : .26);
    px(ctx, fx, fy - 3 * u, 1, 3 * u, '#ffd23f'); px(ctx, fx - 1, fy - 2 * u, 3, 2 * u, '#ff9a3a'); px(ctx, fx, fy - 2 * u, 1, u, '#fff2b0'); px(ctx, fx, fy - 3 * u - 1, 1, 1, '#ffe8a0'); }
  // plante suspendue (à gauche) : pot, cordes, lianes
  { const top = P(-.62, CEIL - .07, .56), pot = P(-.62, .86, .56), pw = 9; for (const dx of [-3, 3]) for (let y = Math.round(top[1]); y < Math.round(pot[1]) - 6; y++) px(ctx, Math.round(top[0] + dx * (y - top[1]) / (pot[1] - top[1])), y, 1, 1, '#c8b090');
    px(ctx, Math.round(pot[0]) - pw / 2, Math.round(pot[1]) - 6, pw, 6, lit('#b8704a', -.62, .86, .56)); px(ctx, Math.round(pot[0]) - pw / 2, Math.round(pot[1]) - 6, pw, 1, lit('#d8906a', -.62, .86, .56));
    const rr = seeded('liane'); for (let k = 0; k < 6; k++){ let x = pot[0] - 4 + k * 1.6, y = pot[1] - 6; const len = 8 + Math.floor(rr() * 18); for (let j = 0; j < len; j++){ x += Math.sin(j * .7 + k) * .5; y += 1; px(ctx, Math.round(x), Math.round(y), 1, 1, lit('#3f7a3a', -.62, .7, .56)); if (j % 3 === 0) px(ctx, Math.round(x) + (j % 2 ? 1 : -2), Math.round(y), 2, 2, lit(j % 2 ? '#6aa850' : '#4f9a40', -.62, .7, .56)); } }
    for (let k = 0; k < 7; k++) px(ctx, Math.round(pot[0]) - 5 + k * 1.5, Math.round(pot[1]) - 9 + (k % 2), 2, 3, lit('#5fa048', -.62, .9, .56)); }
  // tasse fumante sur le bureau
  if (it.bureau){ box(.62, .69, DT, DT + .06, .67, .73, '#e8dcc8', {top: '#5a3a28', side: '#c8b8a0'}); const q = P(.655, DT + .06, .7); px(ctx, Math.round(q[0]) - 5, Math.round(q[1]) + 1, 2, 3, lit('#c8b8a0', .6, DT, .7));
    for (let k = 0; k < 3; k++) for (let j = 0; j < 12; j++) px(ctx, Math.round(q[0] - 2 + k * 2 + Math.sin(j * .6 + k * 2) * 1.5), Math.round(q[1]) - 2 - j, 1, 1, `rgba(245,240,235,${.45 - j * .035})`); }
  // petit pot d'herbes aromatiques sur la pile de livres
  if (it.bureau){ const q = P(.895, DT + .11, .425), x = Math.round(q[0]), y = Math.round(q[1]); px(ctx, x - 3, y - 4, 6, 4, lit('#b8704a', .9, .5, .42)); px(ctx, x - 3, y - 4, 6, 1, lit('#d8906a', .9, .5, .42));
    for (let k = 0; k < 6; k++) px(ctx, x - 3 + k, y - 6 - (k % 3), 1, 2 + (k % 3), lit(k % 2 ? '#6a9a50' : '#4f8a3e', .9, .55, .42)); px(ctx, x - 1, y - 9, 1, 1, '#b8a0d8'); px(ctx, x + 2, y - 8, 1, 1, '#b8a0d8'); }
  box(-.34, -.2, 0, .035, .48, .58, '#5a4a7a', {top: '#e8dcc0'}); box(-.33, -.21, .035, .065, .49, .57, '#a8604a', {top: '#e8dcc0'}); box(-.335, -.215, .065, .09, .485, .575, '#4a7a6a', {top: '#e8dcc0'});
  // coussin et plaid sur le lit
  if (it.lit) box(BX0 + .12, BX1 - .14, .26, .33, BZ1 - .14, BZ1 - .07, '#d8a050', {top: '#e8b868'});
  // ambiance : vignette chaude
  const v = ctx.createRadialGradient(W / 2, H * .55, H * .2, W / 2, H * .55, H * .75); v.addColorStop(0, 'rgba(40,16,4,0)'); v.addColorStop(1, night ? 'rgba(20,8,14,.6)' : 'rgba(40,16,4,.42)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = night ? 'rgba(255,150,60,.07)' : 'rgba(255,160,110,.07)'; ctx.fillRect(0, 0, W, H);
  const hz = ctx.createLinearGradient(0, 0, 0, H); hz.addColorStop(0, 'rgba(120,90,160,.10)'); hz.addColorStop(.5, 'rgba(255,190,140,0)'); hz.addColorStop(1, 'rgba(90,50,80,.12)'); ctx.fillStyle = hz; ctx.fillRect(0, 0, W, H);
  const rect = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  return {bed: rect([P(-1, 0, .34), P(-.36, 0, .34), P(-1, .58, .96), P(-.36, .58, .96)]), desk: rect([P(.3, 0, .36), P(1, 0, .36), P(.5, .62, .8), P(1, .62, .8)]),
    bedTag: P(-.68, .62, .66), deskTag: P(.75, .62, .58), win: [w0[0], w0[1], w0[0] + ww, w0[1] + wh]};
}
/* ---- La map (320 × 200), vue de loin ---- */
const MAP_W = 320, MAP_H = 200;
function mapScene(canvas, mood){
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d'), night = mood === 'nuit', N = tintOf(mood), r = seeded('map2');
  // prairie : trois tons en taches douces
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 2){ const n = Math.sin(x / 17 + Math.sin(y / 23)) + Math.sin(y / 13 - x / 31) * .8; px(ctx, x, y, 2, 1, N(n > .9 ? '#7cc066' : n < -.9 ? '#5fa04e' : '#6fb35a')); }
  for (let i = 0; i < 1400; i++) px(ctx, Math.floor(r() * W), Math.floor(r() * H), 1, 1, N(r() < .5 ? '#5a9a48' : '#8acc72'));
  for (let i = 0; i < 260; i++){ const x = Math.floor(r() * W), y = Math.floor(r() * H); px(ctx, x, y, 1, 2, N('#4a8a3a')); }
  fFlowers(ctx, 0, 60, 260, 140, 90, r, N);
  // rivière
  const rx = y => Math.round(W * .52 + 14 * Math.sin(y / 18) + 4 * Math.sin(y / 7));
  for (let y = 0; y < H; y++){ const x = rx(y), w = 11 + Math.round(2 * Math.sin(y / 11));
    px(ctx, x - 2, y, w + 4, 1, N('#c9b07a')); px(ctx, x - 1, y, w + 2, 1, N('#4a7a3a'));
    px(ctx, x, y, w, 1, N('#3f8fd0')); px(ctx, x + 3, y, w - 6, 1, N('#3478b8'));
    if (r() < .25) px(ctx, x + 1 + Math.floor(r() * (w - 4)), y, 2 + Math.floor(r() * 3), 1, N('#a8dcff')); }
  // forêt fermée : en haut et à droite, rangée par rangée (du fond vers l'avant)
  for (let y = 0; y < 60; y++) px(ctx, 0, y, W, 1, N(mix('#1f4a2a', '#2f6b3a', y / 60)));
  for (let y = 56; y < H; y++){ const x0 = 268 + Math.round(4 * Math.sin(y / 9)); px(ctx, x0, y, W - x0, 1, N('#24552e')); }
  for (let row = 0; row < 12; row++){ const by = 8 + row * 5; for (let x = (row % 2) * 4; x < W; x += 7 + Math.floor(r() * 3)) if (by < 62 || x > 264) fPine(ctx, x, by + 6, 9 + Math.floor(r() * 6), r() < .5 ? '#2f6b3a' : '#285e33', N); }
  for (let row = 0; row < 28; row++){ const by = 62 + row * 5; for (let x = 270 + (row % 2) * 4; x < W + 4; x += 7 + Math.floor(r() * 3)) fPine(ctx, x, by + 6, 9 + Math.floor(r() * 6), r() < .5 ? '#2f6b3a' : '#285e33', N); }
  // chemin de terre (maison → pont → village), bordé et caillouteux
  const P = [[66, 160], [90, 154], [118, 150], [146, 146], [rx(142) + 6, 142], [196, 136], [220, 128], [232, 120]];
  for (let i = 0; i < P.length - 1; i++){ const [x0, y0] = P[i], [x1, y1] = P[i + 1];
    for (let t = 0; t <= 1; t += .02){ const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t); px(ctx, x - 1, y - 3, 8, 8, N('#a88250')); } }
  for (let i = 0; i < P.length - 1; i++){ const [x0, y0] = P[i], [x1, y1] = P[i + 1];
    for (let t = 0; t <= 1; t += .02){ const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t); px(ctx, x, y - 2, 6, 6, N('#c9a06a')); if (r() < .15) px(ctx, x + Math.floor(r() * 5), y - 2 + Math.floor(r() * 5), 1, 1, N('#8a6a40')); } }
  // pont en planches
  const bx = rx(142) - 4; for (let x = bx; x < bx + 22; x += 2){ px(ctx, x, 136, 2, 11, N('#8a5630')); px(ctx, x, 136, 1, 11, N('#a8703e')); }
  px(ctx, bx, 135, 22, 1, N('#5a3418')); px(ctx, bx, 147, 22, 1, N('#5a3418'));
  // ta cabane : rondins, toit en bardeaux, cheminée qui fume, tas de bois
  const hx = 34, hb = 168;
  px(ctx, hx - 2, hb, 40, 2, N('#3a5a2a'));
  for (let y = 0; y < 18; y += 3){ px(ctx, hx, hb - 18 + y, 36, 3, N('#8a5630')); px(ctx, hx, hb - 18 + y, 36, 1, N('#b07a44')); px(ctx, hx, hb - 16 + y, 36, 1, N('#5a3418')); px(ctx, hx - 1, hb - 17 + y, 2, 2, N('#c8945a')); px(ctx, hx + 35, hb - 17 + y, 2, 2, N('#c8945a')); }
  for (let i = 0; i < 14; i++){ const y = hb - 19 - i, w = 22 - i * 1.4; fRow(ctx, Math.round(hx + 18 - w), Math.round(hx + 18 + w), y, N(i % 3 === 0 ? '#8a3220' : '#b8432e')); px(ctx, Math.round(hx + 18 - w), y, 1, 1, N('#5a1a10')); }
  px(ctx, hx + 26, hb - 34, 5, 10, N('#7a7268')); px(ctx, hx + 26, hb - 34, 5, 1, N('#a8a090'));
  for (let i = 0; i < 4; i++) disc(ctx, hx + 29 + i * 2, hb - 38 - i * 4, 1 + (i > 1 ? 1 : 0), N(mix('#d8d8e0', '#9a9aa8', i / 4)));
  px(ctx, hx + 6, hb - 11, 7, 11, N('#4a2c16')); px(ctx, hx + 7, hb - 10, 5, 10, N('#6e4220')); px(ctx, hx + 11, hb - 5, 1, 1, N('#d9a35a'));
  px(ctx, hx + 21, hb - 13, 9, 7, N('#3a2210')); px(ctx, hx + 22, hb - 12, 7, 5, night ? '#ffd98a' : N('#8fd0ff')); px(ctx, hx + 25, hb - 12, 1, 5, N('#3a2210'));
  for (let i = 0; i < 6; i++){ disc(ctx, hx + 42 + (i % 3) * 3, hb - 2 - Math.floor(i / 3) * 3, 1, N('#a8703e')); px(ctx, hx + 42 + (i % 3) * 3, hb - 2 - Math.floor(i / 3) * 3, 1, 1, N('#d9a35a')); }
  for (let x = hx - 10; x < hx + 54; x += 5){ px(ctx, x, hb + 2, 1, 5, N('#8a5630')); } px(ctx, hx - 10, hb + 3, 64, 1, N('#a8703e'));
  // le village : maisons à colombages, puits, étal du marché, lanternes
  const house = (x, y, w, h, roof) => {
    px(ctx, x + 2, y + 1, w, 2, N('#3a5a2a'));
    px(ctx, x, y - h, w, h, N('#e8d8b0')); px(ctx, x + w - 3, y - h, 3, h, N('#c8b890'));
    px(ctx, x, y - h, w, 1, N('#6e4220')); px(ctx, x, y - 1, w, 1, N('#6e4220')); px(ctx, x, y - h, 1, h, N('#6e4220')); px(ctx, x + w - 1, y - h, 1, h, N('#6e4220')); px(ctx, x + Math.floor(w / 2), y - h, 1, h, N('#6e4220'));
    for (let i = 0; i < 6; i++){ const ww = Math.round(w / 2 + 2 - i * (w / 12 + .2)); fRow(ctx, x + Math.floor(w / 2) - ww, x + Math.floor(w / 2) + ww, y - h - 1 - i, N(i % 2 ? roof : mix(roof, '#000000', .2))); }
    px(ctx, x + 2, y - h + 3, 3, 3, night ? '#ffd98a' : N('#7fc8f0')); px(ctx, x + w - 6, y - h + 3, 3, 3, night ? '#ffd98a' : N('#7fc8f0'));
    px(ctx, x + Math.floor(w / 2) - 2, y - 6, 4, 6, N('#5a3418')); };
  house(206, 104, 18, 13, '#b8432e'); house(236, 98, 20, 15, '#8a4a9a'); house(220, 128, 18, 12, '#3a6ab8'); house(246, 124, 16, 12, '#b8432e'); house(200, 146, 16, 11, '#c87a2a');
  // puits
  const wx = 240, wy = 110; px(ctx, wx - 5, wy - 4, 10, 5, N('#8a8a90')); px(ctx, wx - 5, wy - 4, 10, 1, N('#b8b8c0')); px(ctx, wx - 3, wy - 4, 6, 1, N('#2a5a90'));
  px(ctx, wx - 5, wy - 12, 1, 8, N('#5a3418')); px(ctx, wx + 4, wy - 12, 1, 8, N('#5a3418')); fRow(ctx, wx - 7, wx + 6, wy - 13, N('#8a3220')); fRow(ctx, wx - 6, wx + 5, wy - 14, N('#b8432e'));
  // étal du marché : auvent rayé, caisses, fruits
  const mx = 186, my = 128;
  px(ctx, mx, my - 7, 18, 7, N('#8a5630')); px(ctx, mx, my - 7, 18, 1, N('#b07a44'));
  for (let i = 0; i < 4; i++) disc(ctx, mx + 3 + i * 4, my - 9, 1, N(['#e83a3a','#ffd23f','#5fa04e','#e08a2a'][i]));
  px(ctx, mx, my - 18, 1, 11, N('#5a3418')); px(ctx, mx + 17, my - 18, 1, 11, N('#5a3418'));
  for (let x = 0; x < 20; x++) px(ctx, mx - 1 + x, my - 20, 1, 4, N(Math.floor(x / 3) % 2 ? '#f3ecd8' : '#c8323a'));
  px(ctx, mx - 1, my - 16, 20, 1, N('#8a1a22'));
  // villageois
  [[214, 116, '#3a6ab8'], [198, 132, '#c8323a'], [232, 140, '#5fa04e']].forEach(([x, y, c]) => { px(ctx, x, y - 6, 2, 2, N('#f2c79a')); px(ctx, x - 1, y - 4, 4, 3, N(c)); px(ctx, x, y - 1, 1, 2, N('#3a2a1a')); px(ctx, x + 1, y - 1, 1, 2, N('#3a2a1a')); });
  if (night){ [[203, 118], [258, 112], [214, 142]].forEach(([x, y]) => { ctx.fillStyle = 'rgba(255,210,120,.22)'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill(); px(ctx, x, y, 1, 2, '#ffd23f'); });
    ctx.fillStyle = 'rgba(10,10,40,.14)'; ctx.fillRect(0, 0, W, H); }
}

/* Cabane vue de dessus (v2.15) : style lofi médiéval, 188 × H. Même interface que cabin3D. */
function cabinTop(canvas, mood, opts = {}){
  const it = opts.items || {lit: true, bureau: true};
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d'), night = mood === 'nuit', r = seeded('cabtop');
  const WT = 46, SW = 9, BW = 10;   // mur du haut (vu de face), murs latéraux et mur du bas (vus de dessus)
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const DESK = [112, WT + 2, 70, 30], BED = [14, WT, 46, 84];
  const L = [[30, 24, night ? .7 : .15, 44], [158, 24, night ? .7 : .15, 44]];   // appliques
  if (it.bureau) L.push([166, WT + 12, night ? .8 : .15, 46]);
  if (it.lit) L.push([76, WT + 12, night ? .5 : .1, 36]);
  const AT = [W - SW - 34, Math.round(WT + (H - WT) * .42), 34, 40];   // âtre contre le mur de droite
  if (it.atre) L.push([AT[0] + 12, AT[1] + 20, night ? 1.2 : .45, 60]);
  if (mood === 'jour' && !opts.rain) L.push([94, WT + 40, .15, 46]);   // soleil de la fenêtre au sol
  const lightAt = (x, y) => { let l = night ? .5 : mood === 'jour' ? .95 : .78; for (const [lx, ly, s, rad] of L){ const d = ((x - lx) ** 2 + (y - ly) ** 2) / (rad * rad); l += s * Math.exp(-d * 2); } return Math.min(1.55, l); };
  const TINT = {jour: [1, 1, 1], aube: [1.04, .9, .9], crep: [1.06, .88, .8], nuit: [.78, .74, .92]}[mood] || [1, 1, 1];
  const grade = (c, l) => c.map((x, j) => x * l * TINT[j]);
  const lit = (c, x, y, k = 1) => '#' + grade(rgb(c), lightAt(x, y) * k).map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const R = (x, y, w, h, c, k = 1) => { for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) px(ctx, x + xx, y + yy, 1, 1, lit(c, x + xx, y + yy, k)); };
  // ---- sol et murs, pixel par pixel ----
  const img = ctx.createImageData(W, H), D = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
    let c, k = 1;
    if (y < WT){ const j = Math.floor(y / 8), v = (y % 8) / 8, base = rgb(hash(j * 7) < .5 ? '#a8703e' : '#9a6436');   // rondins du mur du haut
      let f = .6 + .5 * Math.sin(Math.PI * Math.min(1, v * 1.05)) ** .6; if (v < .12) f = .32; f *= .93 + .08 * Math.sin(x * .37 + j * 3) + .04 * Math.sin(x * 1.3 + j);
      if (y < 5) f *= .55; c = base.map(q => q * f); k = .9; }
    else if (x < SW || x >= W - SW || (y >= H - BW && Math.abs(x - W / 2) > 15)){ const e = x < SW ? x : x >= W - SW ? W - 1 - x : H - 1 - y, n = x < SW || x >= W - SW ? y : x;
      const base = rgb('#6e4220'); let f = .7 + .2 * Math.sin(n * .5) + (e === (x < SW || x >= W - SW ? SW : BW) - 1 ? .3 : 0); if (Math.floor(n / 9) % 2 && e > 2) f *= .9; c = base.map(q => q * f); k = .85; }
    else if (y >= H - BW){ c = rgb('#3a2a24'); k = .7; }   // seuil de la porte
    else { const i = Math.floor((x - SW) / 11), u = ((x - SW) % 11) / 11, yy = y + hash(i) * 60, seg = Math.floor(yy / 52), base = rgb(['#b07a44','#a06a3a','#b8844c','#9a6436'][Math.floor(hash(i * 3 + seg) * 4)]);
      let f = 1 + .06 * Math.sin(y * .9 + i * 5) + .05 * Math.sin(y * 2.3 + i); if (u < .09) f = .5; if (yy % 52 < 1) f = .55; if (y < WT + 3) f *= .7 + (y - WT) * .1; c = base.map(q => q * f); }
    const v = grade(c, lightAt(x, y) * k), n = 0, i = (y * W + x) * 4; for (let j = 0; j < 3; j++) D[i + j] = Math.max(0, Math.min(255, v[j] + n)); D[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  px(ctx, SW, WT, W - 2 * SW, 2, 'rgba(20,10,20,.45)');   // ombre au pied du mur
  const glow = (x, y, rad, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(255,200,110,${a})`); g.addColorStop(1, 'rgba(255,200,110,0)'); ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
  const shadow = (x, y, w, h) => { ctx.fillStyle = 'rgba(30,14,24,.28)'; ctx.fillRect(x + 2, y + 2, w, h); };
  const flame = (x, y, big) => { px(ctx, x, y - 3, 1, 3, '#ffd23f'); px(ctx, x - 1, y - 2, 3, 2, '#ff9a3a'); px(ctx, x, y - 2, 1, 1, '#fff2b0'); glow(x + .5, y - 2, big ? (night ? 30 : 20) : (night ? 22 : 14), night ? .4 : .22); };
  // ---- fenêtre dans le mur du haut ----
  const wx = 76, wy = 8, ww = 36, wh = 28;
  px(ctx, wx - 3, wy - 3, ww + 6, wh + 6, lit('#3a2210', wx, wy));
  const sc = document.createElement('canvas'); sc.width = ww; sc.height = wh; const s2 = sc.getContext('2d'), N = tintOf(mood);
  fSky(s2, ww, wh, mood, seeded('fentop'), c => c, true); fRidge(s2, ww, wh - 7, wh - 18, 8, seeded('frtop'), '#7a88b0', '#a0acd0', N, true);
  for (let y = wh - 8; y < wh; y++) px(s2, 0, y, ww, 1, N(mix('#7cc060', '#3f7a2e', (y - wh + 8) / 8))); fPine(s2, 8, wh - 3, 9, '#2f6b3a', N); fPine(s2, 29, wh - 3, 7, '#2f6b3a', N);
  if (opts.rain){ s2.fillStyle = 'rgba(70,80,110,.35)'; s2.fillRect(0, 0, ww, wh); const rr = seeded('pluie' + (opts.t || 0)); for (let i = 0; i < ww * wh / 30; i++){ const x = Math.floor(rr() * ww), y = Math.floor(rr() * wh); for (let k = 0; k < 3; k++) px(s2, x - Math.floor(k / 2), y + k, 1, 1, 'rgba(200,215,240,.55)'); } }
  ctx.drawImage(sc, wx, wy); px(ctx, wx + ww / 2 - 1, wy, 2, wh, '#4a2c16'); px(ctx, wx, wy + wh / 2 - 1, ww, 2, '#4a2c16');
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(wx + 2, wy + 2, 5, 3);
  R(wx - 6, wy + wh + 2, ww + 12, 4, '#8a5630'); R(wx - 6, wy + wh + 2, ww + 12, 1, '#b07a44');   // rebord
  R(wx + ww - 8, wy + wh - 3, 6, 5, '#c8693a'); px(ctx, wx + ww - 8, wy + wh - 7, 2, 2, '#d84a6a'); px(ctx, wx + ww - 5, wy + wh - 8, 2, 2, '#ffd23f'); px(ctx, wx + ww - 6, wy + wh - 5, 1, 2, '#3f8a3a');
  for (const cx of [wx - 9, wx + ww + 3]) for (let i = 0; i < 6; i++) R(cx + i, wy - 4, 1, wh + 6 - (i % 2), i % 3 === 0 ? '#7a1e26' : i % 3 === 1 ? '#a8323a' : '#c8424a');   // rideaux
  R(wx - 12, wy - 6, ww + 24, 2, '#3a2210');
  // tache de soleil au sol
  if (!night && !opts.rain){ ctx.fillStyle = 'rgba(255,236,170,.13)'; ctx.beginPath(); ctx.moveTo(wx, WT); ctx.lineTo(wx + ww, WT); ctx.lineTo(wx + ww + 10, WT + 48); ctx.lineTo(wx + 6, WT + 48); ctx.fill();
    for (let i = 0; i < 12; i++) px(ctx, wx + Math.floor(r() * (ww + 8)), WT + Math.floor(r() * 46), 1, 1, 'rgba(255,246,210,.7)'); }
  // ---- appliques murales à bougies ----
  for (const x of [30, 158]){ R(x - 3, 14, 7, 12, '#3a2a24'); R(x - 4, 24, 9, 2, '#8a7a5a'); R(x - 1, 17, 3, 7, '#f3ecd8'); flame(x, 17, true); }
  // ---- tableau au-dessus du lit (si acheté) ----
  if (it.tableau){ R(46, 7, 24, 18, '#8a6420'); const pc = document.createElement('canvas'); pc.width = 20; pc.height = 14; const p2 = pc.getContext('2d'), rr = seeded('tableau');
    fSky(p2, 20, 14, 'crep', rr, c => c, false); fRidge(p2, 20, 11, 2, 6, rr, '#7a6a98', '#a898c0', c => c, true); px(p2, 0, 11, 20, 3, '#5a8a4a'); ctx.globalAlpha = .9; ctx.drawImage(pc, 48, 9); ctx.globalAlpha = 1; }
  // ---- tapis (si acheté) ----
  const RC = [94, Math.round(WT + (H - WT) * .52)];
  if (!it.tapis) for (let y = -20; y <= 20; y++) for (let x = -28; x <= 28; x++) px(ctx, RC[0] + x, RC[1] + y, 1, 1, lit(Math.abs(y) === 20 || Math.abs(x) === 28 ? '#d9a35a' : (y + 20) % 6 < 1 ? '#d9a35a' : (y + 20) % 2 ? '#a8462e' : '#8a3a2a', RC[0] + x, RC[1] + y));
  if (it.tapis) for (let y = -20; y <= 20; y++) for (let x = -34; x <= 34; x++){ const d = Math.hypot(x / 34, y / 20); if (d > 1) continue; const ring = Math.floor(d * 7); px(ctx, RC[0] + x, RC[1] + y, 1, 1, lit(d > .93 ? '#e8d0a0' : ['#a8462e', '#d8a050', '#7a5a8a', '#c8704a'][ring % 4], RC[0] + x, RC[1] + y)); }
  // ---- lit (contre le mur du haut, à gauche) ----
  if (it.lit){ const [x, y, w, h] = BED; shadow(x, y, w, h + 4);
    R(x, y - 6, w, 8, '#5a3418'); R(x, y - 6, w, 2, '#8a5630');            // tête de lit
    R(x, y, w, h, '#4a2c16'); R(x + 2, y + 2, w - 4, h - 4, '#f3ecd8');    // cadre, drap
    R(x + 5, y + 4, w - 10, 12, '#fff7e6'); R(x + 5, y + 14, w - 10, 2, '#d8cfc0');   // oreiller
    R(x + 9, y + 6, 14, 7, '#d8a050'); R(x + 9, y + 6, 14, 1, '#e8b868');   // coussin
    for (let yy = 0; yy < h - 24; yy++) for (let xx = 0; xx < w - 2; xx++){ const ch = (Math.floor(xx / 6) + Math.floor(yy / 6)) % 2; px(ctx, x + 1 + xx, y + 20 + yy, 1, 1, lit(yy < 2 ? '#e85a62' : ch ? '#b8323a' : '#8a2228', x + xx, y + 20 + yy)); }
    R(x + 1, y + 20, w - 2, 2, '#f3ecd8'); R(x + 2, y + h - 18, w - 4, 6, '#e8d8b0'); R(x + 2, y + h - 18, w - 4, 1, '#f3e4c0');   // drap rabattu, plaid plié
    R(x, y + h, w, 4, '#3a2210');                                          // pied de lit
    R(x + w + 3, y + 8, 12, 12, '#6e4220'); R(x + w + 3, y + 8, 12, 2, '#9a6234');   // table de chevet
    R(x + w + 6, y + 12, 6, 2, '#8a8a96'); R(x + w + 8, y + 9, 2, 4, '#f3ecd8'); flame(x + w + 8, y + 9, false); }
  // ---- bureau (contre le mur du haut, à droite) ----
  if (it.bureau){ const [x, y, w, h] = DESK; shadow(x, y, w, h + 4);
    R(x, y, w, h, '#9a6234'); for (let i = 0; i < h; i += 6) R(x, y + i, w, 1, '#8a5630'); R(x, y, w, 1, '#b07a44'); R(x, y + h, w, 4, '#5a3418');   // plateau, chant
    R(x + 18, y + 6, 28, 16, '#f6ead0'); R(x + 31, y + 6, 2, 16, '#a89070');   // livre ouvert
    for (let l = 0; l < 5; l++){ R(x + 20, y + 9 + l * 3, 9 - (l % 2) * 2, 1, '#6a5a60'); R(x + 35, y + 9 + l * 3, 8 - (l % 3), 1, '#6a5a60'); }
    R(x + 50, y + 6, 6, 6, '#1a1a2a'); px(ctx, x + 51, y + 7, 2, 2, '#3a3a52'); for (let i = 0; i < 9; i++) px(ctx, x + 53 + i, y + 7 - Math.round(i * .6) + 6, 1, 1, '#f3ecd8');   // encrier, plume
    R(x + 58, y + 4, 8, 8, '#8a8a96'); R(x + 60, y + 6, 4, 4, '#f3ecd8'); flame(x + 62, y + 6, true);                       // bougie
    R(x + 4, y + 4, 10, 12, '#2f5a8a'); R(x + 5, y + 5, 8, 10, '#8a2228'); R(x + 6, y + 6, 6, 8, '#3f7a4a');                  // pile de livres
    R(x + 5, y + 20, 8, 7, '#e8dcc8'); R(x + 6, y + 21, 6, 5, '#5a3a28'); R(x + 13, y + 22, 2, 3, '#c8b8a0');                 // tasse
    for (let k = 0; k < 2; k++) for (let j = 0; j < 9; j++) px(ctx, x + 8 + k * 2 + Math.round(Math.sin(j * .7 + k * 2)), y + 19 - j, 1, 1, `rgba(245,240,235,${.5 - j * .05})`);
    R(x + 50, y + 18, 7, 7, '#b8704a'); for (let k = 0; k < 5; k++) px(ctx, x + 51 + k, y + 16 - (k % 2), 1, 3, k % 2 ? '#6a9a50' : '#4f8a3e');   // herbes
    const cy = y + h + 8; shadow(x + 24, cy, 20, 16); R(x + 24, cy, 20, 16, '#7a4a24'); R(x + 24, cy, 20, 2, '#a8703e'); R(x + 24, cy + 14, 20, 2, '#4a2c16'); }   // chaise
  // ---- âtre et marmite (contre le mur de droite) ----
  if (it.atre){ const [x, y, w, h] = AT; shadow(x, y, w, h);
    for (let yy = 0; yy < h; yy += 6) for (let xx = (yy / 6 % 2) * 4; xx < w; xx += 8) R(x + xx, y + yy, Math.min(7, w - xx), 5, ['#8a8278', '#a8a090', '#9a9288'][(xx + yy) % 3]);   // pierres
    R(x + 6, y + 8, w - 6, h - 16, '#1a1018', .6);                                     // foyer
    for (let i = 0; i < 3; i++) R(x + 9, y + 14 + i * 5, 16, 3, i % 2 ? '#6a3e20' : '#8a5a2b');   // bûches
    px(ctx, x + 12, y + 16, 8, 8, '#d9472b'); px(ctx, x + 14, y + 18, 5, 5, '#f6a43a'); px(ctx, x + 15, y + 19, 2, 2, '#ffe9a8');
    glow(x + 16, y + 20, night ? 40 : 26, night ? .5 : .3);
    disc(ctx, x + 16, y + 20, 7, lit('#2a2a30', x + 16, y + 20)); disc(ctx, x + 16, y + 20, 5, lit('#8a6a3a', x + 16, y + 20)); px(ctx, x + 14, y + 18, 3, 2, lit('#c89a5a', x + 16, y + 20));   // marmite et ragoût
    for (let k = 0; k < 3; k++) for (let j = 0; j < 7; j++) px(ctx, x + 13 + k * 3 + Math.round(Math.sin(j * .8 + k)), y + 12 - j, 1, 1, `rgba(245,240,235,${.5 - j * .06})`);
    R(x - 4, y + h + 2, 14, 10, '#7a4a24'); for (let i = 0; i < 3; i++) R(x - 3, y + h + 3 + i * 3, 12, 2, i % 2 ? '#8a5630' : '#6e4220'); }   // tas de bois
  // ---- plante (si achetée) dans le coin en bas à gauche ----
  if (it.plante){ const x = 24, y = H - BW - 22, rr = seeded('monstera'); shadow(x - 7, y - 7, 15, 15); disc(ctx, x, y, 7, lit('#b8704a', x, y)); disc(ctx, x, y, 5, lit('#4a3020', x, y));
    for (let k = 0; k < 9; k++){ const a = k * .7 + rr() * .3, d = 6 + rr() * 9; disc(ctx, Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), 4, lit(k % 2 ? '#4f8a3e' : '#5f9a48', x, y)); px(ctx, Math.round(x + Math.cos(a) * d) - 1, Math.round(y + Math.sin(a) * d) - 2, 2, 1, lit('#8ac070', x, y)); } }
  // ---- chat (si acheté) : sur le tapis, sinon au pied du lit ----
  if (it.chat){ const [x, y] = it.lit ? [BED[0] + 14, BED[1] + BED[3] - 30] : [BED[0] + 14, BED[1] + 30];
    disc(ctx, x + 6, y + 5, 6, '#d8783a'); disc(ctx, x + 6, y + 4, 4, '#e8985a'); disc(ctx, x + 12, y + 2, 3, '#d8783a'); px(ctx, x + 11, y - 2, 2, 2, '#d8783a'); px(ctx, x + 14, y - 2, 2, 2, '#d8783a');
    for (let i = 0; i < 6; i++) px(ctx, x - 1 + i, y + 9 + Math.round(Math.sin(i) * .6), 1, 2, '#c8682a'); for (let i = 0; i < 3; i++) px(ctx, x + 3 + i * 3, y + 2, 1, 5, '#b8582a');
    for (let i = 0; i < 3; i++) px(ctx, x + 16 + i * 2, y - 5 - i * 3, 2, 1, 'rgba(255,246,220,.7)'); }
  // ---- lanterne posée au sol près de la porte, paillasson ----
  { const x = W / 2 + 22, y = H - BW - 12; R(x - 3, y - 3, 7, 7, '#2a2430'); R(x - 2, y - 2, 5, 5, '#ffd27a', 1.2); glow(x + .5, y + .5, night ? 26 : 14, night ? .35 : .18);
    R(W / 2 - 13, H - BW - 6, 26, 6, '#8a6a3a'); for (let i = 0; i < 26; i += 3) R(W / 2 - 13 + i, H - BW - 6, 1, 6, '#6a4a2a'); }
  if (opts.rain && !night){ ctx.fillStyle = 'rgba(40,50,80,.12)'; ctx.fillRect(0, 0, W, H); }
  const [bx, by, bw, bh] = BED, [dx, dy, dw, dh] = DESK;
  return {bed: [bx - 2, by - 8, bx + bw + 16, by + bh + 6], desk: [dx - 2, dy - 2, dx + dw + 2, dy + dh + 26], bedTag: [bx + bw / 2, by + 30], deskTag: [dx + dw / 2, dy + dh + 6], atre: [AT[0] - 6, AT[1] - 4, AT[0] + AT[2] + 2, AT[1] + AT[3] + 14], atreTag: [AT[0] + 12, AT[1] - 2], win: [wx, wy, wx + ww, wy + wh]};
}
/* ---- Pluie (v2.14) : 4 à 10 jours de pluie par mois, tirés de la date (stables toute la journée) ---- */
function rainDays(ym){
  const r = seeded('pluie-' + ym), [y, m] = ym.split('-').map(Number), nd = new Date(y, m, 0).getDate(), n = 4 + Math.floor(r() * 7), pool = Array.from({length: nd}, (_, i) => i + 1), out = new Set();
  while (out.size < n) out.add(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out;
}
function isRainy(ds){ return rainDays(ds.slice(0, 7)).has(+ds.slice(8, 10)); }
// Animation discrète : quelques gouttes fines, ~20 images par seconde, arrêtée quand l'appli est cachée
const RAIN = {cvs: new Set(), raf: 0, last: 0, drops: new WeakMap()};
function rainAttach(cv, dens = 1, tint = .1){ cv.dataset.tint = tint; cv.dataset.dens = dens; RAIN.cvs.add(cv); if (!RAIN.raf) RAIN.raf = requestAnimationFrame(rainTick); }
function rainTick(t){
  RAIN.raf = 0; for (const cv of [...RAIN.cvs]) if (!document.contains(cv)) RAIN.cvs.delete(cv);
  if (!RAIN.cvs.size) return;
  RAIN.raf = requestAnimationFrame(rainTick); if (document.hidden || t - RAIN.last < 50) return; RAIN.last = t;
  for (const cv of RAIN.cvs){ const W = cv.width, H = cv.height, ctx = cv.getContext('2d');
    let D = RAIN.drops.get(cv); if (!D || D.W !== W || D.H !== H){ const n = Math.round(W * H / 260 * +cv.dataset.dens); D = {W, H, a: Array.from({length: n}, () => [Math.random() * W, Math.random() * H, 2.2 + Math.random() * 1.6, 2 + Math.floor(Math.random() * 3)])}; RAIN.drops.set(cv, D); }
    ctx.clearRect(0, 0, W, H); const tint = +cv.dataset.tint; if (tint){ ctx.fillStyle = `rgba(50,60,90,${tint})`; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = 'rgba(200,215,245,.38)';
    for (const d of D.a){ d[1] += d[2]; d[0] -= d[2] * .18; if (d[1] > H){ d[1] = -d[3]; d[0] = Math.random() * (W + 20); } if (d[0] < -2) d[0] += W + 4;
      for (let k = 0; k < d[3]; k++) ctx.fillRect(Math.round(d[0] + k * .18), Math.round(d[1] - k), 1, 1); }
  }
}
