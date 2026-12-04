/* Life RPG — prototype v0.4
   Principe : on n'enregistre que des actions réelles (séances, étapes de cours, pages, puzzles, kcal).
   L'XP et les niveaux sont RECALCULÉS à partir de ces actions à chaque affichage :
   changer une règle d'XP plus tard s'applique donc à tout l'historique, sans migration. */
'use strict';

/* ================= Règles du jeu (valeurs modifiables ici) ================= */
const RULES = {
  decouverte: 20,      // XP par lieu découvert sur la carte (v2.11)
  seance: 50,          // XP par séance terminée
  semaine4: 10,        // bonus si 4 séances dans la semaine (lundi→dimanche)
  record: 25,          // bonus par nouveau record de charge (provisoire)
  etapeCours: 20,      // XP par étape de cours (provisoire)
  pomo: 10,            // ancien : XP par bloc de 25 min (historique jusqu'au 30/11/2026)
  revBloc: 20,         // XP par bloc de révision de 1 h 30
  objectifRev: 3,      // blocs de 1 h 30 pour valider la quête quotidienne
  examen: 200,         // bonus par examen réussi
  page: 1,             // XP par page lue
  livre: 100,          // bonus par livre fini
  puzzles: 10,         // XP par série de 10 puzzles
  objectifPuzzles: 2,  // séries de 10 pour valider la quête quotidienne (20 puzzles)
  kcalSeuil: 3500,
  kcal: 40,            // XP si le seuil de kcal est atteint
  absenceRetour: 3,    // jours d'absence avant la quête « Retour » (XP du jour ×2)
  objectifPages: 20,
  sommeilBon: 7.5,     // heures de sommeil pour être « bien reposé » : de 7 h 30…
  sommeilMax: 10,      // … à 10 h incluses (au-delà, pas de bonus)
  repos: 10,           // XP par quête quotidienne validée un jour bien reposé
  queteDemain: 20,
  proteine: 10,
  course: 5,         // course avant / après la séance (chacune)
        // boisson protéinée après la séance     // XP d'une quête du lendemain réussie
};

const STATS = [
  {k:'for', name:'Force',     abbr:'FOR', page:'force',     sub:'Musculation'},
  {k:'sav', name:'Savoir',    abbr:'SAV', page:'savoir',    sub:'Médecine'},
  {k:'sag', name:'Sagesse',   abbr:'SAG', page:'sagesse',   sub:'Lecture'},
  {k:'str', name:'Stratégie', abbr:'STR', page:'strategie', sub:'Échecs rapide'},
  {k:'vit', name:'Ravitaillement', abbr:'RAV', page:'vitalite',  sub:'Alimentation'},
];
const STAGES = ['Novice','Apprenti','Athlète','Guerrier','Champion','Titan'];
const STAGE_LVL = [0, 2, 5, 10, 15, 20];   // niveau de Force requis pour chaque stade

/* Programme : [id, nom, séries, reps (ou secondes), type de charge] */
const PROGRAM = {
  A: {name:'Haut A', ex:[
    ['dc','Développé couché',3,8], ['pecm','Pecs machine',3,8], ['trac','Tractions',3,8,'lest'],
    ['tvp','Tirage vertical poulie',3,8], ['elat','Élévations latérales',3,8], ['shr','Shrugs',3,8],
    ['bica','Biceps alterné',3,8], ['trip','Triceps poulie',3,8], ['curlr','Curls en rotation',3,8]]},
  L: {name:'Bas', ex:[
    ['sq','Squat',3,8], ['pr','Presse',3,10], ['sdtjt','Soulevé de terre jambes tendues',3,8],
    ['lext','Leg extension',3,12], ['lcurl','Leg curl',3,12], ['mol','Mollets debout',3,15],
    ['gain','Gainage',3,45,'sec']]},
  B: {name:'Haut B', ex:[
    ['dih','Développé incliné haltères',3,8], ['ecp','Écarté poulie',3,8], ['rowb','Rowing barre',3,8],
    ['thp','Tirage horizontal poulie',3,8], ['elp','Élévations latérales poulie',3,8], ['shh','Shrugs haltères',3,8],
    ['cup','Curl poulie',3,8], ['tbf','Triceps barre au front',3,8], ['rdd','Roulés de doigts',3,8]]},
};
// Ancien programme (v0.1-1.3) : gardé seulement pour lire l'historique
const LEGACY = {A:'Haut A', L:'Bas', B:'Haut B'};
// v1.4 : 4 séances que Boss compose lui-même. Exercice : [id, nom, séries, reps (ou secondes), type de charge]
const SESS = [['HA','Haut du corps A'], ['HB','Haut du corps B'], ['BA','Bas du corps A'], ['BB','Bas du corps B']];
const CYCLE = ['HA','BA','HB','BB'];   // ordre proposé
const progOf = t => (S.prog && S.prog[t]) || {ex:[]};
const sessName = t => (SESS.find(x => x[0] === t) || [])[1] || LEGACY[t] || 'Séance';
function exDef(id){
  for (const t in S.prog || {}) { const e = S.prog[t].ex.find(e => e[0] === id); if (e) return e; }
  for (const t in PROGRAM) { const e = PROGRAM[t].ex.find(e => e[0] === id); if (e) return e; }
  return null;
}
function knownExercises(){   // tous les noms d'exercices connus (pour retrouver l'historique d'un même exercice)
  const m = new Map();
  for (const t in PROGRAM) for (const e of PROGRAM[t].ex) m.set(e[1].toLowerCase(), e);
  for (const t in S.prog || {}) for (const e of S.prog[t].ex) m.set(e[1].toLowerCase(), e);
  return m;
}

/* ================= Dates (toujours en heure locale) ================= */
const pad = n => String(n).padStart(2,'0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parse = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate()+n); return ymd(d); };
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const weekKey = s => { const d = parse(s); const dow = (d.getDay()+6)%7; d.setDate(d.getDate()-dow); return ymd(d); };
const JOURS = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const longDate = s => { const d = parse(s); return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`; };
const shortDate = s => { const d = parse(s); return `${pad(d.getDate())}/${pad(d.getMonth()+1)}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const kgTxt = n => (Math.round(n*10)/10).toLocaleString('fr-FR');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ================= Stockage sur l'appareil ================= */
const KEY = 'liferpg.v1';
const blank = () => ({
  v:1, name:'Boss',
  workouts:[],      // séances terminées {id,date,type,pos,ex:{id:{kg,sets:[0|1|2]}},run:[b,b]}
  cur:null,         // séance en cours
  loads:{},         // charge prévue pour la prochaine séance, par exercice
  rest:[],          // jours de repos prévus (dates)
  courses:[],       // {id,name,url,folder,steps:{lu,fiche,quiz,rev}} (fiche = Appris, rev = Maîtrisé)
  folders:[],       // {id,name,parent}
  exams:[],         // {id,name,passed}
  pomo:{},          // ancien : date → nombre de blocs de 25 min (gardé pour l'historique)
  revb:{},          // date → nombre de blocs de révision de 1 h 30
  pins:[], geoOn:false, fog:[], fogInit:2, decA:[], decF:[], mapVue:'etab',   // v2.5 : établissements épinglés sur la vraie carte, suivi de position autorisé
  gold:0, bag:[], found:{}, owned:{}, mis:{}, title:'',   // v2.2 : or, sac de breloques, collection, achats, missions, titre
  outfit:{},
  theme:'pixel',
  sound:true,
  tquests:[],       // quêtes du lendemain {id,date,stat,text,done}
  books:[],         // {id,title,total,done}
  pages:[],         // {id,date,book,n}
  puzzles:[],       // {id,date}
  elo:[],           // {date,v}
  kcal:{},          // date → total
  grade:{},         // date → note de qualité C / B / A / S
  poids:{},         // date → poids en kg (suivi, sans XP)
  cabane:{},        // objets posés dans la cabane {lit:true}
  sommeil:{},       // date du réveil → heures dormies (suivi, sans XP)
  journal:{},       // date → texte libre (bureau de la cabane)
  dq:[],            // quêtes quotidiennes perso, reviennent chaque jour {id,text,stat,xp}
  dqDone:{},        // date → {id: {text,stat,xp}} : copie au moment de la validation (modifier/supprimer ne touche pas le passé)
  dqHide:{},        // quêtes quotidiennes de base masquées {seance,rev,lect,puz,kcal}
  mquests:[],       // quêtes principales / secondaires {id,type:'main'|'side',text,done}
  fold:{},          // sections repliées de l'onglet Quêtes
});
let S;
function load(){
  try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); }
  catch { S = blank(); }
}
function migrate(){
  // v0.6 : plus d'augmentation automatique. Les charges prévues redeviennent la dernière charge réellement saisie.
  if (S.mig06) return;
  for (const t in PROGRAM) for (const [id] of PROGRAM[t].ex){ const last = lastOf(id); if (last) S.loads[id] = last.kg; }
  if (S.cur && !Object.values(S.cur.ex).some(e => e.sets.some(x => x))) for (const id in S.cur.ex) S.cur.ex[id].kg = S.loads[id] ?? null;
  S.mig06 = true; save();
}
function migrate14(){
  // v1.4 : séances personnalisées. Une séance en cours de l'ancien programme est reprise si des séries sont cochées.
  if (S.mig14) return;
  S.prog = S.prog || {HA:{ex:[]}, HB:{ex:[]}, BA:{ex:[]}, BB:{ex:[]}};
  if (S.cur && LEGACY[S.cur.type] && !Object.values(S.cur.ex).some(e => e.sets.some(x => x))) S.cur = null;
  S.mig14 = true; save();
}
function fixCur(){
  // Séance commencée avec l'ancien programme (Haut A / Bas / Haut B) : terminée telle quelle si des séries sont cochées, sinon effacée.
  const LMAP = {A:'HA', B:'HB', L:'BA'};
  for (const k in LMAP) if (S.prog && S.prog[k]){   // exercices ajoutés par erreur dans une ancienne séance → nouvelle séance correspondante
    const P = S.prog[LMAP[k]] = S.prog[LMAP[k]] || {ex:[]};
    for (const e of S.prog[k].ex) if (!P.ex.some(x => x[0] === e[0])) P.ex.push(e);
    delete S.prog[k];
  }
  if (S.cur && LEGACY[S.cur.type]){
    if (Object.values(S.cur.ex).some(e => e.sets.some(x => x))) finishSession(); else S.cur = null;
    save();
  }
}
function save(){ localStorage.setItem(KEY, JSON.stringify(S)); }

/* ================= Moteur d'XP ================= */
// Ravitaillement : plus d'XP. Rang = moyenne des notes C/B/A/S des 30 derniers jours (jours sans note ignorés).
// Le rang ne compte pas dans le niveau perso : il change l'allure de l'avatar.
const GRADES = ['C','B','A','S'];
const GVAL = {C:1, B:2, A:3, S:4};
const GEMO = {C:'burger', B:'casse-croûte', A:'cuisse rôtie', S:'steak'};   // noms (texte des toasts)
// Icônes de nourriture en pixel art (comme la gourde) : X contour, . transparent
const FOOD = {
  C: {g:['..XXXXXX..','.XbbsbbbX.','XbsbbbsbbX','XbbbbbbbbX','XllllllllX','XyyyyyyyyX','XmmmmmmmmX','XbbbbbbbbX','.XXXXXXXX.'],
      c:{X:'#1a1222', b:'#d9a35a', s:'#f3e3b0', l:'#5fa04e', y:'#f2c94c', m:'#6e4220'}},
  B: {g:['.XXXXXXXXXX.','XbhbbbhbbbhX','XbbbbbbbbbbX','XrwrrXyyyyyX','XrrrwXyyoyyX','XwrrrXyyyyyX','XbbbbbbbbbbX','.XXXXXXXXXX.'],
      c:{X:'#1a1222', b:'#d9a35a', h:'#f3e3b0', r:'#a8324a', w:'#f0d8d8', y:'#f2c94c', o:'#d9a32e'}},
  A: {g:['....XXXX..','...XmmhmX.','..XmmhhmmX','..XmmmmmmX','..XmdmmmX.','.XXXdddX..','XwwXXXX...','XwwX......','.XX.......'],
      c:{X:'#1a1222', m:'#c98a4a', h:'#f0c27a', d:'#9a6234', w:'#f3ecd8'}},
  S: {g:['..XXXXXX..','.XffffffX.','XfrrrrrrfX','XfrhwrrrfX','XfrrwwrrfX','XfrrrrhrfX','.XfrrrrfX.','..XXXXXX..'],
      c:{X:'#1a1222', f:'#f3e3d0', r:'#b8323a', h:'#d9505a', w:'#f3ecd8'}},
};
/* v2.3 : pixel art FIN. Chaque petit dessin passe par refine() : agrandi ×2 en arrondissant les diagonales (Scale2x),
   contour affiné à 1 pixel fin, lumière en haut, ombre en bas. Même résolution que les scènes (≈ 1,1 pt par pixel). */
const _ref = new Map();
function refine(g, pal){
  const key = g.join('|') + '#' + Object.values(pal).join(''); if (_ref.has(key)) return _ref.get(key);
  const h = g.length, w = g[0].length, at = (x, y) => (y < 0 || y >= h || x < 0 || x >= w) ? '.' : (pal[g[y][x]] ? g[y][x] : '.');
  const F = Array.from({length: h * 2}, () => Array(w * 2).fill('.'));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){
    const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
    let e1 = P, e2 = P, e3 = P, e4 = P;
    if (C === A && C !== D && A !== B) e1 = A; if (A === B && A !== C && B !== D) e2 = B; if (D === C && D !== B && C !== A) e3 = C; if (B === D && B !== A && D !== C) e4 = D;
    F[2*y][2*x] = e1; F[2*y][2*x+1] = e2; F[2*y+1][2*x] = e3; F[2*y+1][2*x+1] = e4;
  }
  const H2 = h * 2, W2 = w * 2, fa = (x, y) => (y < 0 || y >= H2 || x < 0 || x >= W2) ? '.' : F[y][x], out = [];
  const dk = c => mix(c, '#000000', .3), lt = c => mix(c, '#ffffff', .22);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++){
    const ch = F[y][x]; if (ch === '.') continue;
    const nb = [fa(x, y - 1), fa(x + 1, y), fa(x - 1, y), fa(x, y + 1)];
    if (ch === 'X'){
      if (nb.includes('.')) { out.push([x, y, pal.X, 'X']); continue; }
      const col = nb.find(n => n !== 'X' && n !== '.');      // trait intérieur : ombre de la couleur voisine
      out.push([x, y, col ? dk(pal[col]) : pal.X, 'X']); continue;
    }
    const up = fa(x, y - 1), dn = fa(x, y + 1);
    out.push([x, y, (up === '.' || up === 'X') ? lt(pal[ch]) : (dn === '.' || dn === 'X') ? mix(pal[ch], '#000000', .18) : pal[ch], ch]);
  }
  _ref.set(key, out); return out;
}
const foodSVG = (g, k = 2.4) => { const F = FOOD[g]; if (!F) return ''; let r = '';
  for (const [x, y, c] of refine(F.g, Object.assign({X:'#1a1222'}, F.c))) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`;
  const w = F.g[0].length, h = F.g.length;
  return `<svg viewBox="0 0 ${w * 2} ${h * 2}" style="width:${Math.round(w*k)}px;height:${Math.round(h*k)}px;shape-rendering:crispEdges;vertical-align:middle" aria-label="${GEMO[g]}">${r}</svg>`; };
const last30 = obj => { const t = today(), from = addDays(t, -29); return Object.keys(obj || {}).filter(d => d >= from && d <= t); };
function tierOf(){
  const ds = last30(S.grade).filter(d => GVAL[S.grade[d]]);
  if (!ds.length) return null;
  const avg = ds.reduce((a,d) => a + GVAL[S.grade[d]], 0) / ds.length;
  const letter = GRADES[Math.min(4, Math.max(1, Math.round(avg))) - 1];   // lettre la plus proche (2,5 → A)
  return {letter, val: GVAL[letter], avg, n: ds.length};
}
function kcalAvg(){
  const ds = last30(S.kcal).filter(d => S.kcal[d] > 0);
  return ds.length ? {avg: Math.round(ds.reduce((a,d) => a + S.kcal[d], 0) / ds.length), n: ds.length} : null;
}
const tierTxt = t => t ? `${t.letter}-tier <span class="emo">${foodSVG(t.letter, 3)}</span>` : 'sans tier';
const emo = g => `<span class="emo">${foodSVG(g)}</span>`;
function levelOf(xp){
  // Passer du niveau n-1 au niveau n coûte 100×n XP (niveau 1 = 100 XP, niveau 2 = +200…)
  let lvl = 0, rest = xp;
  while (rest >= 100*(lvl+1)) { rest -= 100*(lvl+1); lvl++; }
  return {lvl, into:rest, cost:100*(lvl+1), xp};
}
function allSuccess(e){ return e.sets.length > 0 && e.sets.every(x => x === 1); }

// Attributs des quêtes quotidiennes validées un jour donné (Ravitaillement exclu : il ne gagne pas d'XP)
function dailyStatsOn(d){
  const out = [];
  if (dqShown('seance') && S.workouts.some(w => w.date === d)) out.push('for');
  if (dqShown('rev') && revDone(d)) out.push('sav');
  if (dqShown('lect') && S.pages.filter(p => p.date === d).reduce((a,p) => a + p.n, 0) >= RULES.objectifPages) out.push('sag');
  if (dqShown('puz') && S.puzzles.filter(p => p.date === d).length >= RULES.objectifPuzzles) out.push('str');
  for (const id in (S.dqDone || {})[d] || {}){ const x = S.dqDone[d][id]; if (x.stat && x.stat !== 'vit') out.push(x.stat); }   // quêtes quotidiennes perso
  return out;
}
function computeEvents(){
  const ev = [];   // {date, stat, xp, label}
  const push = (date, stat, xp, label) => ev.push({date, stat, xp, label});

  // Force : séances, bonus 4 séances/semaine, records
  const ws = [...S.workouts].sort((a,b) => a.date.localeCompare(b.date));
  const perWeek = {}, best = {};
  for (const w of ws){
    push(w.date, 'for', RULES.seance, `Séance ${sessName(w.type)}`);
    if (w.prot) push(w.date, 'for', RULES.proteine, 'Boisson protéinée après la séance');
    if (SESS.some(x => x[0] === w.type) && w.run){   // ancienne course fixe : pas d'XP rétroactive
      if (w.run[0]) push(w.date, 'for', RULES.course, 'Course avant la séance');
      if (w.run[1]) push(w.date, 'for', RULES.course, 'Course après la séance');
    }
    const wk = weekKey(w.date); perWeek[wk] = (perWeek[wk]||0) + 1;
    if (perWeek[wk] === 4) push(w.date, 'for', RULES.semaine4, 'Bonus semaine : 4 séances');
    for (const id in w.ex){
      const e = w.ex[id], def = exDef(id);
      if (!def || def[4] === 'sec' || def[4] === 'simple' || !allSuccess(e)) continue;
      // La première fois qu'un exercice est réussi, on fixe la référence (pas de bonus) :
      // sinon la séance test donnerait un record par exercice.
      if (best[id] === undefined) best[id] = e.kg;
      else if (e.kg > best[id]) { best[id] = e.kg; push(w.date, 'for', RULES.record, `Record ${def[1]} : ${kgTxt(e.kg)} kg`); }
    }
  }
  // Savoir
  const SN = {lu:'lu', fiche:'appris', quiz:'quiz réussi', rev:'maîtrisé'};
  for (const c of S.courses) for (const k in SN) if (c.steps[k]) push(c.steps[k], 'sav', RULES.etapeCours, `${c.name} : ${SN[k]}`);
  for (const d in S.pomo) if (S.pomo[d] > 0) push(d, 'sav', S.pomo[d]*RULES.pomo, `Révision : ${S.pomo[d]} × 25 min`);
  for (const d in S.revb || {}) if (S.revb[d] > 0) push(d, 'sav', S.revb[d]*RULES.revBloc, `Révision : ${S.revb[d]} × 1 h 30`);
  for (const q of S.tquests || []) if (q.done) push(q.done, q.stat, RULES.queteDemain, `Quête du jour : ${q.text}`);
  for (const d in S.dqDone || {}) for (const id in S.dqDone[d]){ const x = S.dqDone[d][id]; if (x.xp > 0) push(d, x.stat, x.xp, `Quête quotidienne : ${x.text}`); }
  for (const f of S.decF || []) push(f.d, f.stat, f.xp || RULES.decouverte, `Découverte : ${f.name}`);
  for (const q of S.mquests || []) if (q.done && q.xp > 0 && q.stat) push(q.done, q.stat, q.xp, `Quête ${q.type === 'main' ? 'principale' : 'secondaire'} : ${q.text}`);
  for (const x of S.exams) if (x.passed) push(x.passed, 'sav', RULES.examen, `Examen réussi : ${x.name}`);
  // Sagesse
  const bt = id => (S.books.find(b => b.id === id) || {}).title || 'Livre';
  for (const p of S.pages) push(p.date, 'sag', p.n*RULES.page, `${p.n} pages · ${bt(p.book)}`);
  for (const b of S.books) if (b.done) push(b.done, 'sag', RULES.livre, `Livre fini : ${b.title}`);
  // Stratégie
  for (const p of S.puzzles) push(p.date, 'str', RULES.puzzles, '10 puzzles');

  // Bien reposé (lit de la cabane) : nuit de 7 h ou plus → +10 XP par quête quotidienne validée ce jour-là, sur son attribut.
  // Pas de malus en dessous. Actif seulement si le lit est posé et débloqué (niveau calculé sans ce bonus).
  {
    const tot = {for:0, sav:0, sag:0, str:0}; ev.forEach(e => { if (e.stat in tot) tot[e.stat] += e.xp; });
    const base = Math.floor(['for','sav','sag','str'].reduce((a,k) => a + levelOf(tot[k]).lvl, 0) / 4);
    if (cabItems(base).lit) for (const d in S.sommeil || {}) if (bienRepose(S.sommeil[d]))
      for (const st of dailyStatsOn(d)) push(d, st, RULES.repos, `Bien reposé (${hFmt(S.sommeil[d])} h) · quête ${STATS.find(x => x.k === st).name}`);
  }
  // Quête « Retour » : après 3 jours sans aucune action, l'XP du premier jour de reprise est doublée.
  const days = [...activeDays()].sort();
  for (let i = 1; i < days.length; i++){
    if (diffDays(days[i-1], days[i]) > RULES.absenceRetour){
      const d = days[i];
      for (const e of ev.filter(e => e.date === d)) push(d, e.stat, e.xp, `Retour ×2 · ${e.label}`);
    }
  }
  return ev.filter(e => e.stat !== 'vit');   // Ravitaillement ne gagne plus d'XP (ancienne quête du lendemain comprise)
}
function activeDays(){
  const s = new Set();
  S.workouts.forEach(w => s.add(w.date)); S.rest.forEach(d => s.add(d));
  S.courses.forEach(c => Object.values(c.steps).forEach(d => d && s.add(d)));
  S.exams.forEach(x => x.passed && s.add(x.passed));
  S.pages.forEach(p => s.add(p.date)); S.books.forEach(b => b.done && s.add(b.done));
  (S.tquests || []).forEach(q => q.done && s.add(q.done));
  S.puzzles.forEach(p => s.add(p.date)); S.elo.forEach(e => s.add(e.date)); Object.keys(S.dqDone || {}).forEach(d => s.add(d));
  Object.keys(S.kcal).forEach(d => S.kcal[d] > 0 && s.add(d));
  Object.keys(S.grade || {}).forEach(d => s.add(d));
  (S.mquests || []).forEach(q => q.done && s.add(q.done));
  Object.keys(S.pomo).forEach(d => S.pomo[d] > 0 && s.add(d)); Object.keys(S.revb || {}).forEach(d => S.revb[d] > 0 && s.add(d));
  return s;
}
function retourToday(){
  const t = today(); const days = [...activeDays()].filter(d => d < t).sort();
  if (!days.length) return false;
  return diffDays(days[days.length-1], t) > RULES.absenceRetour;
}
function snapshot(){
  const ev = computeEvents();
  const tot = {for:0,sav:0,sag:0,str:0,vit:0};
  ev.forEach(e => tot[e.stat] += e.xp);
  const lv = {}; for (const k in tot) lv[k] = levelOf(tot[k]);
  const sum = ['for','sav','sag','str'].reduce((a,k) => a + lv[k].lvl, 0);   // niveau perso : 4 attributs ÷ 4
  lv.vit = {lvl:0, into:0, cost:1, xp:0};
  const tier = tierOf();
  const t = today();
  return {ev, tot, lv, tier, perso: Math.floor(sum/4), sum, todayXP: ev.filter(e => e.date === t).reduce((a,e) => a + e.xp, 0)};
}
function stageOf(forLvl){ let s = 0; STAGE_LVL.forEach((l,i) => { if (forLvl >= l) s = i; }); return s; }

/* ================= Avatar pixel art (6 stades) + garde-robe + récompenses ================= */
// lvl = niveau perso requis (récompenses). Sans lvl : disponible dès le départ.
const WARDROBE = {
  head:   [{v:'none', label:'Rien'},
           {v:'cap',   label:'Casquette', lvl:1},  {v:'band', label:'Bandeau de sport', lvl:2},
           {v:'hat',   label:'Chapeau', lvl:5},    {v:'crown', label:'Couronne de roi', lvl:10}],
  face:   [{v:'none', label:'Sans lunettes'}, {v:'glasses', label:'Lunettes'}, {v:'shades', label:'Lunettes noires', lvl:4}],
  beard:  [{v:'none', label:'Rasé'}, {v:'must-s', label:'Moustache courte'}, {v:'must-l', label:'Moustache longue'},
           {v:'beard-s', label:'Barbe courte'}, {v:'beard-l', label:'Barbe longue'}],
  top:    [{v:'none',   label:'Torse nu'},
           {v:'tee-0',  label:'T-shirt blanc', c:'#f5f1e6'}, {v:'tee-1', label:'T-shirt rouge', c:'#ff5d5d'}, {v:'tee-2', label:'T-shirt noir', c:'#2b2d42'},
           {v:'pull-0', label:'Pull gris', c:'#9aa6d6'},     {v:'pull-1', label:'Pull violet', c:'#8e5cff'}, {v:'pull-2', label:'Pull vert', c:'#3fa34d'},
           {v:'coat',   label:'Blouse de médecin', c:'#eef2f7', lvl:6},
           {v:'tee-3', label:'T-shirt doré', c:'#e0b84a', shop:200}, {v:'pull-3', label:'Pull d\'aventurier', c:'#2f6b3a', shop:250}],
  bottom: [{v:'short-0', label:'Short rose', c:'#ff5d73'},   {v:'short-1', label:'Short noir', c:'#2b2d42'},   {v:'short-2', label:'Short bleu', c:'#4fc3ff'},
           {v:'pant-0',  label:'Jean', c:'#3b5bdb'},         {v:'pant-1',  label:'Pantalon beige', c:'#c8a97e'}, {v:'pant-2', label:'Pantalon noir', c:'#2b2d42'},
           {v:'stripe',  label:'Pantalon rayé', c:'#3b3f8f', lvl:3}, {v:'pant-3', label:'Pantalon de cuir', c:'#5a3418', shop:250}],
  belt:   [{v:'none', label:'Rien'}, {v:'champ', label:'Ceinture de champion', lvl:7}],
  back:   [{v:'none', label:'Rien'}, {v:'cape', label:'Cape rouge', lvl:8}],
  shoes:  [{v:'white', label:'Baskets blanches', c:'#f5f1e6'}, {v:'black', label:'Baskets noires', c:'#2b2d42'},
           {v:'red', label:'Baskets rouges', c:'#ff5d5d'}, {v:'blue', label:'Baskets bleues', c:'#4fc3ff'},
           {v:'gold', label:'Baskets dorées', c:'#ffd23f', lvl:9}, {v:'boots', label:'Bottes de voyage', c:'#8a5630', shop:220}],
};
const OUTFIT0 = {head:'none', face:'none', beard:'none', top:'none', bottom:'short-0', belt:'none', back:'none', shoes:'white'};
const REWARDS = Object.entries(WARDROBE).flatMap(([part, l]) => l.filter(i => i.lvl).map(i => ({...i, part}))).sort((a,b) => a.lvl - b.lvl);
let persoLvl = 0;   // mis à jour à chaque rendu
const unlocked = it => (!it.lvl || persoLvl >= it.lvl) && (!it.shop || !!(S.owned || {})['w:' + it.v]);
const wItem = (part, v) => { const it = WARDROBE[part].find(x => x.v === v); return it && unlocked(it) ? it : WARDROBE[part].find(x => x.v === OUTFIT0[part]); };
const shade = (hex, f=.75) => '#' + [1,3,5].map(i => Math.round(parseInt(hex.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('');

const curTier = () => (tierOf() || {letter:'B'}).letter;   // sans note = allure B
// Aperçu d'un habit (garde-robe, marché) : le perso en caleçon blanc, pieds nus, avec SEULEMENT cet habit (même pas encore débloqué)
const NAKED = {head:'none', face:'none', beard:'none', top:'none', bottom:'brief', belt:'none', back:'none', shoes:'bare'};
const PREVIEW_EXTRA = {brief:{v:'brief', label:'Caleçon', c:'#f5f1e6'}, bare:{v:'bare', label:'Pieds nus', c:'#f2c79a'}};
const previewSVG = (part, v, px = 34) => avatarSVG(2, px, Object.assign({}, NAKED, {[part]: v}), '', 'B', true);
function avatarSVG(stage, px, outfit = S.outfit || {}, pose = '', tier = curTier(), free = false){
  const o = Object.assign({}, OUTFIT0, outfit);
  const it = {}; for (const k in OUTFIT0) it[k] = free ? (WARDROBE[k].find(x => x.v === o[k]) || PREVIEW_EXTRA[o[k]] || wItem(k, OUTFIT0[k])) : wItem(k, o[k]);
  const W = 32, H = 36, g = Array.from({length:H}, () => Array(W).fill(0));
  // codes : 1 peau tête/cou, 2 cheveux, 3 short, 4 relief torse, 5 chaussures, 6 torse, 7 haut du bras,
  // 8 avant-bras, 10 jambes, 11 relief jambes, 12 mains, 20+ accessoires
  const span = (y, x0, x1, c) => { for (let x = x0; x <= x1; x++) if (y>=0 && y<H && x>=0 && x<W) g[y][x] = c; };
  const sym = (y, hw, c) => span(y, 16-hw, 15+hw, c);
  const s = stage + 1;
  const sh = 3 + s, wa = 3 + Math.floor(s/3), aw = 1 + Math.floor((s+1)/2), ax0 = 16 - sh - aw, lw = 2 + Math.floor(s/2);
  if (it.back.v === 'cape') for (let y = 10; y <= 31; y++) sym(y, sh + 1 + Math.floor((y-10)/5), 29);   // cape (derrière le corps)
  for (let y = 2; y <= 8; y++) sym(y, y===2||y===8 ? 2 : 3, 1);   // tête
  sym(2, 3, 2); sym(3, 3, 2); span(4, 12, 12, 2); span(4, 19, 19, 2);
  // visage selon le tier : 34 bouche, 35 dents, 36 cernes
  const tired = tier === 'C';
  // (v2.3 : le visage est dessiné plus bas, en résolution fine)
  sym(9, 1 + (s >= 4 ? 1 : 0), 1);
  for (let y = 10; y <= 19; y++){ const t = (y-10)/9; sym(y, Math.round(sh + (wa - sh)*t*t) + (tier === 'S' && y >= 11 && y <= 13 ? 1 : 0), 6); }   // S : torse bombé
  if (tier === 'C'){ g[10][16-sh] = 0; g[10][15+sh] = 0; }   // C : épaules tombantes
  for (let y = 11; y <= 21; y++){
    const off = y > 16 ? 1 : 0, c = y <= 14 ? 7 : y === 21 ? 12 : 8;
    if (pose !== 'flex') span(y, ax0 - off, ax0 + aw - 1 - off, c);
    if (pose !== 'flex' && pose !== 'thumb') span(y, 31 - (ax0 + aw - 1 - off), 31 - (ax0 - off), c);
  }
  if (pose === 'thumb'){   // bras droit levé, pouce en l'air
    const x0 = 31 - (ax0 + aw - 1), x1 = 31 - ax0;
    for (let y = 4; y <= 11; y++) span(y, x0, x1, y >= 9 ? 7 : 8);
    span(2, x0, x1, 12); span(3, x0, x1, 12); g[1][x0] = 12; g[0][x0] = 12;
  }
  if (pose === 'flex'){    // double biceps
    for (const side of [0, 1]){
      const m = x => side ? 31 - x : x;
      for (let y = 11; y < 11 + aw; y++) for (let x = ax0 - aw; x <= ax0 + aw - 1; x++) g[y][m(x)] = 7;
      for (let y = 5; y <= 10; y++) for (let x = ax0 - aw; x <= ax0 - 1; x++) g[y][m(x)] = 8;
      for (let y = 3; y <= 4; y++) for (let x = ax0 - aw; x <= ax0 - 1; x++) g[y][m(x)] = 12;
      if (s >= 3) g[10][m(ax0 - 1)] = 4;
    }
  }
  if (s >= 3){ for (let x = 16 - sh + 2; x <= 15 + sh - 2; x++) if (x !== 15 && x !== 16) g[13][x] = 4; }
  if (s >= 4){ for (let y = 15; y <= 19; y += 2) { g[y][14] = 4; g[y][17] = 4; } }
  if (s >= 5){ g[11][16-sh] = 4; g[11][15+sh] = 4; }
  for (let y = 20; y <= 23; y++) sym(y, wa + 1, 3);
  for (let y = 24; y <= 32; y++){ span(y, 15 - lw, 15, 10); span(y, 16, 16 + lw, 10); g[y][15] = 11; }
  for (let y = 33; y <= 34; y++){ span(y, 14 - lw, 15, 5); span(y, 16, 17 + lw, 5); }
  if (it.shoes.v === 'boots') for (let y = 29; y <= 32; y++){ span(y, 15 - lw, 15, 5); span(y, 16, 16 + lw, 5); }   // bottes : montent sur le mollet
  // accessoires
  const top = it.top, bot = it.bottom;
  if (top.v === 'coat'){ for (let y = 10; y <= 13; y++){ g[y][14] = 26; g[y][17] = 26; } span(14, 14, 15, 26); g[15][15] = 26; }
  if (it.belt.v === 'champ'){ sym(20, wa + 1, 28); span(19, 14, 17, 28); span(20, 15, 16, 24); span(21, 14, 17, 28); }
  if (bot.v === 'stripe') for (let y = 20; y <= 32; y++) for (let x = 0; x < W; x++) if ((g[y][x] === 3 || g[y][x] === 10) && x % 2 === 0) g[y][x] = 27;
  const bd = it.beard.v;
  if (bd === 'beard-s' || bd === 'beard-l'){ [6,7].forEach(y => { g[y][13] = 2; g[y][18] = 2; }); span(8, 14, 17, 2); }
  if (bd === 'beard-l'){ span(9, 14, 17, 2); span(10, 15, 16, 2); }
  if (bd === 'must-s' || bd.startsWith('beard')) span(7, 15, 16, 2);
  if (bd === 'must-l'){ span(7, 14, 17, 2); g[8][14] = 2; g[8][17] = 2; }
  if (it.face.v === 'glasses'){ [13,15,16,18].forEach(x => g[5][x] = 32); span(6, 13, 18, 32); g[6][14] = 33; g[6][17] = 33; }
  if (it.face.v === 'shades'){ span(5, 13, 15, 25); span(5, 16, 18, 25); span(6, 13, 14, 25); span(6, 17, 18, 25); }
  if (it.head.v === 'cap'){ sym(1, 3, 20); sym(2, 4, 20); span(3, 12, 22, 20); }
  if (it.head.v === 'band'){ sym(3, 4, 21); g[3][15] = 24; g[3][16] = 24; }
  if (it.head.v === 'hat'){ sym(0, 2, 22); sym(1, 3, 22); sym(2, 3, 30); span(3, 10, 21, 22); }
  if (it.head.v === 'crown'){ span(0, 13, 13, 23); span(0, 18, 18, 23); span(0, 15, 16, 23); span(1, 13, 18, 23); sym(2, 3, 23); g[2][15] = 24; g[2][16] = 24; g[2][13] = 31; g[2][18] = 31; }
  if (tired){   // C : tête baissée d'un pixel
    const isHead = c => c === 1 || c === 2 || c === 34 || c === 36 || (c >= 20 && c !== 26 && c !== 27 && c !== 28 && c !== 29);
    for (let y = 9; y >= 0; y--) for (let x = 8; x <= 23; x++) if (isHead(g[y][x])) { g[y+1][x] = g[y][x]; g[y][x] = 0; }
  }
  // v2.3 : résolution fine. Le dessin est agrandi ×2 en arrondissant les diagonales (Scale2x), puis contour fin d'1 pixel.
  const W2 = W * 2, H2 = H * 2, at = (x, y) => (y < 0 || y >= H || x < 0 || x >= W) ? 0 : g[y][x];
  const out = Array.from({length: H2}, () => Array(W2).fill(0));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
    const P = g[y][x], A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
    let e1 = P, e2 = P, e3 = P, e4 = P;
    if (C === A && C !== D && A !== B) e1 = A; if (A === B && A !== C && B !== D) e2 = B; if (D === C && D !== B && C !== A) e3 = C; if (B === D && B !== A && D !== C) e4 = D;
    out[2*y][2*x] = e1; out[2*y][2*x+1] = e2; out[2*y+1][2*x] = e3; out[2*y+1][2*x+1] = e4;
  }
  const fo = (x, y) => (y < 0 || y >= H2 || x < 0 || x >= W2) ? 0 : out[y][x];
  const edge = [];
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (!out[y][x] && (fo(x+1, y) > 0 || fo(x-1, y) > 0 || fo(x, y+1) > 0 || fo(x, y-1) > 0)) edge.push([x, y]);
  edge.forEach(([x, y]) => out[y][x] = 9);
  const SKIN = '#f2c79a', SKD = '#d39a6a';
  const COL = {1:SKIN, 2:'#4a2e1a', 3:bot.c, 4:SKD, 5:it.shoes.c || '#f5f1e6', 6:SKIN, 7:SKIN, 8:SKIN, 9:'#0d1230', 10:SKIN, 11:SKD, 12:SKIN,
    20:'#ff5d5d', 21:'#f5f1e6', 22:'#8a5a2b', 23:'#ffd23f', 24:'#ff3b5c', 25:'#111111', 26:'#4fc3ff', 27:'#f5f1e6', 28:'#e0a800', 29:'#c0392b', 30:'#4a2e1a', 31:'#4fc3ff', 32:'#3a3f5c', 33:'#bfe3ff'};
  const isTee = top.v.startsWith('tee'), isLong = top.v.startsWith('pull') || top.v === 'coat';
  if (isTee || isLong){ COL[6] = COL[7] = top.c; COL[4] = shade(top.c, .85); }
  if (isLong) COL[8] = top.c;
  if (bot.v.startsWith('pant') || bot.v === 'stripe'){ COL[10] = bot.c; COL[11] = shade(bot.c); }
  COL[34] = '#7a2b2b'; COL[35] = '#f5f1e6'; COL[36] = '#b98a7a';
  COL[9] = '#1a1222';
  // Visage en résolution fine (yeux avec reflet, sourcils, nez, bouche fine) : posé seulement sur la peau
  const FACE = {e:'#2a1a12', g:'#fff7e6', b:'#4a2e1a', n:SKD, m:'#a8584a', M:'#7a2b2b', t:'#f5f1e6', c:'#b98a7a', l:'#c88a6a'};
  const dy = tired ? 2 : 0, F = (x, y, k) => { if (out[y + dy] && out[y + dy][x] === 1) out[y + dy][x] = 'f' + k; };
  if (pose === 'yawn'){ [28,29,34,35].forEach(x => F(x, 11, 'e')); [27,28,29,30,33,34,35,36].forEach(x => F(x, 10, 'l')); for (let y = 13; y <= 16; y++) for (let x = 30; x <= 33; x++) F(x, y, (y === 13 || y === 16) && (x === 30 || x === 33) ? 'm' : 'M'); }
  else {
    const eye = (x0, closed) => { if (closed){ [x0 - 1, x0, x0 + 1].forEach(x => F(x, 11, 'e')); return; }
      if (tired){ F(x0, 11, 'e'); F(x0 + 1, 11, 'e'); F(x0, 10, 'l'); F(x0 + 1, 10, 'l'); F(x0, 12, 'c'); F(x0 + 1, 12, 'c'); }
      else { F(x0, 10, 'e'); F(x0 + 1, 10, 'g'); F(x0, 11, 'e'); F(x0 + 1, 11, 'e'); } };
    eye(28, pose === 'wink'); eye(34, false);
    if (!tired){ [27, 28, 29].forEach(x => F(x, 8, 'b')); [34, 35, 36].forEach(x => F(x, 8, 'b')); }
    F(32, 12, 'n'); F(32, 13, 'n');
    if (tier === 'S'){ F(29, 14, 'M'); F(34, 14, 'M'); for (let x = 30; x <= 33; x++){ F(x, 14, 't'); F(x, 15, 'M'); } }
    else if (tier === 'A'){ F(29, 14, 'm'); F(34, 14, 'm'); for (let x = 30; x <= 33; x++) F(x, 15, 'm'); }
    else for (let x = 30; x <= 33; x++) F(x, 15, 'm');
  }
  for (const k in FACE) COL['f' + k] = FACE[k];
  // Détails fins : traits de muscles et jambes affinés, ourlets, col, poignets, ceinture du bas, semelles
  const O = (x, y) => (out[y] || [])[x];
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++){
    const c = out[y][x];
    if (c === 4 && O(x, y - 1) === 4) out[y][x] = O(x, y - 2) === 4 ? 4 : (isTee || isLong ? 6 : 6);
    else if (c === 11 && x % 2 === 1) out[y][x] = 10;
  }
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++){
    const c = out[y][x], up = O(x, y - 1), dn = O(x, y + 1);
    if (c === 5 && (dn === 9 || dn === 0)) out[y][x] = 'D5';                                   // semelle
    else if (c === 3 && up !== 3 && up !== 'D3' && up !== 9) out[y][x] = 'D3';                  // ceinture du short / pantalon
    else if (c === 10 && (dn === 5) && bot.v.startsWith('pant')) out[y][x] = 'D10';             // ourlet du pantalon
    else if ((isTee || isLong) && c === 6 && dn === 3) out[y][x] = 'D6';                        // bas du haut
    else if ((isTee || isLong) && c === 6 && up === 1) out[y][x] = 'D6';                        // col
    else if (isTee && c === 7 && dn === 8) out[y][x] = 'D7';                                    // manche courte
    else if (isLong && c === 8 && (dn === 12 || O(x, y + 2) === 12)) out[y][x] = 'D8';         // poignets côtelés
  }
  for (const n of [3, 5, 6, 7, 8, 10]) COL['D' + n] = mix(COL[n], '#000000', .25);
  // Volume : lumière venant de la gauche et du haut, ombre à droite, bras séparés du torse par une ombre
  const ARMS = new Set([7, 8, 12]), LIGHT = new Set([1, 3, 5, 6, 7, 8, 10, 12, 20, 21, 22, 23, 26, 28, 29]);
  let r = '';
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++){
    const c = out[y][x]; if (!c) continue; let col = COL[c];
    if (c !== 9 && LIGHT.has(c)){
      const L = out[y][x-1], R = out[y][x+1], U = (out[y-1] || [])[x];
      if (L === 9 || L === 0) col = mix(col, '#ffffff', .2);
      else if (R === 9 || R === 0) col = mix(col, '#000000', .22);
      else if (U === 9) col = mix(col, '#ffffff', .12);
      if (ARMS.has(c) && (L === 6 || R === 6 || L === 4 || R === 4)) col = mix(COL[c], '#000000', .2);
    }
    r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${col}"/>`;
  }
  if (tier === 'S'){   // S : éclats qui brillent de temps en temps
    const spk = (x, y, d) => `<g class="spk" style="animation-delay:${d}s"><rect x="${2*x}" y="${2*y-2}" width="1" height="5" fill="#ffd23f"/><rect x="${2*x-2}" y="${2*y}" width="5" height="1" fill="#ffd23f"/><rect x="${2*x}" y="${2*y}" width="1" height="1" fill="#fff7d0"/></g>`;
    r += spk(3, 4, 0) + spk(28, 9, 1.3) + spk(4, 26, 2.6) + (pose ? spk(27, 22, .4) + spk(2, 14, .9) : '');
  }
  return `<div class="avatar"><svg width="${px}" height="${px*H/W}" viewBox="0 0 ${W2} ${H2}" shape-rendering="crispEdges">${r}</svg></div>`;
}
let wardOpen = false;
document.addEventListener('toggle', e => {
  const id = e.target.id || '';
  if (id === 'wardrobe') wardOpen = e.target.open;
  if (id.startsWith('fold-')){ S.fold = S.fold || {}; const k = id.slice(5), was = S.fold[k]; S.fold[k] = e.target.open; save();
    if (k === 'carte' && was !== undefined && was !== e.target.open){ closePops(); render(); } }   // la carte doit être (dé)montée
}, true);
function wardrobeWin(){
  const o = Object.assign({}, OUTFIT0, S.outfit);
  const sw = (part, it) => {
    if (!unlocked(it)) return `<div class="sw lock" title="${it.label}">${previewSVG(part, it.v)}<span class="ttl" style="font-size:7px">🔒 ${it.shop ? 'MARCHÉ' : 'NIV ' + it.lvl}</span><span class="small">${it.label}</span></div>`;
    const on = wItem(part, o[part]).v === it.v;
    const v = on && it.lvl && OUTFIT0[part] !== it.v ? OUTFIT0[part] : it.v;   // retoucher une récompense portée = l'enlever
    return `<button class="sw ${on?'on':''}" data-act="outfit" data-part="${part}" data-v="${v}" title="${it.label}" aria-label="${it.label}">${previewSVG(part, it.v)}</button>`;
  };
  const grp = (part, prefix, title) => `<div class="small muted">${title}</div><div class="row wrap" style="gap:6px">${WARDROBE[part].filter(i => !i.lvl && i.v.startsWith(prefix)).map(i => sw(part, i)).join('')}</div>`;
  const rew = `<div class="small muted">Récompenses de niveau</div><div class="row wrap" style="gap:6px">${REWARDS.map(i => sw(i.part, i)).join('')}</div>`;
  const next = REWARDS.find(i => !unlocked(i));
  return `<details class="win flat" id="wardrobe" ${wardOpen?'open':''}><summary>Garde-robe${next ? ` · prochaine récompense au niveau ${next.lvl}` : ''}</summary><div class="col" style="gap:8px">
    ${rew}${grp('beard','','Pilosité')}${grp('face','','Lunettes')}${grp('shoes','','Chaussures')}${grp('top','none','Haut')}${grp('top','tee','T-shirts')}${grp('top','pull','Pulls')}${grp('bottom','short','Shorts')}${grp('bottom','pant','Pantalons')}</div></details>`;
}

