/* Rassas Stock — application de gestion de stock (fichiers statiques, sans build) */
{
"use strict";

/* ---------- Données ---------- */
const KEY = "rassas-stock-v1";
const clone = o => JSON.parse(JSON.stringify(o));
let D;
function fix() {
  D.settings = D.settings || { user: "" };
  D.lists = Object.assign(clone(window.RS_SEED.lists), D.lists || {});
  D.projects.forEach(p => { p.extras = p.extras || []; });
}
function load() {
  try { const s = localStorage.getItem(KEY); if (s) D = JSON.parse(s); } catch (e) { D = null; }
  if (!D || !D.articles) D = clone(window.RS_SEED);
  fix();
}
function save(fromServer) {
  try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast("Enregistrement impossible sur cet appareil"); }
  calc();
  if (!fromServer && typeof remoteDiff === "function") remoteDiff();
}
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- Outils ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const nf3 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });
const n = v => nf.format(+v || 0);
const q3 = v => nf3.format(+v || 0);
const dt = v => nf.format(Math.round((+v || 0) * 100) / 100) + " DT";
const kdt = v => Math.abs(v) >= 10000 ? nf.format(Math.round(v / 100) / 10) + " k DT" : dt(v);
const pad = x => String(x).padStart(2, "0");
const isoD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => isoD(new Date());
const nowLocal = () => { const d = new Date(); return `${today()}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fd = s => { if (!s) return ""; const [y, m, d] = s.slice(0, 10).split("-"); return `${d}/${m}/${y}`; };
const fdt = s => fd(s) + (s && s.length > 10 ? " · " + s.slice(11, 16) : "");
const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MOISL = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const fdl = s => { if (!s) return ""; const [y, m, d] = s.slice(0, 10).split("-"); return `${+d} ${MOIS[+m - 1]} ${y}`; };
const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const uniq = a => [...new Set(a.filter(Boolean))].sort((x, y) => x.localeCompare(y, "fr"));
const TYPES = { in: "Entrée", out: "Sortie", ret: "Retour", inv: "Inventaire" };
const SIGN = { in: 1, ret: 1, out: -1 };
const I = {
  in: '<path d="M12 4v12m0 0l-5-5m5 5l5-5M5 20h14"/>',
  out: '<path d="M12 20V8m0 0l-5 5m5-5l5 5M5 4h14"/>',
  ret: '<path d="M9 14l-5-5 5-5M4 9h10a6 6 0 010 12h-3"/>',
  inv: '<path d="M9 5h6M9 3h6v4H9zM7 5H5v16h14V5h-2M9 12l2 2 4-4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  journal: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  doc: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>',
  proj: '<path d="M3 20h18M5 20V9l7-5 7 5v11M9 20v-6h6v6"/>',
  xl: '<path d="M4 4h16v16H4zM4 9h16M4 14h16M10 4v16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  edit: '<path d="M4 20h4L20 8l-4-4L4 16v4z"/>',
  grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  all: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>'
};
const ic = (k, extra = "") => `<svg viewBox="0 0 24 24" ${extra}>${I[k] || k}</svg>`;

/* Visuel par catégorie : illustration bicolore sur fond doux.
   c = [fond, couleur principale, couleur foncée, couleur claire] */
const W = "#ffffff";
const FAM = {
  "Résine": { c: ["#fff1dc", "#f0a73a", "#b86e12", "#ffd796"], d:
    `<path d="M16 15v34c0 3.3 7.2 6 16 6s16-2.7 16-6V15z" fill="var(--c1)"/><path d="M16 27c0 3.3 7.2 6 16 6s16-2.7 16-6M16 39c0 3.3 7.2 6 16 6s16-2.7 16-6" stroke="var(--c2)" stroke-width="2.4" fill="none"/><ellipse cx="32" cy="15" rx="16" ry="5.5" fill="var(--c2)"/><ellipse cx="32" cy="15" rx="12.5" ry="3.6" fill="var(--c3)"/><rect x="36" y="12.5" width="5" height="3.2" rx="1.2" fill="var(--c2)"/><path d="M21 20v28" stroke="${W}" stroke-width="3" stroke-linecap="round" opacity=".35"/><path d="M46 31c0 0 4 5 4 7.5a4 4 0 01-8 0c0-2.5 4-7.5 4-7.5z" fill="var(--c2)"/>` },
  "Gelcoat": { c: ["#e2f0fa", "#ffffff", "#2a6f97", "#7fc3e8"], d:
    `<path d="M15 22c0-15 34-15 34 0" stroke="var(--c2)" stroke-width="2.6" fill="none"/><path d="M14 23h36l-3.6 30a3 3 0 01-3 2.6H20.6a3 3 0 01-3-2.6z" fill="var(--c1)" stroke="var(--c2)" stroke-width="2"/><path d="M15.2 26h33.6l-.6 5c-.2 1.6-2.4 1.6-2.4 0v3c0 1.8-2.8 1.8-2.8 0v-4h-6v6c0 1.8-2.8 1.8-2.8 0v-6h-6.6v3c0 1.8-2.8 1.8-2.8 0v-3h-6.8z" fill="var(--c3)"/><rect x="12" y="19.5" width="40" height="6" rx="3" fill="var(--c2)"/><rect x="24" y="40" width="16" height="9" rx="2" fill="var(--c3)" opacity=".6"/>` },
  "Catalyseur / durcisseur": { c: ["#efeaff", "#8b6cf0", "#5a3fc0", "#ffffff"], d:
    `<path d="M28 8v15L15.5 46.5A6 6 0 0020.8 55h22.4a6 6 0 005.3-8.5L36 23V8" fill="var(--c3)" stroke="var(--c2)" stroke-width="2.4"/><path d="M19.7 39h24.6l4.2 7.5A6 6 0 0143.2 55H20.8a6 6 0 01-5.3-8.5z" fill="var(--c1)"/><rect x="25" y="6" width="14" height="4" rx="2" fill="var(--c2)"/><circle cx="27" cy="47" r="2.4" fill="${W}" opacity=".8"/><circle cx="35" cy="43.5" r="1.7" fill="${W}" opacity=".8"/><circle cx="33" cy="50" r="1.4" fill="${W}" opacity=".8"/><path d="M31 15h5M31 20h5" stroke="var(--c2)" stroke-width="2"/>` },
  "Fibre de verre / tissu": { c: ["#e6f1f6", "#cfe2ec", "#5d8aa3", "#ffffff"], d:
    `<path d="M8 44l4-10h32l-4 10z" fill="var(--c3)" stroke="var(--c2)" stroke-width="1.6"/><path d="M14 36l-3 7M20 36l-3 7M26 36l-3 7M32 36l-3 7M38 36l-3 7M10 40h31" stroke="var(--c2)" stroke-width="1" opacity=".6"/><rect x="12" y="14" width="34" height="22" rx="3" fill="var(--c1)"/><path d="M17 14v22M22 14v22M27 14v22M32 14v22M37 14v22M42 14v22M12 19.5h34M12 25h34M12 30.5h34" stroke="var(--c2)" stroke-width="1.1" opacity=".55"/><ellipse cx="46" cy="25" rx="6" ry="11" fill="var(--c2)"/><ellipse cx="46" cy="25" rx="2.4" ry="4.4" fill="var(--c3)"/>` },
  "Mousse / âme": { c: ["#fff8dc", "#f5d76e", "#c9a93c", "#fff0b0"], d:
    `<path d="M32 10l21 10.5L32 31 11 20.5z" fill="var(--c3)"/><path d="M11 20.5v22L32 53V31z" fill="var(--c1)"/><path d="M53 20.5v22L32 53V31z" fill="var(--c2)"/><g fill="var(--c2)" opacity=".55"><circle cx="17" cy="31" r="1.6"/><circle cx="23" cy="38" r="2"/><circle cx="16" cy="42" r="1.3"/><circle cx="26" cy="46" r="1.5"/><circle cx="27" cy="33" r="1.2"/></g><g fill="var(--c3)" opacity=".5"><circle cx="40" cy="36" r="1.8"/><circle cx="46" cy="30" r="1.3"/><circle cx="44" cy="43" r="1.6"/></g><g fill="var(--c2)" opacity=".35"><circle cx="30" cy="17" r="1.4"/><circle cx="38" cy="21" r="1.2"/><circle cx="25" cy="22" r="1"/></g>` },
  "Pâte / mastic / colle": { c: ["#ffe9f0", "#ef7fa1", "#b8466b", "#ffd0de"], d:
    `<g transform="rotate(-32 32 32)"><rect x="8" y="25" width="6" height="14" rx="2" fill="var(--c2)"/><rect x="13" y="23" width="30" height="18" rx="3.5" fill="var(--c1)"/><rect x="21" y="23" width="12" height="18" fill="var(--c3)"/><path d="M43 27l13 4v2l-13 4z" fill="var(--c2)"/><path d="M16 27v10" stroke="${W}" stroke-width="2.4" stroke-linecap="round" opacity=".4"/></g><path d="M46 46c3 0 6 1.5 6 4s-3 3-6 3-5-1-5-3 2-4 5-4z" fill="var(--c1)"/>` },
  "Métal / inox": { c: ["#edf1f4", "#b9c6d1", "#64798a", "#ffffff"], d:
    `<rect x="6" y="40" width="52" height="7" rx="1.5" fill="var(--c2)"/><g stroke="var(--c2)" stroke-width="2"><circle cx="20" cy="31" r="9" fill="var(--c1)"/><circle cx="40" cy="31" r="9" fill="var(--c1)"/><circle cx="30" cy="16" r="9" fill="var(--c1)"/></g><circle cx="20" cy="31" r="4.6" fill="var(--c3)"/><circle cx="40" cy="31" r="4.6" fill="var(--c3)"/><circle cx="30" cy="16" r="4.6" fill="var(--c3)"/><path d="M8 52h48" stroke="var(--c1)" stroke-width="5" stroke-linecap="round"/>` },
  "Visserie / quincaillerie": { c: ["#f6efe0", "#d8b96f", "#8f7234", "#fff3d1"], d:
    `<rect x="17" y="7" width="22" height="10" rx="2.5" fill="var(--c2)"/><rect x="23.5" y="17" width="9" height="34" rx="1.5" fill="var(--c1)"/><path d="M23.5 22l9 3M23.5 27l9 3M23.5 32l9 3M23.5 37l9 3M23.5 42l9 3" stroke="var(--c2)" stroke-width="1.6"/><path d="M48 36l8.7 5v10L48 56l-8.7-5V41z" fill="var(--c1)" stroke="var(--c2)" stroke-width="2"/><circle cx="48" cy="46" r="3.6" fill="var(--c3)" stroke="var(--c2)" stroke-width="1.5"/>` },
  "Peinture / antifouling": { c: ["#e0f5ec", "#36b383", "#1f7a57", "#bdebd8"], d:
    `<rect x="8" y="9" width="38" height="15" rx="7.5" fill="var(--c1)"/><path d="M13 13h20" stroke="${W}" stroke-width="2.6" stroke-linecap="round" opacity=".5"/><path d="M46 16.5h6v12H31v8" stroke="var(--c2)" stroke-width="3" fill="none" stroke-linejoin="round"/><rect x="27" y="36" width="8" height="20" rx="3" fill="var(--c2)"/><path d="M8 30c6-2 12 2 18 0" stroke="var(--c3)" stroke-width="4" stroke-linecap="round" fill="none"/>` },
  "Abrasif": { c: ["#fbeee2", "#df9257", "#9c5726", "#fff3e8"], d:
    `<circle cx="32" cy="32" r="23" fill="var(--c1)"/><g fill="var(--c2)" opacity=".5"><circle cx="20" cy="22" r="1"/><circle cx="26" cy="15" r=".9"/><circle cx="40" cy="16" r="1.1"/><circle cx="46" cy="26" r=".9"/><circle cx="47" cy="38" r="1"/><circle cx="39" cy="47" r=".9"/><circle cx="25" cy="48" r="1.1"/><circle cx="16" cy="38" r=".9"/><circle cx="18" cy="30" r=".8"/><circle cx="44" cy="44" r=".8"/></g><g fill="var(--c3)"><circle cx="32" cy="18" r="2.2"/><circle cx="44.1" cy="25" r="2.2"/><circle cx="44.1" cy="39" r="2.2"/><circle cx="32" cy="46" r="2.2"/><circle cx="19.9" cy="39" r="2.2"/><circle cx="19.9" cy="25" r="2.2"/></g><circle cx="32" cy="32" r="6.5" fill="var(--c3)" stroke="var(--c2)" stroke-width="2"/>` },
  "EPI (gants, masques…)": { c: ["#fff6d6", "#ffc928", "#c98f00", "#ffe68a"], d:
    `<path d="M11 43a21 21 0 0142 0z" fill="var(--c1)"/><path d="M28 23.5a21 21 0 018 0V43h-8z" fill="var(--c2)" opacity=".85"/><path d="M17 37a15 15 0 018-12" stroke="${W}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/><rect x="5" y="42" width="54" height="8" rx="4" fill="var(--c2)"/>` },
  "Solvant / nettoyage": { c: ["#e4effb", "#4a8fd9", "#25609f", "#b9d6f5"], d:
    `<path d="M15 19h25l10 10v24a3 3 0 01-3 3H18a3 3 0 01-3-3z" fill="var(--c1)"/><rect x="19" y="11" width="15" height="11" rx="3.5" fill="none" stroke="var(--c2)" stroke-width="3.2"/><path d="M41 19l6.5-6.5 4.5 4.5-6.5 6.5z" fill="var(--c2)"/><path d="M21 31l22 19M43 31L21 50" stroke="var(--c2)" stroke-width="2.4" opacity=".45"/><path d="M19 25v26" stroke="${W}" stroke-width="2.6" stroke-linecap="round" opacity=".35"/>` },
  "Consommable atelier": { c: ["#f7ecde", "#d9a56b", "#9e6b33", "#f4cf9f"], d:
    `<path d="M32 10l21 9.5L32 29 11 19.5z" fill="var(--c3)"/><path d="M11 19.5v24L32 53V29z" fill="var(--c1)"/><path d="M53 19.5v24L32 53V29z" fill="var(--c2)"/><path d="M21.5 14.8L42.5 24.3v8" stroke="${W}" stroke-width="4" opacity=".55" fill="none"/><path d="M16 36l8 3.6M16 40.5l5 2.2" stroke="var(--c2)" stroke-width="1.8" opacity=".6"/>` },
  "Infusion": { c: ["#dcf4f7", "#3bb3c3", "#1d7884", "#a6e3ea"], d:
    `<circle cx="29" cy="32" r="20" stroke="var(--c1)" stroke-width="5" fill="none"/><circle cx="29" cy="32" r="12.5" stroke="var(--c3)" stroke-width="5" fill="none"/><circle cx="29" cy="32" r="5.5" stroke="var(--c1)" stroke-width="4.5" fill="none"/><path d="M47 25c5 0 9 2 11 5" stroke="var(--c1)" stroke-width="5" stroke-linecap="round" fill="none"/><rect x="54" y="28" width="7" height="9" rx="2" fill="var(--c2)"/>` },
  "Autre": { c: ["#eef0f3", "#7f8fa0", "#4b5a69", "#d3dbe3"], d:
    `<path d="M24 22v-6h16v6" stroke="var(--c2)" stroke-width="3.2" fill="none" stroke-linejoin="round"/><rect x="8" y="22" width="48" height="31" rx="4.5" fill="var(--c1)"/><rect x="8" y="22" width="48" height="10" rx="4.5" fill="var(--c2)"/><rect x="28.5" y="28.5" width="7" height="8" rx="1.8" fill="var(--c3)"/><path d="M14 40h10M14 45h6" stroke="var(--c3)" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>` }
};
const famV = f => FAM[f] || FAM["Autre"];
const famBg = f => famV(f).c[0];
const famIc = f => { const v = famV(f), c = v.c; return `<svg class="ill" viewBox="0 0 64 64" style="--c1:${c[1]};--c2:${c[2]};--c3:${c[3]}" aria-hidden="true">${v.d}</svg>`; };
const famShort = f => ({ "Catalyseur / durcisseur": "Catalyseurs", "Fibre de verre / tissu": "Fibres", "Mousse / âme": "Mousses", "Pâte / mastic / colle": "Colles & pâtes", "Métal / inox": "Métal", "Visserie / quincaillerie": "Visserie", "Peinture / antifouling": "Peintures", "Abrasif": "Abrasifs", "EPI (gants, masques…)": "EPI", "Solvant / nettoyage": "Solvants", "Consommable atelier": "Consommables", "Résine": "Résines", "Gelcoat": "Gelcoats", "Infusion": "Infusion", "Autre": "Divers" }[f] || f);
const mini = (a, cls = "mini") => `<span class="${cls}" style="background:${famBg(a.fam)}">${famIc(a.fam)}</span>`;

/* ---------- Calcul du stock ---------- */
let S = {};
const art = id => D.articles.find(a => a.id === id);
const proj = code => D.projects.find(p => p.code === code);
function calc() {
  S = {};
  D.articles.forEach(a => S[a.id] = { qty: 0, counted: false, last: "", moves: [] });
  D.moves.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(m => {
    const s = S[m.art]; if (!s) return;
    s.moves.push(m);
    if (m.type === "inv") { s.qty = +m.qty; s.counted = true; s.inv = m.date; }
    else if (!m.hist) s.qty += SIGN[m.type] * (+m.qty || 0);
    m._bal = s.qty; s.last = m.date;
  });
}
const RECENT = 31 * 864e5;
const recentInv = a => { const d = S[a.id].inv; return !!d && Date.now() - new Date(d.slice(0, 10)).getTime() < RECENT; };
const invDone = a => hasD(a.id) || recentInv(a);
const known = a => S[a.id].counted || S[a.id].moves.some(m => !m.hist);
function status(a) {
  const s = S[a.id];
  if (!known(a)) return "new";
  if (s.qty <= 0) return "out";
  if (a.min > 0 && s.qty <= a.min) return "low";
  return "ok";
}
const ST = { ok: "En stock", low: "Sous le seuil", out: "Rupture", new: "À compter" };
const badge = a => { const k = status(a); return `<span class="badge st-${k}">${ST[k]}</span>`; };
const reserved = a => a.proj || [];
const suppliers = () => uniq(D.articles.flatMap(a => a.sup).concat(D.moves.map(m => m.sup)));
const stockVal = a => known(a) ? Math.max(0, S[a.id].qty) * a.price : 0;
const qtyTxt = a => known(a) ? `${q3(S[a.id].qty)} ${a.unit}` : "À compter";

