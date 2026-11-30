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

function landscape(canvas, dateStr, mood, lift = 0){
  const night = mood === 'nuit';
  const W = canvas.width, H = canvas.height - lift, ctx = canvas.getContext('2d');   // lift : bas de l'image, sous les onglets
  ctx.clearRect(0, 0, W, canvas.height);
  const w = dayWorld(dateStr), r = w.r, B = BIOMES[w.biome];
  const N = tintOf(mood);
  skyBand(ctx, W, H, mood);
  sunMoon(ctx, mood, Math.round(W * .84), 8, H, W, 2/3);   // pixels 3× ici contre 2× sur la Fiche
  // montagnes au loin
  const far = N(B.far), snow = N('#f4f7ff');
  let peaks = []; const np = 3 + Math.floor(r() * 3);
  for (let i = 0; i < np; i++) peaks.push({x: (i + .2 + r() * .6) / np * W, h: 6 + r() * 12});
  for (let x = 0; x < W; x++){
    let top = H;
    for (const p of peaks){ const y = H - 20 - p.h + Math.abs(x - p.x) * .9; if (y < top) top = y; }
    top = Math.round(top);
    px(ctx, x, top, 1, H - top, far);
    if (w.snow) for (const p of peaks){ const pt = H - 20 - p.h; if (p.h > 18 && top < pt + 4) px(ctx, x, top, 1, Math.min(3, pt + 4 - top), snow); }
  }
  // château au loin, posé sur une montagne
  if (w.castle){ const p = peaks[Math.floor(r() * peaks.length)]; drawCastle(ctx, Math.round(p.x) - 4, Math.round(H - 20 - p.h) + 3, N(mix(B.far, '#1b2040', .45)), N('#ff5d5d')); }
  // collines
  const a1 = r() * 6, a2 = r() * 6, mid = N(B.mid), mid2 = N(B.mid2);
  for (let x = 0; x < W; x++){
    const y = Math.round(H - 16 - 4 * Math.sin(x / 17 + a1) - 2 * Math.sin(x / 7 + a2));
    px(ctx, x, y, 1, H - y, mid); px(ctx, x, y + 3, 1, H - y, mid2);
  }
  // arbres lointains sur les collines
  for (let i = 0; i < w.trees; i++){ const x = Math.round(r() * W); drawTree(ctx, x, Math.round(H - 15 - 4 * Math.sin(x / 17 + a1)), 1, B, r() < .5 ? 'pin' : 'rond', night); }
  // sol
  const g1 = N(B.grass), g2 = N(B.grass2), gy = H - 10;
  px(ctx, 0, gy, W, H - gy, g1); px(ctx, 0, gy, W, 1, g2);
  for (let i = 0; i < W / 3; i++) px(ctx, Math.round(r() * W), gy + 1 + Math.floor(r() * 9), 1, 1, g2);
  // rivière
  if (w.river){
    const water = night ? '#24407a' : '#4fa8e0', light = night ? '#6f86c0' : '#bfe6ff';
    let x = Math.round(w.riverX * W);
    for (let y = H - 15; y < H; y++){
      const wd = 2 + Math.floor((y - (H - 15)) / 2.2);
      x += (r() < .5 ? -1 : 1) * (r() < .4 ? 1 : 0);
      px(ctx, x - Math.floor(wd/2), y, wd, 1, water);
      if (r() < .35) px(ctx, x - Math.floor(wd/2) + Math.floor(r() * wd), y, Math.min(2, wd), 1, light);
    }
  }
  // fleurs
  if (B.flowers.length) for (let i = 0; i < W / (w.biome === 'fleurs' ? 3 : 8); i++) px(ctx, Math.round(r() * W), gy + 2 + Math.floor(r() * 7), 1, 1, N(B.flowers[Math.floor(r() * B.flowers.length)]));
  // pierres et arbres proches
  for (let i = 0; i < w.rocks; i++) drawRock(ctx, Math.round(r() * (W - 6)), H - 2 - Math.floor(r() * 3), 1, night);
  const nearT = Math.floor(r() * 3);
  for (let i = 0; i < nearT; i++){ const x = r() < .5 ? 4 + Math.round(r() * W * .2) : Math.round(W * .82 + r() * W * .15); drawTree(ctx, x, H - 2, 2, B, w.biome === 'neige' || r() < .4 ? 'pin' : 'rond', night); }
  if (lift){   // l'herbe continue sous les onglets
    px(ctx, 0, H, W, lift, g1);
    for (let i = 0; i < W * lift / 14; i++) px(ctx, Math.round(r() * W), H + Math.floor(r() * lift), 1, 1, r() < .7 ? g2 : N(B.flowers[0] || B.grass2));
  }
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
function sunMoon(ctx, mood, x, y, H, W, k = 1){   // k : facteur de taille (même taille à l'écran sur les deux onglets)
  if (mood === 'nuit'){ disc(ctx, x, y + 1, Math.round(5 * k), '#f4f1d8'); disc(ctx, x + Math.round(3 * k), y - 1, Math.round(4 * k), SKY.nuit[0]); return; }
  // Le soleil suit l'heure : il sort de derrière les collines à 6h45, monte jusqu'à midi et demi, redescend et disparaît à 18h15
  const d = new Date(), m = d.getHours() * 60 + d.getMinutes();
  const top = 7, hz = H - 9, rise = H - 27;   // rise : hauteur à la fin de l'aube, au-dessus des montagnes
  let xx, yy;
  if (m < 435){ const k = Math.max(0, (m - 405) / 30); xx = .1 + .08 * k; yy = hz - (hz - rise) * k; }              // aube : il sort de derrière l'horizon
  else if (m < 1065){ const k = (m - 435) / 630; xx = .18 + .64 * k; yy = rise - (rise - top) * Math.sin(Math.PI * k); }   // jour : arc dans le ciel
  else { const k = Math.min(1, (m - 1065) / 30); xx = .82 + .08 * k; yy = rise + (hz - rise) * k; }                // crépuscule : il se couche
  xx = W ? Math.round(W * xx) : x; yy = Math.round(yy);
  const low = mood !== 'jour';
  disc(ctx, xx, yy, Math.round(8 * k), low ? '#ffb070' : '#fff2b0');
  disc(ctx, xx, yy, Math.round(6 * k), low ? '#ff8a3a' : '#ffe27a');
}

function homeScene(canvas, lvl, mood){
  const night = mood === 'nuit';
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const B = BIOMES.prairie, N = tintOf(mood), r = seeded('maison');
  skyBand(ctx, W, H, mood);
  sunMoon(ctx, mood, 22, 12, H, W);
  const a = 1.3;
  for (let x = 0; x < W; x++){ const y = Math.round(H - 22 - 3 * Math.sin(x / 19 + a)); px(ctx, x, y, 1, H - y, N(B.mid)); px(ctx, x, y + 3, 1, H - y, N(B.mid2)); }
  const gy = H - 14; px(ctx, 0, gy, W, H - gy, N(B.grass)); px(ctx, 0, gy, W, 1, N(B.grass2));
  for (let i = 0; i < W / 3; i++) px(ctx, Math.round(r() * W), gy + 1 + Math.floor(r() * 13), 1, 1, N(B.flowers[Math.floor(r() * 3)]));
  drawTree(ctx, 16, gy + 1, 2, B, 'rond', night); drawTree(ctx, W - 20, gy + 1, 2, B, 'pin', night);
  const st = homeStage(lvl);
  drawHome(ctx, Math.round(W / 2), gy + 1, st, night, N);
  return st;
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
function cabinInterior(canvas, items, mood){
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d'), night = mood === 'nuit';
  const dim = c => night ? mix(c, '#140c24', .38) : c;
  const fy = H - 26;                                   // ligne du sol
  // Mur en rondins
  for (let y = 0; y < fy; y += 6){ px(ctx, 0, y, W, 6, dim('#8a5630')); px(ctx, 0, y + 4, W, 1, dim('#6e4220')); px(ctx, 0, y + 5, W, 1, dim('#4a2c16')); px(ctx, 0, y, W, 1, dim('#a8703e')); }
  for (let y = 0; y < fy; y += 12) for (let x = (y / 12 % 2) * 20 + 8; x < W; x += 40) px(ctx, x, y + 2, 2, 2, dim('#5a3418'));   // nœuds du bois
  // Poutre et plafond
  px(ctx, 0, 0, W, 4, dim('#4a2c16')); px(ctx, 0, 4, W, 1, dim('#2e1a0c'));
  // Plancher
  for (let y = fy; y < H; y += 5){ px(ctx, 0, y, W, 5, dim('#9a6a3a')); px(ctx, 0, y + 4, W, 1, dim('#6e4220')); }
  for (let y = fy, k = 0; y < H; y += 5, k++) for (let x = (k % 2) * 17 + 6; x < W; x += 34) px(ctx, x, y, 1, 4, dim('#6e4220'));
  px(ctx, 0, fy, W, 2, dim('#3a2210'));                // plinthe
  // Fenêtre (le ciel suit l'heure)
  const wx = Math.round(W / 2 - 14), wy = 14, ww = 28, wh = 22, [s1, s2] = SKY[mood];
  px(ctx, wx - 3, wy - 3, ww + 6, wh + 6, '#3a2210');
  for (let i = 0; i < wh; i++) px(ctx, wx, wy + i, ww, 1, mix(s1, s2, i / wh));
  if (night){ px(ctx, wx + 6, wy + 5, 1, 1, '#fff7e6'); px(ctx, wx + 20, wy + 9, 1, 1, '#fff7e6'); px(ctx, wx + 15, wy + 3, 1, 1, '#fff7e6'); px(ctx, wx + 18, wy + 13, 4, 4, '#f3ecd8'); }
  else { px(ctx, wx + 5, wy + 4, 5, 5, mood === 'jour' ? '#ffd23f' : '#ffb070'); px(ctx, wx, wy + wh - 6, ww, 6, '#5fa04e'); px(ctx, wx, wy + wh - 6, ww, 1, '#7cc060'); }
  px(ctx, wx + ww / 2 - 1, wy, 2, wh, '#5a3418'); px(ctx, wx, wy + wh / 2 - 1, ww, 2, '#5a3418');
  px(ctx, wx - 4, wy + wh + 3, ww + 8, 3, '#6e4220');  // rebord
  // Porte à droite
  const dx = W - 34; px(ctx, dx - 2, fy - 44, 26, 44, '#2e1a0c'); px(ctx, dx, fy - 42, 22, 42, dim('#6e4220'));
  for (let x = dx + 5; x < dx + 22; x += 6) px(ctx, x, fy - 42, 1, 42, dim('#4a2c16'));
  px(ctx, dx + 2, fy - 30, 18, 2, dim('#4a2c16')); px(ctx, dx + 2, fy - 12, 18, 2, dim('#4a2c16')); px(ctx, dx + 17, fy - 22, 2, 3, '#d9a35a');
  // Lumière chaude la nuit
  if (night){ ctx.fillStyle = 'rgba(255,190,90,.10)'; ctx.fillRect(0, 0, W, H); }
  // ---- Objets ----
  if (items.lit){   // lit à gauche : cadre en bois, matelas, oreiller, couverture rouge à carreaux
    const bx = 10, bw = 58, by = fy + 6;
    px(ctx, bx, by - 30, 5, 30, '#4a2c16'); px(ctx, bx - 1, by - 32, 7, 3, '#6e4220');            // tête de lit
    px(ctx, bx + bw - 4, by - 16, 4, 16, '#4a2c16'); px(ctx, bx + bw - 5, by - 18, 6, 3, '#6e4220'); // pied de lit
    px(ctx, bx + 4, by - 12, bw - 8, 6, '#6e4220'); px(ctx, bx + 4, by - 12, bw - 8, 1, '#9a6234');  // cadre
    px(ctx, bx + 5, by - 17, bw - 10, 5, '#f3ecd8');                                                // matelas
    px(ctx, bx + 6, by - 22, 12, 6, '#fff7e6'); px(ctx, bx + 6, by - 17, 12, 1, '#d8cfc0');          // oreiller
    px(ctx, bx + 19, by - 19, bw - 24, 8, dim('#b8323a'));                                          // couverture
    for (let x = bx + 21; x < bx + bw - 6; x += 5) px(ctx, x, by - 19, 2, 8, dim('#8a2228'));
    px(ctx, bx + 19, by - 16, bw - 24, 1, dim('#d9505a'));
    px(ctx, bx + 5, by - 6, 2, 6, '#3a2210'); px(ctx, bx + bw - 7, by - 6, 2, 6, '#3a2210');          // pieds
  }
  if (items.tapis){   // tapis tressé au centre
    const tx = 52, ty = fy + 8; px(ctx, tx, ty, 44, 10, '#8a2e20'); px(ctx, tx + 2, ty + 2, 40, 6, '#c9603a');
    for (let x = tx + 4; x < tx + 40; x += 6) px(ctx, x, ty + 4, 3, 2, '#f2c94c'); px(ctx, tx - 2, ty + 3, 2, 4, '#f3ecd8'); px(ctx, tx + 44, ty + 3, 2, 4, '#f3ecd8');
  }
  if (items.tableau){   // petit tableau (paysage) au-dessus du lit
    const x0 = 24, y0 = 16; px(ctx, x0 - 2, y0 - 2, 26, 18, '#b8862e'); px(ctx, x0, y0, 22, 14, '#9cd1f9');
    px(ctx, x0, y0 + 9, 22, 5, '#5fa04e'); px(ctx, x0 + 4, y0 + 4, 6, 5, '#7c7874'); px(ctx, x0 + 6, y0 + 2, 2, 2, '#f3ecd8'); px(ctx, x0 + 15, y0 + 3, 3, 3, '#ffd23f');
  }
  if (items.plante){   // plante en pot à côté de la porte
    const x0 = 112, y0 = fy - 1; px(ctx, x0, y0 - 8, 9, 8, '#a85a1a'); px(ctx, x0 - 1, y0 - 9, 11, 2, '#c97a3a');
    px(ctx, x0 + 4, y0 - 20, 1, 12, '#2f6b3a'); px(ctx, x0, y0 - 18, 4, 3, '#5fa04e'); px(ctx, x0 + 5, y0 - 22, 4, 3, '#5fa04e'); px(ctx, x0 + 1, y0 - 13, 3, 3, '#3f8a3a'); px(ctx, x0 + 5, y0 - 15, 4, 3, '#3f8a3a');
  }
  if (items.chat){   // le chat roux dort sur le tapis (ou par terre)
    const x0 = 70, y0 = fy + 13; px(ctx, x0, y0 - 5, 12, 5, '#e08a2a'); px(ctx, x0 + 10, y0 - 7, 5, 5, '#e08a2a'); px(ctx, x0 + 10, y0 - 9, 1, 2, '#e08a2a'); px(ctx, x0 + 14, y0 - 9, 1, 2, '#e08a2a');
    px(ctx, x0 + 11, y0 - 5, 1, 1, '#1a1222'); px(ctx, x0 + 13, y0 - 5, 1, 1, '#1a1222'); px(ctx, x0 - 3, y0 - 2, 4, 2, '#e08a2a'); for (let x = x0 + 2; x < x0 + 10; x += 3) px(ctx, x, y0 - 4, 1, 3, '#a85a1a');
    px(ctx, x0 + 16, y0 - 12, 1, 1, '#f3ecd8'); px(ctx, x0 + 18, y0 - 14, 2, 1, '#f3ecd8');   // z z
  }
  if (items.bureau){   // bureau entre la fenêtre et la porte : plateau, pieds, chaise, livre ouvert, plume, bougie
    const x0 = 97, top = fy - 2;
    px(ctx, x0 + 2, top - 14, 2, 14, '#4a2c16'); px(ctx, x0 + 22, top - 14, 2, 14, '#4a2c16');          // pieds
    px(ctx, x0 + 4, top - 8, 18, 2, '#5a3418');                                                      // traverse
    px(ctx, x0, top - 17, 26, 3, '#8a5630'); px(ctx, x0, top - 17, 26, 1, '#b07a44');                // plateau
    px(ctx, x0 + 4, top - 21, 12, 4, '#f3ecd8'); px(ctx, x0 + 10, top - 21, 1, 4, '#c9bda8');         // livre ouvert
    for (let i = 0; i < 3; i++){ px(ctx, x0 + 5, top - 20 + i, 4, 1, '#9a8e7a'); px(ctx, x0 + 11, top - 20 + i, 4, 1, '#9a8e7a'); }
    px(ctx, x0 + 15, top - 26, 1, 6, '#e8e0d0'); px(ctx, x0 + 14, top - 27, 2, 2, '#f3ecd8');          // plume
    px(ctx, x0 + 20, top - 23, 3, 6, '#f3ecd8'); px(ctx, x0 + 19, top - 18, 5, 1, '#d9a35a');         // bougie
    px(ctx, x0 + 21, top - 26, 1, 3, night ? '#ffd23f' : '#ffb070'); if (night){ ctx.fillStyle = 'rgba(255,200,90,.16)'; ctx.fillRect(x0 + 8, top - 40, 28, 28); }
    px(ctx, x0 - 8, top - 22, 3, 22, '#5a3418'); px(ctx, x0 - 8, top - 10, 9, 2, '#6e4220'); px(ctx, x0 - 7, top - 8, 2, 8, '#4a2c16'); px(ctx, x0 - 1, top - 8, 2, 8, '#4a2c16');   // chaise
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
function missionScene(canvas, k, mood, seed){
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, r = seeded('scene-' + k + '-' + (seed || '')), N = tintOf(mood);
  ctx.clearRect(0, 0, W, H); (MIS_SCENES[k] || MIS_SCENES.herbes)(ctx, W, H, mood, r, N);
  if (mood === 'nuit'){ ctx.fillStyle = 'rgba(10,10,40,.12)'; ctx.fillRect(0, 0, W, H); }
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