/* ================= Composants ================= */
const bar = (p, c) => `<div class="bar" style="--c:var(--${c})"><b style="width:${Math.max(0,Math.min(100,Math.round(p*100)))}%"></b></div>`;
const theme = () => 'pixel';   // un seul thème : Pixel 16 bits
const ico = k => `<div class="ico" style="--c:var(--${k})">${STATS.find(s=>s.k===k).abbr}</div>`;
function applyTheme(){ document.documentElement.dataset.theme = 'pixel'; }
const check = (done, act, data='') => act
  ? `<button class="check ${done?'done':''}" data-act="${act}" ${data} aria-label="cocher">${done?'✓':''}</button>`
  : `<div class="check ${done?'done':''}">${done?'✓':''}</div>`;
function statHead(k, snap){
  const s = STATS.find(x => x.k === k), l = snap.lv[k];
  return `<a class="back" href="#fiche">‹ Fiche</a>
  <div class="row">${ico(k)}<div class="grow"><div class="ttl big">${s.name} · Niv. ${l.lvl}</div>
  <div class="num" style="font-size:22px;color:var(--${k})">${l.xp} XP au total</div><div class="num muted" style="font-size:19px">${l.into} / ${l.cost} XP vers le niveau ${l.lvl+1}</div></div></div>${bar(l.into/l.cost, k)}<!--/tete-->`;
}
function journal(k, snap, n=12){
  const ev = snap.ev.filter(e => e.stat === k).sort((a,b) => b.date.localeCompare(a.date)).slice(0, n);
  if (!ev.length) return `<div class="muted small">Rien pour l'instant. Chaque action réelle apparaîtra ici avec son XP.</div>`;
  return `<div class="log">${ev.map(e => `<div><span class="d">${shortDate(e.date)}</span><span class="grow">${esc(e.label)}</span><span class="xp">+${e.xp}</span></div>`).join('')}</div>`;
}