/* ---------- Téléchargements, Excel, impression ---------- */
let DL = null;
try { window.claude?.use?.("downloads").then(x => DL = x).catch(() => {}); } catch (e) {}
async function saveFile(name, data) {
  if (DL) {
    try { await DL.save({ filename: name, data }); } catch (e) { if (!e || e.code !== "declined") toast("Téléchargement impossible dans cette vue"); }
    return;
  }
  const blob = data instanceof Blob ? data : new Blob([data]);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
let XL = null;
function xlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (XL) return XL;
  XL = new Promise((ok, ko) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
    s.onload = () => ok(window.XLSX); s.onerror = () => { XL = null; ko(); };
    document.head.appendChild(s);
  });
  return XL;
}
async function exportXlsx(name, sheets) {
  toast("Préparation du fichier Excel…");
  let X;
  try { X = await xlsx(); } catch (e) { toast("Impossible de charger le module Excel"); return; }
  const wb = X.utils.book_new();
  sheets.forEach(sh => {
    const ws = X.utils.aoa_to_sheet(sh.rows);
    ws["!cols"] = (sh.rows.find(r => r.length > 2) || sh.rows[0]).map((_, i) => ({ wch: Math.min(48, Math.max(10, ...sh.rows.map(r => String(r[i] ?? "").length + 2))) }));
    X.utils.book_append_sheet(wb, ws, sh.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
  });
  const out = X.write(wb, { bookType: "xlsx", type: "array" });
  await saveFile(name, new Blob([out]));
}
function printDoc() {
  try { window.print(); } catch (e) {}
  if (window.claude) toast("L’impression est bloquée dans l’aperçu Claude : utilisez Excel, ou imprimez depuis la version GitHub");
}
function exportStock() {
  const rows = [["Réf.", "Article", "Catégorie", "Zone", "Emplacement", "Stock", "Unité", "État", "Prix unitaire HT", "Valeur HT", "Seuil", "Conditionnement", "Contenu", "Fournisseurs", "Utilisé pour", "Réservé à", "Dernier mouvement"]];
  D.articles.slice().sort((a, b) => a.ref.localeCompare(b.ref)).forEach(a => rows.push([a.ref, a.name, a.fam, a.zone, a.place, known(a) ? S[a.id].qty : "", a.unit, ST[status(a)], a.price, Math.round(stockVal(a) * 100) / 100, a.min || "", a.cond, a.per, a.sup.join(", "), a.usage.join(", "), reserved(a).join(", "), fd(S[a.id].last)]));
  exportXlsx(`Etat du stock Rassas ${today()}.xlsx`, [{ name: "Stock", rows }]);
}

/* ---------- Toast & infobulle ---------- */
let tt;
function toast(msg, undo) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>` + (undo ? `<button type="button" id="undoBtn">Annuler</button>` : "");
  t.hidden = false;
  if (undo) $("#undoBtn").onclick = () => { undo(); t.hidden = true; };
  clearTimeout(tt); tt = setTimeout(() => t.hidden = true, undo ? 7000 : 3800);
}
document.addEventListener("pointerover", e => {
  const el = e.target.closest("[data-tip]"); const t = $("#tip");
  if (!el) { t.hidden = true; return; }
  const r = el.getBoundingClientRect();
  t.textContent = el.dataset.tip; t.hidden = false;
  t.style.left = (r.left + r.width / 2) + "px"; t.style.top = r.top + "px";
});

/* ---------- Navigation ---------- */
const VIEWS = { accueil: vHome, stock: vStock, journal: vJournal, inventaire: vInv, entrees: vEntrees, projets: vProjets, reglages: vSettings };
const PARENT = { journal: "stock", inventaire: "stock", entrees: "stock", projets: "stock", reglages: "" };
let view = "accueil", arg = null;
function route() {
  const h = location.hash.slice(1);
  let v = h; arg = null;
  if (h.startsWith("projet-")) { v = "projets"; arg = h.slice(7); }
  if (h.startsWith("inventaire-")) { v = "inventaire"; arg = h.slice(11); }
  if (!VIEWS[v]) v = "accueil";
  if (!D.articles.length && !remoteOn() && v !== "reglages") { location.replace("#reglages"); setTimeout(() => toast("Bienvenue ! Branchez cet appareil sur la base partagée pour charger les articles."), 300); return; }
  view = v;
  const top = PARENT[v] !== undefined ? PARENT[v] : v;
  $$("[data-v]").forEach(a => a.classList.toggle("on", a.dataset.v === top));
  render();
  window.scrollTo(0, 0);
}
function render() {
  $("#main").innerHTML = VIEWS[view](arg);
  BIND[view]?.(arg);
  $("#avatar").textContent = (D.settings.user || "R").trim().charAt(0).toUpperCase();
  const dot = $("#rsDot"); if (dot) { dot.hidden = !remoteOn(); dot.dataset.s = R.state; dot.title = rsText(); }
}
const BIND = {};
const back = (href, label) => `<a class="back noprint" href="#${href}">${ic("back")}${label}</a>`;
function refresh() { render(); if (openId) openArt(openId); }

/* =====================================================
   VUE D'ENSEMBLE
   ===================================================== */
const H = { metric: "val" };
function vHome() {
  const A = D.articles;
  const val = A.reduce((s, a) => s + stockVal(a), 0);
  const cnt = k => A.filter(a => status(a) === k).length;
  const counted = A.filter(known).length;
  const d30 = isoD(new Date(Date.now() - 30 * 864e5));
  const live = D.moves.filter(m => !m.hist);
  const m30 = live.filter(m => m.date.slice(0, 10) >= d30);
  const out30 = m30.filter(m => m.type === "out").length, in30 = m30.filter(m => m.type === "in").length;
  const hour = new Date().getHours();
  const hello = (hour < 18 ? "Bonjour" : "Bonsoir") + (D.settings.user ? " " + D.settings.user.split(" ")[0] : "");
  const pct = Math.round(counted / A.length * 100);
  const C = 2 * Math.PI * 22;

  // Valeur par catégorie
  const byFam = groupBy(A, a => a.fam).map(([f, l]) => ({ f, v: l.reduce((s, a) => s + stockVal(a), 0), n: l.length, c: l.filter(known).length })).sort((a, b) => H.metric === "val" ? b.v - a.v : b.n - a.n);
  const maxF = Math.max(1, ...byFam.map(x => H.metric === "val" ? x.v : x.n));

  // Entrées par mois (12 derniers mois)
  const now = new Date(); const months = [];
  for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`); }
  const ent = months.map(k => { const l = D.moves.filter(m => m.type === "in" && m.date.startsWith(k)); return { k, n: l.length, v: l.reduce((s, m) => s + m.qty * (m.price ?? art(m.art)?.price ?? 0), 0) }; });
  const maxE = Math.max(1, ...ent.map(e => e.v));

  // Coût par projet
  const pc = D.projects.map(p => ({ p, u: projUse(p.code), r: A.filter(a => reserved(a).includes(p.code)) })).map(x => ({ ...x, rv: x.r.reduce((s, a) => s + stockVal(a), 0) }));
  const maxP = Math.max(1, ...pc.map(x => Math.max(x.u.total, x.rv)));
  pc.sort((a, b) => (b.u.total + b.rv) - (a.u.total + a.rv));

  // Zones
  const zones = groupBy(A, a => a.zone).map(([z, l]) => ({ z, n: l.length, c: l.filter(known).length }));
  const watch = A.filter(a => ["out", "low"].includes(status(a))).sort((a, b) => S[a.id].qty - S[b.id].qty).slice(0, 6);
  const recent = live.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);

  return `
  <section class="hero">
    <div class="hero-card">
      <div class="lab">${esc(hello)} · ${new Date().getDate()} ${MOISL[new Date().getMonth()]} ${new Date().getFullYear()}</div>
      <div><div class="big">${dt(val)}</div><div class="lab" style="margin-top:8px">Valeur du stock compté, hors taxes</div></div>
      <div class="row"><button class="btn" type="button" data-quick="in">${ic("in")}Entrée</button><button class="btn glass" type="button" data-quick="out">${ic("out")}Sortie</button><a class="btn glass" href="#stock">Voir le stock</a></div>
    </div>
    <div class="stats">
      <button class="stat" type="button" data-go="inventaire"><div class="ring"><svg viewBox="0 0 54 54"><circle cx="27" cy="27" r="22" stroke="var(--line)" stroke-width="6"/><circle cx="27" cy="27" r="22" stroke="var(--ok)" stroke-width="6" stroke-dasharray="${(C * pct / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 27 27)"/></svg><b>${pct} %</b></div><span>${counted} articles comptés sur ${A.length}</span></button>
      <button class="stat ${cnt("out") ? "alert" : ""}" type="button" data-st="out"><b>${cnt("out")}</b><span>Articles en rupture</span></button>
      <button class="stat ${cnt("low") ? "alert" : ""}" type="button" data-st="low"><b>${cnt("low")}</b><span>Sous le seuil d’alerte</span></button>
      <button class="stat" type="button" data-go="journal"><b>${m30.length}</b><span>Mouvements sur 30 jours · ${in30} entrées, ${out30} sorties, ${m30.length - in30 - out30} autres</span></button>
    </div>
  </section>

  <section class="sect cols">
    <div class="card">
      <div class="sec-title"><div><h3>Où est la valeur du stock</h3></div><div class="seg2" role="group" aria-label="Mesure"><button type="button" data-m="val" class="${H.metric === "val" ? "on" : ""}">Valeur</button><button type="button" data-m="n" class="${H.metric === "n" ? "on" : ""}">Articles</button></div></div>
      <p class="cap">Par catégorie${H.metric === "val" ? " (articles comptés)" : ""} · cliquez pour ouvrir le stock filtré</p>
      ${byFam.filter(x => H.metric !== "val" || x.v > 0).map(x => `<button type="button" class="hbar" data-fam="${esc(x.f)}" data-tip="${esc(x.f)} : ${x.c}/${x.n} comptés · ${dt(x.v)}"><span class="nm">${esc(x.f)}</span><span class="tr"><span class="fl" style="width:${((H.metric === "val" ? x.v : x.n) / maxF * 100).toFixed(1)}%"></span></span><span class="v">${H.metric === "val" ? kdt(x.v) : x.n}</span></button>`).join("")}
    </div>
    <div class="card">
      <h3>Entrées par mois</h3>
      <p class="cap">Valeur des réceptions sur 12 mois · cliquez sur un mois pour sa fiche</p>
      <div class="vbars">${ent.map(e => `<button type="button" class="vbar" data-month="${e.k}" data-tip="${MOISL[+e.k.slice(5) - 1]} ${e.k.slice(0, 4)} : ${e.n} entrée${e.n > 1 ? "s" : ""} · ${dt(e.v)}"><i style="height:${Math.max(2, e.v / maxE * 100).toFixed(1)}%"></i><span>${["jan","fév","mar","avr","mai","jun","jul","aoû","sep","oct","nov","déc"][+e.k.slice(5) - 1]}</span></button>`).join("")}</div>
    </div>
  </section>

  <section class="sect cols">
    <div class="card">
      <h3>Projets : consommé et réservé</h3>
      <p class="cap">Coût des sorties enregistrées et valeur des matières réservées</p>
      ${pc.map(x => `<button type="button" class="hbar" data-proj="${x.p.id}" data-tip="${esc(x.p.code)} : consommé ${dt(x.u.total)} · réservé ${dt(x.rv)}"><span class="nm">${esc(x.p.code)}</span><span class="tr" style="display:flex"><span class="fl" style="width:${(x.u.total / maxP * 100).toFixed(1)}%;background:var(--accent)"></span><span class="fl" style="width:${(x.rv / maxP * 100).toFixed(1)}%;opacity:.25;border-radius:0 99px 99px 0"></span></span><span class="v">${kdt(x.u.total + x.rv)}</span></button>`).join("")}
      <p class="cap" style="margin:12px 0 0"><span style="color:var(--accent)">●</span> consommé · <span style="opacity:.4">●</span> réservé en stock</p>
    </div>
    <div class="card">
      <div class="sec-title"><h3>Avancement de l’inventaire</h3><a class="link" href="#inventaire">Compter</a></div>
      <p class="cap">Articles comptés par zone</p>
      <div class="zones">${zones.map(z => `<button type="button" class="zone" data-zone="${esc(z.z)}"><b>${esc(z.z)}</b><span class="sub">${z.c} / ${z.n}</span><span class="tr"><span class="fl" style="width:${(z.c / z.n * 100).toFixed(1)}%"></span></span></button>`).join("")}</div>
    </div>
  </section>

  <section class="sect cols">
    <div class="card">
      <div class="sec-title"><h3>Derniers mouvements</h3><a class="link" href="#journal">Tout le journal</a></div>
      ${recent.length ? `<ul class="feed">${recent.map(m => { const a = art(m.art); if (!a) return ""; return `<li data-art="${a.id}"><span class="dot ${m.type}">${ic(m.type)}</span><div><div class="nm">${esc(a.name)}</div><div class="sub">${TYPES[m.type]} · ${fdl(m.date)}${m.proj ? " · " + esc(m.proj) : ""}</div></div><span class="q mv-${m.type}">${m.type === "inv" ? "=" : SIGN[m.type] > 0 ? "+" : "−"}${q3(m.qty)} ${esc(a.unit)}</span></li>`; }).join("")}</ul>` : `<p class="sub">Aucun mouvement pour l’instant.</p>`}
    </div>
    <div class="card">
      <div class="sec-title"><h3>À surveiller</h3><a class="link" href="#stock" data-st2="out">Voir tout</a></div>
      ${watch.length ? `<ul class="feed">${watch.map(a => `<li data-art="${a.id}">${mini(a, "dot")}<div><div class="nm">${esc(a.name)}</div><div class="sub">${esc(a.zone)}${reserved(a).length ? " · réservé " + esc(reserved(a).join(", ")) : ""}</div></div>${badge(a)}</li>`).join("")}</ul>` : `<p class="sub">Rien à signaler : aucun article compté n’est en rupture.</p>`}
    </div>
  </section>`;
}
BIND.accueil = () => {
  const M = $("#main");
  M.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { H.metric = b.dataset.m; render(); });
  M.querySelectorAll("[data-fam]").forEach(b => b.onclick = () => { resetF(); F.fam = b.dataset.fam; location.hash = "stock"; });
  M.querySelectorAll("[data-st]").forEach(b => b.onclick = () => { resetF(); F.st = b.dataset.st; location.hash = "stock"; });
  M.querySelectorAll("[data-st2]").forEach(b => b.onclick = () => { resetF(); F.st = "out"; });
  M.querySelectorAll("[data-go]").forEach(b => b.onclick = () => location.hash = b.dataset.go);
  M.querySelectorAll("[data-month]").forEach(b => b.onclick = () => { const [y, m] = b.dataset.month.split("-").map(Number); E.from = isoD(new Date(y, m - 1, 1)); E.to = isoD(new Date(y, m, 0)); E.preset = ""; location.hash = "entrees"; });
  M.querySelectorAll("[data-proj]").forEach(b => b.onclick = () => location.hash = "projet-" + b.dataset.proj);
  M.querySelectorAll("[data-zone]").forEach(b => b.onclick = () => location.hash = "inventaire-" + invZones().indexOf(b.dataset.zone));
  M.querySelectorAll("li[data-art]").forEach(li => li.onclick = () => openArt(li.dataset.art));
};

/* =====================================================
   STOCK (cœur)
   ===================================================== */
