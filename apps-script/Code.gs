/**
 * Rassas Stock — passerelle Google Sheets
 * ----------------------------------------
 * Ce script relie l'outil Rassas Stock à ce fichier Google Sheets :
 *  - onglet « Inventaire »        : la liste des articles (lignes vertes = articles prêts)
 *  - onglet « Mouvements outil »  : le journal des entrées, sorties, retours et comptages
 *  - onglet « Projets outil »     : les fiches projet
 * Après chaque enregistrement, il met à jour les colonnes « Entrée », « Sortie »
 * et « Quantité totale actualisée » de l'onglet Inventaire.
 *
 * Installation : Extensions > Apps Script, coller ce fichier, changer CODE_ACCES,
 * puis Déployer > Nouveau déploiement > Application Web
 * (Exécuter en tant que : moi ; Accès : tout le monde).
 */

// Code d'accès demandé une fois sur chaque appareil. Changez-le !
const CODE_ACCES = "CHANGEZ-MOI";

const T_INV = "Inventaire";
const T_MV = "Mouvements outil";
const T_PJ = "Projets outil";

const MV_HEAD = ["Date", "REF", "Article", "Zone", "Type", "Quantité saisie", "Unité saisie", "Variation du stock", "Unité du stock", "Affectation", "Identifiant",
  "ID article", "Prix unitaire", "Fournisseur", "Lot", "Péremption", "N° BL", "Étape", "Remarque", "Saisi par", "Archive", "Source"];
const PJ_HEAD = ["ID", "Code", "Nom", "Client", "Statut", "Surface (m²)", "Début", "Fin", "Données (ne pas modifier)"];
const TYPE_FR = { in: "Entrée", out: "Sortie", ret: "Retour", inv: "Comptage" };
const SIGN = { in: 1, out: -1, ret: 1 };

/* ---------- Entrées HTTP ---------- */
function doGet(e) {
  const p = (e && e.parameter) || {};
  ART_CACHE = null;
  if (p.code !== CODE_ACCES) return out_({ ok: false, error: "code" });
  return out_(withLock_(() => ({ ok: true, data: load_() })));
}