/* ================= Séance ================= */
function nextType(){
  const ws = [...S.workouts].sort((a,b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const last = ws.length ? ws[ws.length-1].type : null, i = CYCLE.indexOf(last);
  return i === -1 ? CYCLE[0] : CYCLE[(i + 1) % CYCLE.length];
}
function lastOf(id){
  for (let i = S.workouts.length-1; i >= 0; i--) if (S.workouts[i].ex[id]) return S.workouts[i].ex[id];
  return null;
}
function ensureCur(){
  if (S.cur) return S.cur;
  const type = nextType();
  S.cur = {date: today(), type, ex:{}, run:[false,false]};
  for (const [id,,sets] of progOf(type).ex) S.cur.ex[id] = {kg: S.loads[id] ?? null, sets: Array(sets).fill(0)};
  return S.cur;
}
function setCurType(type){
  S.cur = {date: today(), type, ex:{}, run:[false,false]};
  for (const [id,,sets] of progOf(type).ex) S.cur.ex[id] = {kg: S.loads[id] ?? null, sets: Array(sets).fill(0)};
}
function finishSession(){
  const c = S.cur; if (!c) return;
  const ex = {};
  for (const id in c.ex){ const e = c.ex[id]; if (e.sets.some(x => x)) ex[id] = {kg: Number(e.kg)||0, sets: e.sets}; }
  if (!Object.keys(ex).length){ toast('Valide au moins un exercice'); return; }
  const w = {id: uid(), date: c.date, type: c.type, ex, run: c.run, prot: !!c.prot};
  S.workouts.push(w);
  for (const id in ex) S.loads[id] = ex[id].kg;   // la prochaine séance reprend la dernière charge saisie
  S.rest = S.rest.filter(d => d !== c.date);
  S.cur = null;
  return w;
}
const doneToday = () => S.workouts.find(w => w.date === today());
// Petite gourde en cuir, pixel art
const FLASK = (() => { const g = ['..XXX..','..XcX..','..XXX..','.XoooX.','XoohooX','XoohooX','XooooOX','XoooOOX','.XXXXX.'];
  const col = {X:'#1a1222', c:'#d9a35a', o:'#9a6234', h:'#c98a4a', O:'#6e4220'}; let r = '';
  for (const [x, y, c] of refine(g, col)) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`;
  return `<svg width="21" height="27" viewBox="0 0 14 18" style="shape-rendering:crispEdges;flex:0 0 auto" aria-hidden="true">${r}</svg>`; })();
// Petit sentier de terre qui serpente dans l'herbe, pixel art
const PATH = (() => { const g = ['GGGGdGG','GGGddGG','GGddGgG','GddGGGG','GdddGGG','GGgddGG','GGGGddG','GgGGddG','GGGddGG'];
  const col = {G:'#3f7a3a', g:'#5fa04e', d:'#c9a06a'}; let r = '';
  for (const [x, y, c] of refine(g, col)) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`;
  return `<svg width="21" height="27" viewBox="0 0 14 18" style="shape-rendering:crispEdges;flex:0 0 auto;outline:1px solid #1a1222" aria-hidden="true">${r}</svg>`; })();
const runRow = (i, on) => `<div class="row">${check(on, 'run', `data-i="${i}"`)}${PATH}<span class="grow">Course ${i ? 'après' : 'avant'} la séance</span><span class="xp">+${RULES.course}</span></div>`;
const bonusXP = w => (w.prot ? RULES.proteine : 0) + (SESS.some(x => x[0] === w.type) && w.run ? (w.run[0] ? RULES.course : 0) + (w.run[1] ? RULES.course : 0) : 0);
const protRow = on => `<div class="row">${check(on, 'prot')}${FLASK}<span class="grow">Boisson protéinée après la séance</span><span class="xp">+${RULES.proteine}</span></div>`;

/* ================= Écrans ================= */
// Sur Quêtes et Fiche, la liste défile dans sa propre zone (85 % du haut de l'écran)
const scroller = () => document.querySelector('.pane-scroll') || document.scrollingElement || document.documentElement;
// Quête de révision : 3 blocs de 1 h 30 (avant le 30/11/2026 : 2 blocs de 25 min, gardés pour l'historique)
const revOf = d => (S.revb || {})[d] || 0;
const revDone = d => revOf(d) >= RULES.objectifRev || (S.pomo[d] || 0) >= 2 && !revOf(d) && d < '2026-12-01';
const BASE_DQ = [['seance','Séance de muscu','for'], ['rev','3 × 1 h 30 de révision','sav'], ['lect','Pages de lecture','sag'], ['puz','Puzzles d\'échecs','str'], ['kcal','Ravitaillement','vit']];
const dqShown = k => !(S.dqHide || {})[k];
// Quêtes de base validées un jour donné : {seance:true, …}
function baseDoneOn(t){
  const pagesT = S.pages.filter(p => p.date === t).reduce((a,p) => a + p.n, 0);
  return {seance: S.workouts.some(x => x.date === t) || S.rest.includes(t), rev: revDone(t), lect: pagesT >= RULES.objectifPages,
          puz: S.puzzles.filter(p => p.date === t).length >= RULES.objectifPuzzles, kcal: !!(S.grade || {})[t]};
}
function dailyDone(t = today()){
  const b = baseDoneOn(t);
  return BASE_DQ.filter(([k]) => dqShown(k) && b[k]).length + (S.dq || []).filter(q => ((S.dqDone || {})[t] || {})[q.id]).length;
}
const dailyTotal = () => BASE_DQ.filter(([k]) => dqShown(k)).length + (S.dq || []).length;
/* ---- Bulle du perso (Quêtes) : la phrase du moment, et d'autres phrases en touchant la bulle ---- */
const PHRASES = [
  `On avance à notre rythme. C'est le bon.`,
  `Petit pas aujourd'hui, grand chemin dans un mois.`,
  `Tu sens l'odeur de l'herbe ? Moi oui.`,
  `Un jour raté ne compte pas. Le suivant, si.`,
  `J'ai vu un renard ce matin. Il avait l'air pressé.`,
  `Bois un verre d'eau. Le héros aussi a soif.`,
  `Les quêtes ne s'envolent pas. Elles t'attendent.`,
  `La cabane tient bon. Toi aussi.`,
  `Dix minutes, c'est déjà une victoire.`,
  `Le château là-bas ? Un jour, on ira voir.`,
  `Respire. Une chose à la fois.`,
  `Je garde le feu. Toi, garde le cap.`,
  `Même les légendes ont commencé niveau 0.`,
  `Tu as déjà fait plus que hier. Ou tu vas le faire.`,
  `Le vent tourne. Bon signe, je crois.`,
  `Une page lue, c'est une page gagnée.`,
  `Pas besoin d'être parfait. Juste d'être là.`,
  `J'ai compté les nuages. J'ai perdu le compte.`,
  `Courage : le plus dur, c'est de commencer.`,
  `Tes muscles se souviennent de chaque séance.`,
  `Chaque puzzle rend la tête un peu plus vive.`,
  `On fait une pause ? Puis on repart.`,
  `Le chemin est long, mais la vue est belle.`,
  `Je crois en toi. Même les jours gris.`,
  `Ce soir, tu seras content de toi. Promis.`,
  `Un bon repas, une bonne nuit, et ça repart.`,
  `Les rivières aussi avancent doucement. Et elles creusent des vallées.`,
  `Tu n'es pas en retard. Tu es en route.`,
  `Si tu cherches un signe : c'est celui-là.`,
  `Allez, une quête, et on en reparle.`,
  `Le sac est prêt. Les bottes aussi. Et toi ?`,
  `Doucement mais sûrement. C'est notre devise.`,
];
// La bulle se gère à part : elle ne relance pas tout l'écran (sinon l'écriture serait coupée)
document.addEventListener('click', e => { if (e.target.closest('.bub-hit')) { e.stopPropagation(); e.preventDefault(); nextBubble(); } }, true);
let bubText = null, bubDay = null, bubIdx = -1, bubTimer = null;
function bubNow(){ return bubText && bubDay === today() ? bubText : (bubNow.ctx ? bubNow.ctx() : ''); }
// Recale la liste au-dessus de la bulle et place la zone touchable sur la bulle
function placeBubble(){
  const box = document.getElementById('scene'), bub = box && box.querySelector('.sc-bub'), hit = document.querySelector('.bub-hit');
  const av = box && box.querySelector('.sc-av'), ah = document.querySelector('.av-hit');
  if (av && ah){ const a = av.getBoundingClientRect(); Object.assign(ah.style, {left: Math.round(a.left - 8) + 'px', top: Math.round(a.top - 8) + 'px', width: Math.round(a.width + 16) + 'px', height: Math.round(a.height + 12) + 'px'}); }
  if (!bub) return;
  const b = bub.getBoundingClientRect();
  document.body.style.setProperty('--sh', Math.round(box.getBoundingClientRect().bottom - b.top + 8) + 'px');
  if (hit) Object.assign(hit.style, {left: Math.round(b.left - 6) + 'px', top: Math.round(b.top - 6) + 'px', width: Math.round(b.width + 12) + 'px', height: Math.round(b.height + 12) + 'px'});
}
// Nouvelle phrase, jamais la même deux fois de suite, écrite lettre par lettre
function nextBubble(){
  const bub = document.querySelector('#scene .sc-bub'); if (!bub) return;
  let i; do { i = Math.floor(Math.random() * PHRASES.length); } while (i === bubIdx && PHRASES.length > 1);
  bubIdx = i; bubText = PHRASES[i]; bubDay = today();
  clearInterval(bubTimer);
  const txt = bubText; let k = 0;
  bub.innerHTML = `<span class="ty"></span><span style="visibility:hidden">${esc(txt)}</span>`;   // place réservée : la bulle ne bouge pas pendant l'écriture
  placeBubble();
  const ty = bub.querySelector('.ty'), rest = ty.nextSibling;
  bubTimer = setInterval(() => {
    k++; ty.textContent = txt.slice(0, k); rest.textContent = txt.slice(k);
    if (k % 2 && txt[k-1] !== ' ') play('texte');
    if (k >= txt.length) clearInterval(bubTimer);
  }, 38);
}
/* ---- Le monde : ciel, paysage du jour (Quêtes), demeure (Fiche) ---- */
let worldMood = null;
function drawWorld(r, snap){
  const mood = skyMood(); worldMood = mood;
  document.body.dataset.sky = mood;
  const box = document.getElementById('scene'); if (!box) return;
  const show = r === 'jour' || r === 'fiche';
  const nav = document.getElementById('tabs'); if (nav) document.body.style.setProperty('--nav', nav.offsetHeight + 'px');
  if (!show){ box.innerHTML = ''; return; }
  // v2.3 : résolution fine (≈ 1,1 à 1,5 pt par pixel au lieu de 2 à 3)
  const W = r === 'jour' ? Math.min(380, Math.round(Math.min(innerWidth, 560) / 1.5)) : Math.min(560, Math.round(Math.min(innerWidth, 560) / 1)), H = r === 'jour' ? 128 : 152, LIFT = 0;
  box.className = r === 'jour' ? 'land' : 'home';
  box.innerHTML = `<canvas width="${W}" height="${H}"></canvas><div class="sc-over"></div>`;
  const cv = box.querySelector('canvas'), over = box.querySelector('.sc-over');
  document.body.style.setProperty('--sh', Math.round(box.clientWidth * H / W) + 'px');
  box.style.setProperty('--sk0', SKY[mood][0]);
  if (r === 'jour'){
    const w = landscape(cv, today(), mood, LIFT), n = dailyDone(), GH = H - LIFT;
    const fx = Math.round(w.fireX * W);
    if (w.fire) drawFire(cv.getContext('2d'), fx, GH - 8, 0);
    const scale = box.clientWidth / W;
    const avX = w.fire ? (fx - 28) * scale : box.clientWidth * .44;
    const avW = Math.min(70, box.clientWidth * .13), avB = Math.round((LIFT + 4) * scale), bubRight = avX + avW + 150 > box.clientWidth;
    over.innerHTML = `<div class="sc-av" style="left:${Math.round(avX)}px;bottom:${avB}px">${avatarSVG(stageOf(snap.lv.for.lvl), 44)}</div>
      ${owned('chat') ? `<div class="sc-cat" style="left:${Math.round(avX - avW * .45)}px;bottom:${avB}px">${pix(SK.chat.g, Math.max(2, Math.round(avW / 26)))}</div>` : ''}
      ${w.fire && mood !== 'jour' ? `<div class="sc-glow" style="left:${Math.round(fx * scale)}px"></div>` : ''}
      <div class="sc-bub ${bubRight ? 'to-l' : 'to-r'}" style="bottom:${avB + Math.round(avW * .55)}px;${bubRight ? `right:${Math.round(box.clientWidth - avX + 6)}px` : `left:${Math.round(avX + avW + 6)}px`}">${esc(bubNow())}</div>
      <div class="sc-place">${BIOMES[w.biome].name}${w.castle ? ' · château en vue' : ''}${w.river ? ' · rivière' : ''}</div>`;
    // La liste descend jusqu'aux montagnes : le flou coupe leur sommet, juste au-dessus de la bulle du perso
    const bub = over.querySelector('.sc-bub');
    bubNow.ctx = () => bubbleLine(w, dailyDone(), dailyTotal(), skyMood() === 'nuit', S.name);
    if (bub){ bub.textContent = bubNow(); placeBubble(); }
    clearInterval(drawWorld.fire);
    if (w.fire) { let t = 0; drawWorld.fire = setInterval(() => { if (!document.hidden && document.contains(cv)) drawFire(cv.getContext('2d'), fx, GH - 8, ++t); }, 450); }
  } else {
    clearInterval(drawWorld.fire);
    const st = homeScene(cv, snap.perso, mood);
    // La liste de la Fiche descend jusqu'au toit de la demeure (le flou fin est juste au-dessus)
    document.body.style.setProperty('--sh', Math.round(box.clientWidth / W * (28 + 34 + 6)) + 'px');
    const sc = box.clientWidth / W, newIt = CABANE.some(o => snap.perso >= o.lvl && !(S.cabane || {})[o.k]);
    over.innerHTML = `<div class="sc-place">Ta cabane · touche-la pour entrer${newIt ? ' · ★ nouvel objet' : ''}</div>`;
    // Zone touchable posée sur la cabane (la scène elle-même ne reçoit pas les touches)
    const hit = document.querySelector('.cab-hit');
    if (hit){ hit.style.left = Math.round(box.getBoundingClientRect().left + (W/2 - 26) * sc) + 'px'; hit.style.width = Math.round(52 * sc) + 'px';
      hit.style.bottom = `calc(var(--nav, 53px) + ${Math.round(20 * sc)}px)`; hit.style.height = Math.round(42 * sc) + 'px'; }
  }
}
// Le ciel change même sans toucher l'écran (aube, jour, crépuscule, nuit)
// Redessine quand la page a fini de charger (polices, styles) ou quand l'écran tourne
['load','resize','orientationchange'].forEach(ev => window.addEventListener(ev, () => { const r = route(), sn = snapshot(); drawWorld(r, sn); if (r === 'cabane') drawCab3d(sn); drawRain(r); }));
setInterval(() => { if (document.hidden) return; if (skyMood() !== worldMood) render(); else drawWorld(route(), snapshot()); }, 60000);   // le soleil avance chaque minute
function viewJour(snap){
  const t = today();
  const w = doneToday(), rest = S.rest.includes(t);
  const type = S.cur && S.cur.date === t ? S.cur.type : nextType();
  const pagesT = S.pages.filter(p => p.date === t).reduce((a,p) => a + p.n, 0);
  const puzT = S.puzzles.filter(p => p.date === t).length;
  const kc = S.kcal[t] || '';
  const rv = revOf(t);
  const book = S.books.find(b => !b.done);
  const q = (k, done, title, meta, xp, extra='') => `<div class="quest ${done?'dn':''}">
     ${check(done)}<div class="grow col"><div class="row"><span class="grow qt name">${title}</span><span class="xp">${xp}</span></div>
     ${meta ? `<div class="muted small">${meta}</div>` : ''}${extra}</div></div>`;

  const tq = (S.tquests || []).find(x => x.date === t);
  const qPerso = tq ? `<div class="quest ${tq.done?'dn':''}">${check(!!tq.done,'tqDone',`data-id="${tq.id}"`)}<div class="grow col">
     <div class="row"><span class="grow qt name">${esc(tq.text)}</span><span class="xp">+${RULES.queteDemain}</span></div>
     <div class="row"><span class="chip" style="background:var(--${tq.stat})">${STATS.find(x=>x.k===tq.stat).abbr}</span><span class="muted small">${tq.at ? `Écrite hier à ${new Date(tq.at).toLocaleTimeString('fr-FR', {hour:'2-digit', minute:'2-digit'})}` : 'Ta quête, écrite hier'}</span></div></div></div>` : '';
  const zz = (S.sommeil || {})[t], lit = cabItems(snap.perso).lit;
  const repos = lit && bienRepose(zz) ? `<div class="banner" style="font-size:9px">☾ BIEN REPOSÉ · ${hFmt(zz)} h ☾<br>+${RULES.repos} XP par quête quotidienne validée aujourd'hui</div>`
    : lit && zz == null ? `<div class="muted small center"><a class="link" href="#cabane">Note ta nuit dans la cabane</a> : entre 7 h 30 et 10 h = +${RULES.repos} XP par quête quotidienne</div>` : '';
  const retour = retourToday() ? `<div class="banner">★ QUÊTE RETOUR ★<br>Bon retour ! Toute l'XP gagnée aujourd'hui compte double.</div>` : '';

  const qSeance = w
    ? q('for', true, `Séance ${sessName(w.type)}`, 'Terminée', `+${RULES.seance}`)
    : rest
      ? q('for', true, 'Repos prévu', 'La récupération fait partie du programme.', '', `<div><button class="btn sm ghost" data-act="unrest">Annuler le repos</button></div>`)
      : q('for', false, `Séance ${sessName(type)}`, progOf(type).ex.length ? `${progOf(type).ex.length} exercice${progOf(type).ex.length > 1 ? 's' : ''}` : 'Séance à composer : ajoute tes exercices', `+${RULES.seance}`,
          `<div class="row wrap"><a class="btn sm pri" href="#force">Ouvrir la séance</a><button class="btn sm ghost" data-act="rest">Repos prévu</button></div>`);

  const qRev = q('sav', revDone(t), `${RULES.objectifRev} × 1 h 30 de révision`, `${rv} × 1 h 30 aujourd'hui · +${RULES.revBloc} XP par bloc, + les étapes de cours`, `+${RULES.objectifRev*RULES.revBloc}`, revRow(rv));

  const qLect = q('sag', pagesT >= RULES.objectifPages, `${RULES.objectifPages} pages de lecture`,
     book ? `${esc(book.title)} · ${pagesT} page${pagesT>1?'s':''} aujourd'hui` : 'Aucun livre en cours', `+${RULES.objectifPages}`,
     book ? `<div class="row wrap"><button class="btn sm" data-act="pages" data-n="10">+10 pages</button><input class="mid" type="number" inputmode="numeric" min="1" placeholder="autre" data-in="pagesq"><button class="btn sm" data-act="pagesq">OK</button></div>`
          : `<div><a class="btn sm" href="#sagesse">Ajouter un livre</a></div>`);

  const qPuz = q('str', puzT >= RULES.objectifPuzzles, `${RULES.objectifPuzzles*10} puzzles d'échecs`, `${puzT*10} puzzles aujourd'hui · +${RULES.puzzles} XP par série de 10`, `+${RULES.objectifPuzzles*RULES.puzzles}`,
     `<div class="row wrap">${Array.from({length:RULES.objectifPuzzles}, (_,i) => check(puzT >= i+1, 'puzN', `data-n="${i+1}"`)).join('')}<button class="btn sm" data-act="puz">+10 puzzles</button>${puzT > RULES.objectifPuzzles ? `<button class="btn sm ghost" data-act="unpuz">−</button>` : ''}</div>`);

  const gT = (S.grade || {})[t];
  const qKcal = q('vit', !!gT, 'Ravitaillement', `Note la qualité de ce que tu as mangé · rang actuel : ${tierTxt(snap.tier)}`, gT ? `${gT} ${emo(gT)}` : '',
     `${gradeRow(t)}<div class="row"><input class="mid" type="number" inputmode="numeric" min="0" step="50" placeholder="total" value="${kc}" data-in="kcal"><span class="muted">kcal</span></div>`);

  const nDone = dailyDone(t), nTot = dailyTotal();
  const baseQ = {seance:qSeance, rev:qRev, lect:qLect, puz:qPuz, kcal:qKcal};
  const dT = (S.dqDone || {})[t] || {};
  const myQ = (S.dq || []).map(x => { const done = !!dT[x.id];
    return `<div class="quest ${done?'dn':''}">${check(done, 'dqToggle', `data-id="${x.id}"`)}<div class="grow col">
     <div class="row"><span class="grow qt name">${esc(x.text)}</span><span class="xp">+${done ? dT[x.id].xp : x.xp}</span></div>
     <div class="row"><span class="chip" style="background:var(--${x.stat})">${STATS.find(s=>s.k===x.stat).abbr}</span><span class="muted small">Chaque jour</span></div></div></div>`; }).join('');
  const dailyBody = dqEditing ? dqManager() : `${BASE_DQ.filter(([k]) => dqShown(k)).map(([k]) => baseQ[k]).join('')}${myQ}
     ${nTot ? '' : '<div class="muted small">Aucune quête quotidienne. Touche « Gérer » pour en ajouter.</div>'}
     <button class="btn sm ghost" data-act="dqEdit" style="align-self:flex-start">⚙ Gérer mes quêtes quotidiennes</button>`;
  return `<div class="pane-head"><div class="row"><div class="grow"><div class="ttl big">Quêtes</div><div class="muted">${longDate(t)}</div></div>
     <div class="center"><div class="num big" style="color:var(--accent)">+${snap.todayXP} XP</div><div class="muted small">aujourd'hui</div></div></div></div>
   <div class="pane-scroll"><div class="pane-inner">
   ${retour}${repos}
   ${fold('daily', `QUÊTES QUOTIDIENNES · ${nDone}/${nTot}`, dailyBody)}
   ${fold('demain', `QUÊTE DU LENDEMAIN${tq ? ` · ${tq.done ? 1 : 0}/1` : ''}`, `${qPerso}${tomorrowWin()}`)}
   ${fold('main', `QUÊTES PRINCIPALES${mqCount('main')}`, mqList('main'))}
   ${fold('side', `QUÊTES SECONDAIRES${mqCount('side')}`, mqList('side'))}
   ${weekWin()}</div></div>
   <button class="bub-hit" aria-label="Changer la phrase du personnage"></button><button class="av-hit" aria-label="Faire bouger le personnage"></button>`;
}
// Gestion des quêtes quotidiennes : masquer celles de base, créer / modifier / supprimer les siennes
let dqEditing = false, dqEditId = null;
const DQ_MAX = 10;
function dqManager(){
  const statSel = (name, cur) => `<select data-in="${name}" class="sel">${STATS.filter(x => x.k !== 'vit').map(x => `<option value="${x.k}" ${x.k===cur?'selected':''}>${x.name}</option>`).join('')}</select>`;
  const base = BASE_DQ.map(([k, name, st]) => `<div class="row" style="padding:4px 0">${check(dqShown(k), 'dqHide', `data-k="${k}"`)}<span class="chip" style="background:var(--${st})">${STATS.find(x=>x.k===st).abbr}</span><span class="grow">${name}</span><span class="muted small">${dqShown(k) ? 'Affichée' : 'Masquée'}</span></div>`).join('');
  const mine = (S.dq || []).map(x => dqEditId === x.id
    ? `<div class="win flat col"><input value="${esc(x.text)}" data-in="dqt-${x.id}" maxlength="80">
        <div class="row">${statSel('dqs-' + x.id, x.stat)}<input class="mid" type="number" inputmode="numeric" min="1" max="100" value="${x.xp}" data-in="dqx-${x.id}"><span class="muted">XP</span></div>
        <div class="row"><button class="btn sm pri grow" data-act="dqSave" data-id="${x.id}">Enregistrer</button><button class="btn sm ghost" data-act="dqModify" data-id="">Annuler</button></div></div>`
    : `<div class="row has-x" style="padding:6px 34px 6px 0"><button class="xdel" data-act="dqDel" data-id="${x.id}" aria-label="Supprimer">✕</button><span class="chip" style="background:var(--${x.stat})">${STATS.find(s=>s.k===x.stat).abbr}</span><span class="grow">${esc(x.text)}</span><span class="xp">+${x.xp}</span><button class="btn sm ghost" data-act="dqModify" data-id="${x.id}">Modifier</button></div>`).join('');
  const full = (S.dq || []).length >= DQ_MAX;
  return `<div class="ttl" style="font-size:9px;color:var(--accent)">QUÊTES DE BASE</div>
    <div class="muted small">Décoche pour masquer. Leur XP vient toujours des actions (séance, pages…).</div>${base}
    <div class="ttl" style="font-size:9px;color:var(--accent);margin-top:8px">MES QUÊTES · ${(S.dq || []).length}/${DQ_MAX}</div>
    ${mine || '<div class="muted small">Aucune pour l\'instant.</div>'}
    ${full ? '<div class="muted small">Maximum atteint.</div>' : `<div class="win flat col"><input placeholder="Nouvelle quête quotidienne (ex. 10 min d'étirements)" data-in="dqnew" maxlength="80">
      <div class="row">${statSel('dqnews', 'for')}<input class="mid" type="number" inputmode="numeric" min="1" max="100" value="10" data-in="dqnewx"><span class="muted">XP</span>
      <button class="btn sm" data-act="dqAdd">Créer</button></div></div>`}
    <div class="muted small">Une modif vaut à partir de maintenant : les jours déjà validés gardent leur XP.</div>
    <button class="btn pri" data-act="dqEdit">Terminé</button>`;
}
// Section repliable (toucher le titre ouvre / ferme), état mémorisé
function fold(id, title, body, defOpen = true){
  const v = (S.fold || {})[id], open = v === undefined ? defOpen : v !== false;
  return `<details class="win fold" id="fold-${id}" ${open ? 'open' : ''}><summary class="ttl">${title}</summary><div class="col" style="gap:8px;margin-top:6px">${body}</div></details>`;
}
// Une quête principale / secondaire validée disparaît de l'écran à minuit (son XP reste)
const mqVisible = type => (S.mquests || []).filter(q => q.type === type && (!q.done || q.done >= today()));
function mqCount(type){ const l = mqVisible(type); return l.length ? ` · ${l.filter(q => q.done).length}/${l.length}` : ''; }
function mqList(type){
  const l = mqVisible(type), old = (S.mquests || []).filter(q => q.type === type && q.done && q.done < today()).length;
  const items = l.map(q => `<div class="quest has-x ${q.done?'dn':''}"><button class="xdel" data-act="mqDel" data-id="${q.id}" aria-label="Supprimer">✕</button>${check(!!q.done, 'mqDone', `data-id="${q.id}"`)}<div class="grow col">
     <div class="row"><span class="grow qt name">${esc(q.text)}</span>${q.xp ? `<span class="xp">+${q.xp}</span>` : ''}</div>
     <div class="row">${q.stat ? `<span class="chip" style="background:var(--${q.stat})">${STATS.find(x=>x.k===q.stat).abbr}</span>` : ''}<span class="grow muted small">${q.done ? `Réussie le ${shortDate(q.done)}` : ''}</span></div></div></div>`).join('');
  return `${items || `<div class="muted small">Aucune quête pour l'instant.</div>`}
    ${old ? `<div class="muted small">${old} quête${old>1?'s':''} déjà réussie${old>1?'s':''} et rangée${old>1?'s':''} (XP gardée).</div>` : ''}
    <div class="win flat col"><input placeholder="Nouvelle quête ${type === 'main' ? 'principale' : 'secondaire'}" data-in="mq-${type}" maxlength="120">
    <div class="row"><select data-in="mqs-${type}" class="sel">${STATS.filter(x => x.k !== 'vit').map(x => `<option value="${x.k}">${x.name}</option>`).join('')}</select>
    <input class="mid" type="number" inputmode="numeric" min="1" max="100" step="5" placeholder="XP" data-in="mqx-${type}"><span class="muted">XP</span>
    <button class="btn sm" data-act="mqAdd" data-t="${type}">Créer</button></div></div>`;
}
function gradeRow(d){
  const g = (S.grade || {})[d];
  return `<div class="row wrap">${GRADES.map(x => `<button class="btn sm grade ${g===x?'pri':''}" data-act="grade" data-d="${d}" data-g="${x}">${x} ${emo(x)}</button>`).join('')}</div>`;
}
function tomorrowWin(){
  const d = addDays(today(), 1), tq = (S.tquests || []).find(x => x.date === d);
  if (tq) return `<div class="win flat has-x"><button class="xdel" data-act="tqRemove" data-id="${tq.id}" aria-label="Supprimer">✕</button><div class="ttl" style="font-size:9px;color:var(--accent)">QUÊTE DE DEMAIN</div>
    <div class="row"><span class="chip" style="background:var(--${tq.stat})">${STATS.find(x=>x.k===tq.stat).abbr}</span><span class="grow name">${esc(tq.text)}</span><span class="xp">+${RULES.queteDemain}</span></div>
    <button class="btn sm ghost" data-act="tqDel" data-id="${tq.id}">Modifier</button></div>`;
  return `<div class="win flat col"><div class="ttl" style="font-size:9px;color:var(--accent)">ÉCRIRE LA QUÊTE DE DEMAIN</div>
    <div class="muted small">Une tâche précise pour demain. Réussie demain : +${RULES.queteDemain} XP dans la stat choisie.</div>
    <input placeholder="Ex. lire 100 pages de Karamazov" data-in="tqtext" maxlength="120">
    <div class="row"><select data-in="tqstat" class="sel">${STATS.filter(x => x.k !== 'vit').map(x => `<option value="${x.k}">${x.name}</option>`).join('')}</select>
    <button class="btn" data-act="tqAdd">Créer</button></div></div>`;
}
function weekWin(){
  const wk = weekKey(today()); const n = S.workouts.filter(w => weekKey(w.date) === wk).length;
  return `<div class="win flat row"><div class="grow"><div class="qt">Quête de la semaine</div><div class="muted small">Muscu ${Math.min(n,4)}/4 séances · la 4e donne +${RULES.semaine4} XP bonus<br>Du lundi ${shortDate(wk)} au dimanche ${shortDate(addDays(wk, 6))} · repart à 0 lundi</div></div><span class="ttl big">${Math.min(n,4)}/4</span></div>`;
}

/* ---- La cabane (v1.7) : on la meuble en montant de niveau ---- */
const CABANE = [   // objets déblocables, par niveau perso. Ajouter ici les prochains.
  {k:'lit', name:'Lit', lvl:1, desc:'Pour noter tes heures de sommeil chaque jour.'},
  {k:'bureau', name:'Bureau', lvl:2, desc:'Un journal libre : une page par jour, pour écrire ce que tu veux et te relire.'},
  {k:'atre', name:'Âtre et marmite', lvl:3, desc:'Ton livre de recettes : chaque plat que tu cuisines pour la première fois s\'y ajoute, avec son icône.'},
];
// Objets réellement posés : il faut l'avoir ajouté ET avoir encore le niveau (si le niveau redescend, l'objet se reverrouille)
const cabItems = lvl => Object.fromEntries(CABANE.filter(o => (S.cabane || {})[o.k] && lvl >= o.lvl).map(o => [o.k, true]));
const bienRepose = h => h >= RULES.sommeilBon && h <= RULES.sommeilMax;
const hFmt = v => String(Math.round(v*100)/100).replace('.', ',');
function sleepWin(){
  const t = today(), Z = S.sommeil || {}, v = Z[t];
  const days = Array.from({length:14}, (_,i) => addDays(t, -i));
  const w7 = days.slice(0, 7).filter(d => Z[d] > 0), avg = w7.length ? w7.reduce((a,d) => a + Z[d], 0) / w7.length : null;
  return `<div class="sec">Sommeil</div>
   <div class="win"><div class="qt">Nuit dernière</div>
     <div class="row"><input class="mid" type="text" inputmode="decimal" placeholder="ex. 7,5" value="${v != null ? hFmt(v) : ''}" data-in="sommeil"><span class="muted">heures</span></div>
     <div class="muted small">${avg != null ? `Moyenne sur 7 jours : ${hFmt(Math.round(avg*10)/10)} h (${w7.length} nuit${w7.length>1?'s':''} notée${w7.length>1?'s':''})` : 'Note tes heures en chiffres, avec les demies : 7,5 = 7 h 30.'}<br>${bienRepose(v) ? `☾ Bien reposé : +${RULES.repos} XP par quête quotidienne validée aujourd'hui.` : `Entre 7 h 30 et 10 h = bien reposé : +${RULES.repos} XP par quête quotidienne validée ce jour-là. En dehors : rien ne change, sans malus.`}</div></div>
   <div class="win flat log">${days.map(d => `<div><span class="d">${shortDate(d)}</span><span class="grow">${Z[d] > 0 ? hFmt(Z[d]) + ' h' + (bienRepose(Z[d]) ? ' ☾' : '') : '<span class="muted">—</span>'}</span>${Z[d] > 0 ? `<span class="xp" style="min-width:${Math.round(Math.min(12, Z[d]) * 7)}px;height:8px;background:var(--sag);display:inline-block;border-radius:0"></span>` : ''}</div>`).join('')}</div>`;
}
function journalWin(){
  const t = today(), J = S.journal || {};
  const past = Object.keys(J).filter(d => d !== t && J[d]).sort().reverse();
  return `<div class="sec">Journal</div>
   <div class="win col"><div class="qt">${longDate(t).replace(/^./, c => c.toUpperCase())}</div>
     <textarea class="journal" data-in="journal" rows="6" maxlength="5000" placeholder="Écris ce que tu veux : ta journée, une idée, une victoire, un doute…">${esc(J[t] || '')}</textarea>
     <div class="muted small">Enregistré tout seul. Pas d'XP, pas d'obligation : juste pour toi.</div></div>
   ${past.length ? `<div class="win flat col">${past.map(d => `<details class="jpage"><summary><span class="d">${shortDate(d)}</span> ${esc(J[d].split('\n')[0].slice(0, 40))}${J[d].length > 40 ? '…' : ''}</summary><div class="jtext">${esc(J[d])}</div></details>`).join('')}</div>` : ''}`;
}
let cabOpen = null, recIcon = null;
function recipeWin(){
  const R = (S.recettes || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const fams = [...new Set(PLATS.map(p => p.f))];
  return `<div class="sec">Livre de recettes · ${R.length} plat${R.length > 1 ? 's' : ''}</div>
   <div class="win col" style="gap:8px"><div class="qt">Nouveau plat cuisiné pour la première fois</div>
     <input id="rname" data-in="rname" maxlength="60" placeholder="Nom du plat (ex. Lasagnes de mamie)">
     <div class="muted small">Choisis son icône :</div>
     <div class="ico-pick">${fams.map(f => `<div class="ico-fam">${f}</div><div class="ico-grid">${PLATS.filter(p => p.f === f).map(p => `<button class="ico${recIcon === p.k ? ' on' : ''}" data-ico="${p.k}" title="${esc(p.n)}" aria-label="${esc(p.n)}">${pix(p.g, 3.2)}</button>`).join('')}</div>`).join('')}</div>
     <button class="btn pri" data-act="recAdd">Ajouter au livre</button></div>
   <div class="win flat">${R.length ? `<div class="rec-grid">${R.map(r => `<div class="rec has-x"><button class="xdel" data-act="recDel" data-id="${r.id}" aria-label="Retirer">✕</button>${pix((PK[r.icon] || PLATS[0]).g, 4.5)}<span class="name">${esc(r.name)}</span><span class="muted small">${shortDate(r.date)}</span></div>`).join('')}</div>`
     : '<div class="muted small">Ton livre est vide. La prochaine fois que tu cuisines un plat nouveau, ajoute-le ici.</div>'}</div>`;
}
// Choix de l'icône sans redessiner la page (le nom tapé reste)
document.addEventListener('click', e => { const b = e.target.closest('[data-ico]'); if (!b) return; e.preventDefault(); recIcon = b.dataset.ico;
  document.querySelectorAll('[data-ico]').forEach(x => x.classList.toggle('on', x === b)); });   // panneau ouvert dans la cabane : 'lit', 'bureau', 'meubles' ou rien
function viewCabane(snap){
  const lvl = snap.perso, C = cabItems(lvl);
  const items = CABANE.map(o => {
    const placed = !!C[o.k], open = lvl >= o.lvl;
    return `<div class="row" style="padding:6px 0">${placed ? '<span class="ttl" style="color:var(--vit)">✓</span>' : open ? '<span class="ttl" style="color:var(--accent)">★</span>' : '<span class="ttl muted">🔒</span>'}
      <div class="grow col"><span class="name">${o.name}</span><span class="muted small">${placed ? 'Posé dans ta cabane. ' : open ? 'Débloqué ! ' : `Se débloque au niveau ${o.lvl}. ${(S.cabane || {})[o.k] ? 'Il reviendra tout seul, avec ton historique, quand tu repasseras niveau ' + o.lvl + '. ' : ''}`}${o.desc}</span></div>
      ${placed ? '' : open ? `<button class="btn sm pri" data-act="cabAdd" data-k="${o.k}">+ Ajouter</button>` : `<span class="muted small">Niv. ${o.lvl}</span>`}</div>`; }).join('');
  const decos = ['plante','tapis','tableau','chat'].filter(owned);
  const meubles = `<div class="sec">Mobilier</div><div class="win flat">${items}<div class="muted small" style="margin-top:6px">D'autres meubles arriveront avec les prochains niveaux : la place est prête.</div></div>
   <div class="sec">Décorations</div><div class="win flat">${decos.length ? `<div class="row wrap" style="gap:10px">${decos.map(k => `<span class="row small" style="gap:6px">${pix(SK[k].g, 3)}${SK[k].name}</span>`).join('')}</div>` : ''}<div class="muted small">Le marché du village vend des décorations, et même un compagnon. <a href="#marche">Aller au marché</a></div></div>`;
  const newIt = CABANE.some(o => lvl >= o.lvl && !(S.cabane || {})[o.k]);
  const tag = (k, pos, label) => { const o = CABANE.find(x => x.k === k);
    return C[k] ? `<button class="cab-zone" data-pos="${pos}" data-act="cabOpen" data-k="${k}" aria-label="${label}"></button><button class="cab-tag" data-tag="${pos}" data-act="cabOpen" data-k="${k}">${label}</button>`
      : lvl >= o.lvl ? `<button class="cab-tag ghost" data-tag="${pos}" data-act="cabOpen" data-k="meubles">+ ${o.name}</button>` : `<span class="cab-tag lock" data-tag="${pos}">${o.name} · niv ${o.lvl}</span>`; };
  const sheet = cabOpen === 'lit' && C.lit ? sleepWin() : cabOpen === 'bureau' && C.bureau ? journalWin() : cabOpen === 'atre' && C.atre ? recipeWin() : cabOpen === 'meubles' ? meubles : '';
  return `<div class="cab3d"><canvas id="cab3d"></canvas><canvas class="cab-rain" hidden></canvas>
    <div class="cab-hd"><div class="ttl big">Ta cabane</div><div class="small">${C.lit || C.bureau ? 'Touche un meuble' : 'Monte de niveau pour la meubler'}</div></div>
    ${tag('lit', 'bed', 'Sommeil')}${tag('bureau', 'desk', 'Journal')}${tag('atre', 'atre', 'Recettes')}
    <button class="btn sm cab-fab" data-act="cabOpen" data-k="meubles">Meubles${newIt ? ' ★' : ''}</button>
    ${sheet ? `<div class="cab-sheet col"><button class="cab-x" data-act="cabOpen" data-k="" aria-label="Fermer">✕</button>${sheet}</div>` : ''}</div>`;
}
// Dessin de la cabane en plein écran (mis en cache : seule l'heure, la pluie ou les objets le changent)
let cab3dCache = null;
function drawCab3d(snap){
  const box = document.querySelector('.cab3d'), cv = document.getElementById('cab3d'); if (!box || !cv) return;
  const nav = document.getElementById('tabs'); box.style.bottom = Math.max(0, innerHeight - nav.getBoundingClientRect().top) + 'px';
  const top = box.querySelector('.cab-hd').offsetHeight, bw = box.clientWidth, bh = box.clientHeight - top, W = 188, H = Math.max(240, Math.round(W * bh / bw));
  cv.style.top = top + 'px'; cv.style.height = bh + 'px';
  const mood = skyMood(), d = today(), rain = isRainy(d), items = Object.assign(decoItems(), cabItems(snap.perso));
  const key = [W, H, mood, rain, JSON.stringify(items)].join('|');
  if (!cab3dCache || cab3dCache.key !== key){ const c = document.createElement('canvas'); c.width = W; c.height = H; cab3dCache = {key, c, hits: cabinTop(c, mood, {items, rain, t: d})}; }
  cv.width = W; cv.height = H; cv.getContext('2d').drawImage(cab3dCache.c, 0, 0);
  const sx = bw / W, sy = bh / H, h = cab3dCache.hits;
  box.querySelectorAll('.cab-zone').forEach(z => { const r = h[z.dataset.pos]; Object.assign(z.style, {left: r[0] * sx + 'px', top: top + r[1] * sy + 'px', width: (r[2] - r[0]) * sx + 'px', height: (r[3] - r[1]) * sy + 'px'}); });
  box.querySelectorAll('[data-tag]').forEach(t => { const p = h[t.dataset.tag + 'Tag']; t.style.left = p[0] * sx + 'px'; t.style.top = top + p[1] * sy + 'px'; });
  const rc = box.querySelector('.cab-rain'); if (rain && rc){ const w = h.win; rc.hidden = false; Object.assign(rc.style, {left: w[0] * sx + 'px', top: top + w[1] * sy + 'px', width: (w[2] - w[0]) * sx + 'px', height: (w[3] - w[1]) * sy + 'px'});
    rc.width = Math.round(w[2] - w[0]); rc.height = Math.round(w[3] - w[1]); rainAttach(rc, 1.4, 0); }
}
// Pluie sur toute l'appli (en fond, derrière les fenêtres) les jours de pluie
function drawRain(r){
  let cv = document.getElementById('pluie'); const on = isRainy(today()) && r !== 'cabane';
  if (!on){ if (cv) cv.hidden = true; return; }
  if (!cv){ cv = document.createElement('canvas'); cv.id = 'pluie'; document.getElementById('scene').after(cv); }
  cv.hidden = false; const W = Math.round(innerWidth / 3), H = Math.round(innerHeight / 3); if (cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; }
  rainAttach(cv, .5, .1);
}
function viewFiche(snap){
  const st = stageOf(snap.lv.for.lvl);
  const rows = STATS.map(s => {
    const l = snap.lv[s.k];
    if (s.k === 'vit'){ const ka = kcalAvg();
      return `<a href="#${s.page}" class="row stat-link" style="color:inherit;text-decoration:none;padding:6px 0">${ico(s.k)}
      <div class="grow col" style="gap:4px"><div class="row"><span class="grow name" style="font-weight:500">${s.name}</span><span class="ttl" style="color:var(--${s.k})">${tierTxt(snap.tier)}</span></div>
      <div class="row muted small"><span class="grow">${s.sub} · moyenne 30 jours</span><span class="num" style="font-size:17px">${ka ? ka.avg + ' kcal/j' : '— kcal/j'}</span></div></div></a>`; }
    const eloV = s.k === 'str' && S.elo.length ? ` · Elo ${S.elo[S.elo.length-1].v}` : '';
    return `<a href="#${s.page}" class="row stat-link" style="color:inherit;text-decoration:none;padding:6px 0">${ico(s.k)}
      <div class="grow col" style="gap:4px"><div class="row"><span class="grow name" style="font-weight:500">${s.name}</span><span class="num" style="color:var(--${s.k});font-size:19px">${l.xp} XP</span><span class="ttl" style="color:var(--${s.k})">NIV ${l.lvl}</span></div>
      ${bar(l.into/l.cost, s.k)}<div class="row muted small"><span class="grow">${s.sub}${eloV}</span><span class="num" style="font-size:17px">niv. ${l.lvl+1} : ${l.into}/${l.cost}</span></div></div></a>`;
  }).join('');
  return `<div class="pane-head"><div class="win row" style="gap:14px"><div id="hero">${avatarSVG(st, 72)}</div>
     <div class="grow col"><div class="ttl xl">${esc(S.name)}</div>${titleTxt() ? `<div class="ttl" style="color:var(--accent);font-size:8px">« ${esc(titleTxt())} »</div>` : ''}<div class="muted small">Stade ${st+1}/6 · ${STAGES[st]}</div>
     <div class="row wrap"><span class="ttl" style="white-space:nowrap">NIV. ${snap.perso} · ${tierTxt(snap.tier)}</span></div></div></div>
   ${wardrobeWin()}</div>
   <div class="pane-scroll"><div class="pane-inner"><div class="win"><div class="ttl" style="color:var(--accent)">ATTRIBUTS</div>${rows}</div>
   <a class="btn ghost" href="#reglages" style="text-align:center;text-decoration:none">Sauvegarde et réglages</a></div></div>
   <a class="cab-hit" href="#cabane" aria-label="Entrer dans la cabane"></a>`;
}

function viewForce(snap){
  const t = today(), st = stageOf(snap.lv.for.lvl), lvl = snap.lv.for.lvl;
  const nextStage = st < 5 ? `Stade suivant au niveau ${STAGE_LVL[st+1]} de Force` : 'Stade maximal atteint';
  const av = `<div class="win center" style="align-items:center">${avatarSVG(st, 120)}
     <div><div class="ttl">Stade ${st+1}/6 · ${STAGES[st]}</div><div class="muted small">${nextStage}</div></div>
     <div class="stages" style="width:100%">${STAGES.map((n,i) => `<div class="${i===st?'on':i<st?'past':''}">${avatarSVG(i, 34)}<span>${n}</span><span class="muted">N${STAGE_LVL[i]}</span></div>`).join('')}</div></div>`;

  const w = doneToday();
  let sess;
  if (w && !S.cur){
    sess = fold('seance', `SÉANCE DU JOUR · ${esc(sessName(w.type)).toUpperCase()}`, `<div class="win flat">
      <div class="ttl" style="color:var(--vit)">SÉANCE TERMINÉE · +${RULES.seance + bonusXP(w)} XP</div>
      ${Object.entries(w.ex).map(([id,e]) => `<div class="row small"><span class="grow">${esc((exDef(id) || [, '?'])[1])}</span><span class="num">${(exDef(id) || [])[4]==='simple' ? '✓ fait' : ((exDef(id) || [])[4]==='sec'?'':kgTxt(e.kg)+' kg')+' '+e.sets.map(x=>x===1?'■':x===2?'×':'□').join('')}</span></div>`).join('')}
      ${runRow(0, !!(w.run && w.run[0]))}${runRow(1, !!(w.run && w.run[1]))}${protRow(!!w.prot)}
      <button class="btn sm ghost" data-act="undoWorkout">Annuler cette séance</button></div>`);
  } else {
    const c = S.cur || {type: nextType(), date:t, ex:null, run:[false,false]};
    const P = progOf(c.type);
    const exs = P.ex.map(([id,name,n,reps,kind]) => {
      const e = (c.ex && c.ex[id]) || {kg: S.loads[id] ?? null, sets: Array(n).fill(0)};
      const last = lastOf(id);
      let hint = '';
      if (kind === 'simple') hint = '';
      else if (last && kind !== 'sec') hint = `<span class="muted small">Dernière fois : ${kgTxt(last.kg)} kg${allSuccess(last) ? ', tout réussi' : ', pas tout réussi'}</span>`;
      else if (kind !== 'sec' && e.kg == null) hint = `<span class="muted small">Première fois : note la charge utilisée</span>`;
      const unit = kind === 'sec' ? `${reps} s` : `× ${reps}`;
      const kgIn = kind === 'sec' || kind === 'simple' ? '' : `<input class="kg" type="number" inputmode="decimal" step="0.5" min="0" placeholder="${kind==='lest'?'lest':'kg'}" value="${e.kg ?? ''}" data-in="kg" data-id="${id}"><span class="muted">kg</span>`;
      return `<div class="ex has-x"><button class="xdel" data-act="exRemove" data-id="${id}" data-t="${c.type}" aria-label="Retirer">✕</button><div class="row"><span class="grow name">${esc(name)}</span>${kgIn}</div>
        <div class="row">${(() => { const st = e.sets.every(x => x === 1) ? 'ok' : e.sets.some(x => x === 2) ? 'ko' : '';
          if (kind === 'simple') return `<button class="btn grow ${st==='ok'?'pri':''}" data-act="exOk" data-id="${id}">${st==='ok' ? '✓ Fait' : 'Valider'}</button>`;
          return `<button class="btn grow ${st==='ok'?'pri':''}" data-act="exOk" data-id="${id}">${st==='ok' ? '✓ ' : ''}${n} ${unit} ${st==='ok' ? 'validé' : '· valider'}</button>
          <button class="btn sm ${st==='ko'?'danger':'ghost'}" data-act="exKo" data-id="${id}">${st==='ko' ? 'Raté ✓' : 'Raté'}</button>`; })()}</div>
        ${hint}</div>`;
    }).join('');
    const types = SESS.map(([k,n]) => `<button class="btn sm ${k===c.type?'pri':''}" data-act="type" data-t="${k}">${n}</button>`).join('');
    const names = [...knownExercises().values()].map(e => `<option value="${esc(e[1])}">`).join('');
    const addEx = fold('addex', `AJOUTER UN EXERCICE · ${esc(sessName(c.type)).toUpperCase()}`, `<div class="win flat col">
      <input placeholder="Nom de l'exercice" data-in="exname" list="exnames" maxlength="60"><datalist id="exnames">${names}</datalist>
      <div class="row"><input class="mid" type="number" inputmode="numeric" min="1" max="10" value="3" data-in="exsets"><span class="muted">séries</span>
        <input class="mid" type="number" inputmode="numeric" min="1" max="300" value="8" data-in="exreps"><span class="muted">reps</span></div>
      <div class="row"><select class="sel" data-in="exkind"><option value="">Charge en kg</option><option value="lest">Lest (poids du corps + kg)</option><option value="sec">Durée (les « reps » sont des secondes)</option><option value="simple">Simple : juste à valider</option></select></div>
      <button class="btn pri" data-act="exAdd" data-t="${c.type}">Ajouter l'exercice</button>
      <div class="muted small">L'exercice reste dans cette séance pour les prochaines fois. Même nom qu'un exercice déjà fait = son historique et sa dernière charge sont repris.</div></div>`);
    sess = fold('seance', `SÉANCE DU JOUR · ${esc(sessName(c.type)).toUpperCase()}${c.date !== t ? ` (DU ${shortDate(c.date)})` : ''}`, `
     <div class="seg2">${types}</div>
     <div class="win flat">
      <div class="muted small">La charge reprend ta dernière saisie : change-la si tu veux augmenter. « Valider » = toutes les séries réussies. « Raté » = fait, mais pas toutes les reps (ne compte pas pour un record).</div>
      ${runRow(0, !!(c.run && c.run[0]))}
      ${exs || `<div class="muted">Séance vide. Ajoute tes exercices juste en dessous : ils resteront dans « ${esc(sessName(c.type))} ».</div>`}
      ${runRow(1, !!(c.run && c.run[1]))}${protRow(!!c.prot)}
      <button class="btn pri" data-act="finish">Terminer la séance · +${RULES.seance + bonusXP(c)} XP</button>
      ${S.cur ? `<button class="btn sm ghost" data-act="abandon">Effacer la séance en cours</button>` : ''}
     </div>`) + addEx;
  }
  return `${statHead('for', snap)}${av}${sess}
   ${fold('charges', 'MES CHARGES', `<div class="win flat">${chargesTable()}</div>`, false)}
   ${fold('jfor', 'JOURNAL FORCE', `<div class="win flat">${journal('for', snap)}</div>`)}`;
}
function chargesTable(){
  return SESS.map(([t]) => `<div class="ttl" style="font-size:9px;color:var(--accent)">${sessName(t)}</div>` +
    (progOf(t).ex.filter(e => !['sec','simple'].includes(e[4])).length ? '' : '<div class="muted small">Aucun exercice avec charge.</div>') + progOf(t).ex.filter(e => !['sec','simple'].includes(e[4])).map(([id,name]) => `<div class="row" style="padding:4px 0"><span class="grow small">${esc(name)}</span>
      <input class="kg" type="number" inputmode="decimal" step="0.5" min="0" placeholder="kg" value="${S.loads[id] ?? ''}" data-in="load" data-id="${id}"></div>`).join('')).join('') +
    `<div class="muted small">Charge proposée à la prochaine séance. Elle se met à jour toute seule après chaque séance.</div>`;
}

function revRow(n, link=true){
  return `<div class="row wrap">${Array.from({length:RULES.objectifRev}, (_,i) => check(n >= i+1, 'revN', `data-n="${i+1}"`)).join('')}<button class="btn sm" data-act="revPlus">+1 h 30</button>${n>RULES.objectifRev?`<button class="btn sm ghost" data-act="revMinus">−</button>`:''}${link?'<a class="link" href="#savoir">Mes cours ›</a>':''}</div>`;
}
function folderStats(fid){
  // cours maîtrisés / total, sous-dossiers compris
  let tot = 0, done = 0;
  const walk = id => { S.courses.filter(c => (c.folder || null) === id).forEach(c => { tot++; if (c.steps.rev) done++; });
    S.folders.filter(f => f.parent === id).forEach(f => walk(f.id)); };
  walk(fid); return {tot, done};
}
function viewSavoir(snap, arg){
  const t = today();
  const fid = arg && S.folders.some(f => f.id === arg) ? arg : null;
  const STEPS = [['lu','LU'],['fiche','APPRIS'],['quiz','QUIZ'],['rev','MAÎTRISÉ']];
  // fil d'Ariane
  const path = []; for (let f = S.folders.find(x => x.id === fid); f; f = S.folders.find(x => x.id === f.parent)) path.unshift(f);
  const crumbs = `<div class="row wrap" style="gap:4px"><a class="link" href="#savoir">Tous les cours</a>${path.map(f => ` <span class="muted">›</span> <a class="link" href="#savoir/${f.id}">${esc(f.name)}</a>`).join('')}</div>`;
  const folders = S.folders.filter(f => f.parent === fid).sort((a,b) => a.name.localeCompare(b.name, 'fr')).map(f => { const st = folderStats(f.id);
    return `<div class="ex has-x"><button class="xdel" data-act="delFolder" data-id="${f.id}" aria-label="Supprimer">✕</button><div class="row"><a href="#savoir/${f.id}" class="row grow" style="color:inherit;text-decoration:none"><span class="ttl" style="color:var(--sav)">▣</span><span class="grow name">${esc(f.name)}</span><span class="num muted">${st.done}/${st.tot}</span><span class="ttl">›</span></a></div></div>`; }).join('');
  const courses = S.courses.filter(c => (c.folder || null) === fid).map(c => {
    const steps = STEPS.map(([k,l]) => `<button class="step ${c.steps[k]?'on':''}" data-act="step" data-id="${c.id}" data-k="${k}">${l}</button>`).join('');
    const n = Object.values(c.steps).filter(Boolean).length;
    return `<div class="ex has-x"><button class="xdel" data-act="delCourse" data-id="${c.id}" aria-label="Supprimer">✕</button><div class="row" style="align-items:flex-start"><span class="grow name">${esc(c.name)}</span><span class="num muted">${n}/4</span></div>
      <div class="steps">${steps}</div>
      ${editingLink === c.id ? `<div class="col" style="gap:6px"><input type="url" value="${esc(c.url || '')}" placeholder="Lien du fichier (iCloud, Drive…)" data-in="curl-${c.id}">
        <div class="row"><button class="btn sm pri grow" data-act="linkSave" data-id="${c.id}">Enregistrer</button><button class="btn sm ghost" data-act="linkEdit" data-id="">Annuler</button></div></div>`
      : `<div class="row">${c.url ? `<a class="link grow" href="${esc(c.url)}" target="_blank" rel="noopener">Ouvrir le cours ↗</a>` : `<span class="muted small grow">Pas de lien</span>`}<button class="btn sm ghost" data-act="linkEdit" data-id="${c.id}">${c.url ? 'Modifier le lien' : 'Ajouter un lien'}</button></div>`}</div>`;
  }).join('');
  const here = fid ? S.folders.find(f => f.id === fid).name : 'Tous les cours';
  const exams = S.exams.map(x => `<div class="row has-x" style="padding:6px 34px 6px 0"><button class="xdel" data-act="delExam" data-id="${x.id}" aria-label="Supprimer">✕</button><span class="grow name">${esc(x.name)}</span>
     ${x.passed ? `<span class="chip">RÉUSSI ${shortDate(x.passed)}</span><button class="btn sm ghost" data-act="examUndo" data-id="${x.id}">↺</button>`
                : `<button class="btn sm" data-act="examOk" data-id="${x.id}">Réussi · +${RULES.examen}</button>`}</div>`).join('');
  const rv = revOf(t);
  return `${statHead('sav', snap)}
   <div class="win flat"><div class="qt">Révision aujourd'hui · ${rv} × 1 h 30</div><div class="muted small">+${RULES.revBloc} XP par bloc de 1 h 30 · quête : ${RULES.objectifRev} blocs</div>${revRow(rv, false)}</div>
   <div class="sec">Mes cours · ${RULES.etapeCours} XP par étape</div>
   ${crumbs}
   <div class="win flat">${folders + courses || '<div class="muted small">Dossier vide. Ajoute un dossier ou un cours ci-dessous.</div>'}
</div>
   <div class="win flat col"><div class="ttl" style="font-size:9px">NOUVEAU DOSSIER DANS « ${esc(here).toUpperCase()} »</div>
     <div class="row"><input placeholder="Nom du dossier" data-in="fname"><button class="btn sm" data-act="addFolder" data-f="${fid || ''}">Créer</button></div></div>
   <div class="win flat col"><div class="ttl" style="font-size:9px">NOUVEAU COURS DANS « ${esc(here).toUpperCase()} »</div>
     <input placeholder="Nom du cours (ex. Cardio · Insuffisance cardiaque)" data-in="cname">
     <input type="url" placeholder="Lien du fichier (iCloud, Drive…) facultatif" data-in="curl">
     <button class="btn" data-act="addCourse" data-f="${fid || ''}">Ajouter</button></div>
   ${fold('exam', `EXAMENS · +${RULES.examen} XP SI RÉUSSI`, `<div class="win flat">${exams || '<div class="muted small">Aucun examen.</div>'}
     <div class="row"><input placeholder="Nom de l'examen" data-in="ename"><button class="btn sm" data-act="addExam">+</button></div></div>`)}
   ${fold('jsav', 'JOURNAL SAVOIR', `<div class="win flat">${journal('sav', snap)}</div>`)}`;
}

// Journal du bureau : enregistré pendant la frappe, sans redessiner l'écran
// Roue des pages (Sagesse) : chaque ligne fait 26 px, la ligne du milieu est la page choisie
const wheelSel = w => +w.dataset.base + Math.round(w.scrollTop / 26);
document.addEventListener('scroll', e => { const w = e.target; if (!w.classList || !w.classList.contains('wheel')) return;
  const id = w.dataset.wheel, p = wheelSel(w), n = p - +w.dataset.base, lbl = document.querySelector(`[data-lbl="${id}"]`), btn = document.querySelector(`[data-act="pagesw"][data-id="${id}"]`);
  if (lbl) lbl.innerHTML = n > 0 ? `Page ${p} · <b style="color:var(--accent)">+${n} page${n > 1 ? 's' : ''}</b>` : 'Fais défiler la roue vers le haut jusqu\'à ta nouvelle page';
  if (btn){ btn.disabled = !(n > 0); btn.textContent = n > 0 ? `Valider +${n}` : 'Valider'; } }, true);
function saveJournal(el){ S.journal = S.journal || {}; const v = el.value.replace(/\s+$/, ''); if (v) S.journal[today()] = v; else delete S.journal[today()]; save(); }
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.in === 'journal') saveJournal(e.target); });
let editingBook = null, editingLink = null;   // livre / lien de cours en cours de modification   // livre en cours de modification (Sagesse)
function viewSagesse(snap){
  const t = today();
  const cur = S.books.filter(b => !b.done), fin = S.books.filter(b => b.done);
  const readOf = id => S.pages.filter(p => p.book === id).reduce((a,p) => a + p.n, 0);
  const todayLogs = S.pages.filter(p => p.date === t);
  // Modification du titre et du nombre de pages, sur place
  const editRow = b => `<div class="col" style="gap:6px"><input value="${esc(b.title)}" data-in="ebt-${b.id}" maxlength="120" placeholder="Titre">
     <input type="number" inputmode="numeric" min="0" value="${b.total || ''}" placeholder="Nombre de pages (facultatif)" data-in="ebp-${b.id}">
     <div class="row"><button class="btn sm pri grow" data-act="saveBook" data-id="${b.id}">Enregistrer</button><button class="btn sm ghost" data-act="editBook" data-id="">Annuler</button></div></div>`;
  const tools = b => `<button class="xdel" data-act="delBook" data-id="${b.id}" aria-label="Supprimer le livre">✕</button>`;
  const books = cur.map(b => { const r = readOf(b.id); if (editingBook === b.id) return `<div class="ex">${editRow(b)}</div>`;
    const max = b.total && b.total > r ? b.total : r + 500, nums = Array.from({length: max - r + 1}, (_, i) => `<div>${r + i}</div>`).join('');
    return `<div class="ex has-x">${tools(b)}<div class="name bk-title">${esc(b.title)}</div>
     <div class="row small" style="gap:8px"><span class="grow muted">Page ${r}${b.total ? ' / ' + b.total : ''}</span><button class="btn sm ghost" data-act="editBook" data-id="${b.id}">Modifier</button></div>
     ${b.total ? bar(r/b.total, 'sag') : ''}
     <div class="row pg-pick"><div class="wheel-box"><div class="wheel" data-wheel="${b.id}" data-base="${r}">${nums}</div></div>
       <div class="col grow" style="gap:6px"><span class="small pg-lbl" data-lbl="${b.id}">Fais défiler la roue vers le haut jusqu'à ta nouvelle page</span><button class="btn sm pri" data-act="pagesw" data-id="${b.id}" disabled>Valider</button></div></div>
     <div class="row"><span class="grow"></span><button class="btn sm pri" data-act="finishBook" data-id="${b.id}">Fini · +${RULES.livre}</button></div></div>`; }).join('');
  return `${statHead('sag', snap)}
   ${fold('encours', `EN COURS · ${RULES.page} XP PAR PAGE`, `   <div class="win flat">${books || '<div class="muted small">Aucun livre en cours.</div>'}</div>
   ${todayLogs.length ? `<div class="win flat"><div class="ttl" style="font-size:9px">AUJOURD'HUI</div>${todayLogs.map(p => `<div class="row small has-x" style="padding:6px 34px 6px 0"><span class="grow">${p.n} pages · ${esc((S.books.find(b=>b.id===p.book)||{}).title||'')}</span><button class="xdel" data-act="delPages" data-id="${p.id}" aria-label="Supprimer">✕</button></div>`).join('')}</div>` : ''}`)}
   <div class="win flat col"><div class="ttl" style="font-size:9px">AJOUTER UN LIVRE</div>
     <input placeholder="Titre" data-in="btitle"><input type="number" inputmode="numeric" placeholder="Nombre de pages (facultatif)" data-in="btotal">
     <button class="btn" data-act="addBook">Ajouter</button></div>
   ${S.books.length ? fold('livres', `MES LIVRES · ${S.books.length} · ${fin.length} FINI${fin.length > 1 ? 'S' : ''}`, `<div class="win flat">${cur.map(b => { const r = readOf(b.id);
      return `<div class="book-row"><div class="row"><span class="bk-mk">○</span><span class="grow name">${esc(b.title)}</span></div><div class="muted small bk-sub">En cours · ${r}${b.total ? ' / ' + b.total : ''} pages</div></div>`; }).join('')}
    ${fin.slice().sort((a, b) => (b.done || '').localeCompare(a.done || '')).map(b => editingBook === b.id ? `<div class="ex">${editRow(b)}</div>` : `<div class="book-row has-x">${tools(b)}<div class="row" style="padding-right:30px"><span class="bk-mk ok">✓</span><span class="grow name">${esc(b.title)}</span></div>
      <div class="row bk-sub"><span class="grow muted small">Fini le ${shortDate(b.done)}</span><button class="btn sm ghost" data-act="editBook" data-id="${b.id}">Modifier</button><button class="btn sm ghost" data-act="unfinishBook" data-id="${b.id}">Rouvrir</button></div></div>`).join('')}</div>`) : ''}
   ${fold('jsag', 'JOURNAL SAGESSE', `<div class="win flat">${journal('sag', snap)}</div>`)}`;
}

function viewStrategie(snap){
  const t = today(), puzT = S.puzzles.filter(p => p.date === t).length;
  const elo = S.elo.length ? S.elo[S.elo.length-1].v : null;
  const hist = S.elo.slice(-8).reverse();
  return `${statHead('str', snap)}
   <div class="win center" style="align-items:center"><div class="muted small">Elo rapide</div><div class="num big" style="font-size:44px;color:var(--str)">${elo ?? '—'}</div>
     <div class="row"><input class="mid" type="number" inputmode="numeric" placeholder="nouvel Elo" data-in="elo"><button class="btn sm" data-act="elo">Mettre à jour</button></div></div>
   <div class="win flat row"><div class="grow"><div class="qt">Puzzles aujourd'hui</div><div class="muted small">${puzT*10} puzzles · +${RULES.puzzles} XP par série de 10</div></div>
     <button class="btn sm pri" data-act="puz">+10</button>${puzT ? `<button class="btn sm ghost" data-act="unpuz">−</button>` : ''}</div>
   ${hist.length ? fold('elo', 'HISTORIQUE ELO', `<div class="win flat log">${hist.map(e => `<div><span class="d">${shortDate(e.date)}</span><span class="grow num">${e.v}</span></div>`).join('')}</div>`) : ''}
   ${fold('jstr', 'JOURNAL STRATÉGIE', `<div class="win flat">${journal('str', snap)}</div>`)}`;
}

const kgFmt = v => String(Math.round(v*10)/10).replace('.', ',');
function poidsInfo(){   // dernier poids saisi et évolution sur 30 jours
  const P = S.poids || {}, ds = Object.keys(P).filter(d => P[d] > 0).sort();
  if (!ds.length) return null;
  const last = ds[ds.length-1], since = addDays(today(), -29), in30 = ds.filter(d => d >= since);
  const diff = in30.length > 1 ? P[in30[in30.length-1]] - P[in30[0]] : null;
  return {kg: P[last], date: last, diff, from: in30[0]};
}
function viewVitalite(snap){
  const t = today(), kc = S.kcal[t] || '', tr = snap.tier, ka = kcalAvg();
  const days = Array.from({length:7}, (_,i) => addDays(t, -i));
  return `<a class="back" href="#fiche">‹ Fiche</a>
   <div class="row">${ico('vit')}<div class="grow"><div class="ttl big">Ravitaillement</div>
     <div class="ttl" style="font-size:16px;color:var(--vit);margin-top:6px">${tierTxt(tr)}</div>
     <div class="muted small">${tr ? `Moyenne ${tr.avg.toFixed(2).replace('.', ',')} sur ${tr.n} jour${tr.n>1?'s':''} noté${tr.n>1?'s':''} (30 derniers jours)` : 'Note ta première journée pour obtenir un rang'}</div>
     <div class="num" style="font-size:19px">${ka ? `${ka.avg} kcal/jour en moyenne (${ka.n} j saisis)` : 'Pas encore de calories saisies'}</div></div></div><!--/tete-->
   <div class="win"><div class="qt">Qualité du jour</div>${gradeRow(t)}
     <div class="qt" style="margin-top:8px">Total du jour</div>
     <div class="row"><input class="mid" type="number" inputmode="numeric" min="0" step="50" placeholder="kcal" value="${kc}" data-in="kcal"><span class="muted">kcal</span></div>
     <div class="muted small">S ${emo('S')} excellent · A ${emo('A')} bon · B ${emo('B')} moyen · C ${emo('C')} mauvais. Ton rang change l'allure de ton personnage.</div></div>
   ${(() => { const pi = poidsInfo(), pt = (S.poids || {})[t];
     const ev = pi && pi.diff != null ? `${pi.diff > 0 ? '+' : pi.diff < 0 ? '−' : '±'}${kgFmt(Math.abs(pi.diff))} kg depuis le ${shortDate(pi.from)}` : '';
     return `<div class="win"><div class="qt">Poids du jour</div>
     <div class="row"><input class="mid" type="number" inputmode="decimal" step="0.1" min="0" placeholder="kg" value="${pt ?? ''}" data-in="poids"><span class="muted">kg</span></div>
     <div class="muted small">${pi ? `Dernier : ${kgFmt(pi.kg)} kg (${pi.date === t ? "aujourd'hui" : shortDate(pi.date)})${ev ? ' · ' + ev : ''}` : 'Pas encore de poids saisi. Pour le suivi seulement, sans XP.'}</div></div>`; })()}
   ${fold('7j', '7 DERNIERS JOURS', `<div class="win flat log">${days.map(d => { const v = S.kcal[d], g = (S.grade || {})[d]; return `<div><span class="d">${shortDate(d)}</span><span class="grow">${v ? v+' kcal' : '<span class="muted">—</span>'}</span><span class="muted">${(S.poids || {})[d] ? kgFmt(S.poids[d]) + ' kg' : ''}</span><span class="xp">${g ? g+' '+emo(g) : ''}</span></div>`; }).join('')}</div>`)}
   <div class="muted small">Oublié de noter hier ? Ouvre « Sauvegarde et réglages » : la saisie d'hier y est possible.</div>`;
}

function viewReglages(){
  const y = addDays(today(), -1);
  return `<a class="back" href="#fiche">‹ Fiche</a><div class="ttl big">Sauvegarde et réglages</div>
   <div class="win flat row"><div class="grow"><div class="qt">Sons</div><div class="muted small">Coupés aussi quand l'iPhone est en silencieux.</div></div>
     <button class="btn sm ${S.sound === false ? '' : 'pri'}" data-act="sound">${S.sound === false ? 'Coupés' : 'Activés'}</button></div>
   <div class="win flat col"><div class="qt">Sauvegarde</div>
     <div class="muted small">Tes données sont uniquement sur cet appareil. Exporte une sauvegarde de temps en temps (par exemple chaque dimanche) et range-la dans iCloud Drive. Elle sert aussi à passer du PC à l'iPhone.</div>
     <button class="btn" data-act="export">Exporter une sauvegarde</button>
     <label class="btn ghost center">Importer une sauvegarde<input type="file" accept=".json,application/json,text/plain" data-in="import" hidden></label></div>
   <div class="win flat col"><div class="qt">Rattraper hier (${shortDate(y)})</div>
     ${gradeRow(y)}<div class="row"><input class="mid" type="number" inputmode="numeric" placeholder="kcal" value="${S.kcal[y] || ''}" data-in="kcalY"><span class="muted">kcal</span></div>
     <div class="row wrap"><button class="btn sm" data-act="puzY">+10 puzzles hier</button></div></div>
   <div class="win flat col"><div class="qt">Nom du personnage</div><input value="${esc(S.name)}" data-in="name"></div>
   <div class="win flat col"><div class="qt">Règles actuelles</div><div class="muted small">
     Niveau n d'une stat : 100 × n XP. Niveau perso : somme des niveaux Force, Savoir, Sagesse, Stratégie ÷ 4.<br>
     Force : ${RULES.seance} XP/séance (+${RULES.course} par course avant, +${RULES.course} par course après, +${RULES.proteine} avec la boisson protéinée) (charges gérées par toi, préremplies avec la dernière saisie), +${RULES.semaine4} à la 4e séance de la semaine, +${RULES.record} par record (charge plus lourde avec toutes les séries réussies).<br>
     Savoir : ${RULES.revBloc} XP par bloc de 1 h 30 de révision (quête : ${RULES.objectifRev} blocs), ${RULES.etapeCours} XP par étape de cours (lu, appris, quiz, maîtrisé), +${RULES.examen} par examen. Sagesse : ${RULES.page} XP/page, +${RULES.livre} par livre.<br>
     Stratégie : ${RULES.puzzles} XP par série de 10 puzzles. Ravitaillement : pas d'XP ; rang = moyenne de tes notes C/B/A/S sur 30 jours (jours sans note ignorés), lettre la plus proche. Il change l'allure du personnage.<br>
     Quête du lendemain réussie : +${RULES.queteDemain} XP. Quêtes principales et secondaires : l'XP et l'attribut que tu choisis (1 à 100 XP). Récompenses : un objet de garde-robe par niveau perso, du 1 au 10.<br>
     Aucune pénalité. Après ${RULES.absenceRetour} jours sans rien, l'XP du jour de reprise compte double.</div></div>
   <div class="win flat col"><div class="qt">Crédits de la carte</div><div class="muted small">Données © les contributeurs d'OpenStreetMap (licence ODbL), tuiles OpenFreeMap, affichage MapLibre. Sons : Kenney (CC0).</div></div>
   <button class="btn danger" data-act="reset">Tout effacer</button>
   <div class="muted small center">Life RPG · prototype v2.17</div>`;
}

/* ================= v2.2 : la Map, les missions, les breloques, l'or et le marché ================= */
// Palette commune des petits dessins (8×8) : X contour, . transparent
const PAL = {X:'#1a1222', g:'#f2c94c', G:'#b8862e', y:'#ffe08a', s:'#d8dde6', S:'#8a93a3', r:'#c8323a', R:'#7a1a22', b:'#9a6234', B:'#5a3418',
  w:'#f3ecd8', p:'#f0a8c8', c:'#5fc8e0', C:'#2a7a9a', o:'#e08a2a', O:'#a85a1a', n:'#5fa04e', N:'#2f6b3a', k:'#8a8a8a', K:'#4a4a4a', v:'#a87ae0', V:'#5a3a8a',
  l:'#e0a860', L:'#a8642a', m:'#d0705a', M:'#8a3a2a', f:'#a8c0d0', F:'#5a7a8a', e:'#ffb020', h:'#ffd870', u:'#c8823a', t:'#6a3a1a', z:'#fff4d8', a:'#9ad050', j:'#e85a62'};
// v2.17 : icônes de plats (8 × 8, palette PAL), rangées par famille
const bowl = (L, G, H = L) => ['..w..w..', '...w..w.', 'XXXXXXXX', `X${L}${G}${L}${L}${H}${L}X`, `X${L}${L}${H}${G}${L}${L}X`, '.XwwwwX.', '..XwwX..', '........'];
const plate = (a, b, c) => ['........', '........', a, b, c, 'XssssssX', '.XSSSSX.', '........'];
const PLATS = [
  // Soupes et ragoûts
  {k:'soupe', n:'Soupe', f:'Soupes', g:bowl('o', 'n')},
  {k:'veloute', n:'Velouté', f:'Soupes', g:bowl('g', 'z')},
  {k:'potiron', n:'Soupe de courge', f:'Soupes', g:bowl('o', 'O', 'y')},
  {k:'tomate', n:'Soupe de tomate', f:'Soupes', g:bowl('r', 'z')},
  {k:'pois', n:'Soupe de pois', f:'Soupes', g:bowl('n', 'N', 'a')},
  {k:'ragout', n:'Ragoût', f:'Soupes', g:bowl('u', 'm', 'o')},
  {k:'curry', n:'Curry', f:'Soupes', g:bowl('e', 'm', 'g')},
  {k:'chili', n:'Chili', f:'Soupes', g:bowl('R', 'r', 'b')},
  {k:'ramen', n:'Bouillon de nouilles', f:'Soupes', g:['..K..K..', '..K..K..', 'XXXXXXXX', 'XuyyuezX', 'XyyuyyuX', '.XrrrrX.', '..XrrX..', '........']},
  {k:'marmite', n:'Pot-au-feu', f:'Soupes', g:['..y..y..', '.KKKKKK.', 'KKuoumKK', 'KuouuouK', 'KKKKKKKK', '.KKKKKK.', '.oyrOyo.', '..rOOr..']},
  // Pains et pâtes
  {k:'pain', n:'Pain', f:'Pains', g:['........', '..XXXX..', '.XlLlLX.', 'XlllllLX', 'XllllllX', 'XLLLLLLX', '.XXXXXX.', '........']},
  {k:'baguette', n:'Baguette', f:'Pains', g:['......XX', '.....XlX', '....XlLX', '...XlLX.', '..XlLX..', '.XlLX...', 'XlLX....', 'XXX.....']},
  {k:'brioche', n:'Brioche', f:'Pains', g:['...XX...', '..XlLX..', '.XXLLXX.', 'XlLXXlLX', 'XLLLLLLX', 'XlLLLLlX', '.XXXXXX.', '........']},
  {k:'croissant', n:'Croissant', f:'Pains', g:['........', '..XXXX..', '.XlLlLX.', 'XlLlLlLX', 'XLX..XLX', 'XX....XX', '........', '........']},
  {k:'crepe', n:'Crêpe', f:'Pains', g:['........', '........', '.XXXXXX.', 'XllellLX', 'XlelLleX', '.XXXXXX.', 'XssssssX', '.XSSSSX.']},
  {k:'gaufre', n:'Gaufre', f:'Pains', g:['........', 'XXXXXXXX', 'XlLlLlLX', 'XLlLlLlX', 'XlLlLlLX', 'XLlLlLlX', 'XXXXXXXX', '........']},
  {k:'pates', n:'Pâtes', f:'Pains', g:plate('..yrry..', '.yyryyy.', 'yyyyyryy')},
  {k:'spaghetti', n:'Spaghettis', f:'Pains', g:plate('...rr...', '.yrrryy.', 'yyyyyyyy')},
  {k:'lasagne', n:'Lasagnes', f:'Pains', g:['........', 'XXXXXXXX', 'XyyyyyyX', 'XrrmrrrX', 'XyyyyyyX', 'XrmrrrmX', 'XOOOOOOX', 'XXXXXXXX']},
  {k:'raviolis', n:'Raviolis', f:'Pains', g:plate('.yy..yy.', 'yryyyyry', '.yyryy..')},
  {k:'pizza', n:'Pizza', f:'Pains', g:['..XXXX..', '.XLLLLX.', 'XLrhrhLX', 'XLhrmrLX', 'XLrhnhLX', 'XLhrhrLX', '.XLLLLX.', '..XXXX..']},
  {k:'tarteS', n:'Tarte salée', f:'Pains', g:['........', '.XXXXXX.', 'XLhhhhLX', 'XhnhehhX', 'XhhmhnhX', 'XLhhhhLX', '.XLLLLX.', '..XXXX..']},
  {k:'sandwich', n:'Sandwich', f:'Pains', g:['........', '.XXXXXX.', 'XlllllLX', 'XnnnnnnX', 'XmmhmmmX', 'XrrrrrrX', 'XLLLLLLX', '.XXXXXX.']},
  {k:'burger', n:'Burger', f:'Pains', g:['..XXXX..', '.XlwlwX.', 'XlllllLX', 'XnnnnnnX', 'XhhhhhhX', 'XMMMMMMX', 'XLLLLLLX', '.XXXXXX.']},
  {k:'galette', n:'Galette roulée', f:'Pains', g:['........', '.XXXXX..', 'XlllllX.', 'XnrmnrlX', 'XmnhmnlX', 'XlllllLX', '.XXXXXX.', '........']},
  // Viandes
  {k:'poulet', n:'Poulet rôti', f:'Viandes', g:['........', '.XXXX...', 'XoOooXX.', 'XooOooOX', 'XOooOoXw', '.XOOOX.w', 'XssssssX', '.XSSSSX.']},
  {k:'cuisse', n:'Cuisse', f:'Viandes', g:['......Xw', '.....Xww', '..XXXXX.', '.XmmmX..', 'XmMmmMX.', 'XmmMmX..', '.XXXX...', '........']},
  {k:'steak', n:'Steak', f:'Viandes', g:plate('.XXXXX..', 'XMmMMmX.', 'XMMmMMXn')},
  {k:'cotelette', n:'Côtelette', f:'Viandes', g:plate('.XXXX.w.', 'XmmmmXw.', 'XmMmmmX.')},
  {k:'brochette', n:'Brochette', f:'Viandes', g:['X.......', '.X......', '..mm....', '..mmrr..', '....nnmm', '......mm', '.......X', '........']},
  {k:'saucisse', n:'Saucisses', f:'Viandes', g:plate('.XXXXXX.', 'XMmmmmMX', '.XXXXXX.')},
  {k:'jambon', n:'Jambon', f:'Viandes', g:['........', '..XXXX..', '.XpppjX.', 'XpjpppjX', 'XppjppwX', '.XpppX.w', '..XXX..w', '........']},
  {k:'boulettes', n:'Boulettes', f:'Viandes', g:plate('..MM.MM.', '.MmMMmMr', 'rrMmMrrr')},
  {k:'gibier', n:'Gibier rôti', f:'Viandes', g:['.....X..', '....XwX.', '.XXXXwX.', 'XMmMmMX.', 'XmMmMmMX', '.XMMMMX.', 'XssssssX', '.XSSSSX.']},
  // Poissons
  {k:'poisson', n:'Poisson grillé', f:'Poissons', g:plate('.XXXXX.X', 'XfFfFfXX', '.XXXXX.X')},
  {k:'saumon', n:'Saumon', f:'Poissons', g:plate('.XXXXXX.', 'XoOoOoOX', 'XzzzzzzX')},
  {k:'sushi', n:'Sushis', f:'Poissons', g:['........', '........', '.XX..XX.', 'XowXXowX', 'XwwXXwwX', 'XKKXXKKX', '.XX..XX.', '........']},
  {k:'crevettes', n:'Crevettes', f:'Poissons', g:['........', '..XXXX..', '.XoyoyX.', 'XoX..XoX', 'Xo....X.', 'XoX.....', '.XX.....', '........']},
  {k:'moules', n:'Moules', f:'Poissons', g:bowl('K', 'o', 'V')},
  {k:'friture', n:'Poisson pané', f:'Poissons', g:plate('.XXXXX..', 'XLlLlLX.', '.XXXXXyy')},
  // Légumes et salades
  {k:'salade', n:'Salade', f:'Légumes', g:bowl('n', 'r', 'a')},
  {k:'legumes', n:'Légumes rôtis', f:'Légumes', g:plate('.o..r.n.', 'ooNrrnnO', 'OnnooNrr')},
  {k:'patates', n:'Pommes de terre', f:'Légumes', g:plate('..ll.ll.', '.lLlllLl', 'lLllLllL')},
  {k:'frites', n:'Frites', f:'Légumes', g:['.y.y.y..', '.yyyyy..', 'XyyyyyyX', 'XrrrrrrX', 'XrwrrwrX', 'XrrrrrrX', '.XrrrrX.', '..XXXX..']},
  {k:'gratin', n:'Gratin', f:'Légumes', g:['........', 'XXXXXXXX', 'XLhLhhLX', 'XhLhLhhX', 'XhhLhLhX', 'XOOOOOOX', '.XXXXXX.', '........']},
  {k:'riz', n:'Riz', f:'Légumes', g:bowl('w', 's', 'z')},
  {k:'risotto', n:'Risotto', f:'Légumes', g:bowl('z', 'n', 'h')},
  {k:'paella', n:'Riz épicé', f:'Légumes', g:['........', 'K......K', 'KXXXXXXK', 'XeroeyeX', 'XyeoreeX', 'XeeyeoeX', '.XXXXXX.', '........']},
  {k:'champignons', n:'Champignons', f:'Légumes', g:['........', '..XXXX..', '.XbBbBX.', 'XbBbbBbX', 'XXXwwXXX', '...ww...', '...ww...', '........']},
  {k:'epis', n:'Épi de maïs', f:'Légumes', g:['.n.....', '.nXXX...', '..XgyX..', '..XygX..', '..XgyX..', '..XygXn.', '...XXnn.', '.....n..'].map(r => r.padEnd(8, '.'))},
  {k:'oeufs', n:'Œufs au plat', f:'Légumes', g:plate('.ww..ww.', 'wweewwee', '.ww..ww.')},
  {k:'omelette', n:'Omelette', f:'Légumes', g:plate('.XXXXXX.', 'XyyynyyX', '.XyyyyX.')},
  {k:'fromage', n:'Fromage', f:'Légumes', g:['........', '......X.', '....XXhX', '..XXhhhX', 'XXhhghhX', 'XhghhhgX', 'XhhhhhhX', 'XXXXXXXX']},
  {k:'raclette', n:'Fromage fondu', f:'Légumes', g:['........', 'XXXXXXX.', 'XhhhhhhX', 'XhyhhyhX', '.XhX.Xh.', '..y...y.', 'lllXlllX', '.LL..LL.']},
  {k:'fondue', n:'Fondue', f:'Légumes', g:['..X..X..', '...XX...', '.XXXXXX.', 'XhhyhhhX', 'XrRRRRrX', '.XRRRRX.', '..XKKX..', '.y.yy.y.']},
  // Desserts
  {k:'tarte', n:'Tarte aux fruits', f:'Desserts', g:['........', '.XXXXXX.', 'XLjjvjLX', 'XjvjjvjX', 'XjjvjjjX', 'XLjjjjLX', '.XLLLLX.', '..XXXX..']},
  {k:'gateau', n:'Gâteau', f:'Desserts', g:['...r....', '..XwX...', '.XzzzzX.', 'XttttttX', 'XzzzzzzX', 'XttttttX', 'XssssssX', '.XSSSSX.']},
  {k:'chocolat', n:'Gâteau au chocolat', f:'Desserts', g:['........', '..XXXX..', '.XttttX.', 'XtttttBX', 'XBBBBBBX', 'XttttttX', 'XssssssX', '.XSSSSX.']},
  {k:'biscuits', n:'Biscuits', f:'Desserts', g:['........', '.XXX....', 'XlBlX...', 'XlllXXX.', '.XXXlBlX', '...XlllX', '....XXX.', '........']},
  {k:'cremeB', n:'Crème', f:'Desserts', g:['........', '..XXXX..', '.XgGgGX.', 'XyyyyyyX', 'XyyyyyyX', '.XyyyyX.', '..XXXX..', '........']},
  {k:'glace', n:'Glace', f:'Desserts', g:['..XXX...', '.XjjjX..', 'XjpjjjX.', 'XzzzzzX.', '.XlLlX..', '.XLlLX..', '..XlX...', '...X....']},
  {k:'pomme', n:'Pomme au four', f:'Desserts', g:['....N...', '...N....', '.XXXXXX.', 'XrjrrrrX', 'XrrrjrrX', 'XRrrrrRX', '.XXXXXX.', '........']},
  {k:'fruits', n:'Salade de fruits', f:'Desserts', g:bowl('o', 'j', 'n')},
  {k:'beignets', n:'Beignets', f:'Desserts', g:['........', '.XXXXXX.', 'XlplplpX', 'XllXXllX', 'XllXXllX', 'XLlllLLX', '.XXXXXX.', '........']},
  {k:'miel', n:'Pot de miel', f:'Desserts', g:['..XXXX..', '.XbbbbX.', '.XXXXXX.', 'XgggggGX', 'XgyggggX', 'XgggggGX', 'XGGGGGGX', '.XXXXXX.']},
  // Boissons
  {k:'the', n:'Infusion', f:'Boissons', g:['..w.w...', '...w....', 'XXXXXX..', 'XnnnnXX.', 'XwwwwX.X', 'XwwwwXX.', '.XXXX...', '........']},
  {k:'chocoChaud', n:'Chocolat chaud', f:'Boissons', g:['..w.w...', '...w....', 'XXXXXX..', 'XttttXX.', 'XrrrrX.X', 'XrrrrXX.', '.XXXX...', '........']},
  {k:'jus', n:'Jus de fruits', f:'Boissons', g:['....X...', '...X....', '.XXXXX..', '.XoooX..', '.XoyoX..', '.XoooX..', '.XoooX..', '.XXXXX..']},
  {k:'smoothie', n:'Smoothie', f:'Boissons', g:['....X...', '...X....', '.XXXXX..', '.XjjjX..', '.XjpjX..', '.XjjjX..', '.XjjjX..', '.XXXXX..']},
  {k:'cidre', n:'Cidre', f:'Boissons', g:['........', '.XXXX...', 'XzzzzX..', 'XggggXX.', 'XgyggX.X', 'XggggXX.', 'XggggX..', '.XXXX...']},
  {k:'lait', n:'Lait', f:'Boissons', g:['...XX...', '..XwwX..', '.XwwwwX.', '.XwwwwX.', '.XssssX.', '.XwwwwX.', '.XwwwwX.', '.XXXXXX.']},
];
const PK = Object.fromEntries(PLATS.map(p => [p.k, p]));

const pix = (g, k = 3, dark = false) => { let r = '';
  for (const [x, y, c, ch] of refine(g, PAL)) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${dark ? (ch === 'X' ? '#120c18' : '#3a2e44') : c}"/>`;
  return `<svg viewBox="0 0 ${g[0].length * 2} ${g.length * 2}" style="width:${Math.round(g[0].length*k)}px;height:${Math.round(g.length*k)}px;shape-rendering:crispEdges;vertical-align:middle;flex:none" aria-hidden="true">${r}</svg>`; };
// Rareté : chance de base sur 100 breloques (mission niveau 1) et couleur
const RARE = [{n:'Commune', c:'#b8b0a0', w:70}, {n:'Peu commune', c:'#7cc060', w:22}, {n:'Rare', c:'#5fc8e0', w:7}, {n:'Épique', c:'#b98af0', w:0.9}, {n:'Légendaire', c:'#ffd23f', w:0.1}];
const TRINKETS = [
  {k:'anneau', name:'Anneau de fer', r:0, v:8, g:['........','..XXXX..','.XsSSsX.','XsX..XSX','XSX..XsX','.XsSSsX.','..XXXX..','........']},
  {k:'perle', name:'Perle de verre', r:0, v:6, g:['........','..XXXX..','.XcccCX.','XcwccCCX','XcccccCX','XCcccCCX','.XCCCCX.','..XXXX..']},
  {k:'plume', name:'Plume de geai', r:0, v:5, g:['......XX','.....XcX','....XcCX','...XcCX.','..XcCX..','.XcCX...','.XwX....','w.......']},
  {k:'de', name:'Dé en os', r:0, v:7, g:['XXXXXXX.','XwwwwwX.','XwXwwwX.','XwwXwwX.','XwwwXwX.','XwwwwwX.','XXXXXXX.','........']},
  {k:'piece', name:'Pièce ancienne', r:0, v:12, g:['..XXXX..','.XggggX.','XgyGGggX','XgGggGgX','XgGggGgX','XggGGggX','.XGgggX.','..XXXX..']},
  {k:'bagueA', name:'Bague d\'argent', r:1, v:25, g:['...XX...','..XccX..','.XsCCsX.','XsX..XSX','XsX..XSX','XsX..XSX','.XsSSSX.','..XXXX..']},
  {k:'broche', name:'Broche fleurie', r:1, v:22, g:['...XX...','..XppX..','.XXppXX.','XppyyppX','XppyyppX','.XXppXX.','..XppX..','...XX...']},
  {k:'medaillon', name:'Médaillon', r:1, v:30, g:['.k....k.','..k..k..','...XX...','..XggX..','.XgyggX.','.XggrgX.','.XGggGX.','..XXXX..']},
  {k:'coquillages', name:'Collier de coquillages', r:1, v:20, g:['k......k','.w....w.','.k....k.','..p..p..','..k..k..','...ww...','..XppX..','...XX...']},
  {k:'flute', name:'Flûte en bois', r:1, v:28, g:['......XX','.....XbX','....XBX.','...XbX..','..XBX...','.XbX....','XbX.....','XX......']},
  {k:'ambre', name:'Collier d\'ambre', r:2, v:70, g:['g......g','.g....g.','..g..g..','...gg...','..XooX..','.XoyoOX.','.XooOOX.','..XXXX..']},
  {k:'rubis', name:'Bague à rubis', r:2, v:90, g:['...XX...','..XrrX..','.XgRRgX.','XgX..XGX','XgX..XGX','XgX..XGX','.XgGGGX.','..XXXX..']},
  {k:'calice', name:'Calice doré', r:2, v:110, g:['XXXXXXXX','XgygggGX','XggrggGX','.XgggGX.','..XgGX..','...XX...','..XggX..','.XXXXXX.']},
  {k:'dague', name:'Dague ornée', r:2, v:85, g:['......XX','.....XsX','....XsSX','...XsSX.','.XXsSX..','.XgXX...','XrXgX...','XXX.....']},
  {k:'couronne', name:'Couronne ébréchée', r:3, v:300, g:['........','X..X...X','XX.XX.XX','XgXgyXgX','XgggggGX','XgrgcgGX','XGGGGGGX','XXXXXXXX']},
  {k:'oeuf', name:'Œuf de dragon', r:3, v:350, g:['...XX...','..XvvX..','.XvVvvX.','.XvvvVX.','XvVvvvvX','XvvvVvVX','.XVvvVX.','..XXXX..']},
  {k:'coffre', name:'Coffre au trésor caché', r:4, v:1000, g:['.XXXXXX.','XbbbbbbX','XBBBBBBX','XXXgyXXX','XbbgGbbX','XbbbbbbX','XBBBBBBX','XXXXXXXX']},
];
const TK = Object.fromEntries(TRINKETS.map(t => [t.k, t]));
const COIN = TK.piece.g;
const orTxt = n => `<span class="or">${pix(COIN, 2)} ${n}</span>`;
// Anciennes missions du jour (avant v2.13) : gardées pour les noms dans l'historique
const MIS = [
  {k:'grotte', name:'Grotte des chauves-souris'}, {k:'herbes', name:'Cueillette au bois clair'}, {k:'peche', name:'Pêche au lac'},
  {k:'ruines', name:'Ruines oubliées'}, {k:'col', name:'Col de la montagne'}, {k:'loup', name:'Traque du loup gris'},
];
const MK = Object.fromEntries(MIS.map(m => [m.k, m]));
/* v2.13 : missions de la vraie vie. Le lundi, 3 missions de la semaine ; le 1er du mois, 3 missions du mois.
   On en choisit une, on la fait pour de vrai, on la valide : or + breloques tout de suite. Pas faite : elle expire, sans pénalité.
   Chaque ligne : décor | ambiance forcée (vide = l'heure réelle) | palier de récompense 1 à 3 | nom */
const MIS_W = `ville||1|Marcher 1 h dans un quartier inconnu
interieur||1|Cuisiner un plat jamais fait
interieur||1|Appeler un proche perdu de vue
nuit|nuit|2|Soirée sans écran après 21 h
arene||2|Essayer un sport nouveau
interieur||2|Désencombrer une pièce
herbes||1|Lire 1 h dans un café ou un parc
ville||1|Rendre un service non demandé
col|aube|2|Regarder un lever de soleil
route||2|Courir 5 km
interieur||2|Préparer tes repas pour 3 jours
ecrit||1|Écrire une lettre ou une carte à la main
arene||3|Aller à la salle 3 fois
herbes||1|Pique-niquer
interieur||2|Prendre un bain froid ou une douche froide de 2 min
ecrit||1|Visiter une bibliothèque
ecrit||1|Apprendre 10 mots d'une langue
interieur||2|Cuisiner pour quelqu'un
route||2|Faire une sortie vélo d'1 h
herbes||1|Jardiner ou t'occuper d'une plante
col|aube|2|Méditer 10 min chaque jour pendant 3 jours
arene||1|Faire une séance d'étirements de 30 min
taverne||1|Essayer un café jamais testé
marche||2|Passer une journée sans sucre ajouté
ville||1|Prendre une photo d'un beau détail de ta ville
taverne||1|Jouer à un jeu de société avec des gens
nuit|nuit|3|Te coucher avant 23 h 3 soirs d'affilée
interieur||2|Réparer un objet cassé
ville||2|Faire un compliment sincère à 3 personnes
marche||1|Visiter un marché local
peche||2|Nager 30 min
interieur||1|Ranger ton téléphone (photos, apps inutiles)
herbes||1|Faire une sieste sans culpabilité
interieur||1|Écouter un album entier sans rien faire d'autre
ville||2|Monter tous les escaliers de la journée à pied
route||2|Faire 10 000 pas en un jour
ville||1|Faire un don à une association
ecrit||1|Rédiger ton bilan de la semaine
taverne||1|Dîner sans téléphone sur la table
taverne||1|Faire une partie d'échecs en vrai
ecrit||1|Dessiner ou peindre 30 min
interieur||1|Regarder un documentaire et en retenir 3 choses
nuit|nuit|1|Faire une balade nocturne
route||3|Prendre le train ou le bus vers un endroit au hasard
herbes||3|Boire 2 L d'eau 5 jours de suite
nuit|nuit|2|Écrire 3 choses pour lesquelles tu es reconnaissant, 3 soirs
ville||2|Aider un voisin
route||2|Faire le ménage à fond de ta voiture ou de ton vélo
ecrit||1|Apprendre un tour de magie ou un nœud
marche||1|Tester un nouveau fruit ou légume
foret||1|Faire un tour en forêt
col|aube|2|Te lever 1 h plus tôt un jour pour un projet perso
ecrit||2|Envoyer un message de remerciement à un ancien prof ou mentor
arene||1|Faire une séance de yoga
interieur||3|Ranger ta garde-robe et donner ce que tu ne portes plus
interieur||2|Faire une recette d'un autre pays
ville||2|Assister à un événement gratuit en ville
arene||2|Faire 50 pompes en une journée
foret||2|Passer 2 h sans téléphone dehors
ecrit||1|Planifier ta semaine suivante sur papier`;
const MIS_M = `taverne||1|Manger dans un restaurant d'une cuisine inconnue
ville||2|Visiter une ville jamais vue
col||2|Faire une randonnée d'une demi-journée
ruines||1|Visiter un musée ou une exposition
nuit|nuit|1|Aller à un concert ou un spectacle vivant
taverne||2|Inviter des amis à dîner chez toi
ville||3|Faire du bénévolat
herbes||1|Passer une journée complète sans réseaux sociaux
ecrit||2|Lire un livre en entier
ecrit||3|Apprendre une compétence concrète de A à Z
foret|nuit|3|Dormir une nuit en camping ou en refuge
route||3|Faire une course officielle (5 km, 10 km…)
arene||2|Prendre un cours d'essai (danse, boxe, poterie…)
col||3|Monter un sommet ou un col
herbes||2|Organiser une sortie de groupe
route||3|Faire un voyage d'un week-end
taverne||2|Cuisiner un repas complet de 3 plats
ruines||1|Visiter un château, une ruine ou un site historique
peche||2|Faire du kayak, du paddle ou de la voile
nuit|nuit|1|Aller au cinéma seul
interieur||3|Apprendre à jouer un morceau de musique
ecrit||2|Écrire un texte de 1 000 mots (récit, réflexion)
ecrit||2|Faire un bilan financier et fixer un objectif d'épargne
marche||1|Passer 24 h sans dépenser d'argent
peche||2|Te baigner dans un lac ou une rivière (ou une baignade hivernale)
loup||2|Faire un tour en ski, en raquettes ou en luge
ruines||1|Visiter un lieu touristique de ta propre région
arene||1|Assister à un match sportif en direct
route||3|Faire une sortie vélo de 50 km
taverne||2|Rencontrer quelqu'un de nouveau et prendre un café avec lui
ville||2|Faire un bilan de santé (dentiste, médecin)
interieur||2|Construire ou bricoler un objet
foret||2|Passer une journée entière dans la nature
interieur||2|Apprendre une recette de pain ou de pâtisserie
taverne||1|Faire une soirée jeux ou quiz avec des amis
ecrit||1|Aller à une conférence ou un atelier
route||3|Visiter un pays voisin
interieur||2|Offrir un cadeau fait main
ville||2|Faire une journée « oui » (accepter toutes les propositions raisonnables)
ecrit||1|Écrire une lettre à toi-même dans un an`;
const parseMis = (txt, p) => txt.trim().split('\n').map((l, i) => { const [sc, mood, t, name] = l.split('|'); return {k: p + (i + 1), p, sc, mood, t: +t, name}; });
const MISW = parseMis(MIS_W, 'w'), MISM = parseMis(MIS_M, 'm');
const MISK = Object.fromEntries([...MISW, ...MISM].map(m => [m.k, m]));
const MIS_OR = {w: [0, 80, 120, 160], m: [0, 300, 450, 600]};   // or selon le palier
const MIS_LVL = {w: 4, m: 8};                                     // qualité du tirage des breloques
const misGold = m => MIS_OR[m.p][m.t];
const misLoot = m => (m.p === 'm' ? 2 : 1) + (owned('sac') ? 1 : 0);
const monthKey = (s = today()) => s.slice(0, 7);
const misKey = p => p === 'w' ? weekKey(today()) : monthKey();
const misEnd = (p, key) => p === 'w' ? addDays(key, 6) : ymd(new Date(+key.slice(0, 4), +key.slice(5, 7), 0));
// Trois offres tirées au sort (graine : période + relance), en évitant les missions déjà accomplies tant qu'il en reste assez
function misOffers(p, key, salt){
  const done = new Set(); for (const P of ['mw', 'mm']) for (const R of Object.values(S[P] || {})) if (R.done) done.add(R.offers[R.pick]);
  const all = (p === 'w' ? MISW : MISM).map(m => m.k); let pool = all.filter(k => !done.has(k)); if (pool.length < 3) pool = all.slice();
  const r = seeded('mis2-' + key + '-' + salt), out = [];
  while (out.length < 3) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out;
}
function misRec(p){
  const P = 'm' + p, key = misKey(p); S[P] = S[P] || {};
  if (!S[P][key]){ S[P][key] = {id: P + '-' + key, offers: misOffers(p, key, 0), salt: 0, pick: null, done: null}; save(); }
  return S[P][key];
}
// Tirage d'une breloque : les raretés au-dessus de « commune » deviennent plus probables avec le niveau
function drawTrinket(r, lvl){
  const w = RARE.map((x, i) => i ? x.w * (1 + .35 * (lvl - 1)) : x.w), tot = w.reduce((a, b) => a + b, 0);
  let x = r() * tot, ri = 0; while (ri < w.length - 1 && x >= w[ri]){ x -= w[ri]; ri++; }
  const l = TRINKETS.filter(t => t.r === ri); return l[Math.floor(r() * l.length)].k;
}
// v2.13 : passage aux missions de la vraie vie. Une ancienne mission en route revient réussie (1 breloque) ; les boussoles sont remboursées.
function migrate213(){
  if (S.mig213) return false;
  for (const d in S.mis || {}){ const M = S.mis[d]; if (M.pick == null || M.res) continue;
    const k = drawTrinket(seeded('roll-' + d), 3); S.bag.push({id: uid(), k, d}); S.found[k] = true; M.res = {ok: true, ch: 100, loot: [k], seen: true}; }
  const nb = (S.owned || {}).boussole || 0; if (nb){ S.gold += nb * 100; delete S.owned.boussole; }
  S.mig213 = true; return true;
}
// Le marché
const SHOP = [
  {k:'lanterne', name:'Lanterne', price:40, kind:'conso', desc:'Relance les 3 missions proposées (avant d\'en choisir une).', g:['...XX...','..X..X..','.XXXXXX.','.XyooyX.','.XoyyoX.','.XyooyX.','.XXXXXX.','..XXXX..']},
  {k:'sac', name:'Grand sac', price:800, kind:'perm', desc:'+1 breloque à chaque mission accomplie. Pour toujours.', g:['..XXXX..','.XbXXbX.','XbbbbbbX','XBBBBBBX','XbbgbbbX','XbbbbbbX','XBBBBBBX','.XXXXXX.']},
  {k:'chat', name:'Chat roux', price:1200, kind:'perm', desc:'Un compagnon. Il s\'assoit à côté de toi au feu de camp et dort dans ta cabane.', g:['X...X...','XoXoX...','XoooX...','XXoXX..X','.XooooXo','.XooOoX.','.XoXXoX.','.XX..XX.']},
  {k:'plante', name:'Plante en pot', price:150, kind:'deco', desc:'Près de la porte de ta cabane.', g:['..n..n..','.nNnnNn.','..nNNn..','...NN...','.XXXXXX.','.XoooOX.','..XoOX..','..XXXX..']},
  {k:'tapis', name:'Tapis tressé', price:200, kind:'deco', desc:'Au milieu du plancher de ta cabane.', g:['........','........','XXXXXXXX','XoyoyoyX','XooooooX','XoyoyoyX','XXXXXXXX','........']},
  {k:'tableau', name:'Tableau', price:300, kind:'deco', desc:'Un paysage, au-dessus du lit.', g:['GGGGGGGG','GccccgcG','GcKkcccG','GKkKkccG','GnnnnnnG','GnNnnNnG','GGGGGGGG','........']},
  {k:'t:aventurier', name:'Titre « l\'Aventurier »', price:150, kind:'titre', title:'l\'Aventurier'},
  {k:'t:marchand', name:'Titre « le Marchand »', price:300, kind:'titre', title:'le Marchand'},
  {k:'t:chasseur', name:'Titre « Chasseur de trésors »', price:500, kind:'titre', title:'Chasseur de trésors'},
];
const SK = Object.fromEntries(SHOP.map(o => [o.k, o]));
const owned = k => (S.owned || {})[k];
const decoItems = () => Object.fromEntries(['plante','tapis','tableau','chat'].filter(owned).map(k => [k, true]));
const shopTenues = () => Object.entries(WARDROBE).flatMap(([part, l]) => l.filter(i => i.shop).map(i => ({...i, part})));
const titleTxt = () => S.title && SK['t:' + S.title] ? SK['t:' + S.title].title : '';

function viewMap(snap){
  const t = today(), nBag = S.bag.length;
  const hot = (l, tp, w, h, href, act, label) => `<a class="map-hot" style="left:${l}%;top:${tp}%;width:${w}%;height:${h}%" ${href ? `href="${href}"` : `href="#map" data-act="${act}"`} aria-label="${label}"></a>`;
  const lab = (l, tp, txt) => `<span class="map-lab" style="left:${l}%;top:${tp}%">${txt}</span>`;
  // Missions de la semaine et du mois
  const misCard = (m, inner, cls = '') => `<div class="mis-card ${cls}">${misBg(m)}<div class="mis-in">${inner}</div></div>`;
  const rew = m => `${orTxt(misGold(m))} · ${misLoot(m)} breloque${misLoot(m) > 1 ? 's' : ''}`;
  const misBlock = p => {
    const R = misRec(p), end = misEnd(p, misKey(p)), left = diffDays(t, end);
    const until = `${left === 0 ? 'dernier jour' : `encore ${left + 1} jours`} · jusqu'au ${longDate(end)}`;
    let body;
    if (R.done){ const m = MISK[R.offers[R.pick]];
      body = `<div class="win mis-res ok">${misCard(m, `<div class="grow col"><span class="ttl" style="color:#8ee07a">MISSION ACCOMPLIE</span><span class="name">${m.name}</span></div>`)}
        <div class="muted small">Tu as gagné ${orTxt(R.gold)} et ${R.loot.length} breloque${R.loot.length > 1 ? 's' : ''}. Nouvelle mission ${p === 'w' ? 'lundi' : 'le 1er du mois'}.</div>
        <div class="row wrap" style="gap:10px">${R.loot.map(k => `<div class="loot" style="--rc:${RARE[TK[k].r].c}">${pix(TK[k].g, 4)}<span>${TK[k].name}</span></div>`).join('')}</div>
        <div class="row" style="gap:8px">${R.photo ? `<button class="btn sm grow" data-act="photoView" data-id="${R.id}">Voir le souvenir</button>` : `<button class="btn sm grow" data-act="photoCam" data-id="${R.id}">Photo souvenir</button>`}<a class="btn sm grow" href="#marche" style="text-align:center;text-decoration:none">Vendre au marché</a></div></div>`;
    } else if (R.pick != null){ const m = MISK[R.offers[R.pick]];
      body = `${misCard(m, `<div class="grow col"><span class="ttl" style="color:var(--accent)">EN COURS</span><span class="name">${m.name}</span><span class="small">${rew(m)}</span></div>`, 'tall')}
        <div class="row" style="gap:8px"><button class="btn grow pri" data-act="misDone" data-p="${p}">✓ Mission accomplie</button><button class="btn sm ghost" data-act="misChange" data-p="${p}">Changer</button></div>
        <div class="muted small">Fais-la dans la vraie vie, puis valide-la. Pas faite à temps : elle expire, sans pénalité.</div>`;
    } else {
      const nl = owned('lanterne') || 0;
      body = `<div class="muted small">Choisis UNE mission, fais-la dans la vraie vie, puis reviens la valider ici.</div>
        ${R.offers.map((k, i) => { const m = MISK[k]; return misCard(m, `<div class="grow col"><span class="name">${m.name}</span><span class="small">${rew(m)}</span></div><button class="btn sm pri" data-act="misPick" data-p="${p}" data-i="${i}">Choisir</button>`); }).join('')}
        ${nl ? `<button class="btn sm" data-act="misReroll" data-p="${p}" style="align-self:flex-start">${pix(SK.lanterne.g, 2)} Relancer les 3 (${nl})</button>` : ''}`;
    }
    return `<div class="mis-h"><span class="ttl">${p === 'w' ? 'CETTE SEMAINE' : 'CE MOIS-CI'}</span><span class="muted small">${until}</span></div><div class="col" style="gap:6px">${body}</div>`;
  };
  const mis = misBlock('w') + misBlock('m');
  // Historique et collection
  const HI = [];
  for (const p of ['w', 'm']) for (const [key, R] of Object.entries(S['m' + p] || {})) if (R.pick != null && (R.done || key < misKey(p)))
    HI.push({d: R.done || misEnd(p, key), n: MISK[R.offers[R.pick]].name, ok: !!R.done, st: R.done ? `✓ ${R.gold}` : 'expirée'});
  for (const d in S.mis || {}){ const X = S.mis[d]; if (X.res && X.pick != null) HI.push({d, n: (MK[X.offers[X.pick].t] || {}).name || 'Mission', ok: X.res.ok, st: X.res.ok ? '✓' : '✗'}); }
  HI.sort((a, b) => b.d.localeCompare(a.d));
  const hist = HI.length ? fold('hist', 'DERNIÈRES MISSIONS', `<div class="win flat log">${HI.slice(0, 8).map(h =>
    `<div><span class="d">${shortDate(h.d)}</span><span class="grow">${h.n}</span><span style="color:${h.ok ? 'var(--vit)' : 'var(--muted,#9a8e9e)'}">${h.st}</span></div>`).join('')}</div>`) : '';
  const nf = TRINKETS.filter(x => S.found[x.k]).length;
  const nOwn = {}; S.bag.forEach(b => nOwn[b.k] = (nOwn[b.k] || 0) + 1);   // exemplaires dans le sac (petit nombre en bas à droite, max 99)
  const coll = fold('coll', `COLLECTION · ${nf}/${TRINKETS.length} BRELOQUES`, `<div class="win flat"><div class="coll">${TRINKETS.map(x => S.found[x.k]
      ? `<div title="${esc(x.name)}" style="--rc:${RARE[x.r].c}">${pix(x.g, 3)}${nOwn[x.k] > 1 ? `<b class="stack">${Math.min(99, nOwn[x.k])}</b>` : ''}</div>` : `<div title="Inconnue">${pix(x.g, 3, true)}</div>`).join('')}</div>
    <div class="muted small">Les silhouettes sombres restent à trouver. Il paraît qu'un coffre au trésor dort quelque part…</div></div>`);
  if (S.mapVilles !== undefined){ if (S.mapVilles) S.mapVue = 'villes'; delete S.mapVilles; }
  const vue = S.mapVue || 'etab';
  const pins = (S.pins || []).filter(p => p.type !== 'ville').sort((a, b) => (a.type === 'maison' ? -1 : 0) - (b.type === 'maison' ? -1 : 0) || a.name.localeCompare(b.name));
  const geoHelp = geoErr === 'refus' ? `<div class="win flat col"><div class="qt">Autoriser ta position (Safari)</div><div class="muted small">1. Dans Safari, touche « aA » à gauche de l'adresse › Réglages du site web › Position › Autoriser.<br>2. Réglages de l'iPhone › Safari › Position (tout en bas, « Réglages des sites web ») › Demander ou Autoriser.<br>3. Réglages › Confidentialité et sécurité › Service de localisation : activé, et « Sites web Safari » sur « Lorsque l'app est active ».<br>Puis recharge la page et touche « ◎ Moi ».</div></div>` : '';
  const geoLine = S.geoOn ? `<div class="row small" style="gap:8px;margin-top:6px"><span class="grow muted">Position suivie pendant que la carte est ouverte.</span><button class="btn sm ghost" data-act="geoOff">Couper</button></div>` : '';
  const lieux = fold('lieux', `ÉTABLISSEMENTS · ${pins.length}`, `<div class="win flat">${pins.length ? pins.map(p => { const t = PT[p.type] || PT.autre;
      return `<div class="row shop-row">${pix(t.g, 3)}<div class="grow col"><span class="name">${esc(p.name)}</span><span class="muted small">${esc(t.name)}</span></div>
        ${p.type === 'maison' ? '<a class="btn sm pri cab-link" href="#cabane">Entrer</a>' : ''}<button class="btn sm" data-act="pinGo" data-id="${p.id}">Voir</button></div>`; }).join('')
    : `<div class="muted small">Ta carte est vide : seulement les rues. Touche « + Lieu » sur la carte, bouge la carte sous l'épingle, puis « ✓ Valider ici ». Commence par épingler ta cabane là où tu habites : elle mène à l'intérieur de ta cabane, au marché et aux missions.</div>`}${geoLine}</div>`);
  const villes = (S.pins || []).filter(p => p.type === 'ville').sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const vrow = p => `<div class="row shop-row">${pix(PT.ville.g, 2.6)}<span class="grow name">${esc(p.name)}</span><button class="btn sm ghost" data-act="pinEdit" data-id="${p.id}">Modifier</button><button class="btn sm" data-act="pinGo" data-id="${p.id}">Voir</button></div>`;
  const PG = {}; villes.forEach(v => (PG[v.pays || ''] = PG[v.pays || ''] || []).push(v));
  const pk = Object.keys(PG).sort((a, b) => !a - !b || a.localeCompare(b, 'fr')), np = pk.filter(Boolean).length;
  const villesL = fold('villesl', `PAYS ET VILLES · ${np} PAYS · ${villes.length} VILLE${villes.length > 1 ? 'S' : ''}`, `<div class="win flat">${villes.length ? pk.map(k => `<div class="dec-ville">${k ? esc(k) : 'Pays à préciser'}</div>${k ? '' : '<div class="muted small">Touche « Modifier » pour indiquer le pays de ces villes.</div>'}${PG[k].map(vrow).join('')}`).join('')
    : '<div class="muted small">Aucune ville. Touche « + Lieu » sur la carte, puis « Une ville ».</div>'}</div>`);
  return `<div class="row"><div class="grow"><div class="ttl big">La carte</div><div class="muted small">${pinMode ? 'Bouge la carte sous l\'épingle, puis valide' : 'Tes rues, tes lieux.'}</div></div>
      <div class="col" style="align-items:flex-end;gap:2px"><span class="ttl">${orTxt(S.gold)}</span><span class="muted small">${nBag} breloque${nBag > 1 ? 's' : ''} dans le sac</span></div></div>
    ${fold('carte', 'LA CARTE', `<div class="vue-tabs">${[['etab', 'Établissements'], ['villes', 'Villes'], ['decouv', 'Découvertes']].map(([k, l]) => `<button class="${vue === k ? 'on' : ''}" data-act="vue" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="map-box real"><div id="mapslot"></div>
      ${geoErr === 'refus' && !mePos ? '<div class="map-hint err">Safari bloque ta position : marche à suivre sous la carte</div>' : pinMode ? `<div class="map-hint">Fais glisser et zoome la carte : l'épingle reste au centre</div><div class="map-cross"><div class="pin ${pinMode.type === 'maison' ? 'home' : ''}"><div class="pin-ico">${pix((PT[pinMode.type] || PT.autre).g, 2.4)}</div></div><i></i></div>` : vue === 'decouv' && !(S.decA || []).length && DEC_MSG[mePos ? (decInfo === 'pos' ? '' : decInfo) : 'pos'] ? `<div class="map-hint big">${DEC_MSG[mePos ? decInfo : 'pos']}</div>` : vue !== 'decouv' && !(S.pins || []).length ? `<div class="map-hint big">${mePos ? 'Touche « + Lieu » pour épingler ta cabane' : '1. Touche « ◎ Moi » pour te trouver<br>2. Puis « + Lieu » pour ajouter un lieu'}</div>` : ''}
      <div class="map-fab">${pinMode ? `<button class="fab" data-act="pinCancel">✕ Annuler</button>${mePos ? '<button class="fab" data-act="pinMe">◎</button>' : ''}<button class="fab pri" data-act="pinOk">✓ Valider ici</button>`
        : `<button class="fab ${mePos ? '' : 'pri'}" data-act="geo">◎ Moi</button><button class="fab pri" data-act="pinAdd">+ Lieu</button>`}</div></div>`)}
<!--/tete-->
    <div class="row" style="gap:8px"><a class="btn grow" href="#marche" style="text-align:center;text-decoration:none">Le marché</a></div>
    ${geoHelp}${vue === 'decouv' ? carnet() : ''}<div class="sec" id="mis-sec">Missions</div>${mis}${vue === 'decouv' ? '' : vue === 'villes' ? villesL + lieux : lieux + villesL}${hist}${coll}`;
}
// Carnet d'exploration : chaque découverte est rangée sous le parchemin de ville le plus proche (≤ 10 km)
function carnet(){
  const villes = (S.pins || []).filter(p => p.type === 'ville'), G = {};
  (S.decF || []).forEach(f => { let best = null, bd = 10000; villes.forEach(v => { const d = distM(f.lat, f.lng, v.lat, v.lng); if (d <= bd){ bd = d; best = v; } });
    (G[best ? best.name : ''] = G[best ? best.name : ''] || []).push(f); });
  const keys = Object.keys(G).sort((a, b) => !a - !b || a.localeCompare(b));
  const near = mePos && (S.decA || []).length ? Math.min(...S.decA.map(a => distM(mePos[0], mePos[1], a.lat, a.lng))) : null;
  const act = `<div class="muted small">${(S.decA || []).length ? `${S.decA.length} lieu${S.decA.length > 1 ? 'x' : ''} mystère${S.decA.length > 1 ? 's' : ''} « ? » sur la carte${near != null ? ` · le plus proche à ${near < 1000 ? Math.round(near) + ' m' : (near / 1000).toFixed(1).replace('.', ',') + ' km'}` : ''}. Approche-toi à moins de ${DEC_R} m pour le découvrir.`
    : DEC_MSG[mePos ? (decInfo || 'vue') : 'pos']}</div>`;
  const row = f => { const C = DEC_C[f.c] || DEC_C.curio, st = STATS.find(x => x.k === f.stat);
    return `<div class="row shop-row">${f.photo ? `<img class="dec-th" src="${f.photo}" alt="">` : `<div class="dec-th">${decIco(f, 3)}</div>`}<div class="grow col"><span class="name">${esc(f.name)}</span>
      <span class="muted small">${C.n} · ${f.d.split('-').reverse().slice(0, 2).join('/')} · +${f.xp || RULES.decouverte} XP ${st ? st.abbr : ''}</span></div>
      <div class="col" style="gap:4px"><button class="btn sm" data-act="decFiche" data-id="${esc(f.id)}">Fiche</button><button class="btn sm ghost" data-act="decGo" data-id="${esc(f.id)}">Voir</button></div></div>`; };
  return fold('carnet', `CARNET D'EXPLORATION · ${(S.decF || []).length}`, `<div class="win flat col">${act}
    ${keys.map(k => `<div class="dec-ville">${k ? esc(k) : 'Terres inconnues'}</div>${G[k].sort((a, b) => b.d.localeCompare(a.d)).map(row).join('')}`).join('')}</div>`);
}
const misBg = m => `<canvas class="mis-bg" width="300" height="120" data-k="${m.sc}" data-m="${m.mood || ''}" data-s="${m.k}"></canvas>`;

function viewMarche(snap){
  const groups = {}; S.bag.forEach(b => (groups[b.k] = groups[b.k] || []).push(b));
  const keys = Object.keys(groups).sort((a, b) => TK[b].v - TK[a].v);
  const total = S.bag.reduce((a, b) => a + TK[b.k].v, 0);
  const sell = keys.length ? keys.map(k => { const x = TK[k], n = groups[k].length;
      return `<div class="row shop-row">${pix(x.g, 4)}<div class="grow col"><span class="name">${x.name}${n > 1 ? ` × ${n}` : ''}</span><span class="small" style="color:${RARE[x.r].c}">${RARE[x.r].n} · ${x.v} or pièce</span></div>
        <div class="col" style="gap:4px"><button class="btn sm" data-act="sell" data-k="${k}">Vendre 1</button>${n > 1 ? `<button class="btn sm ghost" data-act="sellAll" data-k="${k}">Tout (${n * x.v})</button>` : ''}</div></div>`; }).join('')
    + `<button class="btn sm pri" data-act="sellBag">Tout vendre · ${total} or</button>`
    : `<div class="muted small">Ton sac est vide. Pars en mission depuis la map pour rapporter des breloques.</div>`;
  const buyBtn = (k, price, label = 'Acheter') => S.gold >= price ? `<button class="btn sm pri" data-act="buy" data-k="${k}">${label}</button>` : `<span class="muted small" style="text-align:right">Il manque<br>${price - S.gold} or</span>`;
  const row = (icon, name, desc, price, right) => `<div class="row shop-row">${icon}<div class="grow col"><span class="name">${name}</span><span class="muted small">${desc}</span><span class="small">${orTxt(price)}</span></div>${right}</div>`;
  const objets = SHOP.filter(o => o.kind === 'conso' || o.kind === 'perm').map(o => row(pix(o.g, 4), o.name, o.desc + (o.kind === 'conso' && owned(o.k) ? ` Tu en as ${owned(o.k)}.` : ''), o.price,
      o.kind === 'perm' && owned(o.k) ? '<span class="ttl" style="color:var(--vit)">✓</span>' : buyBtn(o.k, o.price))).join('');
  const tenues = shopTenues().map(i => row(`<div class="sw" style="pointer-events:none">${previewSVG(i.part, i.v, 40)}</div>`, i.label, 'Pour ta garde-robe (Fiche).', i.shop,
      owned('w:' + i.v) ? '<span class="ttl" style="color:var(--vit)">✓</span>' : buyBtn('w:' + i.v, i.shop))).join('');
  const decos = SHOP.filter(o => o.kind === 'deco').map(o => row(pix(o.g, 4), o.name, o.desc, o.price, owned(o.k) ? '<span class="ttl" style="color:var(--vit)">✓</span>' : buyBtn(o.k, o.price))).join('');
  const titres = SHOP.filter(o => o.kind === 'titre').map(o => { const k = o.k.slice(2), on = S.title === k;
    return row('', `« ${o.title} »`, 'S\'affiche sous ton nom, sur la Fiche.', o.price,
      owned(o.k) ? `<button class="btn sm ${on ? '' : 'pri'}" data-act="wearTitle" data-k="${k}">${on ? 'Retirer' : 'Porter'}</button>` : buyBtn(o.k, o.price)); }).join('');
  return `<a class="back" href="#map">‹ Map</a>
    <div class="row"><div class="grow"><div class="ttl big">Le marché</div><div class="muted small">Vends tes breloques, achète de quoi voyager.</div></div><span class="ttl">${orTxt(S.gold)}</span></div><!--/tete-->
    <div class="sec">Vendre</div><div class="win flat">${sell}</div>
    <div class="sec">Objets de voyage</div><div class="win flat">${objets}</div>
    <div class="sec">Tenues</div><div class="win flat">${tenues}</div>
    <div class="sec">Décorations de cabane</div><div class="win flat">${decos}</div>
    <div class="sec">Titres</div><div class="win flat">${titres}</div>`;
}
const SHOP_ACTS = {
  cabOpen(el){ cabOpen = el.dataset.k || null; },
  foret(){ toast('La forêt est fermée… pour l\'instant.'); },
  misPick(el){ const p = el.dataset.p, R = misRec(p), k = R.offers[+el.dataset.i]; if (R.pick != null || R.done || !k) return;
    R.pick = +el.dataset.i; toast('Mission choisie. À toi de jouer !'); },
  misChange(el){ const R = misRec(el.dataset.p); if (R.pick == null || R.done) return;
    if (!sure(el, 'Revenir aux 3 missions proposées pour en choisir une autre ?', 'Oui, changer')) return;
    R.pick = null; },
  misDone(el){ const p = el.dataset.p, R = misRec(p); if (R.pick == null || R.done) return; const m = MISK[R.offers[R.pick]];
    if (!sure(el, `Tu as vraiment accompli « ${m.name} » dans la vraie vie ?`, 'Oui, accomplie')) return;
    const r = seeded('loot2-' + R.id + '-' + m.k), n = misLoot(m), loot = [];
    for (let i = 0; i < n; i++){ const k = drawTrinket(r, MIS_LVL[p]); loot.push(k); S.bag.push({id: uid(), k, d: today()}); S.found[k] = true; }
    R.done = today(); R.gold = misGold(m); R.loot = loot; R.name = m.name; S.gold += R.gold;
    play('quete'); toast(`Mission accomplie ! +${R.gold} or, ${n} breloque${n > 1 ? 's' : ''}`, 'lvl', 3500); },
  misReroll(el){ const p = el.dataset.p, R = misRec(p); if (R.pick != null || R.done || !(owned('lanterne') > 0)) return;
    if (!sure(el, 'Allumer une lanterne pour tirer 3 nouvelles missions ?', 'Oui, relancer')) return;
    S.owned.lanterne--; R.salt++; R.offers = misOffers(p, misKey(p), R.salt); toast('Trois nouvelles missions !'); },
  sell(el){ const i = S.bag.findIndex(b => b.k === el.dataset.k); if (i < 0) return; S.gold += TK[el.dataset.k].v; S.bag.splice(i, 1); toast(`+${TK[el.dataset.k].v} or`); },
  sellAll(el){ const k = el.dataset.k, n = S.bag.filter(b => b.k === k).length;
    if (!sure(el, `Vendre tes ${n} ${TK[k].name} pour ${n * TK[k].v} or ?`, 'Oui, vendre')) return;
    S.bag = S.bag.filter(b => b.k !== k); S.gold += n * TK[k].v; toast(`+${n * TK[k].v} or`); },
  sellBag(el){ const sum = S.bag.reduce((a, b) => a + TK[b.k].v, 0);
    if (!sure(el, `Vendre tout ton sac (${S.bag.length} breloques) pour ${sum} or ?`, 'Oui, tout vendre')) return;
    S.bag = []; S.gold += sum; toast(`+${sum} or`); },
  buy(el){ const k = el.dataset.k, ten = k.startsWith('w:') && shopTenues().find(i => 'w:' + i.v === k), o = SK[k] || (ten && {name: ten.label, price: ten.shop, kind:'tenue'});
    if (!o || S.gold < o.price || (o.kind !== 'conso' && owned(k))) return;
    if (!sure(el, `Acheter « ${o.name} » pour ${o.price} or ? Il te restera ${S.gold - o.price} or.`, 'Oui, acheter')) return;
    S.gold -= o.price; S.owned = S.owned || {};
    if (o.kind === 'conso') S.owned[k] = (S.owned[k] || 0) + 1; else S.owned[k] = true;
    if (o.kind === 'titre' && !S.title) S.title = k.slice(2);
    toast(o.kind === 'deco' || k === 'chat' ? `${o.name} : va voir ta cabane !` : o.kind === 'tenue' ? `${o.name} : dans ta garde-robe` : `${o.name} acheté !`); },
  wearTitle(el){ const k = el.dataset.k; if (!owned('t:' + k)) return; S.title = S.title === k ? '' : k; },
};

/* ================= v2.5 : la vraie carte (rues seules) et tes établissements ================= */
// Fond : CARTO « voyager sans libellés » (rues, pas de commerces ni de noms), teinté parchemin par le CSS.
// Ta position n'est demandée que si tu touches « Ma position », suivie seulement quand l'onglet Map est ouvert, et jamais envoyée ailleurs.
const PIN_TYPES = [
  {k:'ville', name:'Ville (parchemin)', g:['.XXXXXXXXXXXXXX.','XBywwwwrrwwwwyBX','XbywwwwrrwwwwybX','XbwwwwrRRrwwwwbX','XbwwwwrRRrwwwwbX','XbwwwwwrrwwwwwbX','XBwwwwwrrwwwwwBX','.XXXXXXrrXXXXXX.','......XrrX......','.....XrXXrX.....']},
  {k:'maison', name:'Ta cabane (chez toi)', g:['....XX....','...XrrX...','..XrrrrX..','.XrrrrrrX.','XXXXXXXXXX','.XbbbbbbX.','.XbcbXbbX.','.XbcbXbbX.','.XbbbXbbX.','.XXXXXXXX.']},
  {k:'logis', name:'Maison (ami, famille)', g:['....XX....','...XCCX...','..XCCCCX..','.XCCCCCCX.','XXXXXXXXXX','.XwwwwwwX.','.XwcwXwwX.','.XwcwXwwX.','.XwwwXwwX.','.XXXXXXXX.']},
  {k:'appart', name:'Appartement', g:['.XXXXXXXX.','.XkkkkkkX.','.XcckcckX.','.XkkkkkkX.','.XcckcckX.','.XkkkkkkX.','.XcckcckX.','.XkkkkkkX.','.XkkXXkkX.','.XXXXXXXX.']},
  {k:'hopital', name:'Hospice (hôpital)', g:['XXXXXXXXXX','XwwwrrwwwX','XwwwrrwwwX','XrrrrrrrrX','XrrrrrrrrX','XwwwrrwwwX','XwwwrrwwwX','.XwwrrwwX.','..XwwwwX..','...XXXX...']},
  {k:'pharmacie', name:'Apothicaire (pharmacie)', g:['...XXXX...','....XX....','....XX....','...XccX...','..XcccwX..','.XnnnnnnX.','.XnNnnnnX.','.XnnnnNnX.','..XnnnnX..','...XXXX...']},
  {k:'restaurant', name:'Rôtisserie (restaurant)', g:['..........','...XXXX...','..XoOOoX..','.XoOooOoX.','.XooooooX.','XXXXXXXXXX','XwwwwwwwwX','.XwwwwwwX.','..XXXXXX..','..........']},
  {k:'bar', name:'Taverne (bar)', g:['.XXXXXX...','.XwwwwwX..','.XgggggXX.','.XgyggXbX.','.XggggXbX.','.XgygggXX.','.XgggggX..','.XGGGGGX..','.XXXXXXX..','..........']},
  {k:'cafe', name:'Herboristerie (café, thé)', g:['..k.k.....','...k.k....','..k.k.....','XXXXXXXX..','XwwwwwwXX.','XwBBBBwXwX','XwwwwwwXX.','.XwwwwX...','XXXXXXXXX.','..........']},
  {k:'boulangerie', name:'Fournil (boulangerie)', g:['..........','...XXXX...','..XoyoyX..','.XooyoyoX.','XoOoOoOooX','XOOOOOOOOX','.XXXXXXXX.','..........','..........','..........']},
  {k:'marche', name:'Échoppe (magasin, courses)', g:['XXXXXXXXXX','XrwrwrwrwX','XXXXXXXXXX','.XbbbbbbX.','.XbccbbbX.','.XbccbXbX.','.XbbbbXbX.','.XbbbbXbX.','.XXXXXXXX.','..........']},
  {k:'sport', name:'Arène (salle de sport)', g:['..........','XX......XX','XkX....XkX','XkXXXXXXkX','XkKKKKKKkX','XkXXXXXXkX','XkX....XkX','XX......XX','..........','..........']},
  {k:'cinema', name:'Théâtre (cinéma, spectacle)', g:['.XXXXXXXX.','XwwwwwwwwX','XwXXwwXXwX','XwwwwwwwwX','XwwwwwwwwX','XwXwwwwXwX','.XwXXXXwX.','..XwwwwX..','...XXXX...','..........']},
  {k:'ecole', name:'Académie (école, fac)', g:['..........','XXXX..XXXX','XwwwXXwwwX','XwkwwwwkwX','XwwwwwwwwX','XwkwwwwkwX','XwwwXXwwwX','XXXXbbXXXX','....XX....','..........']},
  {k:'biblio', name:'Bibliothèque', g:['..........','.XXXXXXX..','.XrrrrrrX.','.XXXXXXXX.','XcccccccX.','XXXXXXXXX.','.XnnnnnnnX','.XXXXXXXXX','XvvvvvvvX.','XXXXXXXXX.']},
  {k:'travail', name:'Scriptorium (travail)', g:['.......XX.','......XwX.','.....XwX..','....XwX...','...XwX....','..XXX.....','.XXXXX....','XKKKKKX...','XKKKKKX...','XXXXXXX...']},
  {k:'banque', name:'Trésorerie (banque)', g:['..........','...XXXX...','..XggggX..','..XGGGGX..','.XXggggXX.','XggXGGXggX','XGGXggXGGX','XggXGGXggX','XGGXXXXGGX','XXXX..XXXX']},
  {k:'culte', name:'Chapelle (lieu de culte)', g:['....XX....','...XXXX...','....XX....','...XssX...','..XssssX..','.XssssssX.','XXssXXssXX','.XssXXssX.','.XssXXssX.','.XXXXXXXX.']},
  {k:'parc', name:'Jardin (parc, nature)', g:['...XXXX...','..XnnnnX..','.XnNnnnnX.','XnnnnnNnnX','XnNnnnnnnX','.XnnnNnnX.','..XXbbXX..','....bb....','...XbbX...','..nnnnnn..']},
  {k:'eau', name:'Bains (piscine, plage)', g:['..........','..........','.cc...cc..','cCCc.cCCc.','C..cCc..cC','..........','.cc...cc..','cCCc.cCCc.','C..cCc..cC','..........']},
  {k:'transport', name:'Relais (gare, transport)', g:['..XXXXXX..','.XbXbbXbX.','XbbXbbXbbX','XXXbXXbXXX','XbbXXXXbbX','XbbXXXXbbX','XXXbXXbXXX','XbbXbbXbbX','.XbXbbXbX.','..XXXXXX..']},
  {k:'auberge', name:'Auberge (hôtel)', g:['..........','X.........','X.........','XwwXXXXXXX','XwwXrRrRrX','XXXXXXXXXX','XbbbbbbbbX','XX......XX','..........','..........']},
  {k:'ami', name:'Allié (chez un ami)', g:['X.........','XXXXXXX...','XvvvvvvX..','XvgvvgvX..','XvvvvvvX..','XvvggvvX..','XXXXXXXX..','X.........','X.........','X.........']},
  {k:'soin', name:'Barbier (coiffeur, soins)', g:['XX....XX..','XwX..XwX..','.XwXXwX...','..XwwX....','..XwwX....','.XKXXKX...','XKX..XKX..','XKX..XKX..','.XX...XX..','..........']},
  {k:'autre', name:'Autre lieu', g:['.X........','.XrrrrX...','.XrrrrrX..','.XrrrrX...','.X........','.X........','.X........','.X........','XXX.......','..........']},
];
const PT = Object.fromEntries(PIN_TYPES.map(t => [t.k, t]));
// Fond : tuiles vectorielles OpenFreeMap (gratuit, sans clé), style maison « parchemin » : rues, eau, parcs. Aucun libellé, aucun commerce, aucun bâtiment.
const OFM = 'https://tiles.openfreemap.org/planet';
const RW = (a, b, c, d) => ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], a, ['secondary', 'tertiary'], b, ['service'], c, d];   // largeur selon le type de rue
const ROADW = (z12, z16, z18) => ['interpolate', ['exponential', 1.6], ['zoom'], 12, RW(...z12), 16, RW(...z16), 18, RW(...z18)];
const MAP_STYLE = {version:8, sources:{omt:{type:'vector', url:OFM, attribution:'© OpenStreetMap · OpenFreeMap'}}, layers:[
  {id:'fond', type:'background', paint:{'background-color':'#eadcb6'}},
  {id:'vert', type:'fill', source:'omt', 'source-layer':'landcover', filter:['in', ['get', 'class'], ['literal', ['wood', 'grass', 'farmland', 'wetland']]], paint:{'fill-color':'#cdd39c', 'fill-opacity':.7}},
  {id:'parc', type:'fill', source:'omt', 'source-layer':'park', paint:{'fill-color':'#c4cd8e', 'fill-opacity':.8}},
  {id:'eau', type:'fill', source:'omt', 'source-layer':'water', paint:{'fill-color':'#93b6bd', 'fill-outline-color':'#5f8a94'}},
  {id:'riviere', type:'line', source:'omt', 'source-layer':'waterway', paint:{'line-color':'#93b6bd', 'line-width':['interpolate', ['linear'], ['zoom'], 10, 1, 16, 4]}},
  {id:'sentier', type:'line', source:'omt', 'source-layer':'transportation', filter:['in', ['get', 'class'], ['literal', ['path', 'track']]], minzoom:14, paint:{'line-color':'#a07a4a', 'line-width':['interpolate', ['linear'], ['zoom'], 14, .8, 18, 2.4], 'line-dasharray':[2, 1.5]}},
  {id:'rail', type:'line', source:'omt', 'source-layer':'transportation', filter:['==', ['get', 'class'], 'rail'], paint:{'line-color':'#7a6650', 'line-width':1.4, 'line-dasharray':[3, 2]}},
  {id:'rue-bord', type:'line', source:'omt', 'source-layer':'transportation', filter:['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]], layout:{'line-cap':'round', 'line-join':'round'},
    paint:{'line-color':'#5a3a1e', 'line-width':ROADW([3, 2.2, .5, 1], [13, 10, 4, 7], [30, 24, 10, 18])}},
  {id:'rue', type:'line', source:'omt', 'source-layer':'transportation', filter:['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]], layout:{'line-cap':'round', 'line-join':'round'},
    paint:{'line-color':['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], '#e8c47a', ['secondary', 'tertiary'], '#f3e3b8', '#f8eed4'],
      'line-width':ROADW([1.6, 1, .2, .3], [10.5, 8, 2.6, 5], [26, 20, 7.5, 14.5])}},
  // v2.11 : lieux publics et sommets, lus pour choisir les découvertes (jamais affichés)
  {id:'poi-x', type:'circle', source:'omt', 'source-layer':'poi', minzoom:13, filter:['has', 'name'], paint:{'circle-radius':1, 'circle-opacity':0}},
  {id:'pic-x', type:'circle', source:'omt', 'source-layer':'mountain_peak', filter:['has', 'name'], paint:{'circle-radius':1, 'circle-opacity':0}},
]};
let LMAP = null, mapDiv = null, pinMarkers = [], meMarker = null, geoWatch = null, mePos = null, pinMode = null;   // pinMode : {type, id?} pendant qu'on place ou déplace une épingle
// Fait glisser la carte pour qu'un élément ouvert sur la carte soit entièrement visible (pad = marge du bas, au-dessus des boutons)
function inView(el, pad){
  if (!LMAP) return; const r = el.getBoundingClientRect(), m = LMAP.getContainer().getBoundingClientRect();
  let dx = 0, dy = 0;
  if (r.top < m.top + 8) dy = r.top - m.top - 8; else if (r.bottom > m.bottom - pad) dy = r.bottom - m.bottom + pad;
  if (r.left < m.left + 8) dx = r.left - m.left - 8; else if (r.right > m.right - 8) dx = r.right - m.right + 8;
  if (dx || dy) LMAP.panBy([dx, dy], {duration: 250});
}
const pinEl = p => { const d = document.createElement('div'); d.className = 'pin-box';
  if (p.type === 'ville'){   // v2.9 : parchemin fermé ; un toucher le déroule et montre le nom de la ville
    d.innerHTML = `<div class="pin ville"><div class="scroll-o"><div class="scroll-in"><span class="col" style="gap:1px"><span class="scroll-n">${esc(p.name)}</span>${p.pays ? `<span class="scroll-p">${esc(p.pays)}</span>` : ''}</span><button class="scroll-more" data-scroll="more" aria-label="Options">${ICO(ICO_DOTS)}</button></div>
      <div class="ph-menu" hidden><button data-act="pinMove" data-id="${p.id}">Déplacer</button><button data-act="pinEdit" data-id="${p.id}">Modifier</button><button class="dg" data-act="pinDel" data-id="${p.id}">Supprimer</button></div></div>
      <div class="scroll-c">${pix(PT.ville.g, 2.6)}</div></div>`;
    d.addEventListener('click', e => { if (e.target.closest('[data-act]')) return; e.stopPropagation();
      const pin = d.firstChild, menu = d.querySelector('.ph-menu');
      if (e.target.closest('[data-scroll]')){ menu.hidden = !menu.hidden; if (!menu.hidden) inView(menu, 70); return; }
      if (!menu.hidden){ menu.hidden = true; return; }
      const op = !pin.classList.contains('open'); document.querySelectorAll('.pin.ville.open').forEach(x => x.classList.remove('open')); pin.classList.toggle('open', op);
      if (op) inView(pin, 8); });
    return d;
  }
  d.innerHTML = `<div class="pin ${p.type === 'maison' ? 'home' : ''}"><span class="pin-name">${esc(p.name)}</span><div class="pin-ico">${pix((PT[p.type] || PT.autre).g, 2.4)}</div></div>`; return d; };
/* ---- Brouillard de guerre (v2.8) : seuls les coins où tu es vraiment passé sont dévoilés ----
   S.fog = cellules visitées [lat,lng] (grille ~500 m), dévoilées sur FOG_R mètres autour. */
const FOG_R = 1500, FOG_CELL = .005;
let fogCv = null;
function fogInit(){
  if (S.fogInit) return; S.fog = S.fog || [];
  (S.pins || []).forEach(p => fogAdd(p.lat, p.lng, true));   // une seule fois : les lieux déjà épinglés comptent comme visités
  S.fogInit = 1; save();
}
function fogAdd(lat, lng, quiet){
  S.fog = S.fog || []; const k = [+(Math.round(lat / FOG_CELL) * FOG_CELL).toFixed(4), +(Math.round(lng / FOG_CELL) * FOG_CELL).toFixed(4)];
  if (S.fog.some(c => c[0] === k[0] && c[1] === k[1])) return false;
  S.fog.push(k); if (!quiet){ save(); drawFog(); } return true;
}
function drawFog(){
  if (!fogCv || !LMAP) return;
  const W = LMAP.getContainer().clientWidth, H = LMAP.getContainer().clientHeight, Q = 3;   // 1 pixel de brouillard = 3 points : bord pixelisé
  const w = Math.ceil(W / Q), h = Math.ceil(H / Q); if (fogCv.width !== w || fogCv.height !== h){ fogCv.width = w; fogCv.height = h; }
  const x = fogCv.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h);
  x.fillStyle = 'rgba(46,36,56,.93)'; x.fillRect(0, 0, w, h);
  const b = LMAP.getBounds(), z = LMAP.getZoom(), lat0 = LMAP.getCenter().lat;
  const mpp = 40075016.686 * Math.cos(lat0 * Math.PI / 180) / (512 * Math.pow(2, z));   // mètres par point d'écran
  const r = FOG_R / mpp / Q, padLat = FOG_R / 111000, padLng = padLat / Math.max(.2, Math.cos(lat0 * Math.PI / 180));
  x.globalCompositeOperation = 'destination-out';
  (S.fog || []).forEach(c => {
    if (c[0] < b.getSouth() - padLat || c[0] > b.getNorth() + padLat || c[1] < b.getWest() - padLng || c[1] > b.getEast() + padLng) return;
    const pt = LMAP.project([c[1], c[0]]), px = pt.x / Q, py = pt.y / Q;
    if (r < 1.5){ x.fillStyle = '#000'; x.fillRect(px - 1, py - 1, 2, 2); return; }
    const g = x.createRadialGradient(px, py, r * .55, px, py, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  });
}
/* ---- Découvertes (v2.11) ----
   L'app choisit jusqu'à 3 lieux publics réels et nommés autour de toi (données de la carte déjà téléchargées).
   À moins de 50 m de ta vraie position, le lieu est découvert : fiche + XP. */
const distM = (a, b, c, d) => { const k = Math.PI / 180, x = (d - b) * k * Math.cos((a + c) / 2 * k), y = (c - a) * k; return Math.sqrt(x * x + y * y) * 6371000; };
const DEC_C = {
  parc:    {n:'Parc', stat:'for', ico:'parc', txt:'Un coin de verdure où les voyageurs reprennent leur souffle.'},
  jardin:  {n:'Jardin', stat:'for', ico:'parc', txt:'Un jardin paisible, à l\'abri du tumulte de la ville.'},
  vue:     {n:'Point de vue', stat:'for', ico:'autre', txt:'D\'ici, le regard porte loin sur le royaume.'},
  sommet:  {n:'Sommet', stat:'for', ico:'autre', txt:'Les nuages passent à portée de main. Peu de gens montent jusqu\'ici.'},
  stade:   {n:'Arène sportive', stat:'for', ico:'sport', txt:'Ici, les champions s\'affrontent et s\'entraînent.'},
  musee:   {n:'Musée', stat:'sav', ico:'ecole', txt:'Les trésors et le savoir des anciens y sont gardés.'},
  biblio:  {n:'Bibliothèque', stat:'sav', ico:'biblio', txt:'Des milliers de grimoires attendent les esprits curieux.'},
  culte:   {n:'Lieu de culte', stat:'sag', ico:'culte', txt:'Un lieu de recueillement, chargé de siècles de silence.'},
  art:     {n:'Œuvre d\'art', stat:'sag', ico:'autre', txt:'Une œuvre laissée par un artiste pour les passants.'},
  theatre: {n:'Théâtre', stat:'sag', ico:'cinema', txt:'Les troupes y font revivre légendes et comédies.'},
  curio:   {n:'Curiosité', stat:'sag', ico:'autre', txt:'Un lieu singulier que les cartographes ont jugé digne d\'être noté.'},
  monument:{n:'Monument', stat:'str', ico:'autre', txt:'Il garde la mémoire des batailles et des héros d\'autrefois.'},
  chateau: {n:'Château', stat:'str', ico:'autre', txt:'Une place forte d\'un autre âge. Ses murs racontent des sièges oubliés.'},
};
// type de lieu sur la carte (classe/sous-classe) → catégorie de découverte. Tout le reste (commerces, restos…) est ignoré.
const DEC_K = {'park/park':'parc', 'garden/garden':'jardin', 'attraction/viewpoint':'vue', 'stadium':'stade', 'sports_centre/sports_centre':'stade',
  'museum/museum':'musee', 'library/library':'biblio', 'place_of_worship':'culte', 'art_gallery/artwork':'art', 'theatre/theatre':'theatre',
  'attraction/attraction':'curio', 'monument/monument':'monument', 'castle':'chateau'};
const DEC_R = 50, DEC_N = 3, DEC_ZONE = 1500;
const DEC_MSG = {
  pos: 'Touche « ◎ Moi » : les lieux mystères « ? » apparaissent autour de ta position.',
  vue: 'Recentre la carte sur toi (« ◎ Moi ») pour chercher des lieux mystères autour de toi.',
  vide: 'Aucun lieu public connu à moins de 1,5 km de toi (parc, église, musée, monument…). Il en apparaîtra dès que tu seras près d\'un village ou d\'une ville.'};
const decCat = p => DEC_K[p.class + '/' + p.subclass] || DEC_K[p.class];
let decT = 0, decInfo = '';   // pourquoi aucun « ? » : pos (pas de position) · vue (carte pas centrée sur toi) · vide (aucun lieu public autour) · ok
const decSet = v => { if (v !== decInfo){ decInfo = v; if (route() === 'map' && (S.mapVue || 'etab') === 'decouv') render(); } };
function decScan(){
  if (!LMAP) return; if (!mePos) return decSet('pos');
  const before = (S.decA || []).length;
  S.decA = (S.decA || []).filter(a => distM(mePos[0], mePos[1], a.lat, a.lng) < 5000);   // loin de toi (autre ville) : remplacés
  if (S.decA.length >= DEC_N){ if (S.decA.length !== before){ save(); drawPins(); } return decSet('ok'); }
  if (LMAP.getZoom() < 13 || !LMAP.getBounds().contains([mePos[1], mePos[0]])){ if (S.decA.length !== before){ save(); drawPins(); } return decSet(S.decA.length ? 'ok' : 'vue'); }
  const have = new Set([...S.decA, ...(S.decF || [])].map(x => x.id)), byCat = {};
  const take = (f, cat) => { const p = f.properties, nm = p['name:fr'] || p.name; if (!cat || !nm || f.geometry.type !== 'Point') return;
    const [lng, lat] = f.geometry.coordinates, id = nm + '|' + lat.toFixed(4) + '|' + lng.toFixed(4); if (have.has(id)) return;
    if (distM(mePos[0], mePos[1], lat, lng) > DEC_ZONE) return;
    have.add(id); (byCat[cat] = byCat[cat] || []).push({id, name: nm, c: cat, lat: +lat.toFixed(6), lng: +lng.toFixed(6)}); };
  try { LMAP.querySourceFeatures('omt', {sourceLayer: 'poi'}).forEach(f => take(f, decCat(f.properties)));
        LMAP.querySourceFeatures('omt', {sourceLayer: 'mountain_peak'}).forEach(f => take(f, 'sommet')); } catch(e){ return; }
  const cats = Object.keys(byCat); let n = 0;   // une catégorie au hasard, puis un lieu au hasard : les statues (très nombreuses) n'écrasent pas le reste
  while (S.decA.length < DEC_N && cats.length){ const ci = Math.floor(Math.random() * cats.length), arr = byCat[cats[ci]];
    S.decA.push(arr.splice(Math.floor(Math.random() * arr.length), 1)[0]); n++; if (!arr.length) cats.splice(ci, 1); }
  if (n || S.decA.length !== before){ save(); drawPins(); if (route() === 'map' && n) render(); if (n && (S.mapVue || 'etab') === 'decouv') setTimeout(decFit, 50); }
  let loaded = true; try { loaded = LMAP.isSourceLoaded('omt'); } catch(e){}
  decSet(S.decA.length ? 'ok' : loaded ? 'vide' : '');   // tuiles encore en route : pas de verdict trop tôt
}
// Cadre la carte sur toi et tes lieux mystères, pour que les « ? » soient tous visibles
function decFit(){
  if (!LMAP || !mePos || !(S.decA || []).length) return;
  const b = new maplibregl.LngLatBounds([mePos[1], mePos[0]], [mePos[1], mePos[0]]); S.decA.forEach(a => b.extend([a.lng, a.lat]));
  LMAP.fitBounds(b, {padding: {top: 40, bottom: 75, left: 40, right: 55}, maxZoom: 16, duration: 400});
}
function decCheck(acc){
  if (!mePos || (acc ?? 999) > 80) return;
  const hit = (S.decA || []).find(a => distM(mePos[0], mePos[1], a.lat, a.lng) <= DEC_R); if (!hit) return;
  const before = snapshot(), C = DEC_C[hit.c] || DEC_C.curio;
  S.decA = S.decA.filter(a => a !== hit);
  S.decF = (S.decF || []).concat({...hit, stat: C.stat, xp: RULES.decouverte, d: today()});
  try { play('quete'); } catch(e){}
  commit(); feedback(before); setTimeout(() => decFiche(hit.id, true), 200); setTimeout(decScan, 1500);
}
const decIco = (f, k = 3) => pix((PT[(DEC_C[f.c] || DEC_C.curio).ico] || PT.autre).g, k);
function decFiche(id, neu){
  const f = (S.decF || []).find(x => x.id === id); if (!f) return; const C = DEC_C[f.c] || DEC_C.curio, st = STATS.find(x => x.k === f.stat);
  document.querySelector('.modal')?.remove(); const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="win dlg ph-dlg"><div class="muted small" style="color:var(--accent)">${neu ? 'DÉCOUVERTE !' : 'Carnet d\'exploration'}</div><div class="ttl">${esc(f.name)}</div>
    <div class="ph-wrap">${f.photo ? `<img class="ph-big" src="${f.photo}" alt="">` : `<div class="ph-big dec-none">${decIco(f, 6)}</div>`}</div>
    <div class="muted small">${C.n} · découvert le ${f.d.split('-').reverse().join('/')}</div><div>${C.txt}</div>
    <div class="small" style="color:var(--accent)">+${f.xp || RULES.decouverte} XP ${st ? st.name : ''}</div>
    <div class="pbtns"><button class="btn pri full" data-c="ph">${f.photo ? 'Changer la photo' : 'Prendre une photo'}</button><button class="btn full" data-c="x">Fermer</button></div></div>`;
  m.addEventListener('click', ev => { ev.stopPropagation(); const c = ev.target.closest('[data-c]')?.dataset.c;
    if (c === 'x' || ev.target === m) m.remove(); else if (c === 'ph'){ m.remove(); photoCam(f.id); } });
  document.body.appendChild(m);
}
function drawDec(){
  (S.decA || []).forEach(a => {
    const d = document.createElement('div'); d.className = 'dec-q'; d.textContent = '?';
    d.addEventListener('click', e => { e.stopPropagation();
      toast(mePos ? `Lieu mystère à ${Math.round(distM(mePos[0], mePos[1], a.lat, a.lng))} m · approche-toi à moins de ${DEC_R} m` : 'Lieu mystère · touche « Moi » pour le découvrir', '', 3000); });
    pinMarkers.push(new maplibregl.Marker({element: d, anchor: 'center'}).setLngLat([a.lng, a.lat]).addTo(LMAP));
  });
  (S.decF || []).forEach(f => {
    const d = document.createElement('div'); d.className = 'pin-box';
    d.innerHTML = `<div class="pin dec"><span class="pin-name">${esc(f.name)}</span><div class="pin-ico">${decIco(f, 2.4)}</div></div>`;
    const media = f.photo ? `<img class="ph-pop" src="${f.photo}" alt="Photo" data-act="photoView" data-id="${esc(f.id)}">` : `<div class="ph-none">${decIco(f, 3)}</div>`;
    const pop = new maplibregl.Popup({offset: 50, anchor: 'bottom', className: 'pop-wrap', maxWidth: '200px', closeButton: false}).setHTML(`<div class="pop pop2">
      <div class="pop-hd"><b>${esc(f.name)}</b><span class="pt">${(DEC_C[f.c] || DEC_C.curio).n}</span></div>
      <div class="ph-wrap">${media}
        <button class="ph-ic sm ph-close" data-pop="x" aria-label="Fermer">${ICO(ICO_X)}</button>
        <button class="ph-ic sm ph-more" data-pop="more" aria-label="Options">${ICO(ICO_DOTS)}</button>
        <div class="ph-menu" hidden><button data-act="decFiche" data-id="${esc(f.id)}">Voir la fiche</button><button data-act="photoCam" data-id="${esc(f.id)}">${f.photo ? 'Changer la photo' : 'Prendre une photo'}</button></div>
      </div></div>`);
    pop.on('open', () => LMAP.easeTo({center: [f.lng, f.lat], offset: [0, Math.max(0, Math.round(mapDiv.clientHeight / 2 - 62))], duration: 250}));
    pinMarkers.push(new maplibregl.Marker({element: d, anchor: 'bottom'}).setLngLat([f.lng, f.lat]).setPopup(pop).addTo(LMAP));
  });
}
const photoOwner = id => (S.pins || []).find(x => x.id === id) || (S.decF || []).find(x => x.id === id) || [...Object.values(S.mw || {}), ...Object.values(S.mm || {})].find(x => x.id === id && x.done);
// « Voir » depuis une liste : déplie la carte si elle est pliée, remonte en haut, puis centre le lieu
function mapGo(p){ S.fold = S.fold || {}; S.fold.carte = true;
  setTimeout(() => { document.querySelector('.pane-scroll')?.scrollTo({top: 0}); LMAP.resize(); LMAP.easeTo({center: [p.lng, p.lat], zoom: Math.max(LMAP.getZoom(), 16)}); }, 80); }
const closePops = () => pinMarkers.forEach(m => m.getPopup() && m.getPopup().isOpen() && m.togglePopup());
function ensureMap(){
  if (LMAP || typeof maplibregl === 'undefined') return LMAP;
  mapDiv = document.createElement('div'); mapDiv.id = 'carte'; document.body.appendChild(mapDiv);
  const v = S.mapView || {};
  LMAP = new maplibregl.Map({container: mapDiv, style: MAP_STYLE, center: [v.lng ?? 2.4, v.lat ?? 46.6], zoom: v.z ?? 5, pixelRatio: 1, attributionControl: {compact: true}, dragRotate: false, pitchWithRotate: false, maxZoom: 18.5});
  LMAP.touchZoomRotate.disableRotation();
  LMAP.on('load', () => mapDiv.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));   // crédits repliés derrière le petit « i »
  LMAP.addControl(new maplibregl.NavigationControl({showCompass: false}), 'top-right');
  const pinScale = () => { const z = LMAP.getZoom(), k = Math.max(.32, Math.min(1, .32 + (z - 10.5) * .68 / 5));
    mapDiv.style.setProperty('--ps', k.toFixed(3)); mapDiv.classList.toggle('far', k < .6); };
  LMAP.on('zoom', pinScale); pinScale();
  fogInit(); fogCv = document.createElement('canvas'); fogCv.className = 'fog'; LMAP.getCanvasContainer().appendChild(fogCv);
  LMAP.on('render', drawFog); LMAP.on('resize', drawFog);
  // Recherche des découvertes : après chaque déplacement et dès que de nouvelles tuiles arrivent (« idle » peut ne jamais venir si une tuile échoue)
  const decLater = () => { clearTimeout(decT); decT = setTimeout(decScan, 500); };
  LMAP.on('idle', decLater); LMAP.on('moveend', decLater); LMAP.on('sourcedata', e => { if (e.sourceId === 'omt' && e.tile) decLater(); });
  LMAP.on('moveend', () => { const c = LMAP.getCenter(); S.mapView = {lat: +c.lat.toFixed(5), lng: +c.lng.toFixed(5), z: +LMAP.getZoom().toFixed(2)}; save(); });
  if (!S.mapView && (S.pins || []).length){ const b = new maplibregl.LngLatBounds(); S.pins.forEach(p => b.extend([p.lng, p.lat])); LMAP.fitBounds(b, {padding: 60, maxZoom: 16, duration: 0}); }
  return LMAP;
}
const ICO = d => `<svg viewBox="0 0 9 9" width="16" height="16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
const ICO_X = 'M1 1h2v1h1v1h1V2h1V1h2v2H7v1H6v1h1v1h1v2H6V7H5V6H4v1H3v1H1V6h1V5h1V4H2V3H1z';
const ICO_DOTS = 'M0 3h2v2H0zM3.5 3h2v2h-2zM7 3h2v2H7z';
// Petite croix et menu « ... » des bulles (hors du système d'actions : rien à sauvegarder)
document.addEventListener('click', e => {
  const t = e.target.closest('[data-pop]'); const open = document.querySelectorAll('.pop2 .ph-menu:not([hidden])');
  if (!t){ open.forEach(m => { if (!m.contains(e.target)) m.hidden = true; }); return; }
  e.preventDefault(); e.stopPropagation();
  if (t.dataset.pop === 'x') closePops();
  else { const m = t.parentNode.querySelector('.ph-menu'); m.hidden = !m.hidden; }
}, true);
function drawPins(){
  if (!LMAP) return; pinMarkers.forEach(m => m.remove()); pinMarkers = [];
  const vue = S.mapVue || 'etab'; if (vue === 'decouv') drawDec();
  (S.pins || []).forEach(p => {
    if (pinMode && pinMode.id === p.id) return;   // celle qu'on déplace est dessinée au centre
    if (vue === 'decouv' || (p.type === 'ville') !== (vue === 'villes')) return;   // chaque vue n'affiche que ses lieux
    const t = PT[p.type] || PT.autre;
    const media = p.photo ? `<img class="ph-pop" src="${p.photo}" alt="Photo" data-act="photoView" data-id="${p.id}">` : `<div class="ph-none">${pix(t.g, 3)}</div>`;
    const pop = new maplibregl.Popup({offset: 50, anchor: 'bottom', className: 'pop-wrap', maxWidth: '200px', closeButton: false}).setHTML(`<div class="pop pop2">
      <div class="pop-hd"><b>${esc(p.name)}</b><span class="pt">${esc(t.name.split(' (')[0])}</span></div>
      <div class="ph-wrap">${media}
        <button class="ph-ic sm ph-close" data-pop="x" aria-label="Fermer">${ICO(ICO_X)}</button>
        <button class="ph-ic sm ph-more" data-pop="more" aria-label="Options">${ICO(ICO_DOTS)}</button>
        <div class="ph-menu" hidden><button data-act="pinMove" data-id="${p.id}">Déplacer</button><button data-act="pinEdit" data-id="${p.id}">Modifier</button><button data-act="photoCam" data-id="${p.id}">${p.photo ? 'Changer la photo' : 'Prendre une photo'}</button><button class="dg" data-act="pinDel" data-id="${p.id}">Supprimer</button></div>
        ${p.type === 'maison' ? '<a class="pb pri cab-link pop-in" href="#cabane">Entrer</a>' : ''}
      </div></div>`);
    pop.on('open', () => LMAP.easeTo({center: [p.lng, p.lat], offset: [0, Math.max(0, Math.round(mapDiv.clientHeight / 2 - 62))], duration: 250}));   // la bulle tient au-dessus de l'épingle
    pinMarkers.push(new maplibregl.Marker({element: pinEl(p), anchor: 'bottom'})   // la pointe de l'épingle (bas de l'élément) est sur le lieu exact
      .setLngLat([p.lng, p.lat]).setPopup(p.type === 'ville' ? null : pop).addTo(LMAP));
  });
}
function drawMe(){
  if (!LMAP) return;
  if (!mePos){ if (meMarker){ meMarker.remove(); meMarker = null; } return; }
  if (!meMarker){ const d = document.createElement('div'); d.className = 'me'; d.innerHTML = avatarSVG(stageOf(snapshot().lv.for.lvl), 26);
    meMarker = new maplibregl.Marker({element: d, anchor: 'bottom'}).setLngLat([mePos[1], mePos[0]]).addTo(LMAP); }
  else meMarker.setLngLat([mePos[1], mePos[0]]);
}
let geoErr = "";   // "refus" si l'iPhone refuse la position (affiche la marche à suivre)
function geoStart(center){
  if (!navigator.geolocation || geoWatch != null) return;
  if (!window.isSecureContext) return;
  let first = center;
  const ok = pos => {
    const was = !!mePos; mePos = [pos.coords.latitude, pos.coords.longitude]; geoErr = ''; drawMe();
    if ((pos.coords.accuracy ?? 9999) <= 300 && fogAdd(mePos[0], mePos[1]) && !first) toast('Nouvelle zone dévoilée', '', 2000);
    decCheck(pos.coords.accuracy); if (!was){ clearTimeout(decT); decT = setTimeout(decScan, 800); }
    if (first && LMAP){ LMAP.jumpTo({center: [mePos[1], mePos[0]], zoom: Math.max(LMAP.getZoom(), 16)}); first = false; }
    if (!was && LMAP && (S.mapVue || 'etab') === 'decouv' && !first) LMAP.jumpTo({center: [mePos[1], mePos[0]], zoom: Math.max(LMAP.getZoom(), 15)});
    if (!was && route() === 'map') render();
  };
  const ko = err => {
    if (err.code === 1){ geoErr = 'refus'; geoStop(); S.geoOn = false; save(); toast('Position refusée par l\'iPhone', '', 3500); if (route() === 'map') render(); }
    else toast('Position pas encore trouvée, je réessaie…', '', 3000);   // délai dépassé ou position indisponible : on continue d'écouter
  };
  // 1er essai rapide (réseau/Wi-Fi, position récente acceptée), puis suivi continu plus précis
  navigator.geolocation.getCurrentPosition(ok, ko, {enableHighAccuracy: false, timeout: 30000, maximumAge: 120000});
  geoWatch = navigator.geolocation.watchPosition(ok, e => { if (e.code === 1) ko(e); else if (!mePos) ko(e); }, {enableHighAccuracy: true, maximumAge: 30000, timeout: 60000});
}
function geoStop(){ if (geoWatch != null){ navigator.geolocation.clearWatch(geoWatch); geoWatch = null; } }
// Attache la carte (créée une seule fois) à sa place dans l'onglet Map ; ailleurs, elle est rangée et la position n'est plus suivie
// Hauteur de la carte calculée pour que le haut fixe ne déborde jamais (Safari ne rétrécit pas toujours la carte tout seul)
function fitMap(){
  const box = document.querySelector('.map-box.real'), head = box && box.closest('.pane-head'); if (!head) return;
  const room = head.parentElement.clientHeight * 0.7 - (head.scrollHeight - box.offsetHeight) - 24;
  box.style.height = Math.round(Math.max(170, Math.min(360, innerHeight * 0.46, room))) + 'px';
  if (LMAP) LMAP.resize();
}
addEventListener('resize', () => { if (document.querySelector('.map-box.real')) fitMap(); });
document.fonts && document.fonts.ready.then(() => { if (document.querySelector('.map-box.real')) fitMap(); });
function mountMap(r){
  if (r !== 'map'){ geoStop(); mePos = null; if (meMarker){ meMarker.remove(); meMarker = null; } return; }
  const slot = document.getElementById('mapslot'); if (!slot || !ensureMap()) return;
  slot.appendChild(mapDiv); fitMap(); setTimeout(fitMap, 400);
  mapDiv.classList.toggle('nuit', skyMood() === 'nuit'); mapDiv.classList.toggle('placing', !!pinMode);
  LMAP.resize(); setTimeout(() => LMAP.resize(), 50);
  drawPins(); drawMe();
  if (S.geoOn) geoStart(false);
}
/* ---- v2.6 : photo pixelisée d'un établissement ----
   La caméra est lue dans une toute petite image (96 × 72), réduite à 64 couleurs avec une trame à l'ancienne :
   l'aperçu est déjà en pixels, et seule cette petite image est gardée (quelques Ko, dans la sauvegarde). */
const PH_W = 96, PH_H = 72;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function pixelize(src, sw, sh, out){
  const ctx = out.getContext('2d', {willReadFrequently: true});
  const k = Math.max(PH_W / sw, PH_H / sh), w = sw * k, h = sh * k;   // recadrage au centre, comme « cover »
  ctx.imageSmoothingEnabled = true; ctx.drawImage(src, (PH_W - w) / 2, (PH_H - h) / 2, w, h);
  const im = ctx.getImageData(0, 0, PH_W, PH_H), d = im.data;
  for (let y = 0; y < PH_H; y++) for (let x = 0; x < PH_W; x++){
    const i = (y * PH_W + x) * 4, t = (BAYER[(y % 4) * 4 + (x % 4)] / 16 - .5) * 64;
    for (let c = 0; c < 3; c++){ const v = Math.min(255, Math.max(0, d[i + c] * 1.06 + 4 + t)); d[i + c] = Math.round(v / 85) * 85; }
    d[i] = Math.min(255, d[i] + 8); d[i + 3] = 255;   // pointe de chaleur (parchemin)
  }
  ctx.putImageData(im, 0, 0);
}
let camStream = null, camLoop = 0;
function camStop(){ cancelAnimationFrame(camLoop); if (camStream){ camStream.getTracks().forEach(t => t.stop()); camStream = null; } }
function photoCam(pinId){
  const p = photoOwner(pinId); if (!p) return;
  document.querySelector('.modal')?.remove();
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="win dlg cam-dlg"><div class="ttl" style="color:var(--accent)">PHOTO · ${esc(p.name)}</div>
    <div class="cam-view"><canvas width="${PH_W}" height="${PH_H}"></canvas><video playsinline muted autoplay></video><div class="cam-msg small"></div></div>
    <div class="pbtns"><button class="btn pri full" data-c="shot" disabled>Prendre</button><button class="btn full" data-c="x">Annuler</button></div>
    <label class="btn sm ghost" style="text-align:center">Choisir une photo existante<input type="file" accept="image/*" hidden></label></div>`;
  document.body.appendChild(m);
  const cv = m.querySelector('canvas'), video = m.querySelector('video'), msg = m.querySelector('.cam-msg'), shot = m.querySelector('[data-c=shot]');
  let frozen = false;
  const close = () => { camStop(); m.remove(); };
  const keep = () => { p.photo = cv.toDataURL('image/png'); close(); toast('Photo enregistrée'); commit(); };
  const setFrozen = f => { frozen = f; shot.textContent = f ? 'Garder' : 'Prendre'; shot.dataset.c = f ? 'keep' : 'shot'; shot.classList.toggle('full', !f);
    let again = m.querySelector('[data-c=again]'); if (f && !again){ again = document.createElement('button'); again.className = 'btn'; again.dataset.c = 'again'; again.textContent = 'Reprendre'; shot.before(again); } else if (!f && again) again.remove(); };
  const loop = () => { if (!frozen && video.readyState >= 2) pixelize(video, video.videoWidth, video.videoHeight, cv); camLoop = requestAnimationFrame(loop); };
  m.addEventListener('click', ev => {
    ev.stopPropagation(); const c = ev.target.closest('[data-c]')?.dataset.c;
    if (c === 'x' || ev.target === m) close();
    else if (c === 'shot'){ setFrozen(true); play('quete'); }
    else if (c === 'again'){ setFrozen(false); if (!camStream) m.querySelector('input[type=file]').click(); }
    else if (c === 'keep') keep();
  });
  m.querySelector('input[type=file]').addEventListener('change', ev => {
    const f = ev.target.files[0]; if (!f) return; const img = new Image();
    img.onload = () => { pixelize(img, img.naturalWidth, img.naturalHeight, cv); URL.revokeObjectURL(img.src); shot.disabled = false; setFrozen(true); msg.textContent = ''; };
    img.src = URL.createObjectURL(f);
  });
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia){
    msg.textContent = 'Ouverture de la caméra…';
    navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: 'environment'}, width: {ideal: 640}, height: {ideal: 480}}, audio: false})
      .then(st => { if (!document.contains(m)){ st.getTracks().forEach(t => t.stop()); return; } camStream = st; video.srcObject = st; video.play().catch(() => {}); shot.disabled = false; msg.textContent = ''; loop(); })
      .catch(() => { msg.innerHTML = 'Caméra non autorisée.<br>Touche « Choisir une photo existante », ou autorise la caméra : Safari › aA › Réglages du site web › Caméra.'; });
  } else msg.textContent = 'Caméra indisponible ici : choisis une photo existante.';
}
function photoView(pinId){
  const p = photoOwner(pinId); if (!p || !p.photo) return;
  document.querySelector('.modal')?.remove();
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="win dlg ph-dlg"><div class="ttl" style="color:var(--accent)">${esc(p.name)}</div>
    <div class="ph-wrap"><img class="ph-big" src="${p.photo}" alt="">
      <button class="ph-ic ph-close" data-c="x" aria-label="Fermer">${ICO(ICO_X)}</button>
      <button class="ph-ic ph-more" data-c="more" aria-label="Options">${ICO(ICO_DOTS)}</button>
      <div class="ph-menu" hidden><button data-c="retake">Reprendre</button><button class="dg" data-c="del">Supprimer</button></div>
    </div></div>`;
  const menu = m.querySelector('.ph-menu'), del = m.querySelector('[data-c=del]');
  m.addEventListener('click', ev => {
    ev.stopPropagation(); const c = ev.target.closest('[data-c]')?.dataset.c;
    if (c === 'x' || ev.target === m) m.remove();
    else if (c === 'more'){ menu.hidden = !menu.hidden; delete del.dataset.sure; del.textContent = 'Supprimer'; }
    else if (c === 'retake'){ m.remove(); photoCam(p.id); }
    else if (c === 'del'){ if (del.dataset.sure){ delete p.photo; m.remove(); toast('Photo supprimée'); commit(); }
      else { del.dataset.sure = '1'; del.textContent = 'Sûr ?'; } }
    else if (!menu.hidden && !ev.target.closest('.ph-menu')) menu.hidden = true;
  });
  document.body.appendChild(m);
}
// Fenêtre d'ajout / modification d'un établissement : type (icônes) + nom libre
// « + Lieu » : d'abord choisir entre une ville (parchemin) et un établissement
const paysList = () => [...new Set((S.pins || []).filter(p => p.type === 'ville' && p.pays).map(p => p.pays))].sort((a, b) => a.localeCompare(b, 'fr'));
function pinChoice(){
  document.querySelector('.modal')?.remove();
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="win dlg pin-dlg"><div class="ttl" style="color:var(--accent)">AJOUTER</div>
    <div class="pbtns"><button class="btn add-ch" data-c="etab">${pix(PT.autre.g, 2.4)}<span>Un établissement</span></button><button class="btn add-ch" data-c="ville">${pix(PT.ville.g, 2.2)}<span>Une ville</span></button>
    <button class="btn full no" data-c="x">Annuler</button></div></div>`;
  m.addEventListener('click', ev => { ev.stopPropagation(); const c = ev.target.closest('[data-c]')?.dataset.c;
    if (c === 'x' || ev.target === m){ m.remove(); return; } if (!c) return;
    m.remove(); pinMode = {type: c === 'ville' ? 'ville' : (S.pins || []).some(x => x.type === 'maison') ? 'autre' : 'maison'};
    S.fold = S.fold || {}; S.fold.carte = true;
    if (LMAP) LMAP.jumpTo(mePos ? {center: [mePos[1], mePos[0]], zoom: Math.max(LMAP.getZoom(), 17)} : {zoom: Math.max(LMAP.getZoom(), 15)});
    render(); });
  document.body.appendChild(m);
}
function pinForm(id, latlng, ville){
  const p = id ? S.pins.find(x => x.id === id) : null; const isV = p ? p.type === 'ville' : !!ville;
  let type = isV ? 'ville' : p ? p.type : (S.pins || []).some(x => x.type === 'maison') ? 'logis' : 'maison';
  document.querySelector('.modal')?.remove();
  const m = document.createElement('div'); m.className = 'modal';
  const hasCab = (S.pins || []).some(x => x.type === 'maison' && x !== p);   // une seule cabane : la tienne
  const grid = () => PIN_TYPES.filter(t => t.k !== 'ville' && !(t.k === 'maison' && hasCab)).map(t => `<button class="ptype ${t.k === type ? 'on' : ''}" data-k="${t.k}" title="${esc(t.name)}">${pix(t.g, 2.4)}<span>${esc(t.name.split(' (')[0])}</span></button>`).join('');
  m.innerHTML = isV ? `<div class="win dlg pin-dlg"><div class="ttl" style="color:var(--accent)">${p ? 'MODIFIER LA VILLE' : 'NOUVELLE VILLE'}</div>
    <div class="row" style="gap:10px">${pix(PT.ville.g, 3)}<span class="small muted">Elle apparaît en parchemin dans la vue « Villes ».</span></div>
    <input class="pin-in" maxlength="40" placeholder="Nom de la ville, ex. Lausanne" value="${esc(p ? p.name : '')}">
    <input class="pays-in" maxlength="40" list="pays-list" placeholder="Pays, ex. Suisse" value="${esc(p && p.pays || '')}"><datalist id="pays-list">${paysList().map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    <div class="row"><button class="btn no grow">Annuler</button><button class="btn pri grow ok">Enregistrer</button></div></div>`
  : `<div class="win dlg pin-dlg"><div class="ttl" style="color:var(--accent)">${p ? 'MODIFIER' : 'NOUVEL ÉTABLISSEMENT'}</div>
    <div class="small muted">Type</div><div class="ptypes">${grid()}</div>
    <div class="small muted" id="ptname">${esc(PT[type].name)}</div>
    <input class="pin-in" maxlength="40" placeholder="Nom, ex. Hôpital de la ville" value="${esc(p ? p.name : '')}">
    <div class="row"><button class="btn no grow">Annuler</button><button class="btn pri grow ok">Enregistrer</button></div></div>`;
  m.addEventListener('click', ev => {
    ev.stopPropagation();
    const b = ev.target.closest('.ptype');
    if (b){ type = b.dataset.k; m.querySelectorAll('.ptype').forEach(x => x.classList.toggle('on', x === b)); m.querySelector('#ptname').textContent = PT[type].name; return; }
    if (ev.target.closest('.no') || ev.target === m){ m.remove(); return; }
    if (ev.target.closest('.ok')){
      let name = m.querySelector('.pin-in').value.trim(), pays = '';
      if (isV){ if (!name) return toast('Nom de la ville ?');
        pays = (m.querySelector('.pays-in').value || '').trim().replace(/\s+/g, ' ');
        if (!pays) return toast('Pays de la ville ?');
        const same = paysList().find(x => x.toLowerCase() === pays.toLowerCase()); pays = same || pays.charAt(0).toUpperCase() + pays.slice(1); }   // même orthographe que les pays déjà saisis
      name = name || PT[type].name.split(' (')[0];
      S.pins = S.pins || [];
      if (p){ p.type = type; p.name = name; if (isV) p.pays = pays; } else S.pins.push(Object.assign({id: uid(), type, name, lat: +latlng.lat.toFixed(6), lng: +latlng.lng.toFixed(6), d: today()}, isV ? {pays} : {}));
      S.mapVue = type === 'ville' ? 'villes' : 'etab';   // on montre la vue où le nouveau lieu apparaît
      m.remove(); toast(p ? (isV ? 'Ville modifiée' : 'Établissement modifié') : `${name} ajouté${isV ? 'e' : ''} à ta carte`); commit();
    }
  });
  document.body.appendChild(m); setTimeout(() => { const i = m.querySelector('.pin-in'); if (!p) i.focus(); }, 50);
}
const PIN_ACTS = {
  goMis(){ closePops(); setTimeout(() => document.getElementById('mis-sec')?.scrollIntoView({behavior:'smooth'}), 60); },
  geo(){ if (!navigator.geolocation) return toast('Position non disponible sur cet appareil');
    S.geoOn = true; if (geoWatch != null && mePos){ LMAP.easeTo({center: [mePos[1], mePos[0]], zoom: Math.max(LMAP.getZoom(), 16)}); return; } geoStart(true); toast('Recherche de ta position…'); },
  geoOff(){ S.geoOn = false; geoStop(); mePos = null; geoErr = ''; drawMe(); toast('Position coupée'); },
  // Placer / déplacer : l'épingle reste fixe au centre, on bouge et zoome la carte dessous, puis « Valider ici »
  pinAdd(){ closePops(); setTimeout(pinChoice, 0); },
  pinMove(el){ const p = (S.pins || []).find(x => x.id === el.dataset.id); if (!p) return; closePops(); pinMode = {type: p.type, id: p.id};
    if (LMAP) LMAP.jumpTo({center: [p.lng, p.lat], zoom: Math.max(LMAP.getZoom(), 17)}); },
  pinMe(){ if (mePos && LMAP) LMAP.easeTo({center: [mePos[1], mePos[0]]}); },
  pinCancel(){ pinMode = null; },
  vue(el){ closePops(); S.mapVue = el.dataset.v;
    if (S.mapVue !== 'decouv' || !LMAP) return;
    if (mePos && (S.decA || []).length) setTimeout(decFit, 50); else if (mePos) LMAP.jumpTo({center: [mePos[1], mePos[0]], zoom: Math.max(LMAP.getZoom(), 15)});
    else if (navigator.geolocation){ S.geoOn = true; geoStart(true); toast('Recherche de ta position…'); } },
  decFiche(el){ closePops(); const id = el.dataset.id; setTimeout(() => decFiche(id), 0); },
  decGo(el){ const f = (S.decF || []).find(x => x.id === el.dataset.id); if (f && LMAP){ S.mapVue = 'decouv'; mapGo(f); } },
  photoCam(el){ closePops(); const id = el.dataset.id; setTimeout(() => photoCam(id), 0); },
  photoView(el){ closePops(); const id = el.dataset.id; setTimeout(() => photoView(id), 0); },
  pinOk(){ if (!pinMode || !LMAP) return; const c = LMAP.getCenter(), m = pinMode; pinMode = null;
    if (m.id){ const p = S.pins.find(x => x.id === m.id); if (p){ p.lat = +c.lat.toFixed(6); p.lng = +c.lng.toFixed(6); toast(`${p.name} déplacé`); } }
    else setTimeout(() => pinForm(null, {lat: c.lat, lng: c.lng}, m.type === 'ville'), 0); },
  pinEdit(el){ closePops(); const id = el.dataset.id; setTimeout(() => pinForm(id), 0); },
  pinDel(el){ const p = (S.pins || []).find(x => x.id === el.dataset.id); if (!p) return;
    if (!sure(el, `Retirer « ${p.name} » de ta carte ?`, 'Oui, retirer')) return; closePops(); S.pins = S.pins.filter(x => x !== p); },
  pinGo(el){ const p = (S.pins || []).find(x => x.id === el.dataset.id); if (!p || !LMAP) return; S.mapVue = p.type === 'ville' ? 'villes' : 'etab'; mapGo(p); },
};

/* ================= Rendu et routage ================= */
const VIEWS = {jour:viewJour, fiche:viewFiche, force:viewForce, savoir:viewSavoir, sagesse:viewSagesse, strategie:viewStrategie, vitalite:viewVitalite, reglages:viewReglages, cabane:viewCabane, map:viewMap, marche:viewMarche};
const TABS = [['jour','Quêtes'],['map','Map'],['fiche','Fiche'],['cabane','Cabane']];
// Petite main de curseur RPG devant l'onglet actif
const HAND = (() => { const g = ['Xo...','Xoo..','Xooo.','Xoooo','Xooo.','Xoo..','Xo...']; let r = '';   // petit curseur de menu, cuivre doré
  for (const [x, y, c] of refine(g, {X:'#8a5a2b', o:'#d9a35a'})) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`;
  return `<svg class="hand" width="10" height="14" viewBox="0 0 10 14" aria-hidden="true">${r}</svg>`; })();
let lastLevels = null;
function route(){ const r = location.hash.slice(1).split('/')[0]; return VIEWS[r] ? r : 'jour'; }
const routeArg = () => decodeURIComponent(location.hash.slice(1).split('/')[1] || '');
/* v2.10.1 : bug iOS. Quand le clavier (ou la roue d'un menu) s'ouvre, Safari fait défiler toute la page pour montrer le champ ;
   à la fermeture, il la laisse parfois décalée : l'écran (en position fixe) est redessiné au bon endroit
   mais les zones de toucher restent décalées. On remet la page à zéro dès qu'aucun champ n'est actif. */
const vvFix = () => { const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  if (!document.body.classList.contains('has-scene') && !document.body.classList.contains('paned')) return;   // pages qui défilent normalement : on n'y touche pas
  if (window.scrollY || window.scrollX || document.documentElement.scrollTop || document.body.scrollTop){ window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; } };
document.addEventListener('focusout', () => { setTimeout(vvFix, 50); setTimeout(vvFix, 400); });
if (window.visualViewport) visualViewport.addEventListener('resize', () => setTimeout(vvFix, 80));
addEventListener('scroll', () => { clearTimeout(vvFix.t); vvFix.t = setTimeout(vvFix, 250); }, {passive: true});
function render(){
  // Séance d'un jour passé jamais commencée : on l'oublie
  if (S.cur && S.cur.date !== today() && !Object.values(S.cur.ex).some(e => e.sets.some(x => x))) S.cur = null;
  applyTheme();
  const snap = snapshot(), r = route();
  persoLvl = snap.perso;
  if (migrate213()) save();
  document.body.classList.toggle('has-scene', r === 'jour' || r === 'fiche'); document.body.dataset.route = r;
  const y = scroller().scrollTop;
  let html = VIEWS[r](snap, routeArg());
  // Pages d'attribut : l'en-tête (nom, niveau, XP) reste fixe, seul le contenu dessous défile
  const cut = html.indexOf('<!--/tete-->');
  if (cut > 0) html = `<div class="pane-head">${html.slice(0, cut)}</div><div class="pane-scroll"><div class="pane-inner">${html.slice(cut + 12)}</div></div>`;
  document.body.classList.toggle('paned', cut > 0 || r === 'jour' || r === 'fiche');
  document.documentElement.classList.toggle('locked', cut > 0 || r === 'jour' || r === 'fiche' || r === 'cabane');
  document.getElementById('app').innerHTML = html;
  drawWorld(r, snap);
  if (r === 'cabane') drawCab3d(snap); else cabOpen = null;
  drawRain(r);
  const parent = {force:'fiche', savoir:'fiche', sagesse:'fiche', strategie:'fiche', vitalite:'fiche', reglages:'fiche', marche:'map'}[r] || r;
  const misNew = ['w', 'm'].some(p => { const R = (S['m' + p] || {})[misKey(p)]; return !R || (R.pick == null && !R.seen); });   // nouvelles offres pas encore vues
  if (r === 'map') ['w', 'm'].forEach(p => { misRec(p).seen = true; });
  mountMap(r);
  if (r === 'map'){ save(); const mood = skyMood();
    document.querySelectorAll('canvas.mis-bg').forEach(c => missionScene(c, c.dataset.k, c.dataset.m || mood, c.dataset.s)); }
  document.getElementById('tabs').innerHTML = TABS.map(([k,l]) => `<a href="#${k}" class="${k===parent?'on':''}">${k===parent?HAND:''}${l}${k === 'map' && misNew && r !== 'map' ? '<b class="mdot"></b>' : ''}</a>`).join('');
  if (render.keepScroll) scroller().scrollTop = y; render.keepScroll = false;
  setTimeout(vvFix, 0);   // un champ remplacé par le rendu ne déclenche pas toujours « focusout »
  // Montée de niveau ?
  if (lastLevels){ for (const s of STATS) if (s.k !== 'vit' && snap.lv[s.k].lvl > lastLevels[s.k]) toast(`★ ${s.name} niveau ${snap.lv[s.k].lvl} ! ★`, 'lvl', 4000); }
  if (lastLevels && snap.perso > lastLevels.perso){
    const rw = REWARDS.filter(i => i.lvl > lastLevels.perso && i.lvl <= snap.perso).map(i => i.label).join(', ');
    const cab = CABANE.filter(o => o.lvl > lastLevels.perso && o.lvl <= snap.perso).map(o => o.name).join(', ');
    toast(`★ Niveau ${snap.perso} !${rw ? ' Récompense : ' + rw : ''}${cab ? ' · Cabane : ' + cab + ' débloqué' : ''} ★`, 'lvl', 5000);
  }
  lastLevels = Object.fromEntries(STATS.map(s => [s.k, snap.lv[s.k].lvl])); lastLevels.perso = snap.perso;
}
function commit(){ save(); render.keepScroll = true; render(); }
/* ---- Sons choisis (voir sons.js) ---- */
const SOUND_PICK = {pixel: {quete:'A', onglet:'B', attribut:'B', niveau:'B', cabane:'A', texte:'A'}};
function play(action){
  if (S.sound === false || typeof SOUNDS === 'undefined') return;
  try { const t = theme(); playSound(SOUNDS[t][action][SOUND_PICK[t][action]]); } catch {}
}
// Après une action : son de niveau si une stat ou le perso monte, sinon son de quête si de l'XP a été gagnée
function feedback(before){
  const after = snapshot();
  const up = after.perso > before.perso || STATS.some(s => after.lv[s.k].lvl > before.lv[s.k].lvl);
  const gained = Object.keys(after.tot).some(k => after.tot[k] > before.tot[k]);
  if (up) play('niveau'); else if (gained) play('quete');
}
document.addEventListener('click', e => {
  if (e.target.closest('nav.tabs a')) play('onglet');
  else if (e.target.closest('a.stat-link')) play('attribut');
  else if (e.target.closest('a.cab-hit') || e.target.closest('a.cab-link')) play('cabane');
}, true);
let toastT;
function toast(msg, cls='', ms=2200){
  document.querySelector('.toast')?.remove(); clearTimeout(toastT);
  const d = document.createElement('div'); d.className = 'toast ' + cls; d.textContent = msg; document.body.appendChild(d);
  toastT = setTimeout(() => d.remove(), ms);
}
const val = name => { const el = document.querySelector(`[data-in="${name}"]`); return el ? el.value.trim() : ''; };

/* ================= Actions ================= */
const ACTS = {
  rest(){ if (!S.rest.includes(today())) S.rest.push(today()); },
  unrest(){ S.rest = S.rest.filter(d => d !== today()); },
  revN(el){ const n = +el.dataset.n, t = today(), c = revOf(t); S.revb = S.revb || {}; S.revb[t] = c >= n ? n-1 : n; if (S.revb[t] > c) toast(`+${(S.revb[t]-c)*RULES.revBloc} XP Savoir`); if (!S.revb[t]) delete S.revb[t]; },
  revPlus(){ const t = today(); S.revb = S.revb || {}; S.revb[t] = revOf(t) + 1; toast(`+${RULES.revBloc} XP Savoir`); },
  revMinus(){ const t = today(); S.revb = S.revb || {}; S.revb[t] = Math.max(0, revOf(t) - 1); if (!S.revb[t]) delete S.revb[t]; },
  cabAdd(el){ const o = CABANE.find(x => x.k === el.dataset.k); if (!o || persoLvl < o.lvl) return;
    S.cabane = S.cabane || {}; S.cabane[o.k] = true; toast(`${o.name} ajouté à ta cabane !`); },
  tqAdd(){ const text = val('tqtext'); if (!text) return toast('Écris ta quête'); const d = addDays(today(), 1);
    S.tquests = (S.tquests || []).filter(x => x.date !== d); S.tquests.push({id:uid(), date:d, stat: val('tqstat') || 'sag', text, done:null, at: Date.now()}); toast('Quête prête pour demain'); },
  tqDel(el){ const q = S.tquests.find(x => x.id === el.dataset.id); S.tquests = S.tquests.filter(x => x !== q); setTimeout(() => { const i = document.querySelector('[data-in=tqtext]'); if (i && q) { i.value = q.text; document.querySelector('[data-in=tqstat]').value = q.stat; } }, 0); },
  tqDone(el){ const q = S.tquests.find(x => x.id === el.dataset.id); q.done = q.done ? null : today(); if (q.done) toast(`Quête réussie ! +${RULES.queteDemain} XP`); },
  dqEdit(){ dqEditing = !dqEditing; dqEditId = null; },
  dqHide(el){ const k = el.dataset.k; S.dqHide = S.dqHide || {}; if (S.dqHide[k]) delete S.dqHide[k]; else S.dqHide[k] = true; },
  dqAdd(){ const text = val('dqnew'); if (!text) return toast('Écris ta quête'); S.dq = S.dq || [];
    if (S.dq.length >= DQ_MAX) return toast(`${DQ_MAX} quêtes maximum`);
    const xp = Math.max(0, Math.min(100, Math.round(parseFloat(val('dqnewx')) || 0))); if (!xp) return toast('Indique l\'XP (de 1 à 100)');
    S.dq.push({id: uid(), text, stat: val('dqnews') || 'for', xp}); toast('Quête quotidienne créée'); },
  dqModify(el){ dqEditId = el.dataset.id || null; },
  dqSave(el){ const x = (S.dq || []).find(q => q.id === el.dataset.id); if (!x) return;
    const text = val('dqt-' + x.id); if (!text) return toast('Écris ta quête');
    const xp = Math.max(0, Math.min(100, Math.round(parseFloat(val('dqx-' + x.id)) || 0))); if (!xp) return toast('Indique l\'XP (de 1 à 100)');
    Object.assign(x, {text, stat: val('dqs-' + x.id) || x.stat, xp}); dqEditId = null; toast('Quête modifiée'); },
  dqDel(el){ const x = (S.dq || []).find(q => q.id === el.dataset.id); if (!x) return;
    if (!sure(el, `Supprimer la quête quotidienne « ${x.text} » ? Elle ne reviendra plus. L'XP des jours déjà validés est gardée.`)) return;
    S.dq = S.dq.filter(q => q !== x); },
  dqToggle(el){ const x = (S.dq || []).find(q => q.id === el.dataset.id); if (!x) return; const t = today();
    S.dqDone = S.dqDone || {}; const d = S.dqDone[t] = S.dqDone[t] || {};
    if (d[x.id]) delete d[x.id]; else { d[x.id] = {text: x.text, stat: x.stat, xp: x.xp}; toast(`+${x.xp} XP ${STATS.find(s=>s.k===x.stat).name}`); }
    if (!Object.keys(d).length) delete S.dqDone[t]; },
  mqAdd(el){ const t = el.dataset.t, text = val('mq-' + t); if (!text) return toast('Écris ta quête');
    const xp = Math.max(0, Math.min(100, Math.round(parseFloat(val('mqx-' + t)) || 0)));
    if (!xp) return toast('Indique l\'XP (de 1 à 100)');
    S.mquests = S.mquests || []; S.mquests.push({id: uid(), type: t, text, stat: val('mqs-' + t) || 'sag', xp, done: null}); toast('Quête créée'); },
  mqDone(el){ const q = (S.mquests || []).find(x => x.id === el.dataset.id); if (q) q.done = q.done ? null : today(); },
  mqDel(el){ const q = (S.mquests || []).find(x => x.id === el.dataset.id); if (q && sure(el, `Supprimer la quête « ${q.text} » ?${q.done ? ' Son XP part avec.' : ''}`)) S.mquests = S.mquests.filter(x => x !== q); },
  tqRemove(el){ const q = (S.tquests || []).find(x => x.id === el.dataset.id); if (q && sure(el, `Supprimer la quête de demain « ${q.text} » ?`)) S.tquests = S.tquests.filter(x => x !== q); },
  grade(el){ S.grade = S.grade || {}; const d = el.dataset.d, g = el.dataset.g;
    if (S.grade[d] === g) delete S.grade[d]; else { S.grade[d] = g; { const tr = tierOf(); toast(`${g} noté · rang ${tr.letter}-tier`); }; } },
  sound(){ S.sound = S.sound === false; if (S.sound) setTimeout(() => play('quete'), 50); },
  outfit(el){ S.outfit = Object.assign({}, S.outfit, {[el.dataset.part]: el.dataset.v}); },
  pages(el){
    const id = el.dataset.id || (S.books.find(b => !b.done) || {}).id; if (!id) return;
    const n = +el.dataset.n; S.pages.push({id:uid(), date:today(), book:id, n}); toast(`+${n} XP Sagesse`);
  },
  pagesq(el){
    const id = el.dataset.id || (S.books.find(b => !b.done) || {}).id; if (!id) return;
    const n = parseInt(val(el.dataset.id ? 'pg-'+id : 'pagesq')); if (!(n > 0)) return toast('Nombre de pages ?');
    S.pages.push({id:uid(), date:today(), book:id, n}); toast(`+${n} XP Sagesse`);
  },
  recAdd(){ const name = val('rname'); if (!name) return toast('Nom du plat ?'); if (!recIcon) return toast('Choisis une icône');
    S.recettes = S.recettes || []; if (S.recettes.some(r => r.name.toLowerCase() === name.toLowerCase())) return toast('Ce plat est déjà dans ton livre');
    S.recettes.push({id: uid(), name, icon: recIcon, date: today()}); recIcon = null; play('quete'); toast(`${name} ajouté au livre de recettes`); },
  recDel(el){ const r = (S.recettes || []).find(x => x.id === el.dataset.id); if (!r || !sure(el, `Retirer « ${r.name} » du livre de recettes ?`, 'Oui, retirer')) return; S.recettes = S.recettes.filter(x => x !== r); },
  pagesw(el){ const w = document.querySelector(`.wheel[data-wheel="${el.dataset.id}"]`); if (!w) return; const n = wheelSel(w) - +w.dataset.base; if (!(n > 0)) return;
    S.pages.push({id:uid(), date:today(), book:el.dataset.id, n}); toast(`+${n} page${n > 1 ? 's' : ''} · +${n * RULES.page} XP Sagesse`); },
  delPages(el){ const p = S.pages.find(p => p.id === el.dataset.id); if (p && sure(el, `Supprimer ces ${p.n} pages et leur XP ?`)) S.pages = S.pages.filter(x => x !== p); },
  addBook(){ const title = val('btitle'); if (!title) return toast('Titre ?'); S.books.push({id:uid(), title, total: parseInt(val('btotal')) || 0, done:null}); },
  editBook(el){ editingBook = el.dataset.id || null; },
  linkEdit(el){ editingLink = el.dataset.id || null; },
  linkSave(el){ const c = S.courses.find(x => x.id === el.dataset.id); if (!c) return; const u = val('curl-' + c.id);
    c.url = u && !/^[a-z][a-z0-9+.-]*:/i.test(u) ? 'https://' + u : u; editingLink = null; toast(u ? 'Lien enregistré' : 'Lien retiré'); },
  saveBook(el){ const b = S.books.find(b => b.id === el.dataset.id); if (!b) return;
    const title = val('ebt-' + b.id); if (!title) return toast('Titre ?');
    b.title = title; b.total = parseInt(val('ebp-' + b.id)) || 0; editingBook = null; toast('Livre modifié'); },
  delBook(el){ const b = S.books.find(b => b.id === el.dataset.id); if (!b) return;
    const n = S.pages.filter(p => p.book === b.id).reduce((a,p) => a + p.n, 0);
    const xp = n * RULES.page + (b.done ? RULES.livre : 0);
    if (!sure(el, `Supprimer « ${b.title} » ?${xp ? ` Ses ${n} pages lues${b.done ? ' et le bonus de livre fini' : ''} seront retirées : −${xp} XP Sagesse.` : ''} Pour juste changer le nom, utilise « Modifier ».`)) return;
    S.books = S.books.filter(x => x !== b); S.pages = S.pages.filter(p => p.book !== b.id); if (editingBook === b.id) editingBook = null; },
  finishBook(el){ const b = S.books.find(b => b.id === el.dataset.id); b.done = today(); toast(`Livre fini ! +${RULES.livre} XP`); },
  unfinishBook(el){ S.books.find(b => b.id === el.dataset.id).done = null; },
  puz(){ S.puzzles.push({id:uid(), date:today()}); toast(`+${RULES.puzzles} XP Stratégie`); },
  puzY(){ S.puzzles.push({id:uid(), date:addDays(today(),-1)}); toast('Ajouté à hier'); },
  puzN(el){ const n = +el.dataset.n, t = today(), c = S.puzzles.filter(p => p.date === t).length, want = c >= n ? n-1 : n;
    for (let k = c; k < want; k++) S.puzzles.push({id:uid(), date:t});
    for (let k = c; k > want; k--){ const i = S.puzzles.map(p => p.date).lastIndexOf(t); if (i >= 0) S.puzzles.splice(i, 1); }
    if (want > c) toast(`+${(want-c)*RULES.puzzles} XP Stratégie`); },
  unpuz(){ const i = S.puzzles.map(p => p.date).lastIndexOf(today()); if (i >= 0) S.puzzles.splice(i, 1); },
  elo(){ const v = parseInt(val('elo')); if (!(v > 0)) return toast('Elo ?'); const t = today(); S.elo = S.elo.filter(e => e.date !== t); S.elo.push({date:t, v}); },
  addCourse(el){ const name = val('cname'); if (!name) return toast('Nom du cours ?'); S.courses.push({id:uid(), name, url: val('curl'), folder: el.dataset.f || null, steps:{lu:null,fiche:null,quiz:null,rev:null}}); },
  addFolder(el){ const name = val('fname'); if (!name) return toast('Nom du dossier ?'); S.folders.push({id:uid(), name, parent: el.dataset.f || null}); },
  delFolder(el){
    const ids = []; const walk = id => { ids.push(id); S.folders.filter(f => f.parent === id).forEach(f => walk(f.id)); }; walk(el.dataset.id);
    const nc = S.courses.filter(c => ids.includes(c.folder)).length, nf = ids.length - 1;
    const f0 = S.folders.find(f => f.id === el.dataset.id); if (!f0) return;
    const msg = nc || nf ? `Supprimer le dossier « ${f0.name} » ? Il contient ${nc} cours et ${nf} sous-dossier(s), qui partent avec, ainsi que l'XP de ces cours.` : `Supprimer le dossier « ${f0.name} » ?`;
    if (!sure(el, msg)) return;
    S.folders = S.folders.filter(f => !ids.includes(f.id)); S.courses = S.courses.filter(c => !ids.includes(c.folder));
    if (ids.includes(routeArg())) location.hash = f0.parent ? 'savoir/' + f0.parent : 'savoir';
  },
  delCourse(el){ const c = S.courses.find(c => c.id === el.dataset.id); if (c && sure(el, `Supprimer le cours « ${c.name} » et son XP ?`)) S.courses = S.courses.filter(x => x !== c); },
  step(el){ const c = S.courses.find(c => c.id === el.dataset.id), k = el.dataset.k;
    if (c.steps[k]) { c.steps[k] = null; } else { c.steps[k] = today(); toast(`+${RULES.etapeCours} XP Savoir`); } },
  addExam(){ const name = val('ename'); if (!name) return toast('Nom de l\'examen ?'); S.exams.push({id:uid(), name, passed:null}); },
  examOk(el){ S.exams.find(x => x.id === el.dataset.id).passed = today(); toast(`Examen réussi ! +${RULES.examen} XP`); },
  examUndo(el){ S.exams.find(x => x.id === el.dataset.id).passed = null; },
  delExam(el){ const x = S.exams.find(x => x.id === el.dataset.id); if (x && sure(el, `Supprimer l'examen « ${x.name} » ?`)) S.exams = S.exams.filter(y => y !== x); },
  exOk(el){ const e = ensureCur().ex[el.dataset.id]; const on = e.sets.every(x => x === 1); e.sets = e.sets.map(() => on ? 0 : 1); },
  exKo(el){ const e = ensureCur().ex[el.dataset.id]; const on = e.sets.some(x => x === 2); e.sets = e.sets.map((x,i) => on ? 0 : (i === e.sets.length-1 ? 2 : 1)); },
  run(el){ const i = +el.dataset.i, w = doneToday();
    if (w && !S.cur){ w.run = w.run || [false,false]; w.run[i] = !w.run[i]; if (w.run[i]) toast(`+${RULES.course} XP Force`); }
    else { const c = ensureCur(); c.run = c.run || [false,false]; c.run[i] = !c.run[i]; } },
  type(el){ const c = S.cur; if (c && Object.values(c.ex).some(e => e.sets.some(x => x)) && !sure(el, 'Changer de séance efface les séries cochées. Continuer ?', 'Oui, changer')) return; setCurType(el.dataset.t); },
  finish(){ ensureCur(); const w = finishSession(); if (w) { toast(`Séance terminée ! +${RULES.seance + bonusXP(w)} XP`); scroller().scrollTop = 0; } },
  prot(){ const w = doneToday(); if (w && !S.cur){ w.prot = !w.prot; if (w.prot) toast(`+${RULES.proteine} XP Force`); } else { const c = ensureCur(); c.prot = !c.prot; } },
  exAdd(el){
    const t = el.dataset.t, name = val('exname'); if (!name) return toast("Nom de l'exercice ?");
    const kind = val('exkind') || undefined, simple = kind === 'simple';
    const sets = simple ? 1 : Math.max(1, Math.min(10, parseInt(val('exsets')) || 3)), reps = simple ? 0 : Math.max(1, Math.min(300, parseInt(val('exreps')) || 8));
    S.prog = S.prog || {}; const P = S.prog[t] = S.prog[t] || {ex:[]};
    const known = knownExercises().get(name.toLowerCase());
    const id = known ? known[0] : 'x' + uid();
    if (P.ex.some(e => e[0] === id)) return toast('Déjà dans cette séance');
    const def = [id, known ? known[1] : name, sets, reps]; if (kind) def.push(kind);
    P.ex.push(def);
    if (S.cur && S.cur.type === t) S.cur.ex[id] = {kg: S.loads[id] ?? (lastOf(id) || {}).kg ?? null, sets: Array(sets).fill(0)};
    toast(known ? `${def[1]} ajouté · historique repris` : `${def[1]} ajouté à ${sessName(t)}`);
  },
  exRemove(el){
    const t = el.dataset.t, id = el.dataset.id, P = progOf(t), e = P.ex.find(e => e[0] === id); if (!e) return;
    if (!sure(el, `Retirer « ${e[1]} » de la séance ${sessName(t)} ? Ton historique et tes records sont gardés.`, 'Oui, retirer')) return;
    P.ex = P.ex.filter(x => x !== e);
    if (S.cur && S.cur.type === t) delete S.cur.ex[id];
  },
  abandon(el){ if (sure(el, 'Effacer la séance en cours ?', 'Oui, effacer')) S.cur = null; },
  undoWorkout(el){
    const w = doneToday(); if (!w || !sure(el, 'Annuler la séance du jour ? Tu pourras la refaire.', 'Oui, annuler')) return;
    S.workouts = S.workouts.filter(x => x !== w);
    S.cur = {date:w.date, type:w.type, run:w.run, prot:!!w.prot, ex:{}};
    for (const [id,,n] of progOf(w.type).ex) S.cur.ex[id] = w.ex[id] ? {kg:w.ex[id].kg, sets:[...w.ex[id].sets]} : {kg:S.loads[id] ?? null, sets:Array(n).fill(0)};
    for (const id in w.ex) S.loads[id] = w.ex[id].kg;
  },
  export(){
    const name = `life-rpg-${today()}.json`, txt = JSON.stringify(S, null, 1);
    // iPhone : feuille de partage (Enregistrer dans Fichiers, AirDrop…). Mac : téléchargement classique.
    try {
      const file = new File([txt], name, {type:'application/json'});
      if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({files:[file]})) { navigator.share({files:[file], title:name}).catch(() => {}); return; }
    } catch {}
    const blob = new Blob([txt], {type:'application/json'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },
  reset(el){ if (sure(el, 'Tout effacer ? Toutes tes données partent, sans retour. Exporte une sauvegarde avant si tu veux la garder.', 'Oui, tout effacer')) { S = blank(); lastLevels = null; } },
};
Object.assign(ACTS, SHOP_ACTS, PIN_ACTS);
/* Fenêtre de confirmation (style de l'appli) : Oui en rouge, Non en vert */
function sure(el, msg, yes = 'Oui, supprimer'){
  if (el && el._ok) { el._ok = false; return true; }   // deuxième passage, après « Oui »
  document.querySelector('.modal')?.remove();
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="win dlg"><div class="ttl" style="color:var(--accent)">CONFIRMER</div><div class="dmsg">${esc(msg)}</div>
    <div class="row"><button class="btn no grow">Non</button><button class="btn yes grow">${esc(yes)}</button></div></div>`;
  const close = () => m.remove();
  m.addEventListener('click', ev => {
    ev.stopPropagation(); ev.preventDefault();
    if (ev.target.closest('.yes')){ close(); el._ok = true; const before = snapshot(); ACTS[el.dataset.act](el); commit(); feedback(before); }
    else if (ev.target.closest('.no') || ev.target === m) close();
  });
  document.body.appendChild(m); setTimeout(() => m.querySelector('.no').focus(), 0);
  return false;
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled || el.closest('.modal')) return;
  e.preventDefault(); const before = snapshot(); ACTS[el.dataset.act]?.(el); commit(); feedback(before);
});
document.addEventListener('change', e => {
  const el = e.target, k = el.dataset.in; if (!k) return; const before = snapshot();
  const num = parseFloat(String(el.value).replace(',', '.'));
  if (k === 'kcal' || k === 'kcalY'){ const d = k === 'kcal' ? today() : addDays(today(), -1); if (num > 0) S.kcal[d] = Math.round(num); else delete S.kcal[d]; }
  else if (k === 'kg'){ const c = ensureCur(); c.ex[el.dataset.id].kg = isNaN(num) ? null : num; }
  else if (k === 'load'){ if (isNaN(num)) delete S.loads[el.dataset.id]; else S.loads[el.dataset.id] = num;
    if (S.cur && S.cur.ex[el.dataset.id] && !S.cur.ex[el.dataset.id].sets.some(x => x)) S.cur.ex[el.dataset.id].kg = isNaN(num) ? null : num; }
  else if (k === 'sommeil'){ if (!cabItems(persoLvl).lit) return; S.sommeil = S.sommeil || {}; if (num > 0 && num <= 24) S.sommeil[today()] = Math.round(num*4)/4; else { delete S.sommeil[today()]; if (String(el.value).trim()) toast('Entre un nombre d\'heures, ex. 7,5'); } }
  else if (k === 'journal'){ saveJournal(el); return; }
  else if (k === 'poids'){ S.poids = S.poids || {}; if (num > 0 && num < 400) S.poids[today()] = Math.round(num*10)/10; else delete S.poids[today()]; }
  else if (k === 'name'){ S.name = el.value.trim() || 'Boss'; }
  else if (k === 'import'){
    const f = el.files[0]; if (!f) return;
    f.text().then(txt => { try { const d = JSON.parse(txt); if (!d || d.v !== 1) throw 0; S = Object.assign(blank(), d); S.mig06 = false; migrate(); S.mig14 = false; migrate14(); fixCur(); lastLevels = null; commit(); toast('Sauvegarde importée'); } catch { toast('Fichier invalide'); } });
    return;
  }
  else return;   // champs de saisie libre (nom de cours…) : lus au clic sur le bouton
  commit(); feedback(before);
});
// Entrée dans un champ « OK » déclenche le bouton voisin
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return; const el = e.target; if (!el.dataset?.in) return;
  const btn = el.parentElement.querySelector('[data-act]'); if (btn) { e.preventDefault(); el.dispatchEvent(new Event('change', {bubbles:true})); btn.click(); }
});
window.addEventListener('hashchange', () => { window.scrollTo(0,0); document.getElementById('app').scrollTop = 0; render(); });
// Repasser sur l'appli le lendemain : rafraîchir la date
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

/* Petite animation de l'avatar sur la Fiche, toutes les ~20 s (pouce, clin d'œil, biceps) */
let poseI = 0;
// Joue une pose (pouce, clin d'œil, biceps ; bâillement en C-tier) avec un petit saut, puis revient à la normale
function animAvatar(el, size){
  if (!el || el.classList.contains('anim')) return;
  const st = stageOf(snapshot().lv.for.lvl), tr = curTier();
  const seq = tr === 'C' ? ['yawn', 'thumb', 'yawn'] : ['thumb', 'wink', 'flex'];   // C : fatigué, il bâille
  const pose = seq[poseI++ % 3], hop = tr === 'C' ? 'hop-soft' : tr === 'S' ? 'hop-big' : 'hop';
  el.innerHTML = avatarSVG(st, size, S.outfit, pose, tr); el.classList.add(hop, 'anim');
  setTimeout(() => { el.classList.remove(hop, 'anim'); if (document.contains(el)) el.innerHTML = avatarSVG(st, size); }, 900);
}
setInterval(() => { if (!document.hidden) animAvatar(document.getElementById('hero'), 72); }, 20000);
// Toucher le perso du paysage (Quêtes) : il fait une petite animation
document.addEventListener('click', e => { if (e.target.closest('.av-hit')) { e.stopPropagation(); e.preventDefault(); animAvatar(document.querySelector('#scene .sc-av'), 44); } }, true);
load(); migrate(); migrate14(); fixCur(); render();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js', {updateViaCache:'none'});