const F = { q: "", fam: "", zone: "", sup: "", proj: "", usage: "", st: "", sort: "name", dir: 1, lim: 60, mode: "list" };
function resetF() { Object.assign(F, { q: "", fam: "", zone: "", sup: "", proj: "", usage: "", st: "", lim: 48 }); }
function filtered(skip) {
  const q = norm(F.q).split(/\s+/).filter(Boolean);
  let r = D.articles.filter(a => {
    if (skip !== "fam" && F.fam && a.fam !== F.fam) return false;
    if (F.zone && a.zone !== F.zone) return false;
    if (F.sup && !a.sup.includes(F.sup)) return false;
    if (F.usage && !a.usage.includes(F.usage)) return false;
    if (F.proj && !reserved(a).includes(F.proj) && !S[a.id].moves.some(m => m.proj === F.proj)) return false;
    if (skip !== "st" && F.st && status(a) !== F.st) return false;
    if (q.length) { const h = norm([a.ref, a.name, a.fam, a.zone, a.sup.join(" "), a.place, reserved(a).join(" ")].join(" ")); if (!q.every(w => h.includes(w))) return false; }
    return true;
  });
  const key = { name: a => norm(a.name), ref: a => a.ref, zone: a => a.zone, qty: a => known(a) ? S[a.id].qty : -1e9, val: a => stockVal(a), st: a => status(a), last: a => S[a.id].last }[F.sort];
  r.sort((x, y) => { const a = key(x), b = key(y); return (a < b ? -1 : a > b ? 1 : 0) * F.dir; });
  return r;
}
const sbSel = (id, label, ph, opts, val, cls = "") => `<label class="sb-f ${cls}"><small>${label}</small><select id="${id}" class="${val ? "set" : ""}"><option value="">${ph}</option>${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === val ? " selected" : ""}>${esc(t)}</option>`; }).join("")}</select></label>`;
function vStock() {
  const A = D.articles;
  const fams = uniq(A.map(a => a.fam));
  const sc = (href, i, t, s, id = "") => `<a class="sc" href="${href}" ${id ? `id="${id}"` : ""}><span class="ic">${ic(i)}</span><span><b>${t}</b><span>${s}</span></span></a>`;
  const lastInv = D.moves.filter(m => m.type === "inv").map(m => m.date).sort().pop();
  return `
  <div class="searchbar" role="search">
    <label class="sb-f grow"><small>Article</small><input id="q" type="search" placeholder="Nom, référence, fournisseur…" value="${esc(F.q)}" autocomplete="off"></label>
    <button class="sb-more" type="button" id="sbMore" aria-expanded="false">${ic('<path d="M4 6h16M7 12h10M10 18h4"/>')}Filtres${[F.zone, F.sup, F.proj].filter(Boolean).length ? ` <span class="n">${[F.zone, F.sup, F.proj].filter(Boolean).length}</span>` : ""}</button>
    ${sbSel("fZone", "Zone", "Toutes les zones", uniq(A.map(a => a.zone)), F.zone, "opt")}
    ${sbSel("fSup", "Fournisseur", "Tous", uniq(A.flatMap(a => a.sup)), F.sup, "opt")}
    ${sbSel("fProj", "Projet", "Tous les projets", D.projects.map(p => p.code), F.proj, "opt")}
    <button class="sb-go" type="button" id="sbGo" aria-label="Rechercher">${ic("search")}</button>
  </div>
  <div class="cats" id="cats">
    <button type="button" class="cat ${F.fam ? "" : "on"}" data-c="">${ic("all")}Tout</button>
    ${fams.map(f => `<button type="button" class="cat ${F.fam === f ? "on" : ""}" data-c="${esc(f)}">${famIc(f)}${esc(famShort(f))}</button>`).join("")}
  </div>
  <div class="shortcuts">
    ${sc("#journal", "journal", "Journal", `${D.moves.filter(m => !m.hist).length} mouvements`)}
    ${sc("#inventaire", "inv", "Inventaire", lastInv ? "Dernier : " + fdl(lastInv) : "Compter par zone")}
    ${sc("#entrees", "doc", "Fiche des entrées", "Par période")}
    ${sc("#projets", "proj", "Fiches projet", `${D.projects.filter(p => p.status !== "Terminé").length} en cours`)}
    <button type="button" class="sc" id="expStock"><span class="ic">${ic("xl")}</span><span><b>Exporter</b><span>État du stock en Excel</span></span></button>
  </div>
  <div class="bar2">
    <div class="pills" id="stPills"></div>
    <div class="acts">
      <select id="sortSel" aria-label="Trier" style="width:auto;min-height:40px;border-radius:999px;border-color:var(--line);font-size:14px;font-weight:600;background-position:calc(100% - 18px) 17px,calc(100% - 13px) 17px">${[["name", "Nom A → Z"], ["val", "Valeur"], ["qty", "Quantité"], ["last", "Dernier mouvement"], ["ref", "Référence"]].map(([v, l]) => `<option value="${v}"${F.sort === v ? " selected" : ""}>${l}</option>`).join("")}</select>
      <div class="seg2" role="group" aria-label="Affichage"><button type="button" data-mode="cards" class="${F.mode === "cards" ? "on" : ""}" aria-label="Cartes">${ic("grid")}</button><button type="button" data-mode="list" class="${F.mode === "list" ? "on" : ""}" aria-label="Liste">${ic("list")}</button></div>
      <button class="btn light sm" type="button" id="addArt">${ic("plus")}Article</button>
    </div>
  </div>
  <div id="list"></div>`;
}
function pillsHTML() {
  const base = filtered("st");
  const c = k => base.filter(a => status(a) === k).length;
  const p = (k, l) => `<button type="button" class="pill ${F.st === k ? "on" : ""}" data-p="${k}">${l}${k ? ` <span class="n">${c(k)}</span>` : ""}</button>`;
  return p("", `Tous · ${base.length}`) + p("ok", "En stock") + p("out", "Rupture") + p("low", "Sous le seuil") + p("new", "À compter") + (F.zone || F.sup || F.proj || F.q || F.fam ? `<button type="button" class="btn ghost sm" id="clr">Effacer les filtres</button>` : "");
}
function listHTML() {
  const r = filtered();
  if (!r.length) return `<div class="empty"><b>Aucun article trouvé</b>Essayez un autre mot ou retirez un filtre.</div>`;
  const shown = r.slice(0, F.lim);
  let body;
  if (F.mode === "cards") {
    body = `<div class="grid">${shown.map(a => { const st = status(a); return `<button type="button" class="it" data-id="${a.id}">
      <div class="tile" style="background:${famBg(a.fam)}">${famIc(a.fam)}<span class="chip ${st === "out" ? "out" : ""}">${ST[st]}</span><span class="ref">${esc(a.ref)}</span></div>
      <div class="t"><div class="nm">${esc(a.name)}</div></div>
      <div class="s">${esc(a.zone)}${reserved(a).length ? " · " + esc(reserved(a).join(", ")) : ""}</div>
      <div class="q">${known(a) ? `<b>${q3(S[a.id].qty)} ${esc(a.unit)}</b> <span class="mute">· ${kdt(stockVal(a))}</span>` : `<span class="mute">${dt(a.price)} / ${esc(a.unit)}</span>`}</div></button>`; }).join("")}</div>`;
  } else {
    body = `<div class="panel"><div class="scroll"><table class="resp"><thead><tr><th class="ht">Réf.</th><th>Article</th><th>Zone</th><th class="num">Stock</th><th class="num">Valeur</th><th class="ht">Fournisseurs</th><th>État</th></tr></thead><tbody>
    ${shown.map(a => `<tr class="click" data-id="${a.id}"><td class="sub hm ht">${esc(a.ref)}</td><td><div style="display:flex;gap:12px;align-items:center">${mini(a)}<div><div class="nm">${esc(a.name)}</div><div class="sub">${esc(a.fam)}<span class="hm-inline"> · ${esc(a.zone)}</span></div></div></div></td><td class="hm">${esc(a.zone)}</td><td class="num r"><b>${known(a) ? q3(S[a.id].qty) : "—"}</b> <span class="sub">${esc(a.unit)}</span></td><td class="num hm">${known(a) ? dt(stockVal(a)) : ""}</td><td class="hm ht">${a.sup.slice(0, 2).map(x => `<span class="tag">${esc(x)}</span>`).join("")}</td><td class="r">${badge(a)}</td></tr>`).join("")}
    </tbody></table></div></div>`;
  }
  return body + (r.length > F.lim ? `<div class="more"><span>${shown.length} articles affichés sur ${r.length}</span><button class="btn" id="moreBtn" type="button">Afficher plus</button></div>` : `<div class="more"><span>${r.length} article${r.length > 1 ? "s" : ""}</span></div>`);
}
BIND.stock = () => {
  const L = $("#list"), P = $("#stPills");
  const draw = () => { P.innerHTML = pillsHTML(); L.innerHTML = listHTML(); };
  draw();
  $("#q").addEventListener("input", e => { F.q = e.target.value; F.lim = 48; draw(); });
  $("#sbGo").onclick = () => { $("#q").focus(); draw(); };
  $("#sbMore").onclick = e => { const sb = $(".searchbar"); sb.classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", sb.classList.contains("open")); };
  if (F.zone || F.sup || F.proj) $(".searchbar").classList.add("open");
  [["fZone", "zone"], ["fSup", "sup"], ["fProj", "proj"]].forEach(([id, k]) => $("#" + id).addEventListener("change", e => { F[k] = e.target.value; F.lim = 48; e.target.classList.toggle("set", !!F[k]); draw(); }));
  $("#cats").addEventListener("click", e => { const b = e.target.closest(".cat"); if (!b) return; F.fam = b.dataset.c; F.lim = 48; $$(".cat").forEach(x => x.classList.toggle("on", x === b)); draw(); });
  P.addEventListener("click", e => {
    if (e.target.id === "clr") { resetF(); render(); return; }
    const b = e.target.closest("[data-p]"); if (b) { F.st = b.dataset.p; F.lim = 48; draw(); }
  });
  $("#sortSel").onchange = e => { F.sort = e.target.value; F.dir = ["val", "qty", "last"].includes(F.sort) ? -1 : 1; draw(); };
  $$("[data-mode]").forEach(b => b.onclick = () => { F.mode = b.dataset.mode; $$("[data-mode]").forEach(x => x.classList.toggle("on", x === b)); draw(); });
  L.addEventListener("click", e => {
    if (e.target.id === "moreBtn") { F.lim += 48; draw(); return; }
    const el = e.target.closest("[data-id]"); if (el) openArt(el.dataset.id);
  });
  $("#addArt").onclick = () => artForm();
  $("#expStock").onclick = exportStock;
  const on = $(".cat.on"); if (on) on.scrollIntoView({ block: "nearest", inline: "center" });
};

/* =====================================================
   FICHE ARTICLE
   ===================================================== */
let openId = null;
function openArt(id) {
  const a = art(id); if (!a) return;
  openId = id;
  const s = S[id], st = status(a), dr = $("#drawer");
  const moves = s.moves.slice().reverse();
  const sum = t => s.moves.filter(m => m.type === t).reduce((x, m) => x + +m.qty, 0);
  dr.innerHTML = `
  <div class="dr-top"><button class="icon-btn" id="drClose" type="button" aria-label="Fermer">${ic("x")}</button><button class="btn ghost sm" id="editArt" type="button">${ic("edit")}Modifier</button></div>
  <div class="dr-hero" style="background:${famBg(a.fam)}">${famIc(a.fam)}<span class="chip ${st === "out" ? "out" : ""}">${ST[st]}</span>
    <div class="big">${known(a) ? q3(s.qty) : "—"}</div><div class="u">${esc(a.unit)} en stock${known(a) ? " · " + dt(stockVal(a)) : " · pas encore compté"}</div></div>
  <div class="dr-body">
    <div><div class="sub">${esc(a.ref)} · ${esc(a.fam)}</div><h2 style="margin-top:6px">${esc(a.name)}</h2><div class="sub" style="margin-top:6px">${esc(a.zone)}${a.place ? " · " + esc(a.place) : ""}</div></div>
    <div class="dr-acts">
      <button class="btn light" data-mt="in" type="button"><span class="mv-in">${ic("in")}</span>Entrée</button>
      <button class="btn dark" data-mt="out" type="button">${ic("out")}Sortie</button>
      <button class="btn light" data-mt="inv" type="button">${ic("inv")}Compter</button>
    </div>
    <dl class="facts">
      <div><dt>Conditionnement</dt><dd>${esc(a.cond || "—")}${a.per > 1 ? ` de ${n(a.per)} ${esc(a.unit)}` : ""}</dd></div>
      <div><dt>Prix unitaire HT</dt><dd>${dt(a.price)} / ${esc(a.unit)}</dd></div>
      <div><dt>Fournisseurs</dt><dd>${esc(a.sup.join(", ") || "—")}</dd></div>
      <div><dt>Seuil d’alerte</dt><dd>${a.min ? n(a.min) + " " + esc(a.unit) : "Non défini"}</dd></div>
      <div><dt>Utilisé pour</dt><dd>${esc(a.usage.join(", ") || "—")}</dd></div>
      <div><dt>Réservé à</dt><dd>${esc(reserved(a).join(", ") || "Aucun projet")}</dd></div>
      <div><dt>Total entré</dt><dd>${q3(sum("in"))} ${esc(a.unit)}</dd></div>
      <div><dt>Total consommé</dt><dd>${q3(sum("out") - sum("ret"))} ${esc(a.unit)}</dd></div>
      ${a.notes ? `<div style="grid-column:1/-1"><dt>Remarques</dt><dd>${esc(a.notes)}</dd></div>` : ""}
    </dl>
    ${s.moves.some(m => !m.hist) ? `<div class="chart"><div class="sec-title"><h3>Évolution du stock</h3></div><svg id="artChart" role="img" aria-label="Évolution du stock"></svg></div>` : ""}
    <div>
      <div class="sec-title"><h3>Historique des mouvements</h3><span class="sub">${moves.length}</span></div>
      ${moves.length ? `<ul class="hist">${moves.map(m => histItem(m, a)).join("")}</ul>` : `<p class="sub">Aucun mouvement pour l’instant.</p>`}
      ${moves.some(m => m.hist) ? `<p class="sub" style="margin-top:10px">Les entrées des anciennes fiches (mars–août 2026) sont gardées comme archives : elles ne modifient pas le stock, qui repart de l’inventaire.</p>` : ""}
    </div>
  </div>`;
  dr.hidden = false; $("#scrim").hidden = false; document.body.style.overflow = "hidden";
  dr.scrollTop = 0;
  $("#drClose").onclick = closeArt; $("#drClose").focus();
  dr.querySelectorAll("[data-mt]").forEach(b => b.onclick = () => moveForm({ art: id, type: b.dataset.mt }));
  $("#editArt").onclick = () => artForm(id);
  dr.querySelectorAll("[data-del]").forEach(b => b.onclick = () => delMove(b.dataset.del));
  drawChart(a);
}
function histItem(m, a) {
  const sign = m.type === "inv" ? "=" : SIGN[m.type] > 0 ? "+" : "−";
  const info = [m.proj && "Projet " + m.proj, m.step, m.sup, m.lot && "Lot " + m.lot, m.exp && "Pér. " + m.exp, m.doc && "BL " + m.doc, m.who, m.src].filter(Boolean).join(" · ");
  return `<li><span class="dot ${m.type}">${ic(m.type)}</span><div><div class="nm">${TYPES[m.type]} <span class="sub" style="font-weight:500">· ${fdt(m.date)}</span></div>
    ${info ? `<div class="sub">${esc(info)}</div>` : ""}${m.note ? `<div class="sub">${esc(m.note)}</div>` : ""}</div>
    <div><div class="q mv-${m.type}">${sign} ${q3(m.qty)} ${esc(a.unit)}</div><div class="bal">${m.hist ? "archive" : "stock " + q3(m._bal)}</div></div>
    ${m.hist ? "" : `<button class="btn ghost sm danger del" type="button" data-del="${m.id}">Supprimer</button>`}</li>`;
}
function closeArt() { $("#drawer").hidden = true; $("#scrim").hidden = true; document.body.style.overflow = ""; openId = null; }
let chartRO = null;
function drawChart(a) {
  const svg = document.getElementById("artChart"); if (chartRO) { chartRO.disconnect(); chartRO = null; } if (!svg) return;
  const src = S[a.id].moves.filter(m => !m.hist);
  const draw = () => {
    const W = svg.clientWidth || 480, Hh = 150, P = 24;
    const ts = src.map(m => new Date(m.date).getTime()); const t0 = Math.min(...ts), t1 = Math.max(Date.now(), ...ts);
    const vmax = Math.max(1, a.min || 0, ...src.map(m => m._bal));
    const x = t => P + (W - P * 2) * ((t - t0) / Math.max(1, t1 - t0));
    const y = v => Hh - P - (Hh - P * 2) * (Math.max(0, v) / vmax);
    let d = ""; src.forEach((m, i) => { const X = x(ts[i]).toFixed(1), Y = y(m._bal).toFixed(1); d += i ? `H${X}V${Y}` : `M${X} ${Y}`; });
    d += `H${x(t1).toFixed(1)}`;
    const d0 = new Date(t0);
    svg.innerHTML = `<line x1="${P}" x2="${W - P}" y1="${Hh - P}" y2="${Hh - P}" stroke="var(--line)"/>
      ${a.min ? `<line x1="${P}" x2="${W - P}" y1="${y(a.min)}" y2="${y(a.min)}" stroke="var(--warn)" stroke-dasharray="4 4"/><text x="${W - P}" y="${y(a.min) - 5}" text-anchor="end" font-size="11" fill="var(--warn)">seuil</text>` : ""}
      <path d="${d}V${Hh - P}H${x(t0).toFixed(1)}Z" fill="var(--accent)" opacity=".1" stroke="none"/>
      <path d="${d}" stroke="var(--accent)" stroke-width="2.5" fill="none"/>
      ${src.map((m, i) => `<circle cx="${x(ts[i]).toFixed(1)}" cy="${y(m._bal).toFixed(1)}" r="4" fill="var(--bg)" stroke="var(--accent)" stroke-width="2"><title>${fdt(m.date)} : ${q3(m._bal)} ${a.unit}</title></circle>`).join("")}
      <text x="${P}" y="${Hh - 6}" font-size="11" fill="var(--mute)">${pad(d0.getDate())}/${pad(d0.getMonth() + 1)}</text>
      <text x="${W - P}" y="${Hh - 6}" font-size="11" fill="var(--mute)" text-anchor="end">aujourd’hui</text>
      <text x="${P}" y="12" font-size="11" fill="var(--mute)">${q3(vmax)} ${esc(a.unit)}</text>`;
  };
  draw();
  chartRO = new ResizeObserver(draw); chartRO.observe(svg);
}
function delMove(id) {
  const i = D.moves.findIndex(m => m.id === id); if (i < 0) return;
  const [m] = D.moves.splice(i, 1); save(); refresh();
  toast("Mouvement supprimé", () => { D.moves.push(m); save(); refresh(); });
}

/* =====================================================
   SAISIE RAPIDE : ENTRÉE / SORTIE / RETOUR / COMPTAGE
   ===================================================== */
function modal(html, onOpen) {
  const w = $("#modalWrap"), m = $("#modal");
  m.innerHTML = html; w.hidden = false;
  m.querySelectorAll("[data-close]").forEach(b => b.onclick = closeModal);
  onOpen && onOpen(m);
  const f = m.querySelector("[autofocus]"); if (f && matchMedia("(min-width:761px)").matches) f.focus();
}
let pendingArt = null;
function closeModal() { if (pendingArt) { D.articles = D.articles.filter(x => x.id !== pendingArt); pendingArt = null; } const m = $("#modal"); const wasFlow = m.classList.contains("flow"); $("#modalWrap").hidden = true; m.innerHTML = ""; m.classList.remove("flow"); if (wasFlow && view === "inventaire") render(); }
const mHead = t => `<div class="md-head"><button class="icon-btn" data-close type="button" aria-label="Fermer">${ic("x")}</button><h2 id="mdTitle">${t}</h2><span></span></div>`;
function recentArts(type) {
  const seen = [], ms = D.moves.filter(m => !m.hist && (!type || m.type === type || (type === "out" && m.type === "ret"))).sort((a, b) => b.date.localeCompare(a.date));
  for (const m of ms) { if (!seen.includes(m.art) && art(m.art)) seen.push(m.art); if (seen.length >= 6) break; }
  if (seen.length < 6) D.articles.filter(a => reserved(a).length && known(a)).forEach(a => { if (seen.length < 6 && !seen.includes(a.id)) seen.push(a.id); });
  return seen.map(art);
}
function moveForm(o = {}) {
  const st = { type: o.type || "out", art: o.art || null, f: 1, proj: "", created: null, q: "" };
  const TITLES = { in: "Entrée en stock", out: "Sortie du stock", ret: "Retour en stock", inv: "Comptage" };
  const BTN = { in: "Valider l’entrée", out: "Valider la sortie", ret: "Valider le retour", inv: "Enregistrer le comptage" };
  modal(`<form id="mvForm" novalidate>${mHead(TITLES[st.type])}
  <div class="md-body">
    <div class="qseg" role="group" aria-label="Type de mouvement">${Object.entries({ in: "Entrée", out: "Sortie", ret: "Retour", inv: "Comptage" }).map(([k, l]) => `<button type="button" data-t="${k}">${l}</button>`).join("")}</div>
    <div id="artField"></div>
    <div id="qtyBox" hidden>
      <span class="lbl" id="qtyLbl" style="text-align:center">Quantité</span>
      <div class="stepper"><button type="button" id="qMinus" aria-label="Moins">${ic("minus")}</button><input id="mvQty" type="number" inputmode="decimal" step="any" min="0" placeholder="0" aria-labelledby="qtyLbl"><button type="button" id="qPlus" aria-label="Plus">${ic("plus")}</button></div>
      <div class="units" id="mvUnits" style="margin-top:12px"></div>
      <p class="hint" id="mvCalc" style="margin-top:10px"></p>
    </div>
    <div id="projBox" data-for="out ret" hidden><span class="lbl">Pour quel projet ?</span><div class="projs" id="mvProjs"></div></div>
    <details class="more-opt" id="moreOpt"><summary>Plus de détails</summary>
      <div class="grid2">
        <label class="f">Date et heure<input id="mvDate" type="datetime-local" value="${nowLocal()}"></label>
        <label class="f" data-for="out ret">Étape<select id="mvStep"><option value="">—</option>${D.lists.steps.map(s => `<option>${esc(s)}</option>`).join("")}</select></label>
        <label class="f" data-for="in">Fournisseur<input id="mvSup" list="supList" autocomplete="off"></label>
        <label class="f" data-for="in">Prix unitaire HT <small id="mvPriceU"></small><input id="mvPrice" type="number" inputmode="decimal" step="any" min="0"></label>
        <label class="f" data-for="in">N° BL / facture<input id="mvDoc" autocomplete="off"></label>
        <label class="f" data-for="in inv">N° de lot<input id="mvLot" autocomplete="off"></label>
        <label class="f" data-for="in inv">Date de péremption<input id="mvExp" type="date"></label>
      </div>
      <label class="f" style="margin-top:14px">Remarque<textarea id="mvNote" rows="2"></textarea></label>
    </details>
    <datalist id="supList">${suppliers().map(s => `<option value="${esc(s)}">`).join("")}</datalist>
    <p class="err" id="mvErr" hidden></p>
  </div>
  <div class="md-foot"><button class="btn pri wide" type="submit" id="mvSubmit">${BTN[st.type]}</button></div></form>`, m => {
    const upCalc = () => {
      const a = st.art && art(st.art), qv = parseFloat($("#mvQty").value), c = $("#mvCalc");
      if (!a || isNaN(qv)) { c.textContent = a ? (known(a) ? `En stock : ${q3(S[a.id].qty)} ${a.unit}` : "Article pas encore compté") : ""; return; }
      const real = qv * st.f, after = st.type === "inv" ? real : (known(a) ? S[a.id].qty : 0) + (SIGN[st.type] || 0) * real;
      c.innerHTML = `${st.f > 1 ? `= <b>${q3(real)} ${esc(a.unit)}</b> · ` : ""}Stock après : <b>${q3(after)} ${esc(a.unit)}</b>${st.type === "out" && after < 0 ? ` <span class="mv-out">(négatif, à vérifier)</span>` : ""}`;
    };
    const setType = t => {
      st.type = t;
      $("#mdTitle").textContent = TITLES[t]; $("#mvSubmit").textContent = BTN[t];
      m.querySelectorAll(".qseg button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
      m.querySelectorAll("[data-for]").forEach(el => { const show = el.dataset.for.split(" ").includes(t); if (el.id === "projBox") el.hidden = !show || !st.art; else el.hidden = !show; });
      $("#qtyLbl").textContent = t === "inv" ? "Quantité comptée" : "Quantité";
      if (!st.art) { st.panel = false; drawArt(); }
      upCalc();
    };
    const drawProjs = () => {
      const ps = D.projects.filter(p => p.status !== "Terminé");
      const a = st.art && art(st.art);
      const res = a ? reserved(a) : [];
      if (!st.proj && res.length === 1) st.proj = res[0];
      $("#mvProjs").innerHTML = `<button type="button" class="chip-sel noin ${st.proj ? "" : "on"}" data-pj="">Atelier (général)</button>` + ps.sort((x, y) => res.includes(y.code) - res.includes(x.code)).map(p => `<button type="button" class="chip-sel noin ${st.proj === p.code ? "on" : ""}" data-pj="${esc(p.code)}">${esc(p.code)}${res.includes(p.code) ? " ★" : ""}</button>`).join("");
      $("#mvProjs").querySelectorAll("[data-pj]").forEach(b => b.onclick = () => { st.proj = b.dataset.pj; drawProjs(); });
    };
    const drawUnits = () => {
      const a = art(st.art), box = $("#mvUnits");
      const opts = [[1, a.unit]].concat(a.per > 1 && a.cond ? [[a.per, `${a.cond} (${n(a.per)} ${a.unit})`]] : []);
      box.innerHTML = opts.length > 1 ? opts.map(([f, l]) => `<button type="button" class="chip-sel noin ${st.f === f ? "on" : ""}" data-f="${f}">${esc(l)}</button>`).join("") : `<span class="sub">en ${esc(a.unit)}</span>`;
      box.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { st.f = +b.dataset.f; drawUnits(); upCalc(); });
    };
    const choose = id => {
      st.art = id; st.f = 1; st.proj = "";
      const a = art(id);
      $("#mvPrice").value = a.price || ""; $("#mvPriceU").textContent = "par " + a.unit; $("#mvSup").value = a.sup[0] || "";
      drawArt();
    };
    const drawArt = () => {
      const box = $("#artField");
      $("#qtyBox").hidden = !st.art; $("#moreOpt").hidden = !st.art;
      if (st.art) {
        const a = art(st.art);
        box.innerHTML = `<div class="chosen">${mini(a)}<div><div class="nm">${esc(a.name)}</div><div class="sub">${esc(a.ref)} · ${known(a) ? q3(S[a.id].qty) + " " + esc(a.unit) + " en stock" : "à compter"}</div></div><button class="btn ghost sm" type="button" id="chg">Changer</button></div>`;
        $("#chg").onclick = () => { st.art = null; setType(st.type); setTimeout(() => $("#artQ")?.focus(), 0); };
        drawUnits(); drawProjs();
        $("#projBox").hidden = !["out", "ret"].includes(st.type);
        upCalc();
        if (matchMedia("(min-width:761px)").matches) setTimeout(() => $("#mvQty").focus(), 0);
      } else {
        const rec = recentArts(st.type);
        box.innerHTML = `<div class="bigsearch">${ic("search")}<input id="artQ" type="search" placeholder="Quel article ?" autocomplete="off" autofocus aria-label="Rechercher un article"></div>
          <div id="artL" class="pick-list" hidden></div>
          ${st.type === "in" ? `<button type="button" class="new-art" id="newArt">${ic("plus")}<span><b>Nouvel article</b><span class="sub">Il n’existe pas encore ? Créez-le ici, puis saisissez l’entrée.</span></span></button>` : ""}
          <div id="recBox">${rec.length ? `<span class="lbl" style="margin-top:14px">Articles récents</span><div class="recent">${rec.map(a => `<button type="button" data-id="${a.id}">${mini(a)}<span>${esc(a.name)}</span></button>`).join("")}</div>` : ""}</div>`;
        $("#projBox").hidden = true;
        const qi = $("#artQ"), L = $("#artL"); let hi = 0, res = [];
        const show = () => {
          const w = norm(qi.value).split(/\s+/).filter(Boolean);
          res = w.length ? D.articles.filter(a => { const h = norm(a.ref + " " + a.name + " " + a.sup.join(" ")); return w.every(x => h.includes(x)); }).slice(0, 30) : [];
          hi = 0; L.hidden = !res.length; $("#recBox").hidden = !!w.length;
          L.innerHTML = res.map((a, i) => `<button type="button" data-id="${a.id}" class="${i === hi ? "hi" : ""}">${mini(a)}<span><span class="nm" style="display:block">${esc(a.name)}</span><span class="sub">${esc(a.ref)} · ${esc(a.zone)}</span></span><span class="sub">${known(a) ? q3(S[a.id].qty) + " " + esc(a.unit) : ""}</span></button>`).join("") || "";
          if (w.length && !res.length) { L.hidden = false; L.innerHTML = `<p class="hint" style="padding:14px">Aucun article ne correspond.</p>`; }
          if (w.length && st.type === "in") { L.hidden = false; L.insertAdjacentHTML("beforeend", `<button type="button" class="new-art in-list" data-new="1">${ic("plus")}<span><b>Créer « ${esc(qi.value.trim())} »</b><span class="sub">Nouvel article</span></span></button>`); }
          const nb = $("#newArt"); if (nb) nb.hidden = !!w.length;
        };
        qi.addEventListener("input", show);
        qi.addEventListener("keydown", e => {
          if (!res.length) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); hi = (hi + (e.key === "ArrowDown" ? 1 : -1) + res.length) % res.length; L.querySelectorAll("button").forEach((b, i) => b.classList.toggle("hi", i === hi)); }
          if (e.key === "Enter") { e.preventDefault(); choose(res[hi].id); }
        });
        if (st.q) { qi.value = st.q; st.q = ""; show(); }
        box.onclick = e => {
          if (e.target.closest("#newArt, [data-new]")) { newArtPanel(qi.value.trim()); return; }
          const b = e.target.closest("button[data-id]"); if (b && !st.art) choose(b.dataset.id);
        };
      }
    };
    const newArtPanel = name => {
      const box = $("#artField"), fams = uniq(D.lists.fams.concat(D.articles.map(x => x.fam)));
      const opt = (arr, v) => arr.map(x => `<option${x === v ? " selected" : ""}>${esc(x)}</option>`).join("");
      box.innerHTML = `<div class="new-panel">
        <div class="np-head"><b>Nouvel article</b><button type="button" class="btn ghost sm" id="npBack">Retour à la recherche</button></div>
        <label class="f">Nom de l’article<input id="npName" value="${esc(name)}" autocomplete="off" placeholder="ex. Résine polyester 452"></label>
        <div class="grid2">
          <label class="f">Catégorie<select id="npFam">${opt(fams, "Autre")}</select></label>
          <label class="f">Unité de stock<select id="npUnit">${opt(UNITS(), "kg")}</select></label>
          <label class="f">Zone<select id="npZone">${opt(D.lists.zones, D.lists.zones[0])}</select></label>
          <label class="f">Emplacement<input id="npPlace" placeholder="Étagère, rack…" autocomplete="off"></label>
          <label class="f">Conditionnement<input id="npCond" placeholder="Seau, fût, carton…" autocomplete="off"></label>
          <label class="f">Contenu d’un conditionnement<input id="npPer" type="number" inputmode="decimal" step="any" min="0" placeholder="ex. 25"></label>
        </div>
        <p class="hint">Fournisseur, prix et lot se saisissent juste après, avec l’entrée. Vous pourrez compléter la fiche plus tard.</p>
        <p class="err" id="npErr" hidden></p>
        <button type="button" id="npOk" hidden></button>
      </div>`;
      st.panel = true; $("#mvSubmit").textContent = "Créer l’article et continuer";
      $("#qtyBox").hidden = true; $("#moreOpt").hidden = true;
      setTimeout(() => (name ? $("#npFam") : $("#npName")).focus(), 0);
      $("#npBack").onclick = () => { st.q = $("#npName").value.trim(); st.panel = false; $("#mvSubmit").textContent = BTN[st.type]; drawArt(); };
      $("#npName").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#npOk").click(); } });
      $("#npOk").onclick = () => {
        const nm = $("#npName").value.trim(), er = $("#npErr");
        if (!nm) { er.textContent = "Donnez un nom à l’article."; er.hidden = false; $("#npName").focus(); return; }
        const dup = D.articles.find(x => norm(x.name) === norm(nm));
        if (dup) { er.innerHTML = `« ${esc(dup.name)} » existe déjà. <button type="button" class="link" id="npUse">Utiliser cet article</button>`; er.hidden = false; $("#npUse").onclick = () => choose(dup.id); return; }
        const fam = $("#npFam").value;
        const a = { id: uid("a"), ref: newRef(fam), name: nm, zone: $("#npZone").value, place: $("#npPlace").value.trim(), fam, usage: [], cond: $("#npCond").value.trim(), per: parseFloat($("#npPer").value) || 1, unit: $("#npUnit").value, price: 0, sup: [], proj: [], min: 0, notes: "Créé lors d’une entrée" };
        D.articles.push(a); S[a.id] = { qty: 0, counted: false, last: "", moves: [] }; st.created = a.id; pendingArt = a.id;
        st.panel = false; $("#mvSubmit").textContent = BTN[st.type];
        choose(a.id);
        if (a.per > 1 && a.cond) { st.f = a.per; drawUnits(); }
        toast("Article créé : " + a.ref);
      };
    };
    const step = d => { const i = $("#mvQty"); const v = Math.max(0, (parseFloat(i.value) || 0) + d); i.value = Math.round(v * 1000) / 1000; upCalc(); };
    $("#qMinus").onclick = () => step(-1); $("#qPlus").onclick = () => step(1);
    $("#mvQty").addEventListener("input", upCalc);
    m.querySelectorAll(".qseg button").forEach(b => b.onclick = () => setType(b.dataset.t));
    if (st.art) choose(st.art); else drawArt();
    setType(st.type);
    $("#mvForm").addEventListener("submit", e => {
      e.preventDefault();
      if (st.panel) { $("#npOk").click(); return; }
      const err = $("#mvErr"), qv = parseFloat($("#mvQty").value);
      if (!st.art) { err.textContent = "Choisissez d’abord un article."; err.hidden = false; return; }
      if (isNaN(qv) || qv < 0 || (qv === 0 && st.type !== "inv")) { err.textContent = "Indiquez une quantité."; err.hidden = false; $("#mvQty").focus(); return; }
      const a = art(st.art);
      const mv = { id: uid("m"), date: $("#mvDate").value || nowLocal(), art: a.id, type: st.type, qty: Math.round(qv * st.f * 1000) / 1000, note: $("#mvNote").value.trim(), who: D.settings.user || "" };
      if (st.f > 1) mv.note = [`saisi : ${n(qv)} × ${a.cond}`, mv.note].filter(Boolean).join(" · ");
      if (st.type === "in") {
        Object.assign(mv, { sup: $("#mvSup").value.trim(), doc: $("#mvDoc").value.trim(), lot: $("#mvLot").value.trim(), exp: $("#mvExp").value });
        const p = parseFloat($("#mvPrice").value);
        if (p >= 0) { mv.price = p; if (p > 0) a.price = p; }
        if (mv.sup && !a.sup.includes(mv.sup)) a.sup.push(mv.sup);
      } else if (st.type === "inv") Object.assign(mv, { lot: $("#mvLot").value.trim(), exp: $("#mvExp").value });
      else Object.assign(mv, { proj: st.proj, step: $("#mvStep").value, price: a.price });
      pendingArt = null;
      if (st.created && st.created !== a.id) D.articles = D.articles.filter(x => x.id !== st.created);
      D.moves.push(mv); save(); closeModal(); refresh();
      const made = st.created === a.id ? a.id : null;
      toast(`${TYPES[mv.type]} enregistrée · ${q3(mv.qty)} ${a.unit} · ${a.name}${made ? " (nouvel article)" : ""}`, () => { D.moves = D.moves.filter(x => x.id !== mv.id); if (made) D.articles = D.articles.filter(x => x.id !== made); save(); refresh(); });
    });
  });
}

/* =====================================================
   FORMULAIRE ARTICLE
   ===================================================== */
function newRef(fam) {
  const same = D.articles.find(x => x.fam === fam && /^[A-Z]{2,4}-/.test(x.ref || "")); const p = same ? same.ref.split("-")[0] : "DIV";
  const max = Math.max(0, ...D.articles.filter(x => (x.ref || "").startsWith(p + "-")).map(x => parseInt(x.ref.split("-")[1]) || 0));
  return `${p}-${String(max + 1).padStart(3, "0")}`;
}
const UNITS = () => uniq(["pc", "kg", "L", "m", "m²", "paquet", "rouleau", "bobine"].concat(D.articles.map(x => x.unit)));
function artForm(id) {
  const a = id ? art(id) : { id: "", ref: "", name: "", zone: D.lists.zones[0], place: "", fam: "Autre", usage: [], cond: "", per: 1, unit: "pc", price: 0, sup: [], proj: [], min: 0, notes: "" };
  const units = UNITS();
  const opt = (arr, v) => arr.map(x => `<option${x === v ? " selected" : ""}>${esc(x)}</option>`).join("");
  const chips = (list, sel, cls) => `<div class="projs">${list.map(u => `<label class="chip-sel ${sel.includes(u) ? "on" : ""}"><input type="checkbox" class="${cls}" value="${esc(u)}" ${sel.includes(u) ? "checked" : ""}>${esc(u)}</label>`).join("")}</div>`;
  modal(`<form id="aForm" novalidate>${mHead(id ? "Modifier l’article" : "Nouvel article")}
  <div class="md-body">
    <label class="f">Nom de l’article<input id="aName" value="${esc(a.name)}" required autofocus></label>
    <div class="grid2">
      <label class="f">Catégorie<select id="aFam">${opt(uniq(D.lists.fams.concat(D.articles.map(x => x.fam))), a.fam)}</select></label>
      <label class="f">Référence <small>${id ? "" : "créée si vide"}</small><input id="aRef" value="${esc(a.ref)}"></label>
      <label class="f">Zone<select id="aZone">${opt(D.lists.zones, a.zone)}</select></label>
      <label class="f">Emplacement<input id="aPlace" value="${esc(a.place)}" placeholder="Étagère, rack…"></label>
      <label class="f">Unité de stock<select id="aUnit">${opt(units, a.unit)}</select></label>
      <label class="f">Prix unitaire HT (DT)<input id="aPrice" type="number" step="any" min="0" value="${a.price || ""}"></label>
      <label class="f">Conditionnement<input id="aCond" value="${esc(a.cond)}" placeholder="Seau, fût, carton…"></label>
      <label class="f">Contenu d’un conditionnement<input id="aPer" type="number" step="any" min="0" value="${a.per || 1}"></label>
      <label class="f">Seuil d’alerte<input id="aMin" type="number" step="any" min="0" value="${a.min || ""}" placeholder="0 = aucune alerte"></label>
      <label class="f">Fournisseurs <small>séparés par des virgules</small><input id="aSup" value="${esc(a.sup.join(", "))}"></label>
    </div>
    <div><span class="lbl">Utilisé pour</span>${chips(D.lists.usages, a.usage, "aUse")}</div>
    <div><span class="lbl">Réservé aux projets</span>${chips(D.projects.map(p => p.code), reserved(a), "aProj")}</div>
    <label class="f">Remarques<textarea id="aNotes" rows="2">${esc(a.notes)}</textarea></label>
    <p class="err" id="aErr" hidden></p>
  </div>
  <div class="md-foot">${id ? `<button class="btn ghost danger" type="button" id="aDel">Supprimer</button>` : "<span></span>"}<button class="btn pri" type="submit">Enregistrer</button></div></form>`, m => {
    m.querySelectorAll(".chip-sel input").forEach(c => c.onchange = () => c.parentElement.classList.toggle("on", c.checked));
    $("#aForm").addEventListener("submit", e => {
      e.preventDefault();
      const name = $("#aName").value.trim();
      if (!name) { $("#aErr").textContent = "Le nom est obligatoire."; $("#aErr").hidden = false; return; }
      const fam = $("#aFam").value;
      const o = { name, fam, zone: $("#aZone").value, place: $("#aPlace").value.trim(), unit: $("#aUnit").value, price: parseFloat($("#aPrice").value) || 0, cond: $("#aCond").value.trim(), per: parseFloat($("#aPer").value) || 1, min: parseFloat($("#aMin").value) || 0, sup: $("#aSup").value.split(",").map(s => s.trim()).filter(Boolean), usage: [...m.querySelectorAll(".aUse:checked")].map(c => c.value), proj: [...m.querySelectorAll(".aProj:checked")].map(c => c.value), notes: $("#aNotes").value.trim() };
      o.ref = $("#aRef").value.trim() || newRef(fam);
      let target;
      if (id) { target = art(id); Object.assign(target, o); } else { target = Object.assign({ id: uid("a") }, o); D.articles.push(target); }
      save(); closeModal(); refresh(); openArt(target.id);
      toast(id ? "Article mis à jour" : "Article créé : " + target.ref);
    });
    const del = $("#aDel");
    if (del) del.onclick = () => {
      if (del.dataset.sure !== "1") { del.dataset.sure = "1"; del.textContent = "Confirmer la suppression"; return; }
      const idx = D.articles.findIndex(x => x.id === id); const [old] = D.articles.splice(idx, 1);
      const oldMoves = D.moves.filter(x => x.art === id); D.moves = D.moves.filter(x => x.art !== id);
      save(); closeModal(); closeArt(); refresh();
      toast("Article supprimé", () => { D.articles.splice(idx, 0, old); D.moves.push(...oldMoves); save(); refresh(); });
    };
  });
}

/* =====================================================
   JOURNAL
   ===================================================== */
const J = { from: "", to: "", type: "", proj: "", q: "", hist: false, lim: 100 };
function jList() {
  const w = norm(J.q).split(/\s+/).filter(Boolean);
  return D.moves.filter(m => {
    if (!J.hist && m.hist) return false;
    if (J.type && m.type !== J.type) return false;
    if (J.proj && m.proj !== J.proj) return false;
    if (J.from && m.date.slice(0, 10) < J.from) return false;
    if (J.to && m.date.slice(0, 10) > J.to) return false;
    if (w.length) { const a = art(m.art); const h = norm([a?.name, a?.ref, m.sup, m.proj, m.lot, m.note, m.doc].join(" ")); if (!w.every(x => h.includes(x))) return false; }
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date));
}
const fSel = (id, label, opts, val) => `<select id="${id}" class="${val ? "set" : ""}" aria-label="${label}"><option value="">${label}</option>${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${v === val ? " selected" : ""}>${esc(t)}</option>`; }).join("")}</select>`;
function vJournal() {
  return `${back("stock", "Stock")}<div class="head"><div><h1>Journal des mouvements</h1><p>Entrées, sorties, retours et comptages</p></div>
  <div class="acts"><button class="btn light" id="jxl" type="button">${ic("xl")}Exporter</button></div></div>
  <div class="filters">
    <div class="search">${ic("search")}<input id="jq" type="search" placeholder="Article, lot, fournisseur, BL…" value="${esc(J.q)}"></div>
    ${fSel("jType", "Tous les types", Object.entries(TYPES), J.type)}
    ${fSel("jProj", "Tous les projets", D.projects.map(p => p.code), J.proj)}
    <input id="jFrom" type="date" value="${J.from}" aria-label="Du">
    <input id="jTo" type="date" value="${J.to}" aria-label="Au">
    <label class="chip-sel ${J.hist ? "on" : ""}"><input type="checkbox" id="jHist" ${J.hist ? "checked" : ""}>Archives mars–août</label>
  </div><div id="jlist"></div>`;
}
function jListHTML() {
  const r = jList();
  if (!r.length) return `<div class="empty"><b>Aucun mouvement</b>${J.hist ? "Changez les filtres." : "Cochez « Archives » pour voir les entrées des anciennes fiches."}</div>`;
  return `<p class="count">${r.length} mouvement${r.length > 1 ? "s" : ""}</p><div class="panel"><div class="scroll"><table class="resp"><thead><tr><th>Date</th><th>Article</th><th>Type</th><th class="num">Quantité</th><th>Projet / fournisseur</th><th>Détails</th></tr></thead><tbody>
  ${r.slice(0, J.lim).map(m => { const a = art(m.art) || { name: "Article supprimé", unit: "", ref: "", fam: "Autre" }; return `<tr class="click" data-id="${m.art}">
    <td class="sub full">${fdt(m.date)}</td>
    <td><div style="display:flex;gap:12px;align-items:center">${mini(a)}<div><div class="nm">${esc(a.name)}</div><div class="sub">${esc(a.ref)}</div></div></div></td>
    <td class="hm"><span class="mtype mv-${m.type}">${TYPES[m.type]}</span></td>
    <td class="num r"><b class="mv-${m.type}">${m.type === "inv" ? "=" : SIGN[m.type] > 0 ? "+" : "−"} ${q3(m.qty)}</b> <span class="sub">${esc(a.unit)}</span></td>
    <td class="full">${esc([m.proj, m.step, m.sup].filter(Boolean).join(" · "))}</td><td class="sub full">${esc([m.lot && "Lot " + m.lot, m.doc && "BL " + m.doc, m.note, m.src].filter(Boolean).join(" · "))}</td></tr>`; }).join("")}
  </tbody></table></div>${r.length > J.lim ? `<div class="more"><button class="btn" id="jMore" type="button">Afficher plus</button></div>` : ""}</div>`;
}
BIND.journal = () => {
  const L = $("#jlist"); const draw = () => L.innerHTML = jListHTML(); draw();
  $("#jq").addEventListener("input", e => { J.q = e.target.value; draw(); });
  [["jType", "type"], ["jProj", "proj"], ["jFrom", "from"], ["jTo", "to"]].forEach(([i, k]) => $("#" + i).addEventListener("change", e => { J[k] = e.target.value; e.target.classList.toggle("set", !!J[k]); draw(); }));
  $("#jHist").onchange = e => { J.hist = e.target.checked; e.target.parentElement.classList.toggle("on", J.hist); draw(); };
  L.addEventListener("click", e => { if (e.target.id === "jMore") { J.lim += 100; draw(); return; } const tr = e.target.closest("tr[data-id]"); if (tr && art(tr.dataset.id)) openArt(tr.dataset.id); });
  $("#jxl").onclick = () => {
    const rows = [["Date", "Type", "Réf.", "Article", "Quantité", "Unité", "Projet", "Étape", "Fournisseur", "N° lot", "Péremption", "BL / facture", "Prix unitaire HT", "Remarque", "Saisi par", "Source"]];
    jList().forEach(m => { const a = art(m.art) || {}; rows.push([fdt(m.date), TYPES[m.type], a.ref, a.name, (m.type === "out" ? -1 : 1) * m.qty, a.unit, m.proj || "", m.step || "", m.sup || "", m.lot || "", m.exp || "", m.doc || "", m.price ?? "", m.note || "", m.who || "", m.src || ""]); });
    exportXlsx(`Journal Rassas Stock ${today()}.xlsx`, [{ name: "Mouvements", rows }]);
  };
};

/* =====================================================
   INVENTAIRE PAR ZONE (pensé pour le téléphone)
   ===================================================== */
const DKEY = "rassas-stock-inv-draft";
const INV = { zone: 0, q: "", todo: false, draft: {} };
try { INV.draft = JSON.parse(localStorage.getItem(DKEY) || "{}") || {}; } catch (e) { INV.draft = {}; }
const saveDraft = () => { try { localStorage.setItem(DKEY, JSON.stringify(INV.draft)); } catch (e) {} };
const invZones = () => D.lists.zones.filter(z => D.articles.some(a => a.zone === z)).concat(uniq(D.articles.map(a => a.zone)).filter(z => !D.lists.zones.includes(z)));
const hasD = id => INV.draft[id] !== undefined && INV.draft[id] !== "";
const lastCount = a => { const m = S[a.id].moves.filter(x => x.type === "inv").pop(); return m ? m.date : ""; };
function invArts() {
  const z = invZones()[INV.zone];
  const w = norm(INV.q).split(/\s+/).filter(Boolean);
  return D.articles.filter(a => a.zone === z && (!INV.todo || !invDone(a)) && (!w.length || w.every(x => norm(a.name + " " + a.ref + " " + a.place).includes(x))))
    .sort((a, b) => (a.place || "").localeCompare(b.place || "", "fr") || a.fam.localeCompare(b.fam, "fr") || a.name.localeCompare(b.name, "fr"));
}
function gapHTML(a) {
  if (!hasD(a.id)) return `<span class="sub">—</span>`;
  if (!known(a)) return `<span class="sub">1er comptage</span>`;
  const g = +INV.draft[a.id] - S[a.id].qty;
  return `<b class="${g < 0 ? "mv-out" : g > 0 ? "mv-in" : "mv-ok"}">${g === 0 ? "✓ juste" : (g > 0 ? "+" : "−") + q3(Math.abs(g))}</b>`;
}
function vInv(zi) {
  if (zi != null && zi !== "" && !isNaN(+zi)) INV.zone = +zi;
  const zones = invZones();
  if (!zones[INV.zone]) INV.zone = 0;
  const z = zones[INV.zone], all = D.articles.filter(a => a.zone === z);
  const done = all.filter(invDone).length, saisis = all.filter(a => hasD(a.id)).length;
  const lastD = all.map(a => S[a.id].inv || "").sort().pop();
  return `${back("stock", "Stock")}<div class="head"><div><h1>Inventaire</h1><p>Choisissez une zone, puis comptez article par article</p></div></div>
  <div class="zone-tabs" role="tablist">${zones.map((zz, i) => { const l = D.articles.filter(a => a.zone === zz); const d = l.filter(invDone).length; return `<button type="button" role="tab" class="ztab ${i === INV.zone ? "on" : ""}" data-z="${i}"><b>${esc(zz)}</b><span>${l.length} articles${d ? ` · ${d} comptés` : ""}</span></button>`; }).join("")}</div>
  <div class="inv-hero">
    <div class="inv-prog"><div class="sec-title"><b>${esc(z)}</b><span class="sub">${done} / ${all.length} comptés${lastD ? ` · dernier comptage le ${fd(lastD)}` : ""}${saisis ? ` · ${saisis} en cours` : ""}</span></div><div class="track"><i style="width:${(done / Math.max(1, all.length) * 100).toFixed(1)}%"></i></div></div>
    <button class="btn pri wide" type="button" id="invGo">${ic("inv")}${saisis ? "Reprendre le comptage" : done >= all.length ? "Recompter cette zone" : done ? "Compter les restants" : "Commencer le comptage"}</button>
  </div>
  <div class="filters">
    <div class="search">${ic("search")}<input id="invQ" type="search" placeholder="Filtrer : nom, référence, emplacement" value="${esc(INV.q)}"></div>
    <label class="chip-sel ${INV.todo ? "on" : ""}"><input type="checkbox" id="invTodo" ${INV.todo ? "checked" : ""}>Restant à compter</label>
  </div>
  <div class="panel" id="invList"></div>
  <div class="inv-bar" id="invBar" hidden><span id="invCount"></span><div class="acts"><button class="btn ghost sm" type="button" id="invClear" style="color:inherit">Vider</button><button class="btn pri" type="button" id="invOk">Valider</button></div></div>`;
}
function invListHTML() {
  const l = invArts();
  if (!l.length) return `<div class="empty"><b>${INV.todo ? "Tout est compté dans cette zone" : "Aucun article"}</b>${INV.todo ? "Validez le comptage avec le bouton en bas." : "Changez le filtre."}</div>`;
  const fq = (v, u) => v == null ? "—" : `${q3(v)} <span class="sub">${esc(u)}</span>`;
  return `<div class="inv-row inv-head"><span></span><span>Article</span><span class="r">Entrée</span><span class="r">Sortie</span><span class="r">Quantité totale actualisée</span><span class="r">Compté</span><span class="r">Écart</span></div>` + l.map(a => { const f = flows(a, null); return `<div class="inv-row ${hasD(a.id) ? "done" : ""}" data-row="${a.id}">
    ${mini(a)}
    <button type="button" class="inv-info" data-open="${a.id}"><span class="nm">${esc(a.name)}</span><span class="sub">${recentInv(a) ? `<span class="inv-ok">✓ compté le ${fd(S[a.id].inv).slice(0, 5)}</span> · ` : ""}${esc(a.place || a.fam)}<span class="inv-m"> · entrée ${q3(f.ein)} · sortie ${q3(f.eout)} · actualisé ${f.qty == null ? "—" : q3(f.qty) + " " + esc(a.unit)}</span></span></button>
    <span class="inv-f r mv-in">${f.ein ? "+" + q3(f.ein) : "0"}</span><span class="inv-f r mv-out">${f.eout ? "−" + q3(f.eout) : "0"}</span><span class="inv-f r"><b>${fq(f.qty, a.unit)}</b></span>
    <span class="inv-in"><input type="number" inputmode="decimal" step="any" min="0" data-inv="${a.id}" value="${hasD(a.id) ? esc(INV.draft[a.id]) : ""}" placeholder="${esc(a.unit)}" aria-label="Quantité comptée : ${esc(a.name)}"></span>
    <span class="inv-gap" data-gap="${a.id}">${gapHTML(a)}</span></div>`; }).join("");
}
function invValidate() {
  const z = invZones()[INV.zone];
  const ids = Object.keys(INV.draft).filter(i => hasD(i) && art(i) && !isNaN(parseFloat(INV.draft[i])));
  if (!ids.length) return;
  const date = nowLocal();
  const made = ids.map(id => ({ id: uid("m"), date, art: id, type: "inv", qty: Math.round(parseFloat(INV.draft[id]) * 1000) / 1000, note: "", who: D.settings.user || "", src: "Inventaire " + art(id).zone }));
  const old = INV.draft;
  D.moves.push(...made); INV.draft = {}; saveDraft(); save(); render();
  toast(`${made.length} comptage${made.length > 1 ? "s" : ""} enregistré${made.length > 1 ? "s" : ""}`, () => { const s = new Set(made.map(m => m.id)); D.moves = D.moves.filter(m => !s.has(m.id)); INV.draft = old; saveDraft(); save(); render(); });
  void z;
}
BIND.inventaire = () => {
  const L = $("#invList");
  const bar = () => { const k = Object.keys(INV.draft).filter(hasD).length; $("#invBar").hidden = !k; $("#invCount").textContent = `${k} article${k > 1 ? "s" : ""} à valider`; };
  const draw = () => { L.innerHTML = invListHTML(); bar(); };
  draw();
  $$("[data-z]").forEach(b => b.onclick = () => { INV.zone = +b.dataset.z; INV.q = ""; render(); });
  $(".ztab.on")?.scrollIntoView({ block: "nearest", inline: "center" });
  $("#invQ").addEventListener("input", e => { INV.q = e.target.value; draw(); });
  $("#invTodo").onchange = e => { INV.todo = e.target.checked; e.target.parentElement.classList.toggle("on", INV.todo); draw(); };
  L.addEventListener("input", e => {
    const id = e.target.dataset.inv; if (!id) return;
    if (e.target.value === "") delete INV.draft[id]; else INV.draft[id] = e.target.value;
    saveDraft(); L.querySelector(`[data-gap="${id}"]`).innerHTML = gapHTML(art(id));
    L.querySelector(`[data-row="${id}"]`).classList.toggle("done", hasD(id)); bar();
  });
  L.addEventListener("keydown", e => {
    if (e.key !== "Enter" || !e.target.dataset.inv) return;
    e.preventDefault(); const ins = [...L.querySelectorAll("[data-inv]")]; const nx = ins[ins.indexOf(e.target) + 1]; if (nx) nx.focus(); else e.target.blur();
  });
  L.addEventListener("click", e => { const b = e.target.closest("[data-open]"); if (b) countFlow(b.dataset.open); });
  $("#invGo").onclick = () => countFlow();
  $("#invClear").onclick = () => { const old = INV.draft; INV.draft = {}; saveDraft(); render(); toast("Saisies effacées", () => { INV.draft = old; saveDraft(); render(); }); };
  $("#invOk").onclick = invValidate;
};
/* Comptage pas à pas : un article par écran, gros boutons */
function countFlow(startId) {
  const list = D.articles.filter(a => a.zone === invZones()[INV.zone]).sort((a, b) => (a.place || "").localeCompare(b.place || "", "fr") || a.fam.localeCompare(b.fam, "fr") || a.name.localeCompare(b.name, "fr"));
  if (!list.length) return;
  let i = startId ? Math.max(0, list.findIndex(a => a.id === startId)) : Math.max(0, list.findIndex(a => !invDone(a)));
  const wrap = $("#modalWrap"), m = $("#modal");
  wrap.hidden = false; m.classList.add("flow");
  const close = () => { m.classList.remove("flow"); closeModal(); if (view === "inventaire") render(); };
  const draw = () => {
    const a = list[i], done = list.filter(x => hasD(x.id)).length, th = known(a) ? S[a.id].qty : null;
    const v = hasD(a.id) ? INV.draft[a.id] : "";
    m.innerHTML = `<div class="md-head"><button class="icon-btn" id="cfX" type="button" aria-label="Fermer">${ic("x")}</button><h2>${esc(invZones()[INV.zone])}</h2><span class="sub" style="text-align:right">${i + 1}/${list.length}</span></div>
    <div class="cf-track"><i style="width:${(done / list.length * 100).toFixed(1)}%"></i></div>
    <div class="cf-body">
      <div class="cf-art"><span class="cf-ill" style="background:${famBg(a.fam)}">${famIc(a.fam)}</span><div><div class="sub">${esc(a.ref)}${a.place ? " · " + esc(a.place) : ""}</div><h3 class="cf-nm">${esc(a.name)}</h3><div class="sub">${esc(a.cond || "")}${a.per > 1 ? " de " + n(a.per) + " " + esc(a.unit) : ""}</div></div></div>
      <div class="cf-th">${th == null ? "Jamais compté" : `Stock théorique <b>${q3(th)} ${esc(a.unit)}</b>`}${th != null ? `<button type="button" class="chip-sel noin" id="cfSame">C’est juste</button>` : ""}</div>
      <div class="stepper big"><button type="button" id="cfM" aria-label="Moins un">${ic("minus")}</button><input id="cfV" type="number" inputmode="decimal" step="any" min="0" value="${esc(v)}" placeholder="0" aria-label="Quantité comptée en ${esc(a.unit)}"><button type="button" id="cfP" aria-label="Plus un">${ic("plus")}</button></div>
      <div class="units"><span class="sub">en ${esc(a.unit)}</span>${a.per > 1 ? `<button type="button" class="chip-sel noin" id="cfPack">+1 ${esc(a.cond || "cond.")} (${n(a.per)} ${esc(a.unit)})</button>` : ""}<button type="button" class="chip-sel noin" id="cfZero">0, vide</button></div>
      <p class="hint" id="cfGap"></p>
    </div>
    <div class="cf-foot"><button class="btn light" type="button" id="cfPrev" ${i === 0 ? "disabled" : ""}>${ic("back")}</button><button class="btn light" type="button" id="cfSkip">Passer</button><button class="btn pri" type="button" id="cfNext">${i === list.length - 1 ? "Terminer" : "Suivant"}</button></div>`;
    const inp = $("#cfV");
    const upd = () => { const val = inp.value; if (val === "") delete INV.draft[a.id]; else INV.draft[a.id] = val; saveDraft();
      const g = $("#cfGap"); if (val === "" || th == null) g.textContent = val === "" ? "" : "Premier comptage de cet article"; else { const d = +val - th; g.innerHTML = d === 0 ? `<b class="mv-in">Identique au stock théorique</b>` : `Écart <b class="${d < 0 ? "mv-out" : "mv-in"}">${d > 0 ? "+" : "−"}${q3(Math.abs(d))} ${esc(a.unit)}</b>`; } };
    const set = x => { inp.value = Math.max(0, Math.round(x * 1000) / 1000); upd(); };
    inp.addEventListener("input", upd);
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); next(); } });
    $("#cfM").onclick = () => set((parseFloat(inp.value) || 0) - 1);
    $("#cfP").onclick = () => set((parseFloat(inp.value) || 0) + 1);
    $("#cfZero").onclick = () => set(0);
    if ($("#cfPack")) $("#cfPack").onclick = () => set((parseFloat(inp.value) || 0) + a.per);
    if ($("#cfSame")) $("#cfSame").onclick = () => { set(th); setTimeout(next, 180); };
    $("#cfX").onclick = close;
    $("#cfPrev").onclick = () => { if (i > 0) { i--; draw(); } };
    $("#cfSkip").onclick = () => { if (i < list.length - 1) { i++; draw(); } else close(); };
    $("#cfNext").onclick = next;
    upd();
    if (!("ontouchstart" in window)) inp.focus();
  };
  const next = () => {
    if (i < list.length - 1) { i++; draw(); return; }
    close();
    const k = Object.keys(INV.draft).filter(hasD).length;
    toast(`${k} article${k > 1 ? "s" : ""} saisi${k > 1 ? "s" : ""} : vérifiez puis validez`);
  };
  draw();
}