function doPost(e) {
  let body = {};
  try { body = JSON.parse(e.postData.contents || "{}"); } catch (err) { return out_({ ok: false, error: "json" }); }
  if (body.code !== CODE_ACCES) return out_({ ok: false, error: "code" });
  ART_CACHE = null;
  return out_(withLock_(() => {
    const done = [];
    (body.ops || []).forEach(op => { apply_(op); done.push(op.k); });
    refreshTotals_();
    return { ok: true, done: done, data: body.reload ? load_() : null };
  }));
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function withLock_(fn) {
  const l = LockService.getDocumentLock();
  if (!l.tryLock(20000)) return { ok: false, error: "busy" };
  try { return fn(); } catch (err) { return { ok: false, error: String(err && err.message || err) }; } finally { l.releaseLock(); }
}

/* ---------- Outils ---------- */
const ss_ = () => SpreadsheetApp.getActiveSpreadsheet();
function sheet_(name, head) {
  let sh = ss_().getSheetByName(name);
  if (!sh) { sh = ss_().insertSheet(name); }
  if (head) {
    if (sh.getMaxColumns() < head.length) sh.insertColumnsAfter(sh.getMaxColumns(), head.length - sh.getMaxColumns());
    const cur = sh.getRange(1, 1, 1, head.length).getDisplayValues()[0];
    if (cur.some((x, i) => !x && head[i])) { sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight("bold"); sh.setFrozenRows(1); }
  }
  return sh;
}
function num_(s) { if (s === "" || s == null) return 0; const v = parseFloat(String(s).replace(/\s/g, "").replace(",", ".")); return isNaN(v) ? 0 : v; }
function pad_(n) { return (n < 10 ? "0" : "") + n; }
// Accepte « 2026-12-14T11:35 », « 2026-12-14 11:35 », « 14/12/2026 11:35 », « 14/12/2026 »
function iso_(s) {
  s = String(s || "").trim(); if (!s) return "";
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/);
  if (m) return m[1] + "-" + m[2] + "-" + m[3] + "T" + pad_(+(m[4] || 0)) + ":" + (m[5] || "00");
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (m) return m[3] + "-" + pad_(+m[2]) + "-" + pad_(+m[1]) + "T" + pad_(+(m[4] || 0)) + ":" + (m[5] || "00");
  return s;
}
function frDate_(iso) { const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/); return m ? m[3] + "/" + m[2] + "/" + m[1] + (m[4] ? " " + m[4] + ":" + m[5] : "") : String(iso || ""); }
function isGreen_(hex) {
  const m = String(hex || "").match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i); if (!m) return false;
  const r = parseInt(m[1], 16) / 255, g = parseInt(m[2], 16) / 255, b = parseInt(m[3], 16) / 255;
  return g > 0.6 && g - r > 0.05 && g - b > 0.05;
}
function uid_(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function list_(s) { return String(s || "").split(/\s*[,;\/]\s*/).map(x => x.trim()).filter(String); }

/* Colonnes de l'onglet Inventaire, retrouvées par leur titre */
function invCols_(sh) {
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(h => h.replace(/\s+/g, " ").trim().toLowerCase());
  const find = (re, dflt) => { const i = head.findIndex(h => re.test(h)); return i >= 0 ? i : dflt; };
  const c = {
    ref: find(/^ref/, 0), name: find(/^nom du produit/, 1), zone: find(/^zone/, 2), place: find(/^emplacement/, 3), fam: find(/^famille/, 4), usage: find(/^utilis/, 5),
    cond: find(/^conditionnement$/, 6), per: find(/^contenu/, 7), unit: find(/^unit/, 8), cdate: find(/^date du comptage/, 9), total: find(/^quantit. totale \(auto/, 13),
    sup: find(/^fournisseur/, 16), price: find(/^prix/, 17), resv: find(/^r.serv/, 18), proj: find(/^si oui/, 19), notes: find(/^remarques/, 20),
    ein: find(/^entr.e$/, -1), eout: find(/^sortie$/, -1), qty: find(/^quantit. totale actualis/, -1), id: find(/^id outil/, -1), min: find(/^seuil/, -1)
  };
  let add = [];
  if (c.ein < 0) add.push(["ein", "Entrée"]);
  if (c.eout < 0) add.push(["eout", "Sortie"]);
  if (c.qty < 0) add.push(["qty", "Quantité totale actualisée"]);
  if (c.id < 0) add.push(["id", "ID outil"]);
  if (c.min < 0) add.push(["min", "Seuil d'alerte"]);
  if (add.length) {
    let last = sh.getLastColumn();
    if (sh.getMaxColumns() < last + add.length) sh.insertColumnsAfter(sh.getMaxColumns(), last + add.length - sh.getMaxColumns());
    add.forEach(([k, t], i) => { c[k] = last + i; sh.getRange(1, last + i + 1).setValue(t).setFontWeight("bold"); });
  }
  return c;
}

/* ---------- Lecture complète ---------- */
function isFresh_() {
  const sh = sheet_(T_INV), c = invCols_(sh), n = Math.max(1, sh.getLastRow() - 1);
  return !sh.getRange(2, c.id + 1, n, 1).getDisplayValues().some(r => r[0]);
}
function load_() {
  if (isFresh_()) return { fresh: true, at: new Date().toISOString() };
  const sh = sheet_(T_INV), c = invCols_(sh);
  const n = Math.max(1, sh.getLastRow() - 1), w = sh.getLastColumn();
  const vals = sh.getRange(2, 1, n, w).getDisplayValues();
  const bgs = sh.getRange(2, c.name + 1, n, 1).getBackgrounds();
  const articles = [], newIds = [];
  vals.forEach((r, i) => {
    let id = r[c.id];
    if (!r[c.name]) return;
    if (!id) {
      if (!isGreen_(bgs[i][0])) return;             // ligne pas encore prête
      id = uid_("a"); newIds.push([i + 2, id]);       // nouvelle ligne verte : on lui donne un identifiant
    }
    articles.push({
      id: id, row: i + 2, ref: r[c.ref], name: r[c.name].trim(), zone: r[c.zone], place: r[c.place], fam: r[c.fam] || "Autre", usage: list_(r[c.usage]),
      cond: r[c.cond], per: num_(r[c.per]) || 1, unit: r[c.unit] || "pc", price: num_(r[c.price]), sup: list_(r[c.sup]), proj: list_(r[c.proj]),
      min: num_(r[c.min]), notes: r[c.notes], cdate: iso_(r[c.cdate]), ctotal: num_(r[c.total])
    });
  });
  newIds.forEach(([row, id]) => sh.getRange(row, c.id + 1).setValue(id));

  const moves = readMoves_();
  // Comptage saisi directement dans l'onglet Inventaire, plus récent que le dernier comptage connu : on l'ajoute au journal
  const lastInv = {};
  moves.forEach(m => { if (m.type === "inv" && (!lastInv[m.art] || m.date > lastInv[m.art])) lastInv[m.art] = m.date; });
  const extra = [];
  articles.forEach(a => {
    if (a.cdate && (!lastInv[a.id] || a.cdate.slice(0, 10) > lastInv[a.id].slice(0, 10))) {
      const m = { id: uid_("m"), date: a.cdate, art: a.id, type: "inv", qty: a.ctotal, src: "Fiche d'inventaire (Google Sheets)" };
      extra.push(m); moves.push(m);
    }
    delete a.cdate; delete a.ctotal;
  });
  if (extra.length) { const art = {}; articles.forEach(a => art[a.id] = a); extra.forEach(m => writeMove_(m, art)); }
  if (newIds.length || extra.length) refreshTotals_();

  return { articles: articles, moves: moves, projects: readProjects_(), at: new Date().toISOString() };
}

function readMoves_() {
  const sh = sheet_(T_MV, MV_HEAD); const n = sh.getLastRow() - 1; if (n < 1) return [];
  const v = sh.getRange(2, 1, n, MV_HEAD.length).getDisplayValues();
  const TYPE = { "entrée": "in", "sortie": "out", "retour": "ret", "comptage": "inv", "premier comptage": "inv" };
  return v.filter(r => r[10] && r[11]).map(r => {
    const m = { id: r[10], date: iso_(r[0]), art: r[11], type: TYPE[String(r[4]).toLowerCase()] || "in", qty: Math.abs(num_(r[7])) || num_(r[5]) };
    if (m.type === "inv") m.qty = num_(r[7]);
    if (r[12] !== "") m.price = num_(r[12]);
    const opt = { sup: 13, lot: 14, exp: 15, doc: 16, step: 17, note: 18, who: 19, src: 21, proj: 9 };
    Object.keys(opt).forEach(k => { if (r[opt[k]]) m[k] = r[opt[k]]; });
    if (m.exp) m.exp = iso_(m.exp).slice(0, 10);
    if (String(r[20]).toLowerCase() === "oui") m.hist = 1;
    return m;
  });
}

function readProjects_() {
  const sh = sheet_(T_PJ, PJ_HEAD); const n = sh.getLastRow() - 1; if (n < 1) return [];
  return sh.getRange(2, 1, n, PJ_HEAD.length).getDisplayValues().filter(r => r[0]).map(r => {
    let p = {}; try { p = JSON.parse(r[8] || "{}"); } catch (e) {}
    // Les colonnes lisibles gagnent si quelqu'un les a modifiées dans le tableau
    return Object.assign(p, { id: r[0], code: r[1], name: r[2], client: r[3], status: r[4], surface: num_(r[5]), start: iso_(r[6]).slice(0, 10), end: iso_(r[7]).slice(0, 10) });
  });
}

/* ---------- Écritures ---------- */
function apply_(op) {
  if (op.t === "art") ART_CACHE = null;
  if (op.t === "init") return init_();
  if (op.t === "link") return link_(op.list || []);
  if (op.t === "mvs") return appendMoves_(op.list || []);
  if (op.t === "pjs") return (op.list || []).forEach(upsertProject_);
  if (op.t === "mv") { if (op.del) delRow_(T_MV, 11, op.id); else upsertMove_(op.v); }
  else if (op.t === "art") { if (op.del) delArticle_(op.id); else upsertArticle_(op.v); }
  else if (op.t === "pj") { if (op.del) delRow_(T_PJ, 1, op.id); else upsertProject_(op.v); }
}

function findRow_(sh, col, id) {
  const n = sh.getLastRow() - 1; if (n < 1) return -1;
  const f = sh.getRange(2, col, n, 1).createTextFinder(String(id)).matchEntireCell(true).findNext();
  return f ? f.getRow() : -1;
}
function delRow_(tab, col, id) { const sh = sheet_(tab); const r = findRow_(sh, col, id); if (r > 0) sh.deleteRow(r); }

let ART_CACHE = null;
function articlesById_() {
  if (ART_CACHE) return ART_CACHE;
  const sh = sheet_(T_INV), c = invCols_(sh), n = Math.max(1, sh.getLastRow() - 1);
  const v = sh.getRange(2, 1, n, sh.getLastColumn()).getDisplayValues(), o = {};
  v.forEach(r => { if (r[c.id]) o[r[c.id]] = { ref: r[c.ref], name: r[c.name], zone: r[c.zone], unit: r[c.unit] }; });
  return (ART_CACHE = o);
}

function moveRow_(m, a) {
  a = a || {};
  const v = m.type === "inv" ? +m.qty : (SIGN[m.type] || 0) * (+m.qty || 0);
  return [frDate_(m.date), a.ref || "", a.name || "", a.zone || "", TYPE_FR[m.type] || m.type, +m.qty || 0, a.unit || "", v, a.unit || "", m.proj || "", m.id,
    m.art, m.price == null ? "" : +m.price, m.sup || "", m.lot || "", m.exp ? frDate_(m.exp) : "", m.doc || "", m.step || "", m.note || "", m.who || "", m.hist ? "Oui" : "", m.src || ""];
}
function writeMove_(m, arts) {
  const sh = sheet_(T_MV, MV_HEAD); const row = moveRow_(m, (arts || articlesById_())[m.art]);
  const r = findRow_(sh, 11, m.id);
  const target = r > 0 ? r : sh.getLastRow() + 1;
  sh.getRange(target, 1, 1, row.length).setNumberFormat("@").setValues([row.map(String)]);
  sh.getRange(target, 6, 1, 1).setNumberFormat("General").setValue(row[5]);
  sh.getRange(target, 8, 1, 1).setNumberFormat("General").setValue(row[7]);
}
function upsertMove_(m) { writeMove_(m); }

function upsertArticle_(a) {
  const sh = sheet_(T_INV), c = invCols_(sh);
  let r = findRow_(sh, c.id + 1, a.id);
  if (r < 0) {
    // Nouvel article : ajouté sous la dernière ligne remplie, avec la mise en forme d'une ligne verte
    const names = sh.getRange(2, c.name + 1, Math.max(1, sh.getLastRow() - 1), 1).getDisplayValues();
    let last = 1; names.forEach((x, i) => { if (x[0]) last = i + 2; });
    r = last + 1;
    if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 10);
    const bgs = sh.getRange(2, c.name + 1, last - 1, 1).getBackgrounds();
    let src = -1; for (let i = bgs.length - 1; i >= 0; i--) if (isGreen_(bgs[i][0])) { src = i + 2; break; }
    if (src > 0) sh.getRange(src, 1, 1, sh.getLastColumn()).copyTo(sh.getRange(r, 1, 1, sh.getLastColumn()), { formatOnly: true });
    else sh.getRange(r, 1, 1, sh.getLastColumn()).setBackground("#d9f0d2");
    sh.getRange(r, c.id + 1).setValue(a.id);
  }
  const set = (k, v) => { if (c[k] >= 0) sh.getRange(r, c[k] + 1).setValue(v); };
  set("ref", a.ref || ""); set("name", a.name || ""); set("zone", a.zone || ""); set("place", a.place || ""); set("fam", a.fam || "");
  set("usage", (a.usage || []).join(", ")); set("cond", a.cond || ""); set("per", +a.per || 1); set("unit", a.unit || "");
  set("sup", (a.sup || []).join(", ")); set("price", +a.price || 0); set("resv", (a.proj || []).length ? "Oui" : "Non"); set("proj", (a.proj || []).join(", "));
  set("notes", a.notes || ""); set("min", +a.min || "");
}
function delArticle_(id) {
  // On ne supprime jamais une ligne de la fiche d'inventaire : on la retire de l'outil (fond blanc, identifiant effacé)
  const sh = sheet_(T_INV), c = invCols_(sh), r = findRow_(sh, c.id + 1, id);
  if (r > 0) { sh.getRange(r, 1, 1, c.notes + 1).setBackground("#ffffff"); sh.getRange(r, c.id + 1).setValue(""); }
}

function upsertProject_(p) {
  const sh = sheet_(T_PJ, PJ_HEAD);
  const row = [p.id, p.code || "", p.name || "", p.client || "", p.status || "", +p.surface || 0, p.start ? frDate_(p.start) : "", p.end ? frDate_(p.end) : "", JSON.stringify(p)];
  const r = findRow_(sh, 1, p.id), target = r > 0 ? r : sh.getLastRow() + 1;
  sh.getRange(target, 1, 1, row.length).setNumberFormat("@").setValues([row.map(String)]);
}

/* ---------- Première mise en route ---------- */
const norm_ = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function init_() {
  // L'ancien journal (sans identifiants d'articles) est mis de côté, pas effacé
  const sh = ss_().getSheetByName(T_MV);
  if (sh && sh.getLastRow() > 1) {
    const v = sh.getRange(2, 12, sh.getLastRow() - 1, 1).getDisplayValues();
    if (!v.some(r => r[0])) sh.setName(T_MV + " (avant l'outil)");
  }
  sheet_(T_MV, MV_HEAD); sheet_(T_PJ, PJ_HEAD);
}
function link_(list) {
  const sh = sheet_(T_INV), c = invCols_(sh), n = Math.max(1, sh.getLastRow() - 1);
  const v = sh.getRange(2, 1, n, sh.getLastColumn()).getDisplayValues();
  const ids = v.map(r => [r[c.id]]), refs = v.map(r => [r[c.ref]]);
  const byName = {}; v.forEach((r, i) => { const k = norm_(r[c.name]); if (k && !(k in byName)) byName[k] = i; });
  const rest = [];
  list.forEach(a => {
    let i = a.row ? a.row - 2 : -1;
    if (!(i >= 0 && i < n && norm_(v[i][c.name]) === norm_(a.name))) i = byName[norm_(a.name)] == null ? -1 : byName[norm_(a.name)];
    if (i < 0 || (ids[i][0] && ids[i][0] !== a.id)) { rest.push(a); return; }
    ids[i][0] = a.id; if (!refs[i][0] && a.ref) refs[i][0] = a.ref;
  });
  sh.getRange(2, c.id + 1, n, 1).setValues(ids);
  sh.getRange(2, c.ref + 1, n, 1).setValues(refs);
  ART_CACHE = null;
  rest.forEach(upsertArticle_);       // articles créés dans l'outil : ajoutés à la fiche
  ART_CACHE = null;
}
function appendMoves_(list) {
  if (!list.length) return;
  const sh = sheet_(T_MV, MV_HEAD), arts = articlesById_();
  const rows = list.map(m => moveRow_(m, arts[m.art]));
  const r0 = sh.getLastRow() + 1;
  if (sh.getMaxRows() < r0 + rows.length) sh.insertRowsAfter(sh.getMaxRows(), r0 + rows.length - sh.getMaxRows());
  sh.getRange(r0, 1, rows.length, MV_HEAD.length).setNumberFormat("@").setValues(rows.map(r => r.map(String)));
  sh.getRange(r0, 6, rows.length, 1).setNumberFormat("General").setValues(rows.map(r => [r[5]]));
  sh.getRange(r0, 8, rows.length, 1).setNumberFormat("General").setValues(rows.map(r => [r[7]]));
}

/* ---------- Colonnes Entrée / Sortie / Quantité totale actualisée ---------- */
function refreshTotals_() {
  const sh = sheet_(T_INV), c = invCols_(sh), n = sh.getLastRow() - 1; if (n < 1) return;
  const ids = sh.getRange(2, c.id + 1, n, 1).getDisplayValues();
  const moves = readMoves_().sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0);
  const st = {};
  moves.forEach(m => {
    const s = st[m.art] || (st[m.art] = { base: 0, ein: 0, eout: 0, counted: false });
    if (m.type === "inv") { s.base = +m.qty; s.ein = 0; s.eout = 0; s.counted = true; }
    else if (!m.hist) { if (m.type === "in") s.ein += +m.qty; else if (m.type === "out") s.eout += +m.qty; else if (m.type === "ret") s.eout -= +m.qty; }
  });
  const outv = ids.map(r => { const s = st[r[0]]; if (!r[0]) return ["", "", ""]; if (!s) return [0, 0, 0]; const r3 = x => Math.round(x * 1000) / 1000; return [r3(s.ein), r3(s.eout), r3(s.base + s.ein - s.eout)]; });
  // colonnes contiguës Entrée, Sortie, Quantité ?
  if (c.eout === c.ein + 1 && c.qty === c.ein + 2) sh.getRange(2, c.ein + 1, n, 3).setValues(outv);
  else { [c.ein, c.eout, c.qty].forEach((col, k) => sh.getRange(2, col + 1, n, 1).setValues(outv.map(r => [r[k]]))); }
}

/* Lancer une fois à la main pour vérifier l'installation (bouton ▶ Exécuter) */
function testInstallation() {
  const d = load_();
  if (d.fresh) { Logger.log("Installation correcte. Base pas encore initialisée : ouvrez Rassas Stock > Réglages > Base partagée."); return; }
  Logger.log("Articles : " + d.articles.length + " · Mouvements : " + d.moves.length + " · Projets : " + d.projects.length);
}