/* =====================================================
   FICHE DE SUIVI DES ENTRÉES
   ===================================================== */
const E = { from: "", to: "", group: "fam", hist: true, preset: "year", sel: "" };
function presetRange(k) {
  const d = new Date(), y = d.getFullYear(), m = d.getMonth();
  if (k === "month") return [isoD(new Date(y, m, 1)), isoD(new Date(y, m + 1, 0))];
  if (k === "last") return [isoD(new Date(y, m - 1, 1)), isoD(new Date(y, m, 0))];
  if (k === "quarter") { const q = Math.floor(m / 3) * 3; return [isoD(new Date(y, q, 1)), isoD(new Date(y, q + 3, 0))]; }
  if (k === "year") return [`${y}-01-01`, `${y}-12-31`];
  return [E.from, E.to];
}
function entriesAll() {
  return D.moves.filter(m => m.type === "in" && (E.hist || !m.hist) && (!E.from || m.date.slice(0, 10) >= E.from) && (!E.to || m.date.slice(0, 10) <= E.to))
    .map(m => ({ m, a: art(m.art) })).filter(x => x.a).sort((x, y) => x.m.date.localeCompare(y.m.date));
}
function entries() { const l = entriesAll(); return E.sel ? l.filter(x => (entKey(x) || "Non renseigné") === E.sel) : l; }
function eVizHTML() {
  const all = entriesAll(), list = entries();
  const G = groupBy(all, entKey).map(([g, r]) => ({ g, n: r.length, v: r.reduce((s, x) => s + entVal(x), 0) })).sort((a, b) => b.v - a.v || b.n - a.n);
  const maxG = Math.max(1, ...G.map(x => x.v));
  // granularité automatique
  const f = E.from || (all[0]?.m.date.slice(0, 10)) || today(), t = E.to || today();
  const days = Math.max(1, (new Date(t) - new Date(f)) / 864e5 + 1);
  const unit = days <= 35 ? "day" : days <= 140 ? "week" : "month";
  const buckets = [];
  const d0 = new Date(f + "T00:00"), d1 = new Date(t + "T00:00");
  if (unit === "month") { for (let d = new Date(d0.getFullYear(), d0.getMonth(), 1); d <= d1; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) buckets.push({ k: isoD(d).slice(0, 7), l: ["jan","fév","mar","avr","mai","jun","jul","aoû","sep","oct","nov","déc"][d.getMonth()], t: MOISL[d.getMonth()] + " " + d.getFullYear() }); }
  else if (unit === "week") { const s0 = new Date(d0); s0.setDate(s0.getDate() - ((s0.getDay() + 6) % 7)); for (let d = s0; d <= d1; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7)) { const e = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 6); buckets.push({ k: isoD(d), e: isoD(e), l: pad(d.getDate()) + "/" + pad(d.getMonth() + 1), t: "Semaine du " + fd(isoD(d)) }); } }
  else { for (let d = new Date(d0); d <= d1; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) buckets.push({ k: isoD(d), l: String(d.getDate()), t: fd(isoD(d)) }); }
  const inB = (b, x) => { const ds = x.m.date.slice(0, 10); return unit === "month" ? ds.startsWith(b.k) : unit === "week" ? ds >= b.k && ds <= b.e : ds === b.k; };
  buckets.forEach(b => { const r = list.filter(x => inB(b, x)); b.n = r.length; b.v = r.reduce((s, x) => s + entVal(x), 0); });
  const maxB = Math.max(1, ...buckets.map(b => b.v));
  const every = Math.ceil(buckets.length / 14);
  const top = groupBy(list, x => x.a.id).map(([id, r]) => ({ a: art(id), q: r.reduce((s, x) => s + +x.m.qty, 0), v: r.reduce((s, x) => s + entVal(x), 0), n: r.length })).sort((a, b) => b.v - a.v).slice(0, 5);
  const tot = list.reduce((s, x) => s + entVal(x), 0);
  const GL = { fam: "catégorie", sup: "fournisseur", zone: "zone" }[E.group];
  return `<div class="viz">
    <div class="viz-kpis"><div class="vk hl"><span>Valeur des entrées${E.sel ? " · " + esc(E.group === "fam" ? famShort(E.sel) : E.sel) : ""}</span><b>${dt(tot)}</b></div><div class="vk"><span>Réceptions</span><b>${list.length}</b></div><div class="vk"><span>Articles différents</span><b>${new Set(list.map(x => x.a.id)).size}</b></div><div class="vk"><span>Fournisseurs</span><b>${new Set(list.map(x => x.m.sup).filter(Boolean)).size}</b></div></div>
    <div class="cols">
      <div class="card"><h3>Évolution ${unit === "day" ? "jour par jour" : unit === "week" ? "par semaine" : "par mois"}</h3><p class="cap">Valeur HT des réceptions${E.sel ? " · " + esc(E.group === "fam" ? famShort(E.sel) : E.sel) : ""} sur la période</p>
        ${list.length ? `<div class="vbars">${buckets.map((b, j) => `<div class="vbar" data-tip="${esc(b.t)} : ${b.n} entrée${b.n > 1 ? "s" : ""} · ${dt(b.v)}"><i style="height:${Math.max(b.v ? 3 : 1, b.v / maxB * 100).toFixed(1)}%;${b.v ? "" : "opacity:.25"}"></i><span>${j % every ? "&nbsp;" : esc(b.l)}</span></div>`).join("")}</div>` : `<div class="empty">Aucune entrée sur cette période.</div>`}</div>
      <div class="card"><div class="sec-title"><h3>Par ${GL}</h3>${E.sel ? `<button type="button" class="link" id="eUnsel">Tout afficher</button>` : ""}</div><p class="cap">Cliquez pour filtrer la fiche</p>
        ${G.slice(0, 9).map(x => `<button type="button" class="hbar ${E.sel === x.g ? "on" : ""} ${E.sel && E.sel !== x.g ? "dim" : ""}" data-g="${esc(x.g)}" data-tip="${esc(x.g)} : ${x.n} entrée${x.n > 1 ? "s" : ""} · ${dt(x.v)}"><span class="nm">${esc(E.group === "fam" ? famShort(x.g) : x.g)}</span><span class="tr"><span class="fl" style="width:${(x.v / maxG * 100).toFixed(1)}%"></span></span><span class="v">${kdt(x.v)}</span></button>`).join("") || `<p class="sub">—</p>`}
        ${G.length > 9 ? `<p class="cap" style="margin:8px 0 0">+ ${G.length - 9} autres dans la fiche</p>` : ""}</div>
    </div>
    ${top.length ? `<div class="card" style="margin-top:20px"><h3>Articles les plus reçus</h3><p class="cap">En valeur sur la sélection</p><div class="top5">${top.map((x, j) => `<button type="button" class="t5" data-art="${x.a.id}">${mini(x.a)}<span><span class="nm">${esc(x.a.name)}</span><span class="sub">${x.n} réception${x.n > 1 ? "s" : ""} · ${q3(x.q)} ${esc(x.a.unit)}</span></span><b>${kdt(x.v)}</b></button>`).join("")}</div></div>` : ""}
  </div>`;
}
function groupBy(list, f) { const g = {}; list.forEach(x => { const k = f(x) || "Non renseigné"; (g[k] = g[k] || []).push(x); }); return Object.entries(g).sort((a, b) => a[0].localeCompare(b[0], "fr")); }
const entKey = x => E.group === "fam" ? x.a.fam : E.group === "sup" ? (x.m.sup || x.a.sup[0]) : x.a.zone;
const entVal = x => (+x.m.qty) * (x.m.price ?? x.a.price);
function vEntrees() {
  if (!E.from && !E.to) [E.from, E.to] = presetRange(E.preset);
  const P = [["month", "Ce mois"], ["last", "Mois dernier"], ["quarter", "Ce trimestre"], ["year", "Cette année"]];
  return `${back("stock", "Stock")}<div class="head"><div><h1>Fiche de suivi des entrées</h1><p>Toutes les réceptions de la période, classées comme vos fiches mensuelles</p></div>
  <div class="acts"><button class="btn light" id="eXl" type="button">${ic("xl")}Excel</button><button class="btn dark" id="ePrint" type="button">Imprimer / PDF</button></div></div>
  <div class="doc-ctl">
    <div class="pills">${P.map(([k, l]) => `<button type="button" class="pill ${E.preset === k ? "on" : ""}" data-p="${k}">${l}</button>`).join("")}</div>
    <label class="f">Du<input id="eFrom" type="date" value="${E.from}"></label>
    <label class="f">Au<input id="eTo" type="date" value="${E.to}"></label>
    <label class="f">Classer par<select id="eGroup">${[["fam", "Catégorie"], ["sup", "Fournisseur"], ["zone", "Zone"]].map(([v, l]) => `<option value="${v}"${E.group === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
    <label class="chip-sel ${E.hist ? "on" : ""}"><input type="checkbox" id="eHist" ${E.hist ? "checked" : ""}>Inclure les archives</label>
  </div>
  <div id="eViz"></div>
  <div id="eDoc"></div>`;
}
function eDocHTML() {
  const list = entries(), groups = groupBy(list, entKey);
  const tot = list.reduce((s, x) => s + entVal(x), 0);
  return `<article class="sheet">
    <div class="dh"><div><h2>Fiche de suivi des entrées stock</h2><div style="margin-top:6px;color:#6a6a6a">Rassas Composites${E.sel ? " · " + esc(E.sel) : ""} · du ${fd(E.from) || "début"} au ${fd(E.to) || "aujourd’hui"}</div></div>
    <div class="meta"><span>Édité le</span><b>${fd(today())}</b><span>Par</span><b>${esc(D.settings.user || "—")}</b><span>Lignes</span><b>${list.length}</b></div></div>
    ${groups.length ? groups.map(([g, rows], gi) => `<h3>${gi + 1}. ${esc(g)} <small>${rows.length} ligne${rows.length > 1 ? "s" : ""} · ${dt(rows.reduce((s, x) => s + entVal(x), 0))}</small></h3>
      <div class="scroll"><table class="stack"><thead><tr><th>Date de l’entrée</th><th>Désignation</th><th>Conditionnement</th><th>Unité</th><th class="num">Quantité</th><th>Fab. / péremption</th><th>N° de lot</th><th>Fournisseur</th><th class="num">Valeur HT</th><th>Remarque</th></tr></thead><tbody>
      ${rows.map(({ m, a }) => `<tr><td>${fd(m.date)}</td><td>${esc(a.name)}</td><td>${esc(a.cond)}</td><td>${esc(a.unit)}</td><td class="num">${q3(m.qty)}</td><td>${esc(m.exp || "")}</td><td>${esc(m.lot || "")}</td><td>${esc(m.sup || "")}</td><td class="num">${dt(entVal({ m, a }))}</td><td>${esc([m.doc && "BL " + m.doc, m.note].filter(Boolean).join(" · "))}</td></tr>`).join("")}
      </tbody></table></div>`).join("") : `<p class="note">Aucune entrée sur cette période.</p>`}
    <div class="grand"><div><span>Entrées</span><b>${list.length}</b></div><div><span>Articles différents</span><b>${new Set(list.map(x => x.a.id)).size}</b></div><div><span>Fournisseurs</span><b>${new Set(list.map(x => x.m.sup).filter(Boolean)).size}</b></div><div class="hl"><span>Valeur totale HT</span><b>${dt(tot)}</b></div></div>
    <p class="note">Valeur calculée avec le prix saisi à la réception, sinon le prix unitaire de l’article.</p>
    <div class="sign"><div>Magasinier</div><div>Responsable</div></div>
  </article>`;
}
BIND.entrees = () => {
  const draw = () => { $("#eViz").innerHTML = eVizHTML(); $("#eDoc").innerHTML = eDocHTML(); }; draw();
  $("#eViz").addEventListener("click", e => {
    const g = e.target.closest("[data-g]"); if (g) { E.sel = E.sel === g.dataset.g ? "" : g.dataset.g; draw(); return; }
    if (e.target.id === "eUnsel") { E.sel = ""; draw(); return; }
    const t = e.target.closest("[data-art]"); if (t) openArt(t.dataset.art);
  });
  $$("[data-p]").forEach(b => b.onclick = () => { E.preset = b.dataset.p; [E.from, E.to] = presetRange(E.preset); render(); });
  $("#eFrom").onchange = e => { E.from = e.target.value; E.preset = ""; render(); };
  $("#eTo").onchange = e => { E.to = e.target.value; E.preset = ""; render(); };
  $("#eGroup").onchange = e => { E.group = e.target.value; E.sel = ""; draw(); };
  $("#eHist").onchange = e => { E.hist = e.target.checked; e.target.parentElement.classList.toggle("on", E.hist); draw(); };
  $("#ePrint").onclick = printDoc;
  $("#eXl").onclick = () => {
    const head = ["Date de l'entrée", "Désignation", "Conditionnement", "Unité", "Quantité", "Date de fab/péremption", "Numéro de lot", "Fournisseur", "Valeur HT (DT)", "Remarque"];
    const list = entries(), G = groupBy(list, entKey);
    const sheets = G.map(([g, rows], i) => ({ name: `${i + 1} ${g}`, rows: [head, ...rows.map(({ m, a }) => [fd(m.date), a.name, a.cond, a.unit, +m.qty, m.exp || "", m.lot || "", m.sup || "", Math.round(entVal({ m, a }) * 1000) / 1000, [m.doc && "BL " + m.doc, m.note].filter(Boolean).join(" · ")])] }));
    sheets.unshift({ name: "Synthèse", rows: [["Fiche de suivi des entrées", `du ${fd(E.from)} au ${fd(E.to)}`], [], ["Groupe", "Lignes", "Valeur HT (DT)"], ...G.map(([g, r]) => [g, r.length, Math.round(r.reduce((s, x) => s + entVal(x), 0) * 100) / 100]), ["Total", list.length, Math.round(list.reduce((s, x) => s + entVal(x), 0) * 100) / 100]] });
    exportXlsx(`Fiche de suivi des entrées ${E.from} au ${E.to}.xlsx`, sheets);
  };
};

/* =====================================================
   PROJETS & FICHE DE SUIVI PROJET
   ===================================================== */
const PTINT = ["#ffe1e2", "#dff2ff", "#e7e2ff", "#dcf5ea", "#fff3c4", "#ffe9c7", "#d9f3f0", "#f0e6ff", "#ffe0ec"];
function projUse(code) {
  const ms = D.moves.filter(m => m.proj === code && (m.type === "out" || m.type === "ret"));
  const lines = {};
  ms.forEach(m => {
    const a = art(m.art); if (!a) return;
    const k = (m.step || "Sans étape") + "|" + a.id;
    const l = lines[k] = lines[k] || { step: m.step || "Sans étape", a, qty: 0, cost: 0 };
    const s = m.type === "out" ? 1 : -1;
    l.qty += s * m.qty; l.cost += s * m.qty * (m.price ?? a.price);
  });
  const L = Object.values(lines).filter(l => Math.abs(l.qty) > 1e-9);
  const mat = L.reduce((s, l) => s + l.cost, 0);
  const extra = (proj(code)?.extras || []).reduce((s, x) => s + (+x.amount || 0), 0);
  return { ms, lines: L, mat, extra, total: mat + extra };
}
function vProjets(id) {
  if (id) { const p = D.projects.find(x => x.id === id); if (p) return vProjet(p); }
  const ps = D.projects.slice().sort((a, b) => (a.status === "Terminé") - (b.status === "Terminé") || a.code.localeCompare(b.code, "fr"));
  return `${back("stock", "Stock")}<div class="head"><div><h1>Fiches projet</h1><p>Matières sorties par projet et coût réel</p></div>
  <div class="acts"><button class="btn pri" id="addProj" type="button">${ic("plus")}Nouveau projet</button></div></div>
  <div class="pgrid">${ps.map((p, i) => { const u = projUse(p.code); const res = D.articles.filter(a => reserved(a).includes(p.code)).length; return `<button type="button" class="pcard" data-id="${p.id}">
    <div class="tile" style="background:${PTINT[D.projects.indexOf(p) % PTINT.length]}"><b>${esc(p.code)}</b><span class="chip">${esc(p.status)}</span></div>
    <div class="nm">${dt(u.total)} <span class="sub" style="font-weight:500">consommés</span></div>
    <div class="sub" style="margin-top:-6px">${esc([p.client && "Client " + p.client, p.surface && n(p.surface) + " m²"].filter(Boolean).join(" · ") || "Client et surface à compléter")} · ${res} réservé${res > 1 ? "s" : ""}</div></button>`; }).join("")}</div>`;
}
function vProjet(p) {
  const u = projUse(p.code);
  const order = D.lists.steps.concat(["Sans étape"]);
  const steps = groupBy(u.lines, l => l.step).sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  const res = D.articles.filter(a => reserved(a).includes(p.code));
  return `${back("projets", "Fiches projet")}<div class="head"><div><h1>${esc(p.code)}</h1><p>${esc(p.status)}${p.client ? " · Client " + esc(p.client) : ""}</p></div>
  <div class="acts"><button class="btn light" id="pEdit" type="button">${ic("edit")}Modifier</button>${p.status !== "Terminé" ? `<button class="btn light" id="pClose" type="button">Clôturer</button>` : ""}<button class="btn light" id="pXl" type="button">${ic("xl")}Excel</button><button class="btn dark" id="pPrint" type="button">Imprimer / PDF</button></div></div>
  <div class="cards2 noprint">
    <div class="box"><div class="sec-title"><h3>Autres coûts</h3><button class="btn light sm" id="xAdd" type="button">${ic("plus")}Ajouter</button></div>
      <p class="sub" style="margin:0 0 12px">Main d’œuvre, sous-traitance, transport… pour le coût réel complet.</p>
      <div>${p.extras.map((x, i) => `<div class="extra"><input data-x="${i}" data-f="label" value="${esc(x.label)}" placeholder="Libellé" aria-label="Libellé"><input data-x="${i}" data-f="amount" type="number" step="any" value="${x.amount ?? ""}" placeholder="DT" aria-label="Montant"><button class="icon-btn" type="button" data-xd="${i}" aria-label="Retirer">${ic("x")}</button></div>`).join("") || `<p class="sub">Aucun pour l’instant.</p>`}</div></div>
    <div class="box"><div class="sec-title"><h3>Matières réservées</h3><span class="sub">${res.length}</span></div>
      ${res.length ? `<ul class="feed">${res.map(a => `<li data-art="${a.id}">${mini(a, "dot")}<div class="nm">${esc(a.name)}</div><span class="sub">${qtyTxt(a)}</span></li>`).join("")}</ul>` : `<p class="sub">Aucune matière réservée.</p>`}</div>
  </div>
  <article class="sheet">
    <div class="dh"><div><h2>Fiche de suivi projet</h2><div style="margin-top:6px;color:#6a6a6a">Rassas Composites</div></div>
      <div class="meta"><span>Projet</span><b>${esc(p.code)}</b><span>Client</span><b>${esc(p.client || "—")}</b><span>Surface</span><b>${p.surface ? n(p.surface) + " m²" : "—"}</b><span>Début</span><b>${fd(p.start) || "—"}</b><span>Fin</span><b>${fd(p.end) || (p.status === "Terminé" ? "—" : "en cours")}</b><span>Réalisé par</span><b>${esc(D.settings.user || "—")}</b></div></div>
    ${steps.length ? steps.map(([s, ls]) => `<h3>${esc(s)} <small>${dt(ls.reduce((t, l) => t + l.cost, 0))}</small></h3>
      <div class="scroll"><table class="stack"><thead><tr><th>Désignation</th><th>Unité</th><th class="num">Quantité</th><th class="num">Prix unitaire HT</th><th class="num">Coût HT</th></tr></thead><tbody>
      ${ls.sort((a, b) => b.cost - a.cost).map(l => `<tr><td>${esc(l.a.name)}</td><td>${esc(l.a.unit)}</td><td class="num">${q3(l.qty)}</td><td class="num">${dt(l.cost / l.qty)}</td><td class="num">${dt(l.cost)}</td></tr>`).join("")}
      <tr class="tot"><td>Sous-total ${esc(s)}</td><td></td><td></td><td></td><td class="num">${dt(ls.reduce((t, l) => t + l.cost, 0))}</td></tr></tbody></table></div>`).join("")
      : `<p class="note">Aucune sortie enregistrée pour ce projet. Chaque sortie saisie pour ${esc(p.code)} apparaîtra ici, classée par étape (${esc(D.lists.steps.join(", "))}).</p>`}
    ${p.extras.length ? `<h3>Autres coûts <small>${dt(u.extra)}</small></h3><div class="scroll"><table><tbody>${p.extras.map(x => `<tr><td>${esc(x.label || "—")}</td><td class="num">${dt(x.amount)}</td></tr>`).join("")}</tbody></table></div>` : ""}
    <div class="grand"><div><span>Matières consommées</span><b>${dt(u.mat)}</b></div><div><span>Autres coûts</span><b>${dt(u.extra)}</b></div>${p.surface ? `<div><span>Coût au m²</span><b>${dt(u.total / p.surface)}</b></div>` : ""}<div class="hl"><span>Coût réel du projet HT</span><b>${dt(u.total)}</b></div></div>
    <p class="note">${u.ms.length} mouvement${u.ms.length > 1 ? "s" : ""} pris en compte (sorties moins retours), valorisés au prix de l’article au moment de la sortie.</p>
    <div class="sign"><div>Chef de projet</div><div>Direction</div></div>
  </article>`;
}
BIND.projets = id => {
  const p = id && D.projects.find(x => x.id === id);
  if (!p) {
    $$(".pcard").forEach(c => c.onclick = () => location.hash = "projet-" + c.dataset.id);
    $("#addProj").onclick = () => projForm();
    return;
  }
  $("#pEdit").onclick = () => projForm(p.id);
  const pc = $("#pClose"); if (pc) pc.onclick = () => { p.status = "Terminé"; p.end = p.end || today(); save(); render(); toast("Projet clôturé : la fiche est prête"); };
  $("#pPrint").onclick = printDoc;
  $$("li[data-art]").forEach(b => b.onclick = () => openArt(b.dataset.art));
  $("#xAdd").onclick = () => { p.extras.push({ label: "", amount: "" }); save(); render(); document.querySelector(`[data-x="${p.extras.length - 1}"]`)?.focus(); };
  $$("[data-x]").forEach(i => i.onchange = () => { const x = p.extras[+i.dataset.x]; x[i.dataset.f] = i.dataset.f === "amount" ? parseFloat(i.value) || 0 : i.value; save(); render(); });
  $$("[data-xd]").forEach(b => b.onclick = () => { p.extras.splice(+b.dataset.xd, 1); save(); render(); });
  $("#pXl").onclick = () => {
    const u = projUse(p.code);
    const rows = [["FICHE DE SUIVI PROJET"], ["Projet", p.code], ["Client", p.client || ""], ["Surface (m²)", p.surface || ""], ["Début", fd(p.start)], ["Fin", fd(p.end)], ["Réalisé par", D.settings.user || ""], [], ["Étape", "Désignation", "Unité", "Quantité", "Prix unitaire HT", "Coût HT"]];
    u.lines.forEach(l => rows.push([l.step, l.a.name, l.a.unit, Math.round(l.qty * 1000) / 1000, Math.round(l.cost / l.qty * 1000) / 1000, Math.round(l.cost * 100) / 100]));
    rows.push([], ["Matières consommées", "", "", "", "", Math.round(u.mat * 100) / 100]);
    p.extras.forEach(x => rows.push([x.label, "", "", "", "", +x.amount || 0]));
    rows.push(["Coût réel du projet HT", "", "", "", "", Math.round(u.total * 100) / 100]);
    if (p.surface) rows.push(["Coût au m²", "", "", "", "", Math.round(u.total / p.surface * 100) / 100]);
    const det = [["Date", "Type", "Étape", "Article", "Quantité", "Unité", "Prix HT", "Remarque"]];
    u.ms.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(m => { const a = art(m.art) || {}; det.push([fdt(m.date), TYPES[m.type], m.step || "", a.name, (m.type === "out" ? 1 : -1) * m.qty, a.unit, m.price ?? a.price, m.note || ""]); });
    exportXlsx(`Fiche de suivi projet ${p.code}.xlsx`, [{ name: p.code, rows }, { name: "Détail des mouvements", rows: det }]);
  };
};
function projForm(id) {
  const p = id ? D.projects.find(x => x.id === id) : { code: "", client: "", surface: "", status: "En cours", start: today(), end: "", extras: [] };
  modal(`<form id="pForm" novalidate>${mHead(id ? "Modifier le projet" : "Nouveau projet")}
  <div class="md-body">
    <label class="f">Nom ou code du projet<input id="pCode" value="${esc(p.code)}" required autofocus></label>
    <div class="grid2">
      <label class="f">Client<input id="pClient" value="${esc(p.client)}"></label>
      <label class="f">Surface (m²)<input id="pSurf" type="number" step="any" min="0" value="${p.surface || ""}"></label>
      <label class="f">Début<input id="pStart" type="date" value="${p.start || ""}"></label>
      <label class="f">Fin<input id="pEnd" type="date" value="${p.end || ""}"></label>
      <label class="f">Statut<select id="pStatus">${["En cours", "En pause", "Terminé"].map(s => `<option${s === p.status ? " selected" : ""}>${s}</option>`).join("")}</select></label>
    </div><p class="err" id="pErr" hidden></p>
  </div>
  <div class="md-foot"><span></span><button class="btn pri" type="submit">Enregistrer</button></div></form>`, () => {
    $("#pForm").addEventListener("submit", e => {
      e.preventDefault();
      const code = $("#pCode").value.trim();
      if (!code) { $("#pErr").textContent = "Le nom du projet est obligatoire."; $("#pErr").hidden = false; return; }
      if (D.projects.some(x => x.code === code && x.id !== id)) { $("#pErr").textContent = "Ce projet existe déjà."; $("#pErr").hidden = false; return; }
      const o = { code, name: code, client: $("#pClient").value.trim(), surface: parseFloat($("#pSurf").value) || 0, start: $("#pStart").value, end: $("#pEnd").value, status: $("#pStatus").value };
      if (id) {
        if (p.code !== code) { D.moves.forEach(m => { if (m.proj === p.code) m.proj = code; }); D.articles.forEach(a => a.proj = a.proj.map(x => x === p.code ? code : x)); }
        Object.assign(p, o); save(); closeModal(); render();
      } else { const np = Object.assign({ id: uid("p"), extras: [] }, o); D.projects.push(np); save(); closeModal(); location.hash = "projet-" + np.id; }
      toast("Projet enregistré");
    });
  });
}

/* =====================================================
   SYNCHRONISATION GOOGLE SHEETS (fichier d'inventaire)
   ===================================================== */
const GS = "Google Sheets";
const SY = { busy: false, plan: null, log: "", err: "" };
const syncCfg = () => Object.assign({ sheetId: "1-3HcW9eJ1Ij2Bg6Uxco5ne0-CqQQFk4Cep3VvjflvHI", tab: "Inventaire", last: "" }, D.settings.sync || {});
const parseId = v => { const m = String(v || "").match(/\/d\/([a-zA-Z0-9_-]{20,})/); return m ? m[1] : String(v || "").trim(); };
const colL = i => { let s = ""; i++; while (i > 0) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
const numFr = v => { const x = parseFloat(String(v ?? "").replace(/\s/g, "").replace(",", ".")); return isNaN(x) ? null : x; };
const isGreen = bg => { if (!bg) return false; const r = bg.red || 0, g = bg.green || 0, b = bg.blue || 0; return g > 0.6 && g - r > 0.05 && g - b > 0.05; };
const tabRange = (tab, r) => `'${tab.replace(/'/g, "''")}'!${r}`;
const H_IN = "Entrée", H_OUT = "Sortie", H_QTY = "Quantité totale actualisée";
/* Entrées et sorties depuis le dernier comptage, et quantité actualisée */
function flows(a, sheetQty) {
  const s = S[a.id]; let base = null, i0 = 0;
  s.moves.forEach((m, i) => { if (m.type === "inv") { base = +m.qty; i0 = i + 1; } });
  const after = s.moves.slice(i0).filter(m => !m.hist);
  const ein = after.filter(m => m.type === "in").reduce((t, m) => t + +m.qty, 0);
  const eout = after.filter(m => m.type === "out").reduce((t, m) => t + +m.qty, 0) - after.filter(m => m.type === "ret").reduce((t, m) => t + +m.qty, 0);
  const qty = base != null ? base + ein - eout : (sheetQty != null ? sheetQty + ein - eout : (after.length ? ein - eout : null));
  return { ein, eout, qty };
}
async function mcpOrNull() { try { return window.claude?.use ? await window.claude.use("mcp") : null; } catch (e) { return null; } }
function mcpMsg(e) {
  const c = e && e.code;
  if (c === "needs_reauth") return "La connexion Google Sheets a expiré : reconnectez-la dans claude.ai, Réglages, Connecteurs.";
  if (c === "server_not_connected" || c === "selection_required") return "Le connecteur Google Sheets n’est pas connecté : ajoutez-le dans claude.ai, Réglages, Connecteurs.";
  if (c === "not_in_manifest" || c === "approval_required" || c === "consent_required") return "L’accès à Google Sheets n’a pas été autorisé pour cet outil. Relancez et acceptez la demande.";
  if (c === "tool_error") return "Google Sheets a refusé l’opération : " + (e.message || "vérifiez le lien du fichier et le nom de l’onglet.");
  if (c === "server_unavailable") return "Google Sheets ne répond pas pour l’instant. Réessayez dans un moment.";
  if (c === "held_export" && e.message) return e.message;
  if (c === "response_too_large") return "Le fichier est trop volumineux pour être lu en une fois.";
  return "La synchronisation n’a pas abouti (" + (c || "erreur inconnue") + ").";
}
async function syncAnalyse() {
  const cfg = syncCfg();
  const mcp = await mcpOrNull();
  if (!mcp) throw { code: "none", msg: "La synchronisation passe par votre connecteur Google Sheets de Claude : ouvrez Rassas Stock depuis claude.ai (connecté à votre compte) pour l’utiliser." };
  SY.log = "Lecture du fichier…"; drawSync();
  const meta = (await mcp.callTool(GS, "get_spreadsheet", { spreadsheetId: cfg.sheetId, fields: ["properties.title", "sheets.properties.title", "sheets.properties.sheetId", "sheets.properties.gridProperties"] })).payload;
  const sheets = (meta?.content?.sheets || meta?.sheets || []);
  const sh = sheets.find(x => x.properties?.title === cfg.tab);
  if (!sh) throw { code: "tab", msg: `Onglet « ${cfg.tab} » introuvable dans ce fichier.` };
  const nRows = sh.properties.gridProperties.rowCount, nCols = sh.properties.gridProperties.columnCount;
  const vals = (await mcp.callTool(GS, "get_values", { spreadsheetId: cfg.sheetId, range: tabRange(cfg.tab, `A1:${colL(nCols - 1)}${nRows}`) })).payload;
  const rows = vals?.values || vals?.content?.values || [];
  SY.log = "Lecture des couleurs de lignes…"; drawSync();
  const fmt = (await mcp.callTool(GS, "get_spreadsheet", { spreadsheetId: cfg.sheetId, ranges: [tabRange(cfg.tab, `B1:B${Math.max(2, rows.length)}`)], fields: ["sheets.data.rowData.values.effectiveFormat.backgroundColor"] })).payload;
  const rd = (fmt?.content?.sheets || fmt?.sheets || [])[0]?.data?.[0]?.rowData || [];
  const head = (rows[0] || []).map(x => String(x || "").replace(/\s+/g, " ").trim());
  // colonnes de sortie : réutilise celles déjà créées, sinon après la dernière colonne remplie
  let cIn = head.indexOf(H_IN), cOut = head.indexOf(H_OUT), cQty = head.indexOf(H_QTY);
  if (cIn < 0 || cOut < 0 || cQty < 0) { let last = head.length; while (last > 0 && !head[last - 1]) last--; cIn = last; cOut = last + 1; cQty = last + 2; }
  const needCols = Math.max(cIn, cOut, cQty) + 1;
  const byRow = {}, byName = {};
  D.articles.forEach(a => { if (a.row) byRow[a.row] = a; byName[norm(a.name).replace(/[^a-z0-9]+/g, " ").trim()] = a; });
  const plan = { cfg, sheetId: sh.properties.sheetId, nRows, nCols, needCols, cIn, cOut, cQty, lastRow: rows.length, green: [], news: [], counts: [], projs: [] };
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] || [], name = String(r[1] || "").replace(/\s+/g, " ").trim();
    if (!name || !isGreen(rd[i]?.values?.[0]?.effectiveFormat?.backgroundColor)) continue;
    const row = i + 1, key = norm(name).replace(/[^a-z0-9]+/g, " ").trim();
    let a = byRow[row] && norm(byRow[row].name).replace(/[^a-z0-9]+/g, " ").trim() === key ? byRow[row] : byName[key];
    const g = { row, name, r, a };
    if (!a) plan.news.push(g);
    else {
      const cd = String(r[9] || "").trim(), q = numFr(r[13]);
      if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(cd) && q != null) { const [d, m, y] = cd.split("/"); const iso = `${y}-${pad(m)}-${pad(d)}`; if (!S[a.id].moves.some(x => x.type === "inv" && x.date.slice(0, 10) >= iso)) plan.counts.push({ a, date: iso, qty: q, row }); }
    }
    plan.green.push(g);
    String(r[19] || "").split(",").map(x => x.trim()).filter(Boolean).forEach(c => { if (!proj(c) && !plan.projs.includes(c)) plan.projs.push(c); });
  }
  return plan;
}
function artFromRow(r, row) {
  const fam = String(r[4] || "").trim() || "Autre";
  const same = D.articles.find(x => x.fam === fam); const p = same ? same.ref.split("-")[0] : "DIV";
  const max = Math.max(0, ...D.articles.filter(x => x.ref.startsWith(p + "-")).map(x => parseInt(x.ref.split("-")[1]) || 0));
  const u = String(r[8] || "").trim();
  return { id: uid("a"), row, ref: String(r[0] || "").trim() || `${p}-${String(max + 1).padStart(3, "0")}`, name: String(r[1]).replace(/\s+/g, " ").trim(), zone: String(r[2] || "").trim() || "Hors magasins", place: String(r[3] || "").trim(), fam,
    usage: String(r[5] || "").split(",").map(x => x.trim()).filter(Boolean), cond: String(r[6] || "").trim(), per: numFr(r[7]) || 1, unit: u === "pièce" ? "pc" : (u || "pc"), price: numFr(r[17]) || 0,
    sup: String(r[16] || "").split(",").map(x => x.trim()).filter(x => x && x !== "X"), proj: String(r[19] || "").split(",").map(x => x.trim()).filter(Boolean), min: 0, notes: String(r[20] || "").trim() };
}
async function syncApply(plan) {
  const mcp = await mcpOrNull(); if (!mcp) throw { code: "none", msg: "Connecteur indisponible." };
  // 1. Import dans l'outil
  plan.projs.forEach(c => D.projects.push({ id: uid("p"), code: c, name: c, client: "", surface: 0, status: "En cours", start: "", end: "", extras: [] }));
  plan.news.forEach(g => {
    const a = artFromRow(g.r, g.row); D.articles.push(a); g.a = a;
    const cd = String(g.r[9] || "").trim(), q = numFr(g.r[13]);
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(cd) && q != null) { const [d, m, y] = cd.split("/"); D.moves.push({ id: uid("m"), date: `${y}-${pad(m)}-${pad(d)}T12:00`, art: a.id, type: "inv", qty: q, note: "", src: "Fichier d’inventaire (Drive)" }); }
  });
  plan.counts.forEach(c => D.moves.push({ id: uid("m"), date: c.date + "T12:00", art: c.a.id, type: "inv", qty: c.qty, note: "", src: "Fichier d’inventaire (Drive)" }));
  plan.green.forEach(g => { if (g.a && !g.a.row) g.a.row = g.row; });
  save();
  // 2. Colonnes Entrée / Sortie / Quantité actualisée dans l'onglet
  SY.log = "Écriture dans le fichier…"; drawSync();
  if (plan.needCols > plan.nCols) await mcp.callTool(GS, "insert_dimension", { spreadsheetId: plan.cfg.sheetId, sheetId: plan.sheetId, dimension: "COLUMNS", startIndex: plan.nCols, endIndex: plan.needCols, inheritFromBefore: true });
  const c0 = Math.min(plan.cIn, plan.cOut, plan.cQty);
  const out = [[H_IN, H_OUT, H_QTY]];
  const map = {}; plan.green.forEach(g => map[g.row] = g);
  const rd = x => Math.round(x * 1000) / 1000;
  for (let row = 2; row <= plan.lastRow; row++) {
    const g = map[row];
    if (!g || !g.a) { out.push(["", "", ""]); continue; }
    const f = flows(g.a, numFr(g.r[13]));
    out.push([rd(f.ein), rd(f.eout), f.qty == null ? "" : rd(f.qty)]);
  }
  await mcp.callTool(GS, "update_values", { spreadsheetId: plan.cfg.sheetId, range: tabRange(plan.cfg.tab, `${colL(c0)}1:${colL(c0 + 2)}${plan.lastRow}`), values: out });
  D.settings.sync = Object.assign(syncCfg(), { last: nowLocal(), lastCols: `${colL(c0)}–${colL(c0 + 2)}` }); save();
  return { news: plan.news.length, counts: plan.counts.length, rows: plan.green.length, cols: `${colL(c0)} à ${colL(c0 + 2)}`, projs: plan.projs.length };
}
function syncBoxHTML() {
  const cfg = syncCfg();
  return `<div class="box sync" id="syncBox"><div class="sec-title"><h3>Synchronisation Google Drive</h3>${cfg.last ? `<span class="sub">Dernière : ${fdt(cfg.last)}</span>` : ""}</div>
    <p class="sub" style="margin:0 0 14px">Récupère les nouveaux articles prêts (lignes vertes) et les nouveaux comptages du fichier d’inventaire, puis écrit dans son onglet les colonnes « Entrée », « Sortie » et « Quantité totale actualisée ».</p>
    <div class="grid2"><label class="f">Fichier Google Sheets <small>lien ou identifiant</small><input id="syId" value="${esc(cfg.sheetId)}"></label><label class="f">Onglet<input id="syTab" value="${esc(cfg.tab)}"></label></div>
    <div id="syState" style="margin-top:14px"></div></div>`;
}
function drawSync() {
  const el = $("#syState"); if (!el) return;
  const P = SY.plan;
  if (SY.busy) { el.innerHTML = `<div class="sy-run"><span class="spin"></span>${esc(SY.log)}</div>`; return; }
  if (SY.err) { el.innerHTML = `<p class="err" style="margin-bottom:12px">${esc(SY.err)}</p><button class="btn light" type="button" id="syGo">Réessayer</button>`; $("#syGo").onclick = runAnalyse; return; }
  if (SY.done) { const d = SY.done; el.innerHTML = `<div class="sy-ok"><b>Synchronisation terminée</b><span>${d.news} nouvel${d.news > 1 ? "s" : ""} article${d.news > 1 ? "s" : ""} · ${d.counts} comptage${d.counts > 1 ? "s" : ""} importé${d.counts > 1 ? "s" : ""}${d.projs ? ` · ${d.projs} projet${d.projs > 1 ? "s" : ""}` : ""} · ${d.rows} lignes mises à jour (colonnes ${esc(d.cols)})</span></div><button class="btn light" type="button" id="syGo" style="margin-top:12px">Synchroniser à nouveau</button>`; $("#syGo").onclick = runAnalyse; return; }
  if (P) {
    el.innerHTML = `<div class="sy-plan">
      <div><b>${P.green.length}</b><span>lignes vertes</span></div><div><b>${P.news.length}</b><span>nouveaux articles</span></div><div><b>${P.counts.length}</b><span>nouveaux comptages</span></div><div><b>${colL(Math.min(P.cIn, P.cOut, P.cQty))}–${colL(Math.max(P.cIn, P.cOut, P.cQty))}</b><span>colonnes écrites</span></div></div>
      ${P.news.length ? `<p class="sub" style="margin:12px 0 0">À importer : ${P.news.slice(0, 8).map(g => esc(g.name)).join(", ")}${P.news.length > 8 ? ` et ${P.news.length - 8} autres` : ""}.</p>` : ""}
      <div class="acts" style="margin-top:14px"><button class="btn pri" type="button" id="syOk">Importer et écrire dans le fichier</button><button class="btn ghost" type="button" id="syNo">Annuler</button></div>`;
    $("#syOk").onclick = runApply; $("#syNo").onclick = () => { SY.plan = null; drawSync(); };
    return;
  }
  el.innerHTML = `<button class="btn pri" type="button" id="syGo">${ic('<path d="M4 12a8 8 0 0114-5.3L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.3L4 15M4 20v-5h5"/>')}Synchroniser avec Google Drive</button>`;
  $("#syGo").onclick = runAnalyse;
}
async function runAnalyse() {
  const id = parseId($("#syId").value), tab = $("#syTab").value.trim() || "Inventaire";
  D.settings.sync = Object.assign(syncCfg(), { sheetId: id, tab }); save();
  Object.assign(SY, { busy: true, err: "", plan: null, done: null, log: "Connexion à Google Sheets…" }); drawSync();
  try { SY.plan = await syncAnalyse(); } catch (e) { SY.err = e && e.msg ? e.msg : mcpMsg(e); }
  SY.busy = false; drawSync();
}
async function runApply() {
  const P = SY.plan; if (!P) return;
  Object.assign(SY, { busy: true, err: "", log: "Import des articles…" }); drawSync();
  try { SY.done = await syncApply(P); SY.plan = null; toast("Synchronisation terminée"); }
  catch (e) { SY.err = (e && e.msg ? e.msg : mcpMsg(e)) + " Les articles ont pu être importés ; relancez pour réécrire les colonnes."; SY.plan = null; }
  SY.busy = false; drawSync();
}

/* =====================================================
   RÉGLAGES
   ===================================================== */
function vSettings() {
  return `<div class="head"><div><h1>Réglages</h1><p>Votre nom, la base partagée et la sauvegarde des données</p></div></div>
  <div class="cards2">
    <div class="box"><h3 style="margin-bottom:8px">Votre nom</h3><p class="sub" style="margin:0 0 12px">Il apparaît dans « Réalisé par » sur les fiches et sur vos mouvements.</p><input id="sUser" value="${esc(D.settings.user)}" placeholder="Prénom Nom"></div>
    <div class="box"><h3 style="margin-bottom:8px">Étapes de projet</h3><p class="sub" style="margin:0 0 12px">Sections de la fiche de suivi projet, séparées par des virgules.</p><input id="sSteps" value="${esc(D.lists.steps.join(", "))}"></div>
    ${remoteBoxHTML()}
    ${remoteOn() ? "" : syncBoxHTML()}
    <div class="box"><h3 style="margin-bottom:8px">Sauvegarde</h3><p class="sub" style="margin:0 0 14px">${remoteOn() ? "Copie de toutes les données dans un fichier, en plus de la base partagée." : "Pendant la phase de test, les données restent dans ce navigateur. Téléchargez une sauvegarde régulièrement ; elle s’importe sur un autre poste."}</p>
      <div class="acts"><button class="btn light" id="sExp" type="button">Télécharger la sauvegarde</button>${remoteOn() ? "" : `<label class="btn light" for="sImp">Importer</label><input id="sImp" type="file" accept=".json,application/json" hidden>`}</div></div>
    ${remoteOn() ? "" : `<div class="box"><h3 style="margin-bottom:8px">Repartir de zéro</h3><p class="sub" style="margin:0 0 14px">Remet les ${window.RS_SEED.articles.length} articles de départ et efface les mouvements saisis ici.</p><button class="btn light danger" id="sReset" type="button">Réinitialiser les données</button></div>`}
  </div>
  <p class="sub" style="margin-top:20px">${D.articles.length} articles · ${D.moves.filter(m => !m.hist).length} mouvements saisis · ${D.moves.filter(m => m.hist).length} entrées archivées · ${D.projects.length} projets</p>`;
}
BIND.reglages = () => {
  bindRemote();
  if (!remoteOn()) drawSync();
  $("#sUser").onchange = e => { D.settings.user = e.target.value.trim(); save(); render(); toast("Nom enregistré"); };
  $("#sSteps").onchange = e => { const s = e.target.value.split(",").map(x => x.trim()).filter(Boolean); if (s.length) { D.lists.steps = s; save(); toast("Étapes enregistrées"); } };
  $("#sExp").onclick = () => saveFile(`rassas-stock-sauvegarde-${today()}.json`, JSON.stringify(D, null, 1));
  if ($("#sImp")) $("#sImp").onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => { const o = JSON.parse(t); if (!o.articles || !o.moves) throw 0; const old = D; D = o; fix(); save(); render(); toast("Sauvegarde importée", () => { D = old; save(); render(); }); })
      .catch(() => toast("Ce fichier n’est pas une sauvegarde Rassas Stock"));
  };
  if ($("#sReset")) $("#sReset").onclick = e => {
    const b = e.currentTarget;
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Confirmer : tout effacer"; return; }
    const old = D; D = clone(window.RS_SEED); fix(); save(); render();
    toast("Données réinitialisées", () => { D = old; save(); render(); });
  };
};


/* =====================================================
   BASE PARTAGÉE (Google Sheets via Apps Script)
   ===================================================== */
const RKEY = "rassas-stock-remote", QKEY = "rassas-stock-queue", SKEY = "rassas-stock-snap";
const R = { cfg: {}, q: [], snap: null, state: "off", msg: "", busy: false, timer: 0, retry: 0, lastPull: "", fresh: false };
try { R.cfg = JSON.parse(localStorage.getItem(RKEY) || "{}") || {}; } catch (e) { R.cfg = {}; }
try { R.q = JSON.parse(localStorage.getItem(QKEY) || "[]") || []; } catch (e) { R.q = []; }
try { R.snap = JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (e) { R.snap = null; }
const remoteOn = () => !!(R.cfg.url && R.cfg.code);
const strip = o => JSON.stringify(o, (k, v) => k[0] === "_" ? undefined : v);
function snapOf() {
  const m = {};
  D.articles.forEach(a => m["art:" + a.id] = strip(a));
  D.moves.forEach(x => m["mv:" + x.id] = strip(x));
  D.projects.forEach(x => m["pj:" + x.id] = strip(x));
  return m;
}
const saveQ = () => { try { localStorage.setItem(QKEY, JSON.stringify(R.q)); localStorage.setItem(SKEY, JSON.stringify(R.snap)); } catch (e) {} };
function enqueue(op) { R.q = R.q.filter(o => o.k !== op.k); R.q.push(op); }
function remoteDiff() {
  if (!remoteOn() || R.fresh || !R.snap) return;
  const now = snapOf(), old = R.snap;
  let n = 0;
  for (const k in now) if (old[k] !== now[k]) { const [t, ...rest] = k.split(":"); enqueue({ k, t, id: rest.join(":"), v: JSON.parse(now[k]) }); n++; }
  for (const k in old) if (!(k in now)) { const [t, ...rest] = k.split(":"); enqueue({ k, t, id: rest.join(":"), del: 1 }); n++; }
  R.snap = now; saveQ();
  if (n) { setRS(R.q.length ? "wait" : "ok"); flushSoon(0); }
}
function setRS(state, msg) {
  R.state = state; if (msg !== undefined) R.msg = msg;
  const dot = $("#rsDot"); if (dot) { dot.dataset.s = state; dot.title = rsText(); }
  const box = $("#rsState"); if (box) box.innerHTML = rsBox();
}
function rsText() {
  if (!remoteOn()) return "Données sur cet appareil uniquement";
  return { ok: "Base partagée : à jour", wait: `Base partagée : ${R.q.length} enregistrement${R.q.length > 1 ? "s" : ""} en attente`, sync: "Base partagée : envoi en cours…", off: "Base partagée : hors ligne, les saisies partiront au retour du réseau", err: "Base partagée : " + (R.msg || "erreur"), fresh: "Base partagée : à initialiser" }[R.state] || "";
}
async function call(method, body) {
  const u = R.cfg.url + (method === "GET" ? (R.cfg.url.includes("?") ? "&" : "?") + "code=" + encodeURIComponent(R.cfg.code) + "&t=" + Date.now() : "");
  const res = await fetch(u, method === "GET" ? { method: "GET", redirect: "follow" } : { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ code: R.cfg.code }, body)) });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const j = await res.json();
  if (!j.ok) { const e = new Error(j.error === "code" ? "code d’accès refusé" : j.error === "busy" ? "base occupée, nouvel essai" : j.error || "erreur"); e.code = j.error; throw e; }
  return j;
}
function applyLocal(op, data) {
  const key = { art: "articles", mv: "moves", pj: "projects" }[op.t]; if (!key) return;
  const arr = data[key], i = arr.findIndex(x => x.id === op.id);
  if (op.del) { if (i >= 0) arr.splice(i, 1); } else if (i >= 0) arr[i] = op.v; else arr.push(op.v);
}
function takeServer(data) {
  const fresh = { articles: data.articles || [], moves: data.moves || [], projects: data.projects || [] };
  fresh.projects.forEach(p => { p.extras = p.extras || []; });
  const snapServer = (() => { const keep = D; D = Object.assign({}, D, fresh); const s = snapOf(); D = keep; return s; })();
  R.q.forEach(op => applyLocal(op, fresh));             // on garde les saisies pas encore envoyées
  D.articles = fresh.articles; D.moves = fresh.moves; D.projects = fresh.projects;
  R.snap = snapOf();
  // ce qui est encore en file d’attente doit rester « différent » du serveur
  R.q.forEach(op => { if (op.del) R.snap[op.k] = snapServer[op.k] || "x"; });
  saveQ(); save(true);
}
const busyUI = () => !$("#modalWrap").hidden || !$("#drawer").hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "");
async function pull(force) {
  if (!remoteOn() || R.busy) return;
  if (R.q.length) { flushSoon(0); return; }
  R.busy = true; R.pullT = Date.now();
  try {
    const j = await call("GET");
    if (j.data.fresh) { R.fresh = true; setRS("fresh"); }
    else {
      R.fresh = false; R.lastPull = nowLocal();
      const before = strip({ a: D.articles, m: D.moves, p: D.projects });
      takeServer(j.data);
      setRS("ok");
      if (force || strip({ a: D.articles, m: D.moves, p: D.projects }) !== before) { if (!busyUI()) refresh(); else R.pendingRender = true; }
    }
    R.retry = 0;
  } catch (e) { netFail(e); }
  R.busy = false;
}
async function flush() {
  if (!remoteOn() || R.busy || !R.q.length || R.fresh) return;
  R.busy = true; setRS("sync");
  try {
    const ops = R.q.slice(0, 40);
    const j = await call("POST", { ops });
    const done = new Set(j.done || ops.map(o => o.k));
    R.q = R.q.filter(o => !(done.has(o.k) && ops.includes(o)));
    saveQ(); R.retry = 0; setRS(R.q.length ? "wait" : "ok");
    R.busy = false;
    if (R.q.length) flushSoon(0);
    return;
  } catch (e) { netFail(e); }
  R.busy = false;
}
function netFail(e) {
  const offline = !navigator.onLine || e instanceof TypeError;
  setRS(e.code === "code" ? "err" : offline ? "off" : "err", offline ? "" : e.message);
  if (e.code === "code") return;
  R.retry = Math.min(R.retry + 1, 6);
  flushSoon([5, 10, 20, 40, 60, 120][R.retry - 1] * 1000);
}
function flushSoon(ms) { clearTimeout(R.timer); R.timer = setTimeout(() => R.q.length ? flush() : pull(), ms); }
setInterval(() => { if (remoteOn() && document.visibilityState === "visible" && !R.busy) { if (R.q.length) flush(); else if (!busyUI()) pull(); } }, 45000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && remoteOn()) pull(); });
addEventListener("online", () => { if (remoteOn()) { R.retry = 0; flushSoon(0); } });
document.addEventListener("click", () => { if (R.pendingRender && !busyUI()) { R.pendingRender = false; setTimeout(() => { if (!busyUI()) refresh(); }, 0); } }, true);

async function remoteInit() {
  // première mise en route : on envoie les articles, le journal et les projets de cet appareil
  const arts = D.articles.map(a => strip(a)).map(JSON.parse);
  const ops = [{ k: "init", t: "init" }, { k: "link", t: "link", list: arts }, { k: "mvs", t: "mvs", list: D.moves.map(m => JSON.parse(strip(m))) }, { k: "pjs", t: "pjs", list: D.projects }];
  const j = await call("POST", { ops, reload: true });
  R.fresh = false; R.q = [];
  takeServer(j.data);
}
function rsBox() {
  if (!remoteOn()) return `<p class="sub" style="margin:0">Pas encore branchée : les données restent sur cet appareil.</p>`;
  const st = `<span class="rs-st" data-s="${R.state}"><i></i>${esc((t => t.charAt(0).toUpperCase() + t.slice(1))(rsText().replace("Base partagée : ", "")))}</span>`;
  if (R.state === "fresh" && !D.articles.length) return `${"<span class=\"rs-st\" data-s=\"fresh\"><i></i>Base vide</span>"}<p class="sub">Cette base n’a pas encore été initialisée, et cet appareil n’a aucune donnée à y envoyer. Initialisez-la depuis l’appareil qui contient l’inventaire.</p>`;
  if (R.state === "fresh") return `${st}<p class="sub">La base est prête mais vide. Envoyez-y les ${D.articles.length} articles, ${D.moves.length} mouvements et ${D.projects.length} projets de cet appareil. À faire une seule fois, depuis un seul appareil.</p><button class="btn pri" type="button" id="rsInit">Initialiser la base partagée</button>`;
  return `${st}<p class="sub">${R.lastPull ? "Dernière mise à jour : " + fdt(R.lastPull) : ""}</p><div class="acts"><button class="btn light" type="button" id="rsNow">Actualiser maintenant</button><button class="link" type="button" id="rsOff">Débrancher cet appareil</button></div>`;
}
function remoteBoxHTML() {
  return `<div class="box sync"><h3 style="margin-bottom:8px">Base partagée</h3>
    <p class="sub" style="margin:0 0 14px">Tous les appareils lisent et écrivent dans le même Google Sheets. Collez l’adresse du script Google et le code d’accès de l’atelier.</p>
    <div class="grid2">
      <label class="f">Adresse du script <small>se termine par /exec</small><input id="rsUrl" value="${esc(R.cfg.url || "")}" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off"></label>
      <label class="f">Code d’accès<input id="rsCode" type="password" value="${esc(R.cfg.code || "")}" autocomplete="off"></label>
    </div>
    <div class="acts" style="margin-top:12px"><button class="btn ${remoteOn() ? "light" : "pri"}" type="button" id="rsGo">${remoteOn() ? "Enregistrer" : "Brancher cet appareil"}</button></div>
    <div id="rsState" style="margin-top:14px">${rsBox()}</div></div>`;
}
function bindRemote() {
  const wire = () => {
    const ini = $("#rsInit"); if (ini) ini.onclick = async () => { ini.disabled = true; ini.textContent = "Initialisation… (environ 30 secondes)"; try { await remoteInit(); setRS("ok"); R.lastPull = nowLocal(); toast("Base partagée initialisée"); render(); } catch (e) { ini.disabled = false; ini.textContent = "Réessayer l’initialisation"; toast("Échec : " + e.message); } };
    const now = $("#rsNow"); if (now) now.onclick = () => { pull(true).then(() => { $("#rsState").innerHTML = rsBox(); wire(); toast(R.state === "ok" ? "Données à jour" : rsText()); }); };
    const off = $("#rsOff"); if (off) off.onclick = () => { R.cfg = {}; R.q = []; R.snap = null; localStorage.removeItem(RKEY); saveQ(); setRS("off"); render(); toast("Appareil débranché : les données restent sur cet appareil"); };
  };
  $("#rsGo").onclick = async () => {
    const url = $("#rsUrl").value.trim(), code = $("#rsCode").value.trim();
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(url)) { toast("L’adresse doit commencer par https://script.google.com/"); return; }
    if (!code) { toast("Indiquez le code d’accès"); return; }
    R.cfg = { url, code }; localStorage.setItem(RKEY, JSON.stringify(R.cfg));
    R.snap = null; R.q = []; saveQ();
    $("#rsGo").disabled = true; $("#rsGo").textContent = "Connexion…";
    try {
      const j = await call("GET");
      if (j.data.fresh) { R.fresh = true; setRS("fresh"); }
      else { R.fresh = false; takeServer(j.data); R.lastPull = nowLocal(); setRS("ok"); toast("Appareil branché sur la base partagée"); }
      render();
    } catch (e) {
      const blocked = e instanceof TypeError;
      R.cfg = {}; localStorage.removeItem(RKEY);
      $("#rsGo").disabled = false; $("#rsGo").textContent = "Brancher cet appareil";
      toast(blocked ? "Connexion impossible depuis cette page. Ouvrez Rassas Stock depuis son adresse GitHub (ou le fichier téléchargé)." : "Connexion refusée : " + e.message);
    }
  };
  wire();
}

/* ---------- Démarrage ---------- */
load(); calc();
$("#scrim").onclick = closeArt;
document.addEventListener("click", e => { const b = e.target.closest("[data-quick]"); if (b) moveForm({ type: b.dataset.quick }); });
$("#modalWrap").addEventListener("click", e => { if (e.target.id === "modalWrap") closeModal(); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { if (!$("#modalWrap").hidden) closeModal(); else if (!$("#drawer").hidden) closeArt(); }
  if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { const q = $("#q") || $("#jq"); if (q) { e.preventDefault(); q.focus(); } }
});
addEventListener("hashchange", () => { closeArt(); route(); if (remoteOn() && Date.now() - (R.pullT || 0) > 15000) pull(); });
addEventListener("storage", e => { if (e.key === KEY) { load(); calc(); refresh(); } });
addEventListener("claude:export", e => e.detail.setRows("#list", filtered().map(a => ({ "Réf.": a.ref, Article: a.name, Catégorie: a.fam, Zone: a.zone, Stock: qtyTxt(a), "Prix HT": dt(a.price), Fournisseurs: a.sup.join(", "), Réservé: reserved(a).join(", "), État: ST[status(a)] }))));
route();
if (remoteOn()) { if (!R.snap) R.snap = snapOf(); setRS(R.q.length ? "wait" : "sync"); pull(); }
}
