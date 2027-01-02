'use strict';
/* Mein Traumleben: alle Daten liegen nur in diesem Browser.
   Texte und Zahlen: localStorage "traumleben-v1". Bilder: IndexedDB "traumleben-bilder". */
const KEY = 'traumleben-v1';
/* Kalenderfarben, werden automatisch vergeben */
const FARBEN = ['#4a86d8', '#e8903d', '#4fa872', '#d56a9a', '#8d73cf', '#36a3ad', '#d9574f', '#dfb02f'];
const F = { immobilien: '#5b8def', autos: '#eda745', investitionen: '#b8487a', reisen: '#4fae8a', schulden: '#d9574f', ausgaben: '#2f9fb5', frei: '#e6e8ec' };
const naechsteFarbe = (l) => FARBEN.find((f) => !l.some((x) => x.farbe === f)) || FARBEN[l.length % FARBEN.length];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const SEITEN = [
  ['uebersicht', 'Dashboard', 'M4 11 12 4l8 7v9h-5v-6H9v6H4Z'],
  ['konten', 'Konten', 'M3 10l9-6 9 6ZM6 10v7M10 10v7M14 10v7M18 10v7M3 20h18'],
  ['immobilien', 'Immobilien', 'M4 20V8l7-4v16M11 9h9v11M3 20h18M7 10v0M7 14v0M15 13v0M15 16v0'],
  ['investitionen', 'Investitionen', 'M4 19h16M6 16v-4M11 16V9M16 16V5M4 8l5-4 3 2 6-4'],
  ['autos', 'Autos', 'M4 16v-4l2-5h12l2 5v4ZM4 12h16M7 16v2M17 16v2'],
  ['reisen', 'Reisen', 'M5 6h14v14H5ZM5 10h14M9 3v5M15 3v5'],
  ['ausgaben', 'Alltagsausgaben', 'M5 8h14l1 12H4ZM9 11V7a3 3 0 0 1 6 0v4'],
  ['schulden', 'Schulden', 'M3 7h18v11H3ZM3 11h18M7 15h4'],
  ['karte', 'Karte', 'M12 21c-4-6-6-8-6-11a6 6 0 0 1 12 0c0 3-2 5-6 11ZM12 10v0']
];

const $ = (s, w = document) => w.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const klein = (s) => s.toLocaleLowerCase('de').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
const TOPFFARBEN = ['#5b8def', '#4fae8a', '#b8487a', '#eda745', '#8d73cf', '#36a3ad', '#d9574f', '#dfb02f'];
const neuId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const zahl = (s) => Math.min(1e12, Number(String(s).split(',')[0].replace(/\D/g, '')) || 0);
const punkt = (n) => Math.round(n).toLocaleString('de-DE');
const eur = (n) => punkt(n) + ' €';
const summe = (a) => a.reduce((x, y) => x + y, 0);
/* Diese drei braucht schon pruefen() beim Laden. */
const topfSumme = (t) => summe(t.teile.map((a) => a.summe));
/* Nur Vorschläge, die Kontoart ist frei. */
const KONTOARTEN = ['Girokonto', 'Tagesgeld', 'Festgeld', 'Sparkonto', 'Gemeinschaftskonto'];
const ARTEN = { aktien: 'Aktien', anleihen: 'Anleihen', gold: 'Gold', geld: 'Geldmarkt, Tagesgeld' };
/* Die Art erkennt die Seite am Text, man kann sie im Topf ändern. */
function artVon(t) {
  if (t.art) return t.art;
  const w = klein(t.name + ' ' + t.teile.map((a) => a.worin).join(' '));
  return /aktie|etf|msci|dividende/.test(w) ? 'aktien' : /anleihe|bond/.test(w) ? 'anleihen' : /gold|krise/.test(w) ? 'gold' : /geldmarkt|tagesgeld|festgeld|liquid|konto/.test(w) ? 'geld' : /stabil|sicher/.test(w) ? 'anleihen' : 'aktien';
}
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

/* ---------- Datum ---------- */
const datum = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const tageZw = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
const dauer = (r) => tageZw(datum(r.von), datum(r.bis)) + 1;
function zeitraum(r) {
  const a = datum(r.von), b = datum(r.bis), t = (d, m, y) => `${d.getDate()}.${m ? ' ' + MONATE[d.getMonth()] : ''}${y ? ' ' + d.getFullYear() : ''}`;
  if (r.von === r.bis) return t(a, 1, 1);
  const y = a.getFullYear() !== b.getFullYear();
  return `${t(a, y || a.getMonth() !== b.getMonth(), y)} bis ${t(b, 1, 1)}`;
}
/* ---------- Speichern ---------- */
const start = () => ({
  v: 1, beispiel: false, gesichert: '', budget: 0, immobilien: [], autos: [], autoleute: [{ id: neuId(), name: 'Ich' }], personen: [{ id: neuId(), name: 'Ich' }], investitionen: [], schulden: [], ausgaben: [], shopping: [], reisen: [], konten: [], leute: [], profil: {}, ohne: [], ich: ''
});
/* Wer von den Personen ist man selbst? Erst der Name „Ich“, sonst wer im Monat am meisten bekommt. Lässt sich beim Namen ändern. */
function werBinIch(r) {
  const geld = (p) => summe(r.investitionen.map((x) => x.fuer === p.id ? Math.max(0, x.monat - summe(x.geteilt.map((g) => g.monat))) : x.geteilt.find((g) => g.mit === p.id)?.monat || 0));
  return (r.personen.find((p) => klein(p.name.trim()) === 'ich') || r.personen.reduce((a, p) => geld(p) > geld(a) ? p : a)).id;
}
/* Nimmt nur bekannte Felder mit dem richtigen Typ an, auch aus Sicherungsdateien. */
function pruefen(o) {
  const txt = (s, n = 300) => typeof s === 'string' ? s.slice(0, n) : '', arr = (a) => Array.isArray(a) ? a.filter((x) => x && typeof x === 'object') : [];
  const id = (s) => typeof s === 'string' && /^[\w-]{1,40}$/.test(s) ? s : neuId(), num = (n) => Number.isFinite(n) ? Math.max(0, Math.min(1e12, n)) : 0;
  const tag = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(datum(s)) ? iso(datum(s)) : '';
  const bild = (s) => typeof s === 'string' && /^(bilder\/[\w-]+\.svg|b[\w]{1,40})$/.test(s) ? s : '';
  const ort = (x) => Number.isFinite(x.lat) && Number.isFinite(x.lon) && Math.abs(x.lat) <= 85 && Math.abs(x.lon) <= 180 ? { lat: x.lat, lon: x.lon } : {};
  const farbe = (f, i) => FARBEN.includes(f) ? f : FARBEN[i % FARBEN.length];
  const ding = (x) => ({ id: id(x.id), name: txt(x.name), stadt: txt(x.stadt), ort: txt(x.ort), preis: num(x.preis), status: txt(x.status), bild: bild(x.bild), ...ort(x) });
  const proz = (n) => Math.min(100, num(n));
  const toepfe = (x) => {
    const l = arr(x.toepfe).slice(0, 40).map((t, i) => ({ id: id(t.id), name: txt(t.name, 60), zins: proz(t.zins), kurs: proz(t.kurs), ziel: txt(t.ziel, 40), art: ARTEN[t.art] ? t.art : '', farbe: Number.isInteger(t.farbe) && TOPFFARBEN[t.farbe] ? t.farbe : i % TOPFFARBEN.length, teile: arr(t.teile).map((a) => ({ id: id(a.id), bank: txt(a.bank, 60), summe: num(a.summe), worin: txt(a.worin) })) }));
    l.forEach((t) => { if (!t.teile.length) t.teile.push({ id: neuId(), bank: '', summe: 0, worin: '' }); });
    const da = (k) => l.some((t) => t.id === k), fluss = arr(x.fluss).filter((f) => f.wenn !== 'schlecht' && f.wenn !== 'not').map((f) => ({ id: id(f.id), von: txt(f.von), nach: txt(f.nach), betrag: num(f.betrag), wann: Number.isInteger(f.wann) && f.wann >= 0 && f.wann <= 12 ? f.wann : 0 })).filter((f) => da(f.von) && da(f.nach) && f.von !== f.nach && f.betrag);
    /* Früher konnte jeder Topf direkt auszahlen. Jetzt kommt die Entnahme nur aus einem Topf, hier dem ersten, die anderen Beträge fließen dorthin. */
    const alt = arr(x.toepfe).slice(0, 40).map((t) => num(t.auszahlung)), zahler = alt.filter(Boolean).length;
    alt.forEach((n, i) => { if (i && n && !fluss.some((f) => f.von === l[i].id && !f.wann)) fluss.push({ id: neuId(), von: l[i].id, nach: l[0].id, betrag: n, wann: 0 }); });
    /* Früher gab es nur ein Wachstum als Text und feste Monatsbeträge. Daraus werden Zinsen (gehen weiter) und Kurszuwachs (bleibt im Topf). */
    arr(x.toepfe).slice(0, 40).forEach((a, i) => {
      const t = l[i]; if (Number.isFinite(a.zins) || Number.isFinite(a.kurs)) return;
      const z = (txt(a.erwartung, 60).match(/\d+(?:[.,]\d+)?/g) || []).slice(0, 2).map((n) => Math.min(100, parseFloat(n.replace(',', '.')))), e = z.length ? summe(z) / z.length : 0;
      const v = topfSumme(t), f = i ? fluss.find((g) => g.von === t.id && !g.wann) : null;
      if (f && v && e) {
        const p = [2, 3, 4, 6].map((k) => +(f.betrag * 1200 / v).toFixed(k)).find((q) => Math.abs(v * q / 1200 - f.betrag) <= 1);
        if (p && p <= e + 0.01) { t.zins = p; t.kurs = Math.max(0, +(e - p).toFixed(2)); t.ziel = f.nach === l[0].id ? '' : f.nach; fluss.splice(fluss.indexOf(f), 1); return; }
      }
      t[!i || ['geld', 'anleihen'].includes(artVon(t)) ? 'zins' : 'kurs'] = e;
    });
    l.forEach((t) => { if (t.ziel && t.ziel !== 'bleibt' && (t.ziel === t.id || !da(t.ziel))) t.ziel = ''; });
    return { ...(zahler > 1 ? { monat: 0 } : {}), toepfe: l, gebuehr: Math.min(20, num(x.gebuehr)), voll: num(x.voll), aus: da(x.aus) ? x.aus : '', fluss };
  };
  const r = {
    v: 1, beispiel: !!o.beispiel, gesichert: tag(o.gesichert), immobilien: arr(o.immobilien).map(ding), autos: arr(o.autos).map((x) => ({ ...ding(x), fuer: txt(x.fuer) })),
    budget: num(o.budget),
    investitionen: arr(o.investitionen).map((x) => ({ id: id(x.id), name: txt(x.name), summe: num(x.summe), monat: num(x.monat), fuer: txt(x.fuer), an: txt(x.an).trim(), geteilt: arr(x.geteilt).map((g) => ({ mit: txt(g.mit), monat: num(g.monat) })), ...toepfe(x) })),
    personen: arr(o.personen).map((x) => ({ id: id(x.id), name: txt(x.name) })),
    autoleute: arr(o.autoleute).map((x) => ({ id: id(x.id), name: txt(x.name) })),
    schulden: arr(o.schulden).map((x) => ({ id: id(x.id), name: txt(x.name), summe: num(x.summe), bezahlt: num(x.bezahlt) })),
    konten: arr(o.konten).map((x) => ({ id: id(x.id), bank: txt(x.bank), art: typeof x.art === 'string' ? txt(x.art, 60) : KONTOARTEN[0], stand: num(x.stand), zweck: txt(x.zweck), von: txt(x.von), fuer: txt(x.fuer) })),
    ausgaben: arr(o.ausgaben).map((x) => ({ id: id(x.id), name: txt(x.name), summe: num(x.summe), an: txt(x.an) })),
    shopping: arr(o.shopping).map((x) => ({ id: id(x.id), wo: txt(x.wo, 60), summe: num(x.summe), wann: tag(x.wann) || iso(new Date()), was: txt(x.was, 120), konto: txt(x.konto), ab: num(x.ab) })),
    reisen: arr(o.reisen).map((x, i) => ({
      id: id(x.id), stadt: txt(x.stadt), land: txt(x.land), kosten: num(x.kosten), farbe: farbe(x.farbe, i), mit: txt(x.mit), von: tag(x.von), bis: tag(x.bis), ...ort(x),
      tage: Object.fromEntries(Object.entries(x.tage && typeof x.tage === 'object' ? x.tage : {}).filter(([k, t]) => /^\d{1,3}$/.test(k) && t && typeof t === 'object')
        .map(([k, t]) => [k, { titel: txt(t.titel), punkte: arr(t.punkte).map((p) => ({ id: id(p.id), text: txt(p.text), notiz: txt(p.notiz, 5000), kosten: num(p.kosten), dateien: arr(p.dateien).map((d) => ({ id: bild(d.id), name: txt(d.name), typ: d.typ === 'pdf' ? 'pdf' : 'bild' })).filter((d) => d.id) })) }]))
    })).filter((x) => x.von && x.bis >= x.von && dauer(x) <= 366)
  };
  /* Früher stand nur ein Name in der Investition: daraus wird eine Person mit eigener Spalte. */
  for (const x of r.investitionen) {
    if (!r.personen.some((p) => p.id === x.fuer)) {
      let p = r.personen.find((y) => klein(y.name.trim()) === klein(x.an));
      if (!p) r.personen.push(p = { id: neuId(), name: x.an });
      x.fuer = p.id;
    }
    delete x.an;
  }
  for (const x of r.investitionen) x.geteilt = x.geteilt.filter((g, i, l) => g.mit !== x.fuer && r.personen.some((p) => p.id === g.mit) && l.findIndex((h) => h.mit === g.mit) === i);
  /* Jede Seite hat eigene Personen. Früher teilten sich Autos und Investitionen eine Liste: wer nur ein Auto hat, zieht um. */
  const faehrt = (p) => r.autos.some((x) => x.fuer === p.id), ich = (p) => klein(p.name.trim()) === 'ich';
  if (!Array.isArray(o.autoleute)) {
    r.autoleute = r.personen.filter((p) => faehrt(p) || ich(p)).map((p) => ({ ...p }));
    r.personen = r.personen.filter((p) => !faehrt(p) || ich(p) || r.investitionen.some((x) => x.fuer === p.id || x.geteilt.some((g) => g.mit === p.id)));
  }
  r.autoleute = r.autoleute.filter((p) => faehrt(p) || ich(p));
  if (!r.personen.length) r.personen = start().personen;
  for (const x of r.konten) if (x.von !== '-' && !r.investitionen.some((y) => y.id === x.von)) x.von = '';
  for (const x of r.shopping) if (!r.konten.some((y) => y.id === x.konto)) x.konto = x.ab ? '-' : ''; /* - heißt: von einem Konto bezahlt, das es nicht mehr gibt */
  for (const x of r.autos) if (!r.autoleute.some((p) => p.id === x.fuer)) x.fuer = '';
  /* Eigenes Dashboard je Person: leute stehen nur dort, profil merkt sich, was jemandem gehört. Ohne Eintrag schlägt die Seite etwas vor. */
  r.leute = arr(o.leute).map((x) => ({ id: id(x.id), name: txt(x.name, 60) })).filter((x) => x.name.trim() && !r.personen.some((p) => p.id === x.id));
  const alle = [...r.personen, ...r.leute], gibt = (i) => alle.some((p) => p.id === i);
  r.ohne = alle.map((p) => p.id).filter((i) => Array.isArray(o.ohne) && o.ohne.includes(i)); /* Dashboard gelöscht, die Person gibt es weiter */
  r.ich = gibt(o.ich) ? o.ich : werBinIch(r);
  const pr = o.profil && typeof o.profil === 'object' ? o.profil : {};
  r.profil = Object.fromEntries([...r.personen, ...r.leute].filter((p) => Object.hasOwn(pr, p.id) && pr[p.id] && typeof pr[p.id] === 'object').map((p) => [p.id, Object.fromEntries(['immobilien', 'autos', 'konten'].filter((k) => Array.isArray(pr[p.id][k])).map((k) => [k, r[k].map((x) => x.id).filter((y) => pr[p.id][k].includes(y))]))]));
  /* Wem ein Konto gehört, steht am Konto selbst, leer heißt: mir. Früher stand es beim Dashboard der Person. */
  for (const [i, q] of Object.entries(r.profil)) { if (i !== r.ich) for (const x of r.konten) if (!x.fuer && q.konten?.includes(x.id) && !r.profil[r.ich]?.konten?.includes(x.id)) x.fuer = i; }
  for (const q of Object.values(r.profil)) delete q.konten;
  for (const x of r.konten) if (x.fuer === r.ich || !gibt(x.fuer)) x.fuer = '';
  return r;
}
let S;
let kaputt = false;
try { const t = localStorage.getItem(KEY); S = t ? pruefen(JSON.parse(t)) : start(); } catch (e) { S = start(); kaputt = true; try { const t = localStorage.getItem(KEY); if (t) localStorage.setItem(KEY + '-alt', t); } catch (_) { /* Speicher gesperrt */ } }
function sichern() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { melde('Konnte nicht speichern. Ist der Browser im privaten Modus?', 8000); return false; }
}
let meldeUhr;
function melde(t, ms = 3500) { $('#meldung').textContent = t; clearTimeout(meldeUhr); meldeUhr = setTimeout(() => { $('#meldung').textContent = ''; }, ms); }

/* ---------- Bilder ---------- */
const db = new Promise((ok, no) => { const r = indexedDB.open('traumleben-bilder', 1); r.onupgradeneeded = () => r.result.createObjectStore('b'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
db.catch(() => {});
const idb = async (art, fn) => { const d = await db; return new Promise((ok, no) => { const t = d.transaction('b', art), r = fn(t.objectStore('b')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }); };
const urls = {};
const eigene = (d) => [...d.immobilien.map((x) => x.bild), ...d.autos.map((x) => x.bild), ...d.reisen.flatMap(anlagen)].filter((b) => b && !b.startsWith('bilder/'));
const anlagen = (r) => Object.values(r.tage).flatMap((t) => t.punkte.flatMap((p) => p.dateien.map((d) => d.id)));
async function ladeBilder() {
  for (const k of eigene(S)) if (!urls[k]) {
    try { const b = await idb('readonly', (s) => s.get(k)); if (b) urls[k] = URL.createObjectURL(b); } catch (e) { /* ohne Bild weiter */ }
  }
}
const bildUrl = (b) => !b ? '' : b.startsWith('bilder/') ? b : urls[b] || '';
async function verkleinern(datei) {
  const u = URL.createObjectURL(datei);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const f = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * f)); c.height = Math.max(1, Math.round(im.naturalHeight * f));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob((b) => b ? ok(b) : no(new Error('leer')), 'image/jpeg', 0.85));
  } finally { URL.revokeObjectURL(u); }
}
async function bildWeg(b) { if (!b || b.startsWith('bilder/')) return; try { await idb('readwrite', (s) => s.delete(b)); } catch (e) { /* egal */ } if (urls[b]) { URL.revokeObjectURL(urls[b]); delete urls[b]; } }

/* ---------- Zustand der Ansicht ---------- */
const V = { seite: 'uebersicht', inv: null, form: null, reise: null, jahr: null, pin: null, setzen: null, frage: null, import: null, sicht: null, ansicht: 'jahr', monat: null };
const tagKosten = (r, i) => summe((r.tage[i]?.punkte || []).map((p) => p.kosten));
const reiseKosten = (r) => r.kosten + summe(Array.from({ length: dauer(r) }, (_, i) => tagKosten(r, i)));
const reise = () => S.reisen.find((r) => r.id === V.reise) || naechste()[0] || null;
const sortiert = () => [...S.reisen].sort((a, b) => a.von < b.von ? -1 : 1);
function naechste() { const h = iso(new Date()), k = sortiert().filter((r) => r.bis >= h); return k.length ? k : sortiert().reverse(); }

/* ---------- Budget ---------- */
function teile() {
  let t = [['Immobilien', summe(S.immobilien.map((x) => x.preis)), 'immobilien'], ['Investitionen', summe(S.investitionen.map((x) => x.summe)), 'investitionen'], ['Autos', summe(S.autos.map((x) => x.preis)), 'autos'], ['Reisen', summe(S.reisen.map(reiseKosten)), 'reisen'], ['Schulden', summe(S.schulden.map(getilgt)), 'schulden'], ['Alltagsausgaben', summe(S.ausgaben.map((x) => x.summe)) + summe(S.shopping.map(vomBudget)), 'ausgaben']]
    .map(([name, wert, ziel]) => ({ name, wert, ziel, farbe: F[ziel] }));
  const weg = summe(t.map((x) => x.wert)), frei = S.budget - weg;
  /* Was leer ist, fällt weg. Mehrere kleine Posten (unter 2 %) stehen in einer Zeile. */
  const kl = t.filter((x) => x.wert && x.wert < Math.max(S.budget, weg) * 0.02);
  t = t.filter((x) => x.wert && (kl.length < 2 || !kl.includes(x)));
  if (kl.length > 1) t.push({ name: kl.map((x) => x.name.replace('sausgaben', '')).join(', '), wert: summe(kl.map((x) => x.wert)), ziel: kl[0].ziel, farbe: F.autos });
  t.push({ name: 'Noch frei', wert: Math.max(0, frei), farbe: F.frei, ziel: 'uebersicht' });
  const basis = Math.max(S.budget, weg);
  t.forEach((x) => { const p = basis ? x.wert / basis * 100 : 0; x.anteil = p; x.pct = (p > 0 && p < 0.5 ? '<1' : Math.round(p)) + ' %'; });
  return { t, gesamt: S.budget, frei, basis };
}
const freiText = (b) => !b.gesamt ? 'Trag ein, wie groß dein Traumbudget ist.' : b.frei >= 0 ? `Noch ${eur(b.frei)} frei` : `${eur(-b.frei)} zu viel verplant`;
function kreis(b) {
  const U = 2 * Math.PI * 118; let vor = 0;
  const ringe = b.t.map((x, i) => { const l = x.anteil / 100 * U, luecke = l > 5 ? 2.5 : 0.8, s = x.wert ? `<circle data-i="${i}" cx="150" cy="150" r="118" stroke="${x.farbe}" stroke-width="44" stroke-dasharray="${Math.max(0.5, l - luecke)} ${U}" stroke-dashoffset="${-vor}"/>` : ''; vor += l; return s; }).join('');
  return `<div class="kreis"><svg viewBox="0 0 300 300" role="img" aria-label="Budget als Kreis. ${esc(freiText(b))}"><circle cx="150" cy="150" r="118" stroke="#eef1f2" stroke-width="44"/>${ringe}</svg><div id="mitte">${mitte(b)}</div></div>`;
}
const mitte = (b, i) => i == null ? `<span>Ausgegeben</span><strong>${eur(summe(b.t.filter((x) => x.ziel !== 'uebersicht' && x.name !== 'Noch frei').map((x) => x.wert)))}</strong>` : `<span>${esc(b.t[i].name)}</span><strong>${eur(b.t[i].wert)}</strong><span>${b.t[i].pct}</span>`;
const legende = (b) => `<div class="liste">${b.t.map((x, i) => `<a href="#${x.ziel}" data-i="${i}"><i style="background:${x.farbe}"></i><span>${esc(x.name)}</span><b class="zahl">${eur(x.wert)}</b><span class="zahl">${x.pct}</span></a>`).join('')}</div>`;

/* ---------- Bausteine ---------- */
const kopf = (t, u, k = '') => `<header class="kopf"><div><h1 tabindex="-1">${t}</h1>${u ? `<p>${u}</p>` : ''}</div>${k}</header>`;
const reihe = (t, k = '') => `<div class="reihe"><h2>${t}</h2>${k}</div>`;
const knopf = (tat, t, kl = 'link', d = '') => `<button type="button" class="${kl}" data-tat="${tat}" ${d}>${t}</button>`;
const STIFT = 'M5 19l1-4L16 5l3 3L9 18ZM14 7l3 3';
function karten(art, liste, kl = 'fein') {
  const auto = art === 'autos';
  return `<div class="karten ${kl} ${auto ? 'auto' : ''}">${liste.map((x) => {
    const u = bildUrl(x.bild), d = `data-art="${art}" data-id="${x.id}"`, key = art + ':' + x.id, wo = [x.stadt, x.ort].filter(Boolean).join(', ');
    return `<article>${u ? `<img class="bild" src="${esc(u)}" alt="${esc(x.name)}">` : `<button type="button" class="bild leerbild" data-tat="aendern" ${d}>${icon(SEITEN.find((y) => y[0] === art)[2])}Bild hinzufügen</button>`}
<div class="ktext"><h3>${esc(x.name)}</h3>${wo ? `<p class="mut">${esc(wo)}</p>` : ''}</div>
<div class="unten"><strong class="zahl">${eur(x.preis)}</strong><span class="mut">${esc(x.status)}</span></div>
${kl !== 'fein' ? '' : `<div class="kfuss">${V.frage === key ? knopf('loeschen', 'Löschen?', 'link weg', `data-key="${key}"`) : `<button type="button" class="x" data-tat="aendern" ${d} aria-label="${esc(x.name)} ändern" title="Ändern">${icon(STIFT)}</button><button type="button" class="x" data-tat="fragen" data-key="${key}" aria-label="${esc(x.name)} löschen" title="Löschen">${icon(MUELL)}</button>`}${auto ? wemAuto(x) : ''}</div>`}</article>`;
  }).join('')}</div>`;
}
/* Unten rechts auf der Kachel steht, wem das Auto gehört. */
const wemAuto = (x) => V.autoNeu === x.id ? `<input class="wem" data-autoneu="${x.id}" placeholder="Name" aria-label="Name der neuen Person" maxlength="60">`
  : `<select class="wem${x.fuer ? '' : ' offen'}" data-auto="${x.id}" aria-label="${esc(x.name)}: für wen">${x.fuer ? '' : '<option value="" selected>Für wen?</option>'}${S.autoleute.map((p) => `<option value="${p.id}"${p.id === x.fuer ? ' selected' : ''}>${esc(wen(p))}</option>`).join('')}<option value="+">Neue Person …</option>${x.fuer ? '<option value="">Niemand</option>' : ''}</select>`;
const loesch = (key, t = 'Löschen') => V.frage === key ? knopf('loeschen', 'Wirklich löschen?', 'link weg', `data-key="${key}"`) : knopf('fragen', t, 'link', `data-key="${key}"`);
const feld = (id, name, wert, extra = '') => `<div class="feld"><label for="${id}">${name}</label><input id="${id}" value="${esc(wert)}" ${extra}></div>`;
const stadtFeld = (f) => `<div class="feld" id="stadtbox"><label for="f-stadt">Stadt</label><input id="f-stadt" value="${esc(f.stadt)}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="treffer" aria-autocomplete="list" placeholder="Anfangen zu tippen"><div class="vorschlag" id="treffer" role="listbox" hidden></div></div>`;
function dingForm(art) {
  const f = V.form; if (!f || f.art !== art) return '';
  const auto = art === 'autos', u = f.vorschau || (f.ohneBild ? '' : bildUrl(f.bild));
  return `<form class="form" id="form" autocomplete="off"><h2>${f.id ? 'Ändern' : auto ? 'Neues Auto' : 'Neue Immobilie'}</h2><div class="felder">
<div class="feld" style="grid-row:span 2"><label class="foto" for="f-bild"><strong>Bild auswählen</strong><span class="mut">Foto oder Screenshot</span><img id="f-vorschau" alt="Ausgewähltes Bild" ${u ? `src="${esc(u)}"` : 'hidden'}><input id="f-bild" type="file" accept="image/*"></label>${u ? knopf('bildraus', 'Bild entfernen') : ''}</div>
${feld('f-name', 'Name', f.name, `maxlength="80" placeholder="${auto ? 'Mein Sportwagen' : 'Ferienhaus am See'}"`)}
${auto ? feld('f-stadt2', 'Farbe oder Ausstattung', f.stadt, 'maxlength="120"') : stadtFeld(f)}
${auto ? '' : feld('f-ort', 'Ort in der Stadt', f.ort, 'maxlength="120" placeholder="Stadtteil oder Straße"')}
${feld('f-preis', 'Preis in Euro', f.preis ? punkt(f.preis) : '', 'inputmode="numeric" class="wert"')}
${feld('f-status', auto ? 'Notiz' : 'Status', f.status, `maxlength="60" list="stati" placeholder="z. B. Traum"`)}<datalist id="stati"><option>Traum</option><option>Geplant</option><option>Wirklich</option></datalist></div>
<div class="knoepfe"><button class="voll">${f.id ? 'Speichern' : 'Eintragen'}</button>${knopf('abbrechen', 'Abbrechen')}<span class="fehler" role="alert" id="fehler"></span></div></form>`;
}
/* Zeitraum im Kalender anklicken: erst der erste, dann der letzte Tag */
function kalWahl(f) {
  const h = new Date(), a = f.von ? datum(f.von) : h, k = f.kal ??= a.getFullYear() * 12 + a.getMonth(), H = iso(h), J = Math.floor(k / 12);
  const text = !f.von ? 'Klick den ersten Tag an' : !f.bis ? `Ab ${datum(f.von).getDate()}. ${MONATE[datum(f.von).getMonth()]}. Jetzt den letzten Tag anklicken` : `${zeitraum(f)}, ${dauer(f)} ${dauer(f) === 1 ? 'Tag' : 'Tage'}`;
  const jahre = Array.from({ length: Math.max(16, J - h.getFullYear() + 2) }, (_, i) => h.getFullYear() + i); if (!jahre.includes(J)) jahre.unshift(J);
  const monat = (m) => { const y = Math.floor(m / 12), n = m % 12, leer = (new Date(y, n, 1).getDay() + 6) % 7;
    return `<div class="kmonat"><b>${MONATE[n]} ${y}</b><div class="ktage">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t) => `<span>${t}</span>`).join('')}${Array.from({ length: new Date(y, n + 1, 0).getDate() }, (_, i) => { const t = iso(new Date(y, n, i + 1)), an = t === f.von || t === f.bis;
      return `<button type="button" data-tat="kaltag" data-tag="${t}"${i ? '' : ` style="grid-column:${leer + 1}"`} class="${an ? 'an' : ''}${f.bis && t >= f.von && t <= f.bis ? ' drin' : ''}${t === f.von ? ' erst' : ''}${t === (f.bis || f.von) ? ' letzt' : ''}${t === H ? ' heute' : ''}" aria-pressed="${an}" aria-label="${i + 1}. ${MONATE[n]} ${y}">${i + 1}</button>`; }).join('')}</div></div>`; };
  return `<div class="kkopf"><strong role="status">${text}</strong><select id="kal-jahr" aria-label="Jahr">${jahre.map((y) => `<option${y === J ? ' selected' : ''}>${y}</option>`).join('')}</select><button type="button" class="x" data-tat="kalweiter" data-n="-1" aria-label="Früher">‹</button><button type="button" class="x" data-tat="kalweiter" data-n="1" aria-label="Später">›</button></div><div class="kmonate">${monat(k)}${monat(k + 1)}</div>`;
}
function kalMalen(fokus) { const f = V.form; $('#f-von').value = f.von; $('#f-bis').value = f.bis; $('#f-kal').innerHTML = kalWahl(f); if (fokus) $(fokus, $('#f-kal'))?.focus({ preventScroll: true }); }
function reiseForm() {
  const f = V.form; if (!f || f.art !== 'reisen') return '';
  return `<form class="form" id="form" autocomplete="off"><h2>${f.id ? 'Reise ändern' : 'Neue Reise'}</h2><div class="felder">
${stadtFeld(f)}${feld('f-land', 'Land', f.land, 'maxlength="60" placeholder="Wird automatisch ergänzt"')}
${feld('f-mit', 'Mit wem?', f.mit, 'maxlength="80" placeholder="Mama und Papa"')}
<div class="feld breit"><span id="kal-name">Wann</span><input type="hidden" id="f-von" value="${f.von}"><input type="hidden" id="f-bis" value="${f.bis}"><div id="f-kal" class="kal" role="group" aria-labelledby="kal-name">${kalWahl(f)}</div></div>
${feld('f-kosten', 'Flug und Hotel in Euro (optional)', f.kosten ? punkt(f.kosten) : '', 'inputmode="numeric" class="wert"')}</div>
<div class="knoepfe"><button class="voll">${f.id ? 'Speichern' : 'Reise eintragen'}</button>${knopf('abbrechen', 'Abbrechen')}<span class="fehler" role="alert" id="fehler"></span></div></form>`;
}
const MENSCH = 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.3M18 14.5c2.100.9 3.500 2.800 3.500 5.500';
const reiseListe = (l) => `<div class="reisen">${l.map((r) => { const a = datum(r.von); return `<button type="button" data-tat="reise" data-id="${r.id}" style="--c:${r.farbe}" class="${V.seite === 'reisen' && reise()?.id === r.id ? 'an' : ''}"><span class="blatt" aria-hidden="true">${a.getDate()}<i>${MONATE[a.getMonth()].slice(0, 3)}</i></span><span class="wo"><strong>${esc(r.stadt)}</strong><b>${esc(r.land)}</b></span><span class="wann">${zeitraum(r)}</span>${r.mit ? `<span class="mit">${icon(MENSCH)}Mit ${esc(r.mit)}</span>` : ''}</button>`; }).join('')}</div>`;

/* ---------- Karte ---------- */
let KARTE = null, STAEDTE = null;
fetch('karte.json').then((r) => r.ok ? r.json() : Promise.reject()).then((k) => { KARTE = k; if (V.seite === 'karte' || V.seite === 'uebersicht') karteMalen(); }).catch(() => melde('Die Karte konnte nicht geladen werden.'));
const staedte = fetch('staedte.txt').then((r) => r.ok ? r.text() : Promise.reject()).then((t) => { STAEDTE = t.split('\n').map((z) => { const [name, land, lat, lon, alt = ''] = z.split('|'); return { name, land, lat: +lat, lon: +lon, s: klein(name), a: klein(alt) }; }); }).catch(() => { STAEDTE = []; });
let landName = (c) => c; try { const d = new Intl.DisplayNames('de', { type: 'region' }); landName = (c) => ({ US: 'USA', GB: 'Großbritannien', AE: 'Emirate' })[c] || d.of(c); } catch (e) { /* Kürzel reicht */ }
function suche(q) {
  q = klein(q.trim()); if (q.length < 2 || !STAEDTE) return [];
  const a = [], b = []; for (const s of STAEDTE) { if (s.s === q || s.a === q) a.push(s); else if (s.s.startsWith(q) || s.a.startsWith(q)) b.push(s); if (b.length > 5) break; }
  return [...a, ...b].slice(0, 6);
}
const mx = (lon) => (lon + 180) / 360 * 2000, my = (lat) => 1000 - 1000 / Math.PI * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
const zurueck = (x, y) => ({ lon: +(x / 2000 * 360 - 180).toFixed(4), lat: +(Math.atan(Math.exp((1000 - y) * Math.PI / 1000)) * 360 / Math.PI - 90).toFixed(4) });
const hatOrt = (x) => Number.isFinite(x.lat) && Number.isFinite(x.lon);
function orte() {
  const h = S.immobilien.map((x) => ({ key: 'immobilien:' + x.id, art: 'immobilien', id: x.id, name: x.name, kurz: x.stadt || x.name, sub: [x.stadt, x.ort].filter(Boolean).join(', '), fuss: eur(x.preis), bild: x.bild, lat: x.lat, lon: x.lon, haus: true }));
  if (V.seite !== 'karte') return h;
  return h.concat(sortiert().map((r) => ({ key: 'reisen:' + r.id, art: 'reisen', id: r.id, name: r.stadt, farbe: r.farbe, kurz: r.stadt, sub: [r.land, zeitraum(r)].filter(Boolean).join(', '), fuss: r.mit && 'Mit ' + r.mit, bild: '', lat: r.lat, lon: r.lon, haus: false })));
}
function alleSicht(l) {
  const p = l.filter(hatOrt).map((o) => [mx(o.lon), my(o.lat)]);
  if (!p.length) return { x: 1000, y: 800, w: 2000 };
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys);
  return { x: (a + b) / 2, y: (c + d) / 2, w: Math.min(2000, Math.max(260, (b - a) * 1.45, (d - c) * 3)) };
}
function karteMalen() {
  const box = $('.weltkarte'); if (!box) return;
  const gross = box.classList.contains('gross'), l = orte();
  const s = gross ? (V.sicht ||= alleSicht(l)) : alleSicht(l), W = box.clientWidth || 600, H = box.clientHeight || 300;
  s.w = Math.max(50, Math.min(2000, s.w)); let h = s.w * H / W;
  s.x = Math.max(s.w / 2, Math.min(2000 - s.w / 2, s.x)); s.y = h >= 1000 ? 830 : Math.max(330 + h / 2, Math.min(1330 - h / 2, s.y));
  const x0 = s.x - s.w / 2, y0 = s.y - h / 2;
  let svg = $('svg.land', box);
  if (!svg && KARTE) { box.insertAdjacentHTML('afterbegin', `<svg class="land" aria-hidden="true" preserveAspectRatio="none"><path d="${KARTE.land}" fill="#d5dce4"/><path d="${KARTE.grenzen}" fill="none" stroke="#f3f6f9" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>`); svg = $('svg.land', box); }
  if (svg) svg.setAttribute('viewBox', `${x0} ${y0} ${s.w} ${h}`);
  const da = {}, pins = l.filter(hatOrt).map((o) => { const k = o.lat.toFixed(2) + o.lon.toFixed(2), n = da[k] = (da[k] ?? -1) + 1; return { ...o, px: (mx(o.lon) - x0) / s.w * W - n * 16, py: (my(o.lat) - y0) / h * H }; }).filter((p) => p.px > 0 && p.px < W && p.py > 0 && p.py < H);
  /* Schilder so legen, dass sie sich nicht verdecken; sonst weglassen (Name steht dann im Tipp und unten). */
  const belegt = pins.map((p) => [p.px - 12, p.py - 33, p.px + 12, p.py]), gesagt = new Set(), frei = (a) => a[0] >= 0 && a[2] <= W && a[1] >= 0 && a[3] <= H && !belegt.some((b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]);
  const schild = (p) => {
    if (gesagt.has(p.kurz)) return '';
    const b = p.kurz.length * 7.8 + 12;
    for (const [k, x, y] of [['', p.px + 13, p.py - 32], ['links', p.px - 13 - b, p.py - 32], ['tief', p.px - b / 2, p.py + 2], ['hoch', p.px - b / 2, p.py - 56]]) { const a = [x, y, x + b, y + 20]; if (frei(a)) { belegt.push(a); gesagt.add(p.kurz); return `<span class="${k}">${esc(p.kurz)}</span>`; } }
    return '';
  };
  const text = new Map([...pins].sort((a, b) => (b.key === V.pin) - (a.key === V.pin)).map((p) => [p.key, schild(p)]));
  $('.pins', box).innerHTML = pins.map((p) => {
    return `<button type="button" class="pin ${V.pin === p.key ? 'an' : ''}" data-tat="pin" data-key="${p.key}" aria-label="${esc(p.name)}" title="${esc(p.name)}" style="left:${p.px}px;top:${p.py}px"><svg viewBox="0 0 44 44" aria-hidden="true"><path d="M22 39C15 29 11 24 11 18a11 11 0 0 1 22 0c0 6-4 11-11 21Z" fill="${p.haus ? '#2f6fca' : p.farbe}" stroke="#fff" stroke-width="2"/><circle cx="22" cy="18" r="4" fill="${V.pin === p.key ? '#1d2124' : '#fff'}"/></svg>${text.get(p.key)}</button>`;
  }).join('');
}
const kartenBox = (gross) => `<div class="weltkarte ${gross ? 'gross' : ''} ${V.setzen ? 'setzen' : ''}"><div class="pins"></div>${gross ? `<div class="zoom">${knopf('zoom', '+', '', 'data-f="0.6" aria-label="Näher"')}${knopf('zoom', '−', '', 'data-f="1.6" aria-label="Weiter weg"')}</div>` : ''}</div>`;
function karteBedienen(box) {
  const f = new Map(); let weit = 0, abst = 0;
  const mal = () => V.sicht.w / box.clientWidth;
  const zoomen = (k, cx, cy) => { const r = box.getBoundingClientRect(), dx = cx - r.left - r.width / 2, dy = cy - r.top - r.height / 2, a = mal(); V.sicht.w = Math.max(50, Math.min(2000, V.sicht.w * k)); const b = mal(); V.sicht.x += dx * (a - b); V.sicht.y += dy * (a - b); karteMalen(); };
  box.addEventListener('pointerdown', (e) => { if (e.target.closest('button') && !V.setzen) return; if (e.target.closest('.zoom')) return; f.set(e.pointerId, [e.clientX, e.clientY]); weit = 0; abst = 0; try { box.setPointerCapture(e.pointerId); } catch (_) { /* schon losgelassen */ } });
  box.addEventListener('pointermove', (e) => {
    const alt = f.get(e.pointerId); if (!alt) return; f.set(e.pointerId, [e.clientX, e.clientY]);
    if (f.size === 2) { const [a, b] = [...f.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (abst && n) zoomen(abst / n, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); abst = n; weit = 99; return; }
    const dx = e.clientX - alt[0], dy = e.clientY - alt[1]; weit += Math.abs(dx) + Math.abs(dy); if (weit < 5) return;
    V.sicht.x -= dx * mal(); V.sicht.y -= dy * mal(); karteMalen();
  });
  const los = (e) => {
    if (!f.delete(e.pointerId)) return; abst = 0;
    if (e.type === 'pointerup' && V.setzen && weit < 5) {
      const r = box.getBoundingClientRect(), o = finde(V.setzen); if (!o) return;
      Object.assign(o, zurueck(V.sicht.x + (e.clientX - r.left - r.width / 2) * mal(), V.sicht.y + (e.clientY - r.top - r.height / 2) * mal()));
      V.pin = V.setzen; V.setzen = null; if (sichern()) melde('Pin gesetzt.'); malen();
    }
  };
  box.addEventListener('pointerup', los); box.addEventListener('pointercancel', los);
  box.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomen(Math.exp(e.deltaY * 0.01), e.clientX, e.clientY); }, { passive: false });
}
const finde = (key) => { const [a, id] = key.split(':'); return S[a]?.find((x) => x.id === id); };

/* ---------- Investitionen ---------- */
const MUELL = 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5';
const kachelKopf = (art, x, ph) => `<div class="ikopf"><input class="titel" data-inv="${x.id}" data-art="${art}" data-f="name" value="${esc(x.name)}" placeholder="${ph}" aria-label="Überschrift" maxlength="60">${V.frage === art + ':' + x.id ? knopf('loeschen', 'Löschen?', 'link weg', `data-key="${art}:${x.id}"`) : `<button type="button" class="x" data-tat="fragen" data-key="${art}:${x.id}" aria-label="${esc(x.name || 'Kachel')} löschen" title="Löschen">${icon(MUELL)}</button>`}</div>`;
function jePerson(l, f, leer) {
  const an = new Map();
  l.forEach((x) => { if (!x[f]) return; const n = x.an.trim() || 'Noch offen', k = klein(n), v = an.get(k) || { n, w: 0 }; v.w += x[f]; an.set(k, v); });
  const leute = [...an.values()].sort((a, b) => b.w - a.w);
  return `<div class="leute">${leute.length ? leute.map((a) => `<div class="wer">${gesicht(a.n === 'Noch offen' ? '' : a.n)}<span>${esc(a.n)}</span><b class="zahl">${eur(a.w)}</b></div>`).join('') : `<p class="mut">${leer}</p>`}</div>`;
}
/* Jede Person hat ihre eigene Spalte und ihre eigene Rechnung, nichts wird zusammengezählt. */
const invVon = (p) => S.investitionen.filter((x) => x.fuer === p.id), wen = (p) => p.name.trim() || 'Ohne Namen';
/* Geteilt: die Anlage gehört einer Person, andere bekommen einen Teil der Ausschüttung. */
const ichIst = (p) => klein(p.name.trim()) === 'ich', verteilt = (x) => summe(x.geteilt.map((g) => g.monat)), person = (id) => S.personen.find((p) => p.id === id);
const anteilVon = (p) => S.investitionen.filter((x) => x.geteilt.some((g) => g.mit === p.id));
/* Was bei einer Person im Monat ankommt, je Investment */
const einnahmen = (p) => [...invVon(p).map((x) => [x, Math.max(0, x.monat - verteilt(x))]), ...anteilVon(p).map((x) => [x, x.geteilt.find((g) => g.mit === p.id).monat])].filter((e) => e[1]);
/* Geht alles an eine einzige Person, steht das Investment bei ihr. */
const ganzAn = (x) => x.monat && x.geteilt.length === 1 && x.geteilt[0].monat === x.monat ? x.geteilt[0].mit : '', siehtMan = (p) => S.investitionen.filter((x) => (ganzAn(x) || x.fuer) === p.id);
function invStand(p) {
  const l = siehtMan(p), monat = summe(einnahmen(p).map((e) => e[1]));
  return `<strong class="zahl${monat ? ' gruen' : ''}">${eur(monat)}</strong><p class="mut">im Monat, ${eur(monat * 12)} im Jahr</p><p class="mut">${eur(summe(l.map((x) => x.summe)))} investiert</p>`;
}
const banktext = (x) => { const b = [...new Map(x.toepfe.flatMap((t) => t.teile.map((a) => a.bank.trim())).filter(Boolean).map((n) => [klein(n), n])).values()]; return b.length > 2 ? `${b.length} Banken` : b.map(esc).join(' und '); };
const topfBalken = (x, kl = '') => { const t = x.toepfe.filter(topfSumme); return t.length ? `<div class="tbalken ${kl}" aria-hidden="true">${t.map((y) => `<i style="--c:${farbeVon(x, y)};flex:${topfSumme(y)}"></i>`).join('')}</div>` : ''; };
/* Ruhige Kachel. Erst der Stift zeigt alle Felder. */
function invKachel(x) {
  const n = x.toepfe.length, bleibt = Math.max(0, x.monat - verteilt(x)), b = banktext(x);
  return `<article class="ink"><a href="#investitionen/${x.id}"><span class="ikn">${esc(x.name.trim() || 'Ohne Überschrift')}<i aria-hidden="true">›</i></span><strong class="zahl">${eur(x.summe)}</strong>${topfBalken(x, 'd')}<span class="mut">${n ? `${n} ${n === 1 ? 'Topf' : 'Töpfe'}${b ? ', ' + b : ''}` : 'noch ohne Töpfe'}${ganzAn(x) ? `, von ${ichIst(person(x.fuer)) ? 'mir' : esc(wen(person(x.fuer)))}` : ''}</span></a>
<div class="inkf"><span>${x.geteilt.length && !ganzAn(x) ? `An ${x.geteilt.map((g) => esc(wen(person(g.mit)))).join(', ')}<b class="zahl">${eur(verteilt(x))}</b>` : ''}</span><span>${x.geteilt.length && !ganzAn(x) ? 'Bleibt' : 'Im Monat'}<b class="zahl gruen">${eur(ganzAn(x) ? x.monat : bleibt)}</b></span><button type="button" class="x" data-tat="invauf" data-id="${x.id}" aria-label="${esc(x.name || 'Investment')} ändern" title="Ändern">${icon(STIFT)}</button></div></article>`;
}
function aufteilung(x) {
  if (!x.geteilt.length) return '';
  const rest = x.monat - verteilt(x), zeile = (a, b) => `<div class="izeile teil"><span>${a}</span><b class="zahl">${b}</b></div>`;
  return x.geteilt.map((g) => { const p = person(g.mit); return zeile('An ' + (ichIst(p) ? 'mich' : esc(wen(p))), eur(g.monat)); }).join('') +
    (rest < 0 ? `<p class="fehler">${eur(-rest)} mehr verteilt, als im Monat kommt.</p>` : zeile(ichIst(person(x.fuer)) ? 'Bleibt mir' : 'Bleibt', eur(rest)));
}
const herkunft = (x) => `<b>Anteil von ${ichIst(person(x.fuer)) ? 'mir' : esc(wen(person(x.fuer)))}</b><span>aus ${esc(x.name || 'Ohne Überschrift')}</span>`;
const mitText = (x) => !x.geteilt.length ? 'Mit wem?' : x.geteilt.length === 1 ? wen(person(x.geteilt[0].mit)) : x.geteilt.length + ' Personen';
function teilen(x) {
  const an = x.geteilt.length > 0 || V.teilen === x.id, andere = S.personen.filter((p) => p.id !== x.fuer);
  return `<div class="teilen"><label class="haken"><input type="checkbox" data-teilen="${x.id}"${an ? ' checked' : ''}>Teilen</label>${!an ? '' : andere.length ? `<details class="mit"${x.geteilt.length ? '' : ' open'}><summary><span id="mit-${x.id}">${esc(mitText(x))}</span></summary><div role="group" aria-label="Teilen mit">${andere.map((p) => `<button type="button" data-tat="teilmit" data-id="${x.id}" data-mit="${p.id}" aria-pressed="${x.geteilt.some((g) => g.mit === p.id)}">${esc(wen(p))}</button>`).join('')}</div></details>` : '<span class="mut klein">Erst Person hinzufügen</span>'}</div>`;
}
function invNeu() {
  S.personen.forEach((p) => {
    $('#stand-' + p.id).innerHTML = invStand(p); $('#kreis-' + p.id).innerHTML = gesicht(p.name);
    document.querySelectorAll(`option[value="${p.id}"],.ptabs [data-id="${p.id}"],.mit [data-mit="${p.id}"]`).forEach((e) => { e.textContent = wen(p); });
  });
  S.investitionen.forEach((x) => {
    const q = $('#teil-' + x.id); if (q) q.innerHTML = aufteilung(x); const m = $('#mit-' + x.id); if (m) m.textContent = mitText(x);
    x.geteilt.forEach((g) => { const h = $(`#her-${x.id}-${g.mit}`); if (h) h.innerHTML = herkunft(x); });
  });
}
const ausgabenSumme = () => `<section class="income"><div><h2>Insgesamt</h2><strong class="zahl">${eur(summe(S.ausgaben.map((x) => x.summe)))}</strong></div>${jePerson(S.ausgaben, 'summe', 'Trag ein, für wen es ist und was es kostet.')}</section>`;
const anFeld = (art, x, t) => `<div class="izeile"><label for="an-${x.id}">${t}</label><div class="anwen"><span id="kreis-${x.id}">${gesicht(x.an)}</span><input id="an-${x.id}" data-inv="${x.id}" data-art="${art}" data-f="an" value="${esc(x.an)}" placeholder="Name" maxlength="60" list="leute"></div></div>`;
const leuteListe = () => `<datalist id="leute">${[...new Set(S.ausgaben.map((x) => x.an).map((n) => n.trim()).filter(Boolean))].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`;
/* ---------- Ein Investment von innen: Töpfe und was wann wohin geht ---------- */
const topfName = (t) => t.name.trim() || 'Topf ohne Namen', kurz = (t) => topfName(t).split(/:| [-–] /)[0], pz = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
const rund = (n) => { const s = n >= 1e4 ? 1e3 : n >= 1e3 ? 100 : 10; return '≈ ' + eur(Math.round(n / s) * s); };
const erwartet = (t) => t.zins + t.kurs, pz2 = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
const gewinn = (t) => topfSumme(t) * erwartet(t) / 100, farbeVon = (x, t) => TOPFFARBEN[x.toepfe.find((q) => klein(topfName(q)) === klein(topfName(t))).farbe], punktT = (t) => `<i class="pt" style="--c:${TOPFFARBEN[t.farbe]}"></i>`;
const wannText = (n) => n ? 'Jedes Jahr im ' + MONATE[n - 1] : 'Jeden Monat';
/* Die Entnahme trägt man selbst ein und wählt, aus welchem Topf sie kommt (x.aus). Ohne Wahl ist es der erste Topf. */
const quelle = (x) => x.toepfe.find((t) => t.id === x.aus) || x.toepfe[0];
/* Wohin die Zinsen eines Topfs gehen: normal dorthin, wo entnommen wird. */
const zielVon = (x, t) => t === quelle(x) || t.ziel === 'bleibt' ? t : x.toepfe.find((q) => q.id === t.ziel) || quelle(x);
const zinsMonat = (t) => topfSumme(t) * t.zins / 1200, kursMonat = (t) => topfSumme(t) * t.kurs / 1200;
/* Heißen zwei Töpfe gleich, steht die Bank dabei. */
const topfEin = (x, t) => topfName(t) + (x.toepfe.some((q) => q !== t && klein(topfName(q)) === klein(topfName(t))) && t.teile[0].bank.trim() ? ` (${t.teile[0].bank.trim()})` : '');
function restText(x) {
  const v = summe(x.toepfe.map(topfSumme)), rest = x.summe - v, b = new Set(x.toepfe.flatMap((t) => t.teile.map((a) => klein(a.bank.trim()))).filter(Boolean)).size;
  if (!x.toepfe.length) return 'Noch nicht aufgeteilt';
  if (!rest) return `in ${x.toepfe.length} ${x.toepfe.length === 1 ? 'Topf' : 'Töpfen'}${b ? ` bei ${b} ${b === 1 ? 'Bank' : 'Banken'}` : ''}`;
  return `${rest > 0 ? `Noch ${eur(rest)} nicht verteilt` : `${eur(-rest)} mehr in den Töpfen`} ${knopf('summesetzen', `Auf ${eur(v)} setzen`)}`;
}
function gewinnText(x) {
  const g = summe(x.toepfe.map(gewinn)), v = summe(x.toepfe.map(topfSumme)), p = v ? g / v * 100 : 0;
  return `<b class="gruen">${g ? '+ ' + rund(g).slice(2) : '0 €'}</b><span>${g ? `≈ ${pz(p)} %${x.gebuehr ? `, nach Gebühren ≈ ${pz(Math.max(0, p - x.gebuehr))} %` : ''}` : 'Trag bei den Töpfen das Wachstum ein.'}</span>`;
}
const bankSchild = (a, mit) => a.bank.trim() ? `<span class="bank">${esc(a.bank)}${mit ? ` <span class="zahl">${eur(a.summe)}</span>` : ''}</span>` : '';
const wuchs = (s, g) => `<span class="tw">${g ? `<b class="zahl gruen">+ ${eur(g)}</b><small>${pz2(g / s * 100)} %</small>` : ''}</span>`;
function topfZeile(t) {
  const worin = [...new Set(t.teile.map((a) => a.worin.trim()).filter(Boolean))].join(', ');
  return `<button type="button" class="topf" data-tat="topf" data-id="${t.id}" aria-label="${esc(topfName(t))} ändern">${punktT(t)}<span><b>${schoen(t)}</b>${worin ? `<small>${esc(worin)}</small>` : ''}<span class="tb">${t.teile.map((a) => bankSchild(a, t.teile.length > 1)).join('')}</span></span><b class="zahl">${eur(topfSumme(t))}</b>${wuchs(topfSumme(t), gewinn(t))}</button>`;
}
/* Töpfe mit gleichem Namen (ein Topf bei zwei Banken) stehen zusammen. */
function topfTabelle(x) {
  const g = new Map(); x.toepfe.forEach((t) => { const k = klein(topfName(t)); g.set(k, [...(g.get(k) || []), t]); });
  return topfBalken(x) + [...g.values()].map((l) => l.length === 1 ? topfZeile(l[0]) : `<div class="tgruppe"><div class="topf"><span class="pt" style="--c:${TOPFFARBEN[l[0].farbe]}"></span><span><b>${schoen(l[0])}</b><small>${l.length} Teile</small></span><b class="zahl">${eur(summe(l.map(topfSumme)))}</b>${wuchs(summe(l.map(topfSumme)), summe(l.map(gewinn)))}</div>${l.map((t) => `<button type="button" class="topf teil2" data-tat="topf" data-id="${t.id}" aria-label="${esc(topfEin(x, t))} ändern"><i class="pt" style="--c:${farbeVon(x, t)}"></i><span>${esc(t.teile.map((a) => a.bank.trim()).filter(Boolean).join(', ') || 'Ohne Bank')}<small>${esc(t.teile[0].worin)}</small></span><span class="zahl">${eur(topfSumme(t))}</span><span class="tw"><small>${erwartet(t) ? pz2(erwartet(t)) + ' %' : ''}</small></span></button>`).join('')}</div>`).join('');
}
function flussZeilen(x, alles) {
  const pfeil = icon('M4 12h16M14 6l6 6-6 6'), topf = (id) => x.toepfe.find((t) => t.id === id), z = (w, a, b, n, k = '') => `<span class="mut">${w}</span><span class="fv">${a}${pfeil}${b}</span><b class="zahl ${k}">${n}</b>`, n = (t) => `<span class="ft">${punktT(t)}${esc(topfEin(x, t))}</span>`;
  const aus = x.monat && x.toepfe.length ? [quelle(x)] : [], rest = x.monat - verteilt(x), an = (id) => esc(wen(person(id)));
  const ziele = () => rest >= 0 ? [[x.fuer, rest], ...x.geteilt.map((g) => [g.mit, g.monat])].filter(([, m]) => m) : [[x.fuer, x.monat]];
  return (!alles ? '' : aus.map((t) => ziele(t).map(([id, m]) => `<div class="fluss">${z('Jeden Monat', n(t), an(id), '+ ' + eur(m), 'gruen')}</div>`).join('')).join('') +
    x.toepfe.filter((t) => t.zins && zielVon(x, t) !== t).map((t) => `<div class="fluss">${z('Jeden Monat', n(t), n(zielVon(x, t)), eur(zinsMonat(t)))}</div>`).join('')) +
    [...x.fluss].sort((a, b) => a.wann - b.wann).map((f) => {
      const t = z(wannText(f.wann), n(topf(f.von)), n(topf(f.nach)), eur(f.betrag));
      return alles ? `<div class="fluss">${t}</div>` : `<button type="button" class="fluss" data-tat="fluss" data-id="${f.id}">${t}</button>`;
    }).join('');
}
const ampel = (k, t) => `<span class="ampel ${k}">${t}</span>`, quoteText = (p) => p > 4 ? 'zu hoch' : p > 3.5 ? 'Achtung' : p < 2.5 ? 'sehr gut' : 'gesund';
/* Ein gutes Jahr durchgerechnet, immer mit den eingetragenen Prozenten. s sind die Beträge am Jahresanfang. */
function einJahr(x, s = x.toepfe.map(topfSumme)) {
  const T = x.toepfe, n = T.length, Q = T.indexOf(quelle(x)), art = T.map((t, i) => i === Q ? '' : artVon(t)), null0 = () => Array(n).fill(0), zins = null0(), um = null0(), auf = null0();
  const kurs = T.map((t, i) => s[i] * t.kurs / 100), geb = s.map((v) => v * x.gebuehr / 100);
  T.forEach((t, i) => { zins[T.indexOf(zielVon(x, t))] += s[i] * t.zins / 100; });
  x.fluss.forEach((f) => { const b = f.betrag * (f.wann ? 1 : 12), i = (k) => T.findIndex((t) => t.id === k); um[i(f.von)] -= b; um[i(f.nach)] += b; });
  const aus = x.monat * 12, ende = T.map((_, i) => s[i] + kurs[i] - geb[i] + zins[i] + um[i] - (i === Q ? aus : 0)), vorher = ende[Q], voll = (Q ? 0 : x.voll) || topfSumme(T[Q]); /* x.voll gilt für den ersten Topf */
  let fehlt = Math.max(0, voll - vorher); const bedarf = fehlt;
  /* Nimmt den Fehlbetrag nach Größe verteilt aus Töpfen dieser Art, aber nie mehr als erlaubt. */
  const nimm = (arten, darf) => {
    const l = T.map((_, i) => i).filter((i) => i !== Q && arten.includes(art[i])), frei = l.map((i) => Math.max(0, Math.min(ende[i], darf(i))));
    for (let k = 0; k <= l.length && fehlt > 0.005; k++) {
      const g = summe(l.map((i, j) => frei[j] > 0.005 ? s[i] : 0)), rest = fehlt; if (!g) break;
      l.forEach((i, j) => { if (frei[j] <= 0.005) return; const b = Math.min(frei[j], rest * s[i] / g); frei[j] -= b; ende[i] -= b; auf[i] -= b; ende[Q] += b; auf[Q] += b; fehlt -= b; });
    }
  };
  nimm(['aktien'], (i) => kurs[i] - geb[i]);
  nimm(['anleihen', 'geld'], () => Infinity); nimm(['gold'], () => Infinity);
  return { s, art, kurs, geb, zins, um, auf, aus, ende, vorher, voll, bedarf, offen: fehlt > 0.5 ? fehlt : 0, start: summe(s), gesamt: summe(ende) };
}
/* Mehrere gute Jahre hintereinander. */
function nachJahren(x, wieviele) { let s, l = []; for (let k = 0; k < wieviele; k++) { const d = einJahr(x, s); s = d.ende; l.push(d.gesamt); } return l; }
/* ---------- Geldfluss als Bild: links woher, rechts wohin ---------- */
const HOCH = 66, LUECKE = 18;
/* wege: [von, nach, Betrag, Farbe]. Die Bänder sind so dick wie der Betrag groß ist. */
function baender(nl, nr, wege) {
  const h = Math.max(nl, nr) * (HOCH + LUECKE) - LUECKE, max = Math.max(...wege.map((w) => w[2]), 1), dick = (b) => Math.max(2.5, b / max * 22);
  const oben = (n, i) => (h - (n * (HOCH + LUECKE) - LUECKE)) / 2 + i * (HOCH + LUECKE) + HOCH / 2;
  const stand = (n, seite) => Array.from({ length: n }, (_, i) => oben(n, i) - summe(wege.filter((w) => w[seite] === i).map((w) => dick(w[2]) + 2)) / 2 + 1), L = stand(nl, 0), R = stand(nr, 1);
  return `<svg class="band" viewBox="0 0 100 ${h}" preserveAspectRatio="none" style="height:${h}px" aria-hidden="true">${wege.map(([a, b, n, c]) => { const d = dick(n), y = L[a], z = R[b]; L[a] += d + 2; R[b] += d + 2; return `<path d="M0 ${y}C50 ${y} 50 ${z} 100 ${z}V${z + d}C50 ${z + d} 50 ${y + d} 0 ${y + d}Z" fill="${c}"/>`; }).join('')}</svg>`;
}
const spalteF = (l) => `<div class="fsp">${l.join('')}</div>`;
function familienFluss() {
  const wert = (p) => summe(einnahmen(p).map((e) => e[1])), P0 = S.personen.map((p) => [p, wert(p)]).sort((a, b) => b[1] - a[1]), leute = P0.map(([p]) => p);
  const geht = (x) => [[x.fuer, Math.max(0, x.monat - verteilt(x))], ...x.geteilt.map((g) => [g.mit, g.monat])].filter(([, m]) => m).map(([id, m]) => [leute.findIndex((p) => p.id === id), m]);
  const inv = zahltAus().map((x) => [x, geht(x)]).filter(([, g]) => g.length).map(([x, g]) => [x, g, [...g].sort((a, b) => b[1] - a[1])[0][0]]).sort((a, b) => a[2] - b[2] || b[0].summe - a[0].summe);
  if (!inv.length) return `<p class="mut">Sobald bei einem Investment eingetragen ist, was es im Monat auszahlt, siehst du hier, wer wie viel bekommt.</p><a class="link" href="#investitionen">Zu den Investitionen</a>`;
  const links = inv.map(([x], i) => `<a class="fk" href="#investitionen/${x.id}"><i class="pt" style="--c:${FLUSSFARBEN[i % FLUSSFARBEN.length]}"></i><span><b>${esc(x.name.trim() || 'Investment')}</b><small>${x.toepfe.length ? 'aus ' + esc(kurz(quelle(x))) : 'zahlt jeden Monat'}</small></span><b class="zahl fn">${eur(x.summe)}</b></a>`);
  const rechts = P0.map(([p, n]) => `<button type="button" class="fk" data-tat="zuperson" data-id="${p.id}">${gesicht(p.name)}<span><b>${esc(wen(p))}</b><small class="zahl">${n ? eur(n * 12) + ' im Jahr' : 'noch nichts'}</small></span><b class="zahl fg">${eur(n)}</b></button>`);
  return `<div class="ffluss">${spalteF(links)}${baender(inv.length, leute.length, inv.flatMap(([, g], i) => g.map(([j, m]) => [i, j, m, FLUSSFARBEN[i % FLUSSFARBEN.length]])))}${spalteF(rechts)}</div>`;
}
const FLUSSFARBEN = ['#b8487a', '#4fae8a', '#8d73cf', '#5b8def', '#eda745', '#36a3ad'];
/* „Topf 3 - Wachstum“ heißt im Bild kurz „Wachstum“ */
const schoen = (t) => esc(topfName(t).replace(/^\s*topf\s*\d+\s*[:–-]\s*/i, '') || topfName(t)).replace(/\//g, '/<wbr>');
function investFluss(x) {
  const T = x.toepfe, q = quelle(x), Q = T.indexOf(q), dez = V.flussart === 'dezember', f = (t, k, n) => `<div class="fk"><i class="pt" style="--c:${farbeVon(x, t)}"></i><span><b>${schoen(t)}</b><small>${k}</small></span><b class="zahl fg">+ ${eur(n)}</b></div>`;
  if (!q || !topfSumme(q)) return '<p class="mut">Sobald der Topf für die Entnahme einen Betrag hat, siehst du hier, wie das Geld fließt.</p>';
  const mitte = (k) => `<div class="fsp"><div class="fk fmitte"><i class="pt" style="--c:${TOPFFARBEN[q.farbe]}"></i><span><b>${/^\s*topf\s*\d/i.test(q.name) && esc(kurz(q)) !== schoen(q) ? esc(kurz(q)) + ': ' : ''}${schoen(q)}</b><small>${k}</small></span></div></div>`;
  let rein, raus = [], text;
  if (dez) {
    const d = einJahr(x); rein = T.map((t, i) => [t, 'füllt auf', -d.auf[i]]).filter(([, , n], i) => i !== Q && n > 0.5);
    text = rein.length ? (d.offen ? `danach ${eur(d.ende[Q])}` : `danach wieder voll, ${eur(d.ende[Q])}`) : 'ist noch voll';
  } else {
    rein = [...T.filter((t) => t.zins && topfSumme(t) && zielVon(x, t) === q).map((t) => [t, t === q ? 'eigene Zinsen' : artVon(t) === 'aktien' ? 'Dividenden' : 'Zinsen', zinsMonat(t)]), ...(kursMonat(q) ? [[q, 'eigener Kurszuwachs', kursMonat(q)]] : []), ...x.fluss.filter((y) => !y.wann && y.nach === q.id && y.betrag).map((y) => [T.find((t) => t.id === y.von), 'Umbuchung', y.betrag])].sort((a, b) => (a[0] === q) - (b[0] === q) || b[2] - a[2]);
    const rest = x.monat - verteilt(x); raus = (rest >= 0 ? [[x.fuer, rest], ...x.geteilt.map((g) => [g.mit, g.monat])] : [[x.fuer, x.monat]]).filter(([, m]) => m);
    text = x.monat ? `reicht für ${pz(topfSumme(q) / x.monat)} Monate` : 'noch keine Entnahme';
  }
  /* Gleich benannte Töpfe (ein Topf bei zwei Banken) sind ein Kasten. */
  const g = new Map(); rein.forEach(([t, k, n]) => { const w = klein(topfName(t)) + k, a = g.get(w); if (a) a[2] += n; else g.set(w, [t, k, n]); }); rein = [...g.values()].sort((a, b) => (a[0] === q) - (b[0] === q) || b[2] - a[2]);
  const c = TOPFFARBEN[q.farbe];
  return `<div class="ffluss drei${raus.length ? '' : ' zweit'}">${rein.length ? spalteF(rein.map(([t, k, n]) => f(t, k, n))) + baender(rein.length, 1, rein.map(([t, , n], i) => [i, 0, n, farbeVon(x, t)])) : '<div></div><div></div>'}${mitte(text)}${raus.length ? baender(1, raus.length, raus.map(([, m], i) => [0, i, m, c])) + spalteF(raus.map(([id, m]) => `<div class="fk"><span><b>${esc(wen(person(id)))}</b><small>jeden Monat</small></span><b class="zahl fg">${eur(m)}</b></div>`)) : ''}</div>`;
}
function flussNeu(x) { $('#flussbild').innerHTML = investFluss(x); document.querySelectorAll('[data-tat=flussart]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === (V.flussart || 'monat'))); }

/* ---------- Kurve über die Jahre ---------- */
const mio = (n, s) => s >= 1e6 ? n / 1e6 + ' Mio.' : s >= 1e5 && n >= 1e6 ? (n / 1e6).toLocaleString('de-DE') + ' Mio.' : n >= 1e4 ? punkt(n / 1e3) + ' Tsd.' : punkt(n);
function kurve(linien, B, H, name) {
  const n = linien[0].w.length - 1, alle = linien.flatMap((l) => l.w), lo0 = Math.min(...alle), hi0 = Math.max(...alle), sp = Math.max(hi0 - lo0, hi0 * 0.02, 1), lo = Math.max(0, lo0 - sp * 0.18), hi = hi0 + sp * 0.08, L = 62, R = 10, O = 10, U = 26, heute = new Date().getFullYear();
  const X = (i) => L + i / n * (B - L - R), Y = (v) => O + (hi - v) / (hi - lo) * (H - O - U), weg = (w) => w.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  const roh = (hi - lo) / 4, z = 10 ** Math.floor(Math.log10(roh)), schritt = [1, 2, 5, 10].map((k) => k * z).find((k) => k >= roh), marken = []; for (let v = Math.ceil(lo / schritt) * schritt; v <= hi; v += schritt) marken.push(v);
  const jahre = n === 1 ? [0, 1] : [...new Set([0, 1, 2, 3, 4].map((k) => Math.round(k * n / 4)))], h = linien[linien.length - 1];
  return `<svg class="kurve" viewBox="0 0 ${B} ${H}" role="img" aria-label="${name}">${marken.map((v) => `<path class="gitter" d="M${L} ${Y(v)}H${B - R}"/><text x="0" y="${Y(v) + 4}">${mio(v, schritt)}</text>`).join('')}<path class="flaeche" d="${weg(h.w)}L${X(n)} ${H - U}L${X(0)} ${H - U}Z"/>${linien.map((l) => `<path class="linie ${l.k || ''}" d="${weg(l.w)}"/><circle class="${l.k || ''}" cx="${X(n)}" cy="${Y(l.w[n])}" r="5"/>`).join('')}${jahre.map((i) => `<text x="${X(i)}" y="${H - 5}" text-anchor="${i === 0 ? 'start' : i === n ? 'end' : 'middle'}">${i ? heute + i : 'heute'}</text>`).join('')}</svg>`;
}
const verlauf = (x, jahre, monat = x.monat) => [summe(x.toepfe.map(topfSumme)), ...nachJahren({ ...x, monat }, jahre)];
/* Auf der Startseite: das größte Investment mit Töpfen. */
function zukunft() {
  const x = S.investitionen.filter((y) => y.toepfe.some((t) => topfSumme(t) && erwartet(t))).sort((a, b) => b.summe - a.summe)[0]; if (!x) return '';
  const n = V.jahre || 20, w = verlauf(x, n), plus2 = w[n] - w[0];
  return `<section id="zukunft" class="b-investitionen"><div class="reihe"><h2>Deine Zukunft</h2><div class="schalter klein2">${[1, 5, 10, 20].map((k) => `<button type="button" data-tat="zukunft" data-n="${k}" aria-pressed="${k === n}" aria-label="${k} ${k === 1 ? 'Jahr' : 'Jahre'}">${k} J.</button>`).join('')}</div></div><p class="mut zn">${esc(x.name.trim() || 'Investment')} in ${n === 1 ? 'einem Jahr' : n + ' Jahren'}</p><strong class="zahl zg">${eur(w[n])}</strong>${plus2 > 0 ? `<span class="gruen zahl">+ ${eur(plus2)}</span>` : ''}${kurve([{ w }], 420, 190, `Von ${eur(w[0])} auf ${eur(w[n])}`)}<p class="mut zn">Traumrechnung mit guten Jahren, Entnahme schon abgezogen</p></section>`;
}
/* Ausprobieren: ändert nichts, bis man auf Übernehmen drückt. */
function probeWerte(x) { if (V.probe?.id !== x.id) V.probe = { id: x.id, monat: x.monat, jahre: 20 }; return V.probe; }
function probeBild(x) {
  const p = probeWerte(x), plan = verlauf(x, p.jahre), neu = verlauf(x, p.jahre, p.monat), anders = p.monat !== x.monat, d = Math.round(neu[p.jahre] - plan[p.jahre]), zeile = (k, t, n) => `<div class="pleg ${k}"><span>${t}</span><b class="zahl">${eur(Math.max(0, n))}</b></div>`;
  return kurve(anders ? [{ w: plan, k: 'plan' }, { w: neu }] : [{ w: plan }], 420, 220, 'Verlauf über die Jahre') + (anders ? zeile('', 'Ausprobiert', neu[p.jahre]) : '') + zeile(anders ? 'plan' : '', 'Dein Plan', plan[p.jahre]) +
    `<div class="reihe pfuss">${anders ? `<span class="mut klein">${p.jahre === 1 ? 'Nach einem Jahr' : `In ${p.jahre} Jahren`} <b class="${d > 0 ? 'gruen' : ''}">${eur(Math.abs(d))}</b> ${d < 0 ? 'weniger' : 'mehr'}</span>${knopf('uebernehmen', 'Übernehmen', 'umriss')}` : '<span class="mut klein">Zieh an den Reglern. Es ändert sich erst etwas, wenn du übernimmst.</span>'}</div><p class="mut zn">Traumrechnung mit guten Jahren</p>`;
}
function probe(x) {
  if (!x.toepfe.some(topfSumme)) return '';
  const p = probeWerte(x), max = Math.max(1000, Math.ceil(Math.max(x.monat * 2, p.monat, summe(x.toepfe.map(topfSumme)) * 0.05 / 12) / 1000) * 1000);
  return `<section id="probe"><div class="reihe"><h2>Ausprobieren</h2><span class="mut klein">ändert nichts</span></div><label class="regler"><span>Entnahme im Monat<b class="zahl" id="pm">${eur(p.monat)}</b></span><input type="range" data-probe="monat" min="0" max="${max}" step="${max > 5000 ? 250 : 50}" value="${p.monat}"></label><label class="regler"><span>Jahre<b id="pj">${p.jahre}</b></span><input type="range" data-probe="jahre" min="1" max="20" step="1" value="${p.jahre}"></label><div id="probebild">${probeBild(x)}</div></section>`;
}
const mitZ = (n) => Math.round(n) ? (n < 0 ? '− ' : '+ ') + eur(Math.abs(n)) : '–';
function planHtml(x) {
  const T = x.toepfe, q = quelle(x), Q = T.indexOf(q);
  if (T.length < 2 || !T.some(topfSumme)) return '<section class="plankarte"><h2>So läuft dein Jahr</h2><p class="mut">Sobald du zwei Töpfe mit Beträgen hast, rechnet die Seite hier aus, was jeden Monat und im Dezember passiert.</p></section>';
  const d = einJahr(x), jahre = nachJahren(x, 20), nm = (t) => esc(topfEin(x, t)), zeile = (t, name, klein2, wert, k = '') => `<div class="pz ${k}">${t ? punktT(t) : ''}<span>${name}${klein2 ? `<small>${klein2}</small>` : ''}</span><b>${wert}</b></div>`;
  const rein = T.filter((t) => t.zins && topfSumme(t) && zielVon(x, t) === q), fl = x.fluss.filter((f) => !f.wann && (f.von === q.id || f.nach === q.id)), gebM = topfSumme(q) * x.gebuehr / 1200;
  const netto = summe(rein.map(zinsMonat)) + kursMonat(q) + summe(fl.map((f) => f.nach === q.id ? f.betrag : -f.betrag)) - x.monat - gebM, monate = x.monat ? topfSumme(q) / x.monat : 0;
  const rest = x.monat - verteilt(x), wer = x.geteilt.length && rest >= 0 ? [[x.fuer, rest], ...x.geteilt.map((g) => [g.mit, g.monat])].filter(([, m]) => m).map(([id, m]) => `${esc(wen(person(id)))} ${eur(m)}`).join(', ') : '';
  const monat = `<section class="plankarte"><h2>Jeden Monat</h2>${x.monat ? `<p class="mut">${esc(kurz(q))} reicht für</p><b class="pgross">${pz(monate)} Monate</b>${ampel(monate < 12 ? 'rot' : monate < 18 ? 'gelb' : 'gruen', monate < 12 ? 'zu wenig, füll den Topf auf' : monate < 18 ? 'wird knapp' : 'alles gut')}` : '<p class="mut">Trag oben deine Entnahme ein, dann siehst du hier, wie lange der Topf reicht.</p>'}
<div class="pliste">${rein.map((t) => zeile(t, nm(t), `${artVon(t) === 'aktien' && t !== q ? 'Dividenden' : 'Zinsen'} in ${esc(kurz(q))}`, '+ ' + eur(zinsMonat(t)), 'gut')).join('')}${kursMonat(q) ? zeile(q, nm(q), 'eigener Kurszuwachs', '+ ' + eur(kursMonat(q)), 'gut') : ''}${fl.map((f) => { const t = T.find((y) => y.id === (f.nach === q.id ? f.von : f.nach)); return zeile(t, nm(t), 'Umbuchung', (f.nach === q.id ? '+ ' : '− ') + eur(f.betrag)); }).join('')}
${x.monat ? zeile(null, 'Entnahme', wer, '− ' + eur(x.monat)) : ''}${Math.round(gebM) ? zeile(null, `Gebühren von ${esc(kurz(q))}`, '', '− ' + eur(gebM)) : ''}${zeile(null, `<strong>${esc(kurz(q))} ${netto < 0 ? 'sinkt' : 'wächst'} im Monat um</strong>`, netto < -0.5 ? 'im Dezember wird aufgefüllt' : '', eur(Math.abs(netto)), 'ende')}</div>${knopf('flussneu', 'Andere Umbuchung eintragen', 'link')}</section>`;
  const ausAktien = d.auf.some((a, i) => a < 0 && d.art[i] === 'aktien'), sonst = d.auf.some((a, i) => a < 0 && d.art[i] !== 'aktien');
  const dez = `<section class="plankarte"><h2>Im Dezember</h2>
${d.bedarf < 0.5 ? `<p class="mut">${esc(kurz(q))} ist noch voll, es wird nichts aufgefüllt.</p>` : `<p class="mut">In ${esc(kurz(q))} fehlen dann</p><b class="pgross">${eur(d.bedarf)}</b>${d.offen ? ampel('rot', `${eur(d.offen)} davon sind nicht da`) : ampel(sonst ? 'gelb' : 'gruen', ausAktien ? (sonst ? 'Die Aktiengewinne reichen nicht ganz' : 'kommt nur aus den Aktiengewinnen') : 'wird aus den anderen Töpfen aufgefüllt')}${x.monat && d.vorher < x.monat * 12 ? ampel('rot', `Vorher fällt ${esc(kurz(q))} unter 12 Monate, dann sofort auffüllen`) : ''}
<div class="pliste">${T.map((t, i) => i !== Q && d.auf[i] < -0.5 ? zeile(t, nm(t), `geht in ${esc(kurz(q))}`, eur(-d.auf[i])) : '').join('')}${zeile(q, `<strong>${nm(q)}</strong>`, d.offen ? 'danach' : 'danach wieder voll', eur(d.ende[Q]), 'ende')}</div>`}</section>`;
  const um = d.um.some((n) => Math.round(n)), quote = d.gesamt > 0 ? d.aus / d.gesamt * 100 : 0, sp = (n, k = ' class="np"') => `<td${k}>${n}</td>`;
  const reihe = (name, a) => `<tr><th scope="row">${name}</th>${sp(eur(a[0]), '')}${sp(mitZ(a[1]))}${sp(mitZ(-a[2]))}${sp(mitZ(a[3]))}${um ? sp(mitZ(a[4])) : ''}${sp(mitZ(-a[5]))}${sp(mitZ(a[6]))}${sp(eur(a[7]), '')}</tr>`;
  const jahr = `<section class="plankarte pjahr"><div class="pkopfz"><h2>Nach einem Jahr</h2><span class="mut">Gerechnet mit deinen Prozenten</span></div>
<table><thead><tr><th scope="col">Topf</th><th scope="col">Start</th><th scope="col" class="np">Kurs</th><th scope="col" class="np">Gebühren</th><th scope="col" class="np">Zinsen, Dividenden</th>${um ? '<th scope="col" class="np">Umbuchung</th>' : ''}<th scope="col" class="np">Entnahme</th><th scope="col" class="np">Auffüllen</th><th scope="col">Ende</th></tr></thead>
<tbody>${T.map((t, i) => reihe(punktT(t) + nm(t), [d.s[i], d.kurs[i], d.geb[i], d.zins[i], d.um[i], i === Q ? d.aus : 0, d.auf[i], d.ende[i]])).join('')}</tbody><tfoot>${reihe('Gesamt', [d.start, summe(d.kurs), summe(d.geb), summe(d.zins), 0, d.aus, 0, d.gesamt])}</tfoot></table>
<div class="perg"><div>Entnommen im Jahr<b>${eur(d.aus)}</b></div><div>Entnahmequote<b>${pz(quote)} %</b>${d.aus ? ampel(quote > 4 ? 'rot' : quote > 3.5 ? 'gelb' : 'gruen', quoteText(quote)) : ''}</div><div>Dein Vermögen ${d.gesamt < d.start ? 'sinkt' : 'wächst'} um<b>${mitZ(d.gesamt - d.start)}</b></div></div><p class="mut klein">Alle Renditen sind Annahmen, keine Garantie.</p></section>`;
  const weiter = `<section class="plankarte pweiter"><div class="pkopfz"><h2>${jahre[19] > d.start ? 'So wächst dein Vermögen' : 'Dein Vermögen über die Jahre'}</h2><span class="mut">Jedes Jahr ein gutes Jahr, deine Entnahme ist schon abgezogen</span></div><dl>${[1, 2, 3, 5, 10, 20].map((k) => `<div><dt>Nach ${k === 1 ? '1 Jahr' : k + ' Jahren'}</dt><dd>${eur(jahre[k - 1])}</dd></div>`).join('')}</dl></section>`;
  const mehr = x.fluss.length ? `<section class="plankarte flussbox"><h2>Andere Umbuchungen</h2>${flussZeilen(x)}</section>` : '';
  return `<div class="planzwei">${monat}${dez}</div>${jahr}${weiter}${mehr}`;
}
const planNeu = (x) => { $('#plan').innerHTML = planHtml(x); flussNeu(x); V.probe = null; const q = $('#probe'); if (q) q.outerHTML = probe(x); };
/* Über 4 % im Jahr zu entnehmen, geht auf Dauer ans Vermögen. */
function entnahme(x) {
  const p = x.summe ? x.monat * 12 / x.summe * 100 : 0, aus = x.toepfe.length === 1 ? `<span>kommt aus ${esc(kurz(quelle(x)))}</span>` : '';
  return !x.monat ? '<span>Trag ein, was du jeden Monat rausnimmst.</span>' : aus + (!p ? '' : p > 4 ? `<span class="fehler">${pz(p)} % im Jahr. Über 4 % schrumpft das Vermögen auf Dauer.</span>` : ampel(p > 3.5 ? 'gelb' : 'gruen', `${pz(p)} % vom Vermögen im Jahr, ${quoteText(p)}`));
}
function invSeite(x) {
  const t = x.toepfe, pr = probe(x);
  return `<a class="zur" href="#investitionen">‹ Investitionen</a>${kopf(esc(x.name || 'Investment').replace(/\//g, '/<wbr>'), '', knopf('topfneu', 'Topf hinzufügen', 'voll plus'))}
<div class="innen${pr ? '' : ' allein'}"><section><div class="depot"><div class="kk"><label for="inv-summe">Investiert</label><div class="euro"><input id="inv-summe" class="wert" style="--z:${punkt(x.summe || 0).length}" data-inv="${x.id}" data-art="investitionen" data-f="summe" value="${x.summe ? punkt(x.summe) : ''}" placeholder="0" inputmode="numeric"><b>€</b></div><span id="inv-rest">${restText(x)}</span></div>
<div class="kk rechts"><span>Wächst im Jahr um etwa</span><div id="inv-gewinn">${gewinnText(x)}</div></div></div>
${t.length ? `<div id="topftab">${topfTabelle(x)}</div><div class="gebuehr"><label for="gebuehr">Gebühren im Jahr</label><div class="euro"><input id="gebuehr" value="${x.gebuehr ? pz(x.gebuehr) : ''}" placeholder="0" inputmode="decimal"><span>%</span></div></div>` : '<p class="mut">Teil dein Investment in Töpfe auf, zum Beispiel Sicherheit, Wachstum und Gold. Zu jedem Topf trägst du Bank, Betrag, Zinsen und Kurszuwachs ein.</p>'}</section>${pr}</div>
<section><div class="reihe"><h2>So fließt dein Geld</h2><div class="schalter klein2"><button type="button" data-tat="flussart" data-k="monat" aria-pressed="${V.flussart !== 'dezember'}">Jeden Monat</button><button type="button" data-tat="flussart" data-k="dezember" aria-pressed="${V.flussart === 'dezember'}">Im Dezember</button></div></div>
<div id="flussbild">${investFluss(x)}</div>
<div class="entn"><label for="inv-monat">Entnahme im Monat</label><div class="euro"><input id="inv-monat" class="wert" style="--z:${punkt(x.monat || 0).length}" data-inv="${x.id}" data-art="investitionen" data-f="monat" value="${x.monat ? punkt(x.monat) : ''}" placeholder="0" inputmode="numeric"><b>€</b></div>${t.length > 1 ? `<label for="inv-aus">aus</label><select id="inv-aus">${t.map((y) => `<option value="${y.id}"${y === quelle(x) ? ' selected' : ''}>${esc(topfEin(x, y))}</option>`).join('')}</select>` : ''}<div id="entnahme">${entnahme(x)}</div></div></section>
<details class="genau"${V.genau ? ' open' : ''}><summary>Genaue Rechnung ansehen</summary><div id="plan">${planHtml(x)}</div></details>`;
}
/* Fenster zum Ändern eines Topfs oder einer Umschichtung */
let Q0 = null; /* { x, t } oder { x, f } */
const topfFenster = document.createElement('dialog'); topfFenster.id = 'topffenster'; topfFenster.setAttribute('aria-label', 'Ändern'); document.body.append(topfFenster);
const euroFeld = (id, name, n, extra) => `<div class="feld"><label for="${id}">${name}</label><div class="euro"><input id="${id}" class="wert" value="${n ? punkt(n) : ''}" placeholder="0" inputmode="numeric" ${extra}><span>€</span></div></div>`;
const prozFeld = (id, name, t, k) => `<div class="feld"><label for="${id}">${name}</label><div class="euro"><input id="${id}" value="${t[k] ? pz2(t[k]) : ''}" placeholder="0" inputmode="decimal" data-q="${k}" aria-describedby="${id}-h"><span>%</span></div><span class="mut klein" id="${id}-h">${prozHinweis(t, k)}</span></div>`;
const prozHinweis = (t, k) => { const n = topfSumme(t) * t[k] / 1200; return n ? `${eur(n)} im Monat${k === 'kurs' ? ', bleibt im Topf' : ''}` : 'im Jahr'; };
function fensterMalen() {
  const { x, t, f, frage } = Q0, wahl = (id, name, k, l) => `<div class="feld"><label for="${id}">${name}</label><select id="${id}" data-q="${k}">${l.map(([w, n]) => `<option value="${w}"${String(f[k]) === String(w) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`, alle = x.toepfe.map((y) => [y.id, topfEin(x, y)]);
  topfFenster.innerHTML = `<div class="fkopf"><p class="mut klein">${esc(x.name || 'Investment')}</p><button type="button" class="x" data-tat="fensterzu" aria-label="Schließen">×</button></div>` + (t ? `
${feld('q-name', 'Name', t.name, 'data-q="name" maxlength="60" placeholder="z. B. Topf 1: Sicherheit"')}
${t.teile.map((a, i) => `<fieldset class="bankteil"><legend>${t.teile.length > 1 ? `Anlage ${i + 1}` : 'Wo es liegt'}</legend><div class="zweier">${feld('q-bank' + i, 'Bank', a.bank, `data-q="bank" data-i="${i}" maxlength="60" list="banken"`)}${euroFeld('q-summe' + i, 'Betrag', a.summe, `data-q="summe" data-i="${i}"`)}</div>${feld('q-worin' + i, 'Worin investiert', a.worin, `data-q="worin" data-i="${i}" maxlength="300" placeholder="z. B. weltweite Aktien-ETFs"`)}${t.teile.length > 1 ? knopf('teilweg', 'Anlage entfernen', 'link', `data-nr="${i}"`) : ''}</fieldset>`).join('')}
${knopf('teilneu', 'Weitere Bank in diesem Topf', 'invneu')}
<div class="zweier">${prozFeld('q-zins', 'Zinsen, Dividenden', t, 'zins')}${t === quelle(x) && t === x.toepfe[0] && !t.kurs ? euroFeld('q-voll', 'Im Dezember auffüllen auf', x.voll, `data-q="voll"`) : prozFeld('q-kurs', 'Kurszuwachs', t, 'kurs')}</div>
${t === quelle(x) ? euroFeld('q-aus', 'Entnahme im Monat', x.monat, 'data-q="monat"') : `<div class="zweier"><div class="feld"><label for="q-ziel">Zinsen gehen in</label><select id="q-ziel" data-q="ziel">${[...alle.filter(([k]) => k !== t.id), ['bleibt', 'Bleiben im Topf']].map(([k, n]) => `<option value="${k}"${k === (zielVon(x, t) === t ? 'bleibt' : zielVon(x, t).id) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div><div class="feld"><label for="q-art">Art</label><select id="q-art" data-q="art">${Object.entries(ARTEN).map(([k, n]) => `<option value="${k}"${k === artVon(t) ? ' selected' : ''}>${n}</option>`).join('')}</select></div></div><div class="ausq"><span>Die Entnahme kommt aus ${esc(kurz(quelle(x)))}.</span>${knopf('aushier', 'Aus diesem Topf nehmen', 'umriss')}</div>`}
<datalist id="banken">${[...new Set(S.investitionen.flatMap((y) => y.toepfe.flatMap((z) => z.teile.map((a) => a.bank.trim()))).filter(Boolean))].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>` : `
${euroFeld('q-betrag', 'Wie viel', f.betrag, 'data-q="betrag"')}
${wahl('q-wann', 'Wann', 'wann', Array.from({ length: 13 }, (_, i) => [i, wannText(i)]))}
<div class="zweier">${wahl('q-von', 'Von', 'von', alle)}${wahl('q-nach', 'Nach', 'nach', alle)}</div>`) + `<div class="reihe" style="margin:0">${knopf('fensterzu', 'Fertig', 'voll')}${frage ? knopf('qweg', 'Wirklich löschen?', 'link weg') : knopf('qfrage', 'Löschen')}</div>`;
}
function fensterAuf(q, fokus) { Q0 = q; fensterMalen(); topfFenster.showModal(); $(fokus, topfFenster).focus(); }
topfFenster.addEventListener('close', () => {
  const { x, t, f } = Q0; Q0 = V.probe = null;
  if (t && !t.name.trim() && !topfSumme(t) && !t.zins && !t.kurs && t.teile.every((a) => !a.bank.trim() && !a.worin.trim())) topfWeg(x, t);
  x.fluss = x.fluss.filter((y) => y.betrag);
  sichern(); malen(); $(`[data-tat="${t ? 'topf' : 'fluss'}"][data-id="${(t || f).id}"]`)?.focus({ preventScroll: true });
});
topfFenster.addEventListener('click', (e) => { if (e.target === topfFenster) topfFenster.close(); });
/* Entnahme aus einem anderen Topf. Zinsen, die in den bisherigen gingen, gehen von selbst mit. */
function ausTopf(x, id) { x.aus = id; sichern(); melde(`Die Entnahme kommt jetzt aus ${kurz(quelle(x))}.`, 4000); }
function topfWeg(x, t) { x.toepfe = x.toepfe.filter((y) => y !== t); x.toepfe.forEach((y) => { if (y.ziel === t.id) y.ziel = ''; }); if (x.aus === t.id) x.aus = ''; x.fluss = x.fluss.filter((f) => f.von !== t.id && f.nach !== t.id); }
function fensterEingabe(el) {
  const { x, t, f } = Q0, k = el.dataset.q, w = el.classList.contains('wert') ? zahl(el.value) : el.value;
  if (t && (k === 'monat' || k === 'voll')) x[k] = w;
  else if (t && (k === 'zins' || k === 'kurs')) t[k] = Math.min(100, Math.max(0, parseFloat(w.replace(',', '.')) || 0));
  else if (t) {
    (el.dataset.i ? t.teile[+el.dataset.i] : t)[k] = w;
    if (!t.art && $('#q-art')) $('#q-art').value = artVon(t);
  }
  else if (k === 'von' || k === 'nach') { const g = k === 'von' ? 'nach' : 'von'; if (f[g] === w) { f[g] = f[k]; $('#q-' + g).value = f[g]; } f[k] = w; }
  else f[k] = k === 'wann' ? +w : w;
  if (t) ['zins', 'kurs'].forEach((n) => { const h = $(`#q-${n}-h`); if (h) h.textContent = prozHinweis(t, n); });
  sichern();
}
/* Ein Link mit #hinzu=… bringt ein fertiges Investment mit. Die Daten stehen nur hinter dem #, sie gehen an keinen Server.
   Eingetragen wird erst nach einem Klick, vorhandene Einträge werden nie überschrieben. */
let H0 = null;
const hinzuFenster = document.createElement('dialog'); hinzuFenster.id = 'hinzufenster'; hinzuFenster.setAttribute('aria-label', 'Investment eintragen'); document.body.append(hinzuFenster);
const topfKern = (t) => klein(t.name.replace(/^\s*topf\s*\d+\s*[:–-]/i, '').trim());
/* Welcher Topf aus dem Link gehört zu welchem vorhandenen? Erst nach Name, sonst nach Betrag. */
function paare(x, y) {
  const m = new Map(), frei = [...y.toepfe], nimm = (t, f) => { const i = frei.findIndex(f); if (i >= 0) m.set(t, frei.splice(i, 1)[0]); };
  x.toepfe.forEach((t) => nimm(t, (q) => topfKern(q) === topfKern(t)));
  x.toepfe.forEach((t) => { if (!m.has(t)) nimm(t, (q) => topfSumme(q) === topfSumme(t)); });
  return m.size === x.toepfe.length ? m : null;
}
/* Wer den Anteil bekommt: wer schon mit dabei ist, sonst wer so heißt, sonst eine neue Person. */
function hinzuMit() {
  const { teil, ziele, wem } = H0; if (!teil) return;
  const l = S.personen.filter((p) => p.id !== wem), da = l.filter((p) => ziele[0]?.geteilt.some((g) => g.mit === p.id));
  H0.mit = (l.find((p) => klein(p.name.trim()) === klein(teil.name)) || (da.length === 1 && da[0]) || (/eltern/i.test(teil.name) && l.find((p) => /eltern|mama|papa|mutter|vater/i.test(p.name))) || { id: '+' }).id;
}
function hinzuTeilen(y) {
  const { teil, mit } = H0; if (!teil || !mit || mit === y.fuer) return;
  let id = mit; if (id === '+') S.personen.push({ id: id = neuId(), name: teil.name });
  const g = y.geteilt.find((q) => q.mit === id); if (g) g.monat = teil.monat; else y.geteilt.push({ mit: id, monat: teil.monat });
}
function hinzuLesen() {
  const m = location.hash.match(/^#hinzu=([\w-]+)$/); if (!m) return;
  history.replaceState(null, '', '#investitionen');
  try {
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    const x = pruefen({ investitionen: [o] }).investitionen[0]; if (!x.toepfe.length) throw 0;
    const teil = o.teil && o.teil.monat > 0 && o.teil.monat <= x.monat && typeof o.teil.name === 'string' ? { name: o.teil.name.slice(0, 60), monat: o.teil.monat } : null;
    /* Stehen die Töpfe schon da, bekommen sie nur, was neu ist: Erwartung, Auszahlung, Gebühren und Flüsse. */
    const ziele = o.fluss?.length ? S.investitionen.filter((y) => paare(x, y)) : [];
    H0 = { x, teil, ziele, wem: ziele[0]?.fuer || (S.personen.find(ichIst) || S.personen[0]).id }; hinzuMit();
  } catch (_) { melde('Dieser Link ist unvollständig. Kopier ihn noch einmal ganz.', 7000); }
}
function hinzuMalen() {
  if (H0.ziele.length) { hinzuPlan(); return; }
  const { x, wem } = H0, p = person(wem), namen = (y) => y.toepfe.map((t) => klein(t.name.trim())).sort().join('|'), frei = invVon(p).filter((y) => !y.toepfe.length), da = S.investitionen.some((y) => namen(y) === namen(x));
  const leer = S.beispiel ? 'Hier stehen gerade nur die Beispiele.' : !S.budget && !S.investitionen.length && !S.immobilien.length ? 'In diesem Browser hast du noch nichts eingetragen.' : '';
  hinzuFenster.innerHTML = `<div class="fkopf"><h2>${x.toepfe.length} Töpfe eintragen</h2><button type="button" class="x" data-tat="hinzuzu" aria-label="Schließen">×</button></div>
${leer ? `<p class="hinweis">${leer} Benutzt du sonst einen anderen Browser, dann öffne den Link dort.</p>` : ''}${da ? '<p class="hinweis">Diese Töpfe stehen schon bei dir. Du würdest sie doppelt eintragen.</p>' : ''}
<div class="aleg">${x.toepfe.map((t) => `<div>${punktT(t)}<span>${esc(topfName(t))}</span><b class="zahl">${eur(topfSumme(t))}</b></div>`).join('')}<div class="hsumme"><span>Gesamt</span><b class="zahl">${eur(summe(x.toepfe.map(topfSumme)))}</b></div></div>
${S.personen.length > 1 ? `<div class="feld"><label for="hinzu-wem">Bei wem?</label><select id="hinzu-wem">${S.personen.map((q) => `<option value="${q.id}"${q.id === wem ? ' selected' : ''}>${esc(wen(q))}</option>`).join('')}</select></div>` : ''}
${mitWahl()}<div class="hknoepfe">${frei.map((y) => knopf('hinzuin', `In „${esc(y.name.trim() || 'Ohne Überschrift')}“ einbauen (${eur(y.summe)})`, 'invneu', `data-id="${y.id}"`)).join('')}${knopf('hinzuneu', 'Als neues Investment eintragen', 'voll')}</div><p class="mut klein">Was du schon eingetragen hast, bleibt erhalten.</p>`;
}
const mitWahl = () => { const { teil, mit, wem } = H0; return !teil ? '' : `<div class="feld"><label for="hinzu-mit">Wer bekommt davon ${eur(teil.monat)} im Monat?</label><select id="hinzu-mit">${S.personen.filter((q) => q.id !== wem).map((q) => `<option value="${q.id}"${q.id === mit ? ' selected' : ''}>${esc(wen(q))}</option>`).join('')}<option value="+"${mit === '+' ? ' selected' : ''}>Neue Person „${esc(teil.name)}“</option><option value=""${mit ? '' : ' selected'}>Niemand</option></select></div>`; };
function hinzuPlan() {
  const { x, ziele, wem } = H0;
  hinzuFenster.innerHTML = `<div class="fkopf"><h2>Was wann wohin geht</h2><button type="button" class="x" data-tat="hinzuzu" aria-label="Schließen">×</button></div>
<div class="hplan">${flussZeilen({ ...x, fuer: wem, geteilt: [] }, true)}</div>${mitWahl()}
<div class="hknoepfe">${ziele.map((y) => knopf('hinzuplan', `In „${esc(y.name.trim() || 'Ohne Überschrift')}“ eintragen`, 'voll', `data-id="${y.id}"`)).join('')}</div><p class="mut klein">Deine Töpfe, Banken und Beträge bleiben, wie sie sind. Prozente, Entnahme und Gebühren werden angepasst.</p>`;
}
function hinzuZeigen() { if (!H0) return; hinzuMalen(); if (!hinzuFenster.open) hinzuFenster.showModal(); }
function hinzuFertig(id) { V.person = H0.wem; H0 = null; hinzuFenster.close(); if (!sichern()) return; history.pushState(null, '', '#investitionen/' + id); wechsel(); melde('Eingetragen.'); }
hinzuFenster.addEventListener('close', () => { H0 = null; });
const invOffen = () => finde('investitionen:' + V.inv);

/* Kreis mit Anfangsbuchstabe, gleiche Person = gleiche Farbe */
function gesicht(n) {
  n = n.trim(); if (!n) return '<i class="gesicht leerg" aria-hidden="true">?</i>';
  const alle = [...new Set([...S.personen.map((p) => p.name), ...S.ausgaben.map((x) => x.an)].map((n) => klein(n.trim())).filter(Boolean))], i = Math.max(0, alle.indexOf(klein(n)));
  return `<i class="gesicht" aria-hidden="true" style="--c:${FARBEN[i % FARBEN.length]}">${esc([...n][0].toLocaleUpperCase('de'))}</i>`;
}

/* ---------- Konten: Guthaben je Bank. Zählt bewusst nicht ins Traumbudget und nicht in den Kreis. ---------- */
const BANKFARBEN = [['#2f5fb3', '#e3ecfb'], ['#a8324a', '#fbe6ea'], ['#b2541b', '#fdebdd'], ['#1f7657', '#ddf3ea'], ['#6a4bb5', '#ece6fa'], ['#1b6f80', '#dcf1f5']];
const kontoArt = (x) => esc(x.art.trim() || 'Konto');
const bankName = (n) => n.trim() || 'Ohne Bank';
const jeder = () => [...S.personen, ...S.leute], ichPerson = () => jeder().find((p) => p.id === S.ich) || jeder().find((p) => p.id === werBinIch(S));
const meine = () => S.konten.filter((x) => !x.fuer), kontenVon = (p) => p === ichPerson() ? meine() : S.konten.filter((x) => x.fuer === p.id);
/* Die Farbe einer Bank bleibt gleich, egal welche Konten gerade gezeigt werden. */
function banken(welche = S.konten) {
  const m = new Map();
  S.konten.forEach((x) => { const k = klein(bankName(x.bank)); if (!m.has(k)) { const [b, h] = BANKFARBEN[m.size % BANKFARBEN.length]; m.set(k, { name: bankName(x.bank), stil: `--b:${b};--h:${h}`, l: [] }); } if (welche.includes(x)) m.get(k).l.push(x); });
  return [...m.values()].filter((b) => b.l.length).map((b) => ({ ...b, summe: summe(b.l.map((x) => x.stand)) }));
}
/* Konten der anderen: klein unter den eigenen, je Person eine Karte. */
function kontenAndere() {
  const l = jeder().filter((p) => p !== ichPerson()).map((p) => [p, kontenVon(p)]).filter(([, k]) => k.length); if (!l.length) return '';
  return `<h2 class="kandere">Konten der anderen</h2><div class="kleute">${l.map(([p, k]) => `<section><div class="kperson">${gesicht(p.name)}<h3>${esc(wen(p))}</h3><b class="zahl">${eur(summe(k.map((x) => x.stand)))}</b></div>${banken(k).flatMap((b) => b.l.map((x) => `<button type="button" class="kzeile" data-tat="konto" data-id="${x.id}">${bankZeichen(b)}<span><b>${esc(b.name)}</b><small>${kontoArt(x)}${x.zweck.trim() ? ', ' + esc(x.zweck) : ''}</small></span><b class="zahl">${eur(x.stand)}</b></button>${woher(x)}`)).join('')}</section>`).join('')}</div>`;
}
const bankZeichen = (b) => `<span class="kl" style="${b.stil}" aria-hidden="true">${esc([...b.name][0].toLocaleUpperCase('de'))}</span>`;
function guthaben(l) {
  const ganz = summe(l.map((b) => b.summe)), n = summe(l.map((b) => b.l.length)), voll = l.filter((b) => b.summe), teil = (b) => { const p = b.summe / ganz * 100; return p < 1 ? 'unter 1' : Math.round(p); };
  return `<section class="kges"><div><span class="mut">${S.konten.some((x) => x.fuer) ? 'Mein Guthaben' : 'Guthaben zusammen'}</span><strong>${eur(ganz)}</strong><span class="mut">${n === 1 ? '1 Konto' : `${n} Konten`} bei ${l.length === 1 ? '1 Bank' : `${l.length} Banken`}, ohne Investitionen</span></div>${voll.length > 1 ? `<div class="kst"><div class="kbar" aria-hidden="true">${voll.map((b) => `<i style="${b.stil};flex:${b.summe}"></i>`).join('')}</div><div class="kleg">${voll.map((b) => `<span style="${b.stil}">${esc(b.name)} ${teil(b)} %</span>`).join('')}</div></div>` : ''}</section>`;
}
/* Dezent unter dem Konto: aus welchem Investment das Geld kommt. */
const PFEIL = 'M6 4v9a3 3 0 0 0 3 3h10M15 12l4 4-4 4';
const zahltAus = () => S.investitionen.filter((y) => y.monat);
function woher(x, lang) {
  const y = S.investitionen.find((q) => q.id === x.von);
  if (!y) return '';
  const q = y.toepfe.length ? quelle(y) : null, name = `${esc(y.name.trim() || 'Investment')}${q ? ', ' + esc(kurz(q)) : ''}`;
  return `<button type="button" class="woher" data-tat="konto" data-id="${x.id}" data-feld="von">${icon(PFEIL)}<span>${lang ? `Kommt jeden Monat von<br><b>${name}</b>${q?.teile[0].bank.trim() ? `<br>${esc(q.teile[0].bank.trim())}` : ''}` : `aus ${name}`}</span>${lang && y.monat ? `<span class="zahl">+ ${eur(y.monat)}</span>` : ''}</button>`;
}
const kontenKacheln = () => meine().length ? `<section>${reihe('Meine Konten', '<a class="link" href="#konten">Alle ansehen</a>')}<div class="kdash">${banken(meine()).flatMap((b) => b.l.map((x) => `<div><button type="button" class="kzeile" data-tat="konto" data-id="${x.id}">${bankZeichen(b)}<span><b>${esc(b.name)}</b><small>${kontoArt(x)}</small></span><b class="zahl">${eur(x.stand)}</b></button>${woher(x)}</div>`)).join('')}</div></section>` : '';
let K0 = null; /* { x, frage } */
const kontoFenster = document.createElement('dialog'); kontoFenster.id = 'kontofenster'; kontoFenster.setAttribute('aria-label', 'Konto'); document.body.append(kontoFenster);
/* Die Herkunft ist ein Zusatz, den man je Konto einschaltet. */
const hatVon = (x) => S.investitionen.some((y) => y.id === x.von), vonWahl = (x) => S.investitionen.filter((y) => y.monat || y.id === x.von);
function kontoMalen() {
  const { x, neu, frage } = K0, namen = new Map([...S.konten.filter((y) => y !== x).map((y) => y.bank), ...S.investitionen.flatMap((y) => y.toepfe.flatMap((t) => t.teile.map((a) => a.bank)))].map((n) => n.trim()).filter(Boolean).reverse().map((n) => [klein(n), n]));
  kontoFenster.innerHTML = `<div class="fkopf"><h2>${neu ? 'Neues Konto' : 'Konto ändern'}</h2><button type="button" class="x" data-tat="kontozu" aria-label="Schließen">×</button></div>
${feld('k-bank', 'Bank', x.bank, 'data-k="bank" maxlength="60" list="kbanken" placeholder="z. B. Deutsche Bank"')}<datalist id="kbanken">${[...namen.values()].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
<div class="zweier">${feld('k-art', 'Kontoart', x.art, 'data-k="art" maxlength="60" list="kartenl" placeholder="z. B. Girokonto"')}<datalist id="kartenl">${[...new Set([...S.konten.filter((y) => y !== x).map((y) => y.art.trim()).filter(Boolean), ...KONTOARTEN])].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>${euroFeld('k-stand', 'Kontostand', x.stand, 'data-k="stand"')}</div>
<div class="feld"><label for="k-fuer">Wem gehört es?</label><select id="k-fuer" data-k="fuer"><option value="">Mir${ichIst(ichPerson()) ? '' : ` (${esc(wen(ichPerson()))})`}</option>${jeder().filter((p) => p !== ichPerson()).map((p) => `<option value="${p.id}"${p.id === x.fuer ? ' selected' : ''}>${esc(wen(p))}</option>`).join('')}<option value="+"${x.fuer === '+' ? ' selected' : ''}>Neue Person …</option></select></div>${x.fuer === '+' ? feld('k-neu', 'Name der Person', K0.name || '', 'maxlength="60" placeholder="z. B. Opa"') : ''}
${feld('k-zweck', 'Wofür (freiwillig)', x.zweck, 'data-k="zweck" maxlength="120" placeholder="z. B. Alltag und Miete"')}
${vonWahl(x).length ? `<div class="kzusatz"><label class="khaken"><input type="checkbox" id="k-herkunft"${hatVon(x) ? ' checked' : ''}><span>Zeigen, woher das Geld kommt</span></label>${hatVon(x) ? `<select id="k-von" data-k="von" aria-label="Woher kommt das Geld?">${vonWahl(x).map((y) => `<option value="${y.id}"${y.id === x.von ? ' selected' : ''}>${esc(y.name.trim() || 'Investment')}</option>`).join('')}</select>` : ''}</div>` : ''}
<div class="reihe" style="margin:0">${knopf('kontozu', 'Fertig', 'voll')}${frage ? knopf('kontoweg', 'Wirklich löschen?', 'link weg') : knopf('kontofrage', 'Löschen')}</div>`;
}
function kontoAuf(x, neu, fokus) { K0 = { x, neu }; kontoMalen(); kontoFenster.showModal(); $(fokus).focus(); }
kontoFenster.addEventListener('close', () => {
  const { x, name = '' } = K0; K0 = null;
  if (x.fuer === '+') { const n = name.trim(); let p = jeder().find((q) => n && klein(q.name.trim()) === klein(n)); if (!p && n && S.konten.includes(x)) S.leute.push(p = { id: neuId(), name: n }); x.fuer = p && p !== ichPerson() ? p.id : ''; }
  if (!x.bank.trim() && !x.stand && !x.zweck.trim()) S.konten = S.konten.filter((y) => y !== x);
  sichern(); malen(); $(`[data-tat="konto"][data-id="${x.id}"]`)?.focus({ preventScroll: true });
});
kontoFenster.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'k-stand') { e.preventDefault(); kontoFenster.close(); } });
kontoFenster.addEventListener('click', (e) => { if (e.target === kontoFenster) kontoFenster.close(); });

/* ---------- Ein Plus für alles ---------- */
const eintragFenster = document.createElement('dialog'); eintragFenster.id = 'eintragfenster'; eintragFenster.setAttribute('aria-label', 'Eintragen'); document.body.append(eintragFenster);
function eintragenAuf() {
  const l = [['konto', 'Konto', 'konten'], ['investitionen', 'Investment', 'investitionen'], ['immobilien', 'Immobilie', 'immobilien'], ['autos', 'Auto', 'autos'], ['reisen', 'Reise', 'reisen'], ['ausgaben', 'Ausgabe', 'ausgaben']];
  eintragFenster.innerHTML = `<div class="fkopf"><h2>Was möchtest du eintragen?</h2><button type="button" class="x" data-tat="eintragenzu" aria-label="Schließen">×</button></div><div class="wahl">${l.map(([k, n, b]) => `<button type="button" class="b-${b}" data-tat="eintrag" data-k="${k}">${icon(SEITEN.find((y) => y[0] === b)[2])}${n}</button>`).join('')}</div>`;
  eintragFenster.showModal();
}
eintragFenster.addEventListener('click', (e) => { if (e.target === eintragFenster) eintragFenster.close(); });

/* ---------- Shopping: Unterseite der Alltagsausgaben. Ein Einkauf geht entweder vom Budget oder von einem Konto ab, nie von beiden. ---------- */
const vomBudget = (x) => Math.max(0, x.summe - x.ab);
const shopReiter = () => `<div class="schalter sub" role="navigation" aria-label="Alltagsausgaben">${[['', 'Ausgaben'], ['/shopping', 'Shopping']].map(([k, t]) => `<a href="#ausgaben${k}"${(V.inv === 'shopping') === !!k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</div>`;
const kontoName = (x) => `${kontoArt(x)} ${esc(bankName(x.bank))}${x.fuer ? ` (${esc(wen(jeder().find((p) => p.id === x.fuer)))})` : ''}`;
const kaufTag = (t) => { const d = datum(t); return `${d.getDate()}. ${MONATE[d.getMonth()]}${d.getFullYear() === new Date().getFullYear() ? '' : ' ' + d.getFullYear()}`; };
function shopSeite() {
  const farben = new Map(), b = teile(), zeile = (t, n) => `<div class="srest"><span>${t}</span><b class="zahl">${eur(n)}</b></div>`;
  const rest = S.konten.filter((k) => S.shopping.some((x) => x.konto === k.id)).map((k) => zeile(`Noch auf ${kontoName(k)}`, k.stand)).join('') + (S.budget && S.shopping.some(vomBudget) ? zeile(b.frei < 0 ? 'Zu viel verplant im Traumbudget' : 'Noch frei im Traumbudget', Math.abs(b.frei)) : '');
  S.shopping.forEach((x) => { const k = klein(x.wo.trim()); if (!farben.has(k)) { const [f, h] = BANKFARBEN[farben.size % BANKFARBEN.length]; farben.set(k, `--b:${f};--h:${h}`); } });
  const l = S.shopping.map((x, i) => [x, i]).sort(([a, i], [c, j]) => c.wann.localeCompare(a.wann) || j - i).map(([x]) => x), n = l.length;
  return kopf('Alltagsausgaben', '', knopf('kaufneu', 'Einkauf eintragen', 'voll')) + shopReiter() + (n ? `<section class="income"><div><h2>Für Shopping ausgegeben</h2><strong class="zahl">${eur(summe(l.map((x) => x.summe)))}</strong></div><div>${rest}</div></section>
<section class="shop">${l.map((x) => { const k = finde('konten:' + x.konto), name = x.wo.trim() || 'Ohne Laden'; return `<button type="button" class="kzeile" data-tat="kauf" data-id="${x.id}">${bankZeichen({ name, stil: farben.get(klein(x.wo.trim())) })}<span><b>${esc(name)}</b><small>${[kaufTag(x.wann), esc(x.was.trim()), k && 'vom ' + kontoName(k)].filter(Boolean).join(', ')}</small></span><b class="zahl">${eur(x.summe)}</b></button>`; }).join('')}</section>`
    : '<section class="leer"><p>Trag ein, wo du eingekauft hast und wie viel es war. Der Betrag geht vom Traumbudget oder von dem Konto ab, das du auswählst.</p></section>');
}
const kaufFenster = document.createElement('dialog'); kaufFenster.id = 'kauffenster'; kaufFenster.setAttribute('aria-label', 'Einkauf'); document.body.append(kaufFenster);
let E0 = null; /* alt: der gespeicherte Einkauf, x: was gerade im Fenster steht */
function kaufAuf(alt) {
  const x = alt ? { ...alt } : { id: neuId(), wo: '', summe: 0, wann: iso(new Date()), was: '', konto: '', ab: 0 }; E0 = { alt, x };
  const l = [...meine(), ...S.konten.filter((y) => y.fuer)], laeden = new Map(S.shopping.map((y) => y.wo.trim()).filter(Boolean).map((n) => [klein(n), n]));
  kaufFenster.innerHTML = `<div class="fkopf"><h2>${alt ? 'Einkauf ändern' : 'Neuer Einkauf'}</h2><button type="button" class="x" data-tat="kaufzu" aria-label="Schließen">×</button></div>
${feld('e-wo', 'Wo', x.wo, 'data-e="wo" maxlength="60" list="laeden" placeholder="z. B. Zara"')}<datalist id="laeden">${[...laeden.values()].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
<div class="zweier">${euroFeld('e-summe', 'Wie viel', x.summe, 'data-e="summe"')}${feld('e-wann', 'Wann', x.wann, 'type="date" data-e="wann"')}</div>
${feld('e-was', 'Was (freiwillig)', x.was, 'data-e="was" maxlength="120" placeholder="z. B. Mantel"')}
${l.length ? `<div class="feld"><label for="e-konto">Wovon bezahlt?</label><select id="e-konto" data-e="konto"><option value="">Nur vom Traumbudget</option>${x.konto === '-' ? '<option value="-" selected>Gelöschtes Konto</option>' : ''}${l.map((y) => `<option value="${y.id}"${y.id === x.konto ? ' selected' : ''}>${kontoName(y)}</option>`).join('')}</select><p class="mut klein" id="e-rest" aria-live="polite"></p></div>` : ''}
<div class="reihe" style="margin:0">${knopf('kaufzu', 'Fertig', 'voll')}<span id="e-weg">${alt ? knopf('kauffrage', 'Löschen') : ''}</span></div>`;
  kaufRest(); kaufFenster.showModal(); $('#e-wo').focus();
}
/* Zeigt beim Eintragen, was danach noch übrig ist: auf dem gewählten Konto oder im Traumbudget. */
function kaufRest() {
  const e = $('#e-rest'), { alt, x } = E0, k = finde('konten:' + x.konto); if (!e) return;
  const da = k ? k.stand + (alt?.konto === k.id ? alt.ab : 0) - x.summe : teile().frei + (alt ? vomBudget(alt) : 0) - x.summe;
  e.textContent = k ? (da < 0 ? `Dort fehlen ${eur(-da)}, der Rest geht vom Traumbudget ab.` : `Danach sind noch ${eur(da)} auf dem Konto. Dein Traumbudget bleibt gleich.`) : x.konto || !S.budget ? '' : da < 0 ? `Damit sind ${eur(-da)} zu viel verplant.` : `Danach sind noch ${eur(da)} im Traumbudget frei.`;
}
/* Bucht einen Einkauf auf dem Konto zurück oder ab. Ein Konto geht nie unter 0, ab merkt sich den wirklich abgezogenen Betrag. */
const gutschreiben = (x) => { const k = finde('konten:' + x.konto); if (k) k.stand += x.ab; }, abbuchen = (x) => { const k = finde('konten:' + x.konto); x.ab = k ? Math.min(k.stand, x.summe) : x.konto === '-' ? x.summe : 0; if (k) k.stand -= x.ab; };
kaufFenster.addEventListener('close', () => {
  if (!E0) return; const { alt, x } = E0; E0 = null;
  if (alt || x.wo.trim() || x.summe || x.was.trim()) {
    if (!alt || alt.konto !== x.konto || alt.summe !== x.summe) { if (alt) gutschreiben(alt); abbuchen(x); if (x.konto && x.ab < x.summe) melde(`Auf dem Konto war nicht genug, ${eur(vomBudget(x))} gehen vom Traumbudget ab.`, 6000); }
    if (alt) Object.assign(alt, x); else S.shopping.push(x);
    sichern();
  }
  malen(); $(`[data-tat="kauf"][data-id="${x.id}"]`)?.focus({ preventScroll: true });
});
kaufFenster.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('#e-wo,#e-summe,#e-was')) { e.preventDefault(); kaufFenster.close(); } });
kaufFenster.addEventListener('click', (e) => { if (e.target === kaufFenster) kaufFenster.close(); });

/* ---------- Schulden: ganze Schuld und wie viel davon abbezahlt ist ---------- */
const getilgt = (x) => Math.min(x.bezahlt, x.summe), anteil = (a, b) => b ? Math.floor(a / b * 100) : 0;
function schuldSumme() {
  const ganz = summe(S.schulden.map((x) => x.summe)), weg = summe(S.schulden.map(getilgt)), p = anteil(weg, ganz);
  return `<section class="income"><div><h2>Noch offen</h2><strong class="zahl">${eur(ganz - weg)}</strong><p class="mut">von ${eur(ganz)} Schulden</p></div><div><div class="reihe" style="margin:0"><span>${ganz && weg === ganz ? 'Schuldenfrei' : 'Abbezahlt'}</span><b class="zahl">${eur(weg)}</b></div>${balken(p)}</div></section>`;
}
const balken = (p) => `<div class="balken" role="img" aria-label="${p} Prozent abbezahlt"><i style="width:${p}%"></i></div>`;
const schuldStand = (x) => `${balken(anteil(getilgt(x), x.summe))}<p class="stand"><span>${x.summe && getilgt(x) === x.summe ? 'Komplett abbezahlt' : `Noch ${eur(x.summe - getilgt(x))} offen`}</span>${x.summe && getilgt(x) < x.summe ? knopf('allesweg', 'Alles abbezahlt', 'link', `data-id="${x.id}"`) : ''}</p>`;

/* ---------- Ein Dashboard je Person ---------- */
const alleLeute = () => [...S.personen.filter((p) => !S.ohne.includes(p.id)).map((p) => [p, summe(einnahmen(p).map((e) => e[1]))]).sort((a, b) => b[1] - a[1]).map(([p]) => p), ...S.leute.filter((p) => !S.ohne.includes(p.id))];
/* Was jemandem gehört. Noch nichts ausgewählt: Autos nach dem Namen auf der Autoseite. */
function besitz(p, k) {
  if (k === 'konten') return kontenVon(p);
  const l = S.profil[p.id]?.[k]; if (l) return S[k].filter((x) => l.includes(x.id));
  if (k === 'autos') return S.autos.filter((x) => p.name.trim() && klein(S.autoleute.find((q) => q.id === x.fuer)?.name.trim() || '') === klein(p.name.trim()));
  return [];
}
const werZeile = (an) => `<div class="pwer" role="navigation" aria-label="Dashboards"><a href="#uebersicht" class="alle"${an ? '' : ' aria-current="page"'}>Investments</a>${alleLeute().map((p) => `<a href="#person/${p.id}"${p.id === an ? ' aria-current="page"' : ''}>${gesicht(p.name)}${esc(wen(p))}</a>`).join('')}${knopf('leuteneu', '+ Person', 'neu')}</div>`;
const plab = (k, t, r = '') => `<div class="plab b-${k}">${icon(SEITEN.find((y) => y[0] === k)[2])}<h2>${t}</h2>${r}</div>`;
const pbild = (x, k) => { const u = bildUrl(x.bild); return u ? `<img class="pfoto" src="${esc(u)}" alt="${esc(x.name)}">` : `<span class="pfoto pleer b-${k}">${icon(SEITEN.find((y) => y[0] === k)[2])}</span>`; };
const pklein = (x, k) => { const u = [x.ort, x.stadt].filter(Boolean).join(', ') || x.status; return `<div class="pauto">${pbild(x, k)}<span><b>${esc(x.name || 'Ohne Namen')}</b>${u ? `<small>${esc(u)}</small>` : ''}</span>${x.preis ? `<span class="zahl">${eur(x.preis)}</span>` : ''}</div>`; };
/* Ab zwei Häusern oder Autos: gleich große Kacheln. */
const pkacheln = (l, k) => `<div class="pkach">${l.map((x) => { const u = [x.ort, x.stadt].filter(Boolean).join(', ') || x.status; return `<div>${pbild(x, k)}<b>${esc(x.name || 'Ohne Namen')}</b>${u ? `<small>${esc(u)}</small>` : ''}${x.preis ? `<span class="zahl">${eur(x.preis)}</span>` : ''}</div>`; }).join('')}</div>`;
function pBanken(l) {
  return banken(l).flatMap((b) => b.l.map((x) => `<div class="pbank">${bankZeichen(b)}<span><b>${esc(b.name)}</b><small>${kontoArt(x)}</small></span>${x.stand ? `<b class="zahl">${eur(x.stand)}</b>` : ''}</div>`)).join('');
}
function pFinanzen(p) {
  const l = siehtMan(p), v = summe(l.map((x) => x.summe)); if (!v) return '';
  const g = summe(l.flatMap((x) => x.toepfe.map(gewinn))), w = l.map((x) => x.toepfe.some((t) => topfSumme(t) && erwartet(t)) ? verlauf(x, 20) : Array(21).fill(x.summe)), y = w[0].map((_, i) => summe(w.map((a) => a[i]))), hoch = y[20] > y[0];
  const H = 58, d = y.map((n, i) => `${i ? 'L' : 'M'}${(i / 20 * 298 + 1).toFixed(1)} ${(H - 5 - (n - y[0]) / (y[20] - y[0] || 1) * (H - 10)).toFixed(1)}`).join('');
  return `<section class="pinv">${plab('investitionen', 'Investiert', '<a class="link" href="#investitionen">Ansehen</a>')}<strong class="pgeld zahl">${eur(v)}</strong>${g ? `<p class="mut klein">wächst im Jahr um etwa <b class="zahl gruen">${rund(g).slice(2)}</b></p>` : ''}${hoch ? `<div class="ku"><small>In 20 Jahren etwa ${rund(y[20]).slice(2)}</small><svg viewBox="0 0 300 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L299 ${H}L1 ${H}Z"/><path class="l" d="${d}"/></svg></div>` : ''}</section>`;
}
let Z0 = null; /* { p, k } beim Zuordnen, { p, neu, frage } beim Namen */
const leuteFenster = document.createElement('dialog'); leuteFenster.id = 'leutefenster'; leuteFenster.setAttribute('aria-label', 'Person'); document.body.append(leuteFenster);
function leuteMalen() {
  const { p, k, neu, weg } = Z0, zu = (t) => `<div class="fkopf"><h2>${t}</h2><button type="button" class="x" data-tat="leutezu" aria-label="Schließen">×</button></div>`;
  if (k) {
    const hat = besitz(p, k), [wort, neues, ek] = { immobilien: ['Zuhause', 'Neue Immobilie eintragen', 'immobilien'], autos: ['Autos', 'Neues Auto eintragen', 'autos'], konten: ['Konten', 'Neues Konto eintragen', 'konto'] }[k];
    leuteFenster.innerHTML = zu(`${wort} von ${ichIst(p) ? 'mir' : esc(wen(p))}`) + (S[k].length ? `<div class="zuwahl">${S[k].map((x) => `<label><input type="checkbox" data-zu="${x.id}"${hat.includes(x) ? ' checked' : ''}>${k === 'konten' ? bankZeichen(banken().find((b) => b.l.includes(x))) : pbild(x, k)}<span><b>${esc(k === 'konten' ? bankName(x.bank) : x.name || 'Ohne Namen')}</b><small>${k === 'konten' ? kontoArt(x) + (x.fuer && x.fuer !== p.id ? `, gehört ${esc(wen(jeder().find((q) => q.id === x.fuer)))}` : '') : esc([x.ort, x.stadt].filter(Boolean).join(', ') || x.status)}</small></span></label>`).join('')}</div>` : '<p class="mut">Hier ist noch nichts eingetragen.</p>') + `<div class="reihe" style="margin:0">${knopf('leutezu', 'Fertig', 'voll')}${knopf('leuteeintrag', neues, 'link', `data-k="${ek}"`)}</div>`;
    return;
  }
  if (weg) {
    leuteFenster.innerHTML = zu(`Dashboard von ${ichIst(p) ? 'mir' : esc(wen(p))} löschen?`) + `<p class="mut">Nur das Dashboard verschwindet. Häuser, Autos, Konten und Investitionen bleiben auf ihren Seiten.</p><div class="reihe" style="margin:0">${knopf('leuteweg', 'Ja, löschen', 'voll')}${knopf('leutezu', 'Abbrechen')}</div>`;
    return;
  }
  const da = alleLeute().map((q) => klein(q.name.trim())), vor = neu ? [...new Set([...jeder().filter((q) => S.ohne.includes(q.id)), ...S.autoleute].map((q) => q.name.trim()))].filter((n) => n && !da.includes(klein(n))) : [], inv = S.personen.includes(p);
  leuteFenster.innerHTML = zu(neu ? 'Neue Person' : 'Name ändern') + feld('l-name', 'Name', p.name, 'maxlength="60" placeholder="z. B. Mama"') + (vor.length ? `<div class="pvor"><span class="mut klein">Oder gleich auswählen:</span>${vor.map((n) => knopf('leutename', esc(n), 'umriss', `data-n="${esc(n)}"`)).join('')}</div>` : '') + (inv ? '<p class="mut klein">Der Name ändert sich auch bei den Investitionen.</p>' : '') +
    (neu ? '' : p === ichPerson() ? '<p class="mut klein">Das bist du. Konten ohne Person gehören dir.</p>' : '<label class="khaken"><input type="checkbox" id="l-ich"><span>Das bin ich</span></label>') +
    `<div class="reihe" style="margin:0">${knopf('leutefertig', neu ? 'Dashboard anlegen' : 'Fertig', 'voll')}</div>`;
}
function leuteAuf(z, fokus) { Z0 = z; leuteMalen(); leuteFenster.showModal(); $(fokus, leuteFenster)?.focus(); }
leuteFenster.addEventListener('close', () => { const k = Z0?.k; Z0 = null; if (k) { malen(); $(`[data-tat=zuordnen][data-k=${k}]`)?.focus({ preventScroll: true }); } });
leuteFenster.addEventListener('click', (e) => { if (e.target === leuteFenster) leuteFenster.close(); });
leuteFenster.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'l-name') { e.preventDefault(); T.leutefertig(); } });

/* ---------- Seiten ---------- */
const P = {
  person() {
    const p = alleLeute().find((q) => q.id === V.inv), h = besitz(p, 'immobilien'), a = besitz(p, 'autos'), ko = besitz(p, 'konten'), e = einnahmen(p), m = summe(e.map((x) => x[1])), wahl = (k, da) => knopf('zuordnen', da ? 'Ändern' : 'Auswählen', 'link', `data-k="${k}"`), b = pBanken(ko), fin = pFinanzen(p), nur = S.leute.includes(p);
    return `<header class="pich">${gesicht(p.name)}<h1 tabindex="-1">${esc(wen(p))}</h1><button type="button" class="x" data-tat="leutestift" aria-label="Name ändern" title="Name ändern">${icon(STIFT)}</button><button type="button" class="x" data-tat="leutefrage" aria-label="Dashboard löschen" title="Dashboard löschen">${icon(MUELL)}</button></header>${werZeile(p.id)}
<div class="pst"><section>${plab('immobilien', 'Zuhause', wahl('immobilien', h.length))}${h.length > 1 ? pkacheln(h, 'immobilien') : h.length ? `${pbild(h[0], 'immobilien')}<div class="punt"><span><b>${esc(h[0].name || 'Ohne Namen')}</b><small>${esc([h[0].ort, h[0].stadt].filter(Boolean).join(', '))}</small></span>${h[0].preis ? `<b class="zahl">${eur(h[0].preis)}</b>` : ''}</div>` : '<p class="mut pnix">Noch kein Zuhause ausgewählt.</p>'}</section>
<div><section>${plab('investitionen', 'Monatliches Einkommen')}<strong class="pgeld zahl${m ? ' gruen' : ''}">${eur(m)}</strong>${m ? `<p class="mut klein">${eur(m * 12)} im Jahr</p>${e.map(([x, n]) => `<div class="pzl"><span>aus ${esc(x.name.trim() || 'Investment').replace(/\//g, '/<wbr>')}${x.fuer !== p.id && !ganzAn(x) ? `<small>von ${esc(wen(person(x.fuer)))}</small>` : ''}</span><b class="zahl">${eur(n)}</b></div>`).join('')}` : `<p class="mut klein">Das Einkommen kommt aus den Investitionen.</p>${nur ? knopf('leuteinv', 'Dort eintragen', 'link') : knopf('zuperson', 'Dort eintragen', 'link', `data-id="${p.id}"`)}`}</section>
<section>${plab('konten', 'Banken', p === ichPerson() ? '<a class="link" href="#konten">Ändern</a>' : wahl('konten', ko.length))}${b || '<p class="mut pnix">Noch kein Konto ausgewählt.</p>'}</section></div></div>
<div class="${fin ? 'pst' : ''}"><section>${plab('autos', 'Autos', wahl('autos', a.length))}${a.length > 1 ? pkacheln(a, 'autos') : a.length ? pklein(a[0], 'autos') : '<p class="mut pnix">Noch kein Auto ausgewählt.</p>'}</section>${fin}</div>`;
  },
  uebersicht() {
    const b = teile(), leer = !b.basis && !S.reisen.length;
    if (leer) return kopf('My Finances', '') + `<section class="leer"><h2>Wie groß ist dein Traumbudget?</h2><form id="startform" class="knoepfe"><input id="startbudget" class="wert" inputmode="numeric" placeholder="10.000.000" aria-label="Traumbudget in Euro" style="width:220px"><button class="voll">Los geht es</button></form>${knopf('beispiele', 'Lieber erst Beispiele ansehen')}</section>` + kontenKacheln();
    const z = zukunft();
    return kopf('My Finances', '', knopf('eintragen', 'Eintragen', 'voll plus')) + werZeile('') +
      `<div class="finanzen${z ? '' : ' allein'}"><section>${reihe('Mein Budget', `<label class="budget"><span>Gesamt in Euro</span><input id="budget" class="wert" inputmode="numeric" value="${b.gesamt ? punkt(b.gesamt) : ''}" placeholder="0"></label>`)}<div class="zwei mitte"><div><div id="kreis">${kreis(b)}</div><p id="frei" role="status">${freiText(b)}</p></div><div id="legende">${legende(b)}</div></div></section>${z}</div>
<section class="fluesse">${reihe('Investments', '<span class="mut klein">jeden Monat</span>')}${familienFluss()}</section>
${kontenKacheln()}`;
  },
  konten() {
    const l = banken(meine());
    return kopf('Konten', '', knopf('kontoneu', 'Konto hinzufügen', 'voll')) + (l.length ? guthaben(l) + `<div class="kbanken">${l.map((b) => `<section><div class="kbk">${bankZeichen(b)}<h2>${esc(b.name)}</h2><b>${eur(b.summe)}</b></div>${b.l.map((x) => `<button type="button" class="kz" data-tat="konto" data-id="${x.id}"><span>${kontoArt(x)}${x.zweck.trim() ? `<small>${esc(x.zweck)}</small>` : ''}</span><b>${eur(x.stand)}</b></button>${woher(x, true)}`).join('')}${b.l[0].bank.trim() ? knopf('kontoneu', `+ Konto bei ${esc(b.name)}`, 'kneu', `data-bank="${esc(b.name)}"`) : ''}</section>`).join('')}</div>`
      : '<section class="leer"><p>Trag dein erstes Konto ein, zum Beispiel dein Girokonto, mit Bank und Kontostand. Investitionen bleiben davon getrennt.</p></section>') + kontenAndere();
  },
  immobilien: () => ding('immobilien', 'Immobilien', 'Immobilie eintragen', (n) => n === 1 ? '1 Adresse' : `${n} Adressen`, 'Trag dein erstes Traumhaus ein, mit Bild, Stadt und Preis.'),
  autos: () => ding('autos', 'Autos', 'Auto eintragen', (n) => n === 1 ? '1 Auto' : `${n} Autos`, 'Trag dein erstes Traumauto ein, mit Bild und Preis.'),
  investitionen() {
    const offen = V.inv && invOffen(); if (offen) return invSeite(offen);
    const l = S.personen, da = l.some((p) => p.id === V.person) ? V.person : l[0].id;
    return kopf('Investitionen', '', knopf('person', 'Person hinzufügen', 'voll')) +
      (l.length > 1 ? `<div class="ptabs">${l.map((p) => `<button type="button" data-tat="personauf" data-id="${p.id}" aria-pressed="${p.id === da}">${esc(wen(p))}</button>`).join('')}</div>` : '') +
      `<div class="spalten">${l.map((p) => { const n = invVon(p).length, key = 'personen:' + p.id; return `<div role="group" class="spalte${p.id === da ? ' da' : ''}" aria-label="${esc(wen(p))}">
<div class="pkopf inv"><div class="ikopf"><span id="kreis-${p.id}">${gesicht(p.name)}</span><input class="titel" data-inv="${p.id}" data-art="personen" data-f="name" value="${esc(p.name)}" placeholder="Für wen?" aria-label="Name der Person" maxlength="60">${V.frage === key ? knopf('loeschen', n ? `Mit ${n} ${n === 1 ? 'Kachel' : 'Kacheln'} löschen?` : 'Löschen?', 'link weg', `data-key="${key}"`) : l.length > 1 ? `<button type="button" class="x" data-tat="fragen" data-key="${key}" aria-label="${esc(wen(p))} löschen" title="Löschen">${icon(MUELL)}</button>` : ''}</div>
<div class="pstand" id="stand-${p.id}">${invStand(p)}</div></div>
<div class="inv">${siehtMan(p).map((x) => V.invAuf !== x.id ? invKachel(x) : `<article class="offen">
${kachelKopf('investitionen', x, 'Überschrift')}
${teilen(x)}
<div class="betrag"><label for="summe-${x.id}">Investiert</label><div class="euro"><input id="summe-${x.id}" class="wert" data-inv="${x.id}" data-art="investitionen" data-f="summe" value="${x.summe ? punkt(x.summe) : ''}" placeholder="0" inputmode="numeric"><span>€</span></div></div>
<div class="izeile"><label for="monat-${x.id}">${x.toepfe.length ? 'Entnahme im Monat' : 'Im Monat'}</label><div class="euro plus"><span>+</span><input id="monat-${x.id}" class="wert" data-inv="${x.id}" data-art="investitionen" data-f="monat" value="${x.monat ? punkt(x.monat) : ''}" placeholder="0" inputmode="numeric"><span>€</span></div></div>
${ganzAn(x) ? `<div class="izeile"><label for="teil-${x.id}-${p.id}">Davon an ${esc(wen(p))}</label><div class="euro plus"><input id="teil-${x.id}-${p.id}" class="wert" data-anteil="${x.id}" data-mit="${p.id}" value="${punkt(x.geteilt[0].monat)}" placeholder="0" inputmode="numeric"><span>€</span></div></div>` : ''}<div id="teil-${x.id}">${aufteilung(x)}</div>
${l.length > 1 && !x.geteilt.length ? `<div class="izeile"><label for="fuer-${x.id}">Für</label><select id="fuer-${x.id}" data-inv="${x.id}" data-art="investitionen" data-f="fuer">${l.map((q) => `<option value="${q.id}"${q === p ? ' selected' : ''}>${esc(wen(q))}</option>`).join('')}</select></div>` : ''}<a class="izeile innenlink" href="#investitionen/${x.id}">${x.toepfe.length ? `${x.toepfe.length} ${x.toepfe.length === 1 ? 'Topf' : 'Töpfe'} ansehen` : 'In Töpfe aufteilen'}<span aria-hidden="true">›</span></a>${knopf('invfertig', 'Fertig', 'voll')}</article>`).join('')}
${anteilVon(p).filter((x) => ganzAn(x) !== p.id).map((x) => `<article class="anteil"><div id="her-${x.id}-${p.id}" class="her">${herkunft(x)}</div>
<div class="izeile"><label for="teil-${x.id}-${p.id}">Im Monat</label><div class="euro plus"><span>+</span><input id="teil-${x.id}-${p.id}" class="wert" data-anteil="${x.id}" data-mit="${p.id}" value="${punkt(x.geteilt.find((g) => g.mit === p.id).monat || '')}" placeholder="0" inputmode="numeric"><span>€</span></div></div></article>`).join('')}
<button type="button" class="invneu" data-tat="kachel" data-art="investitionen" data-fuer="${p.id}">+ Investment</button></div></div>`; }).join('')}</div>`;
  },
  schulden() {
    const l = S.schulden;
    return kopf('Schulden', 'Was du abbezahlst, geht von deinem Traumbudget ab.', knopf('kachel', 'Schuld eintragen', 'voll', 'data-art="schulden"')) +
      (l.length ? `<div id="invsumme">${schuldSumme()}</div><div class="inv">${l.map((x) => `<article>${kachelKopf('schulden', x, 'Haus, Auto …')}
<div class="betrag"><label for="summe-${x.id}">Ganze Schuld</label><div class="euro"><input id="summe-${x.id}" class="wert" data-inv="${x.id}" data-art="schulden" data-f="summe" value="${x.summe ? punkt(x.summe) : ''}" placeholder="0" inputmode="numeric"><span>€</span></div></div>
<div class="izeile"><label for="bezahlt-${x.id}">Abbezahlt</label><div class="euro plus"><input id="bezahlt-${x.id}" class="wert" data-inv="${x.id}" data-art="schulden" data-f="bezahlt" value="${x.bezahlt ? punkt(x.bezahlt) : ''}" placeholder="0" inputmode="numeric"><span>€</span></div></div>
<div id="stand-${x.id}">${schuldStand(x)}</div></article>`).join('')}</div>`
        : '<section class="leer"><p>Trag ein, was ihr gerade abbezahlt, zum Beispiel Haus und Auto: die ganze Schuld und wie viel davon schon weg ist.</p></section>');
  },
  ausgaben() {
    if (V.inv === 'shopping') return shopSeite();
    const l = S.ausgaben;
    return kopf('Alltagsausgaben', 'Was du bezahlst oder verschenkst, geht von deinem Traumbudget ab.', knopf('kachel', 'Neu eintragen', 'voll', 'data-art="ausgaben"')) + shopReiter() +
      (l.length ? `<div id="invsumme">${ausgabenSumme()}</div><div class="inv">${l.map((x) => `<article>${kachelKopf('ausgaben', x, 'Führerschein, Gold …')}
<div class="betrag"><label for="summe-${x.id}">Betrag</label><div class="euro"><input id="summe-${x.id}" class="wert" data-inv="${x.id}" data-art="ausgaben" data-f="summe" value="${x.summe ? punkt(x.summe) : ''}" placeholder="0" inputmode="numeric"><span>€</span></div></div>
${anFeld('ausgaben', x, 'Für')}</article>`).join('')}</div>${leuteListe()}`
        : '<section class="leer"><p>Trag ein, was du bezahlst oder verschenkst, zum Beispiel einen Führerschein oder Gold für die Familie.</p></section>');
  },
  karte() {
    const l = orte(), sel = l.find((o) => o.key === V.pin) || l.find(hatOrt), ohne = l.filter((o) => !hatOrt(o)), s = V.setzen && l.find((o) => o.key === V.setzen);
    const u = sel && bildUrl(sel.bild);
    return kopf('Karte', s ? `Klicke jetzt auf die Karte, wo der Pin für „${esc(s.name)}“ hin soll.` : 'Klicke auf einen Pin, dann siehst du unten, was dort steht. Ziehen verschiebt die Karte.', `<div class="knoepfe">${s ? knopf('nichtsetzen', 'Abbrechen') : knopf('sicht', 'Meine Orte', 'link', 'data-s="alle"') + knopf('sicht', 'Ganze Welt', 'link', 'data-s="welt"')}</div>`) +
      `<div>${kartenBox(true)}<div class="knoepfe klein mut" style="margin-top:12px"><span class="punkt">Immobilie</span><span>Reiseziele haben die Farbe ihrer Reise.</span><span>Städte: <a href="https://www.geonames.org" style="color:inherit">GeoNames</a> (CC BY 4.0)</span></div></div>` +
      (sel ? `<section class="ort" aria-live="polite">${u ? `<img src="${esc(u)}" alt="${esc(sel.name)}">` : ''}<div><h2>${esc(sel.name)}</h2><p class="mut">${esc(sel.sub)}</p><p style="font-weight:600">${esc(sel.fuss)}</p><div class="knoepfe">${sel.haus ? knopf('aendern', 'Ändern', 'link', `data-art="immobilien" data-id="${sel.id}"`) : knopf('reise', 'Tagebuch öffnen', 'link', `data-id="${sel.id}"`)}${knopf('setzen', 'Pin verschieben', 'link', `data-key="${sel.key}"`)}</div></div></section>` : '') +
      (ohne.length ? `<section><h2>Noch ohne Pin</h2>${ohne.map((o) => `<div class="reihe" style="margin:0;border-bottom:1px solid var(--linie)"><span>${esc(o.name)}</span>${knopf('setzen', 'Pin setzen', 'link', `data-key="${o.key}"`)}</div>`).join('')}</section>` : '') +
      (!l.length ? '<section class="leer"><p>Sobald du eine Immobilie oder Reise mit Stadt einträgst, erscheint hier ihr Pin.</p></section>' : '');
  },
  reisen() {
    const r = reise();
    if (V.jahr == null) { const d = r ? datum(r.von) : new Date(); V.jahr = d.getFullYear(); V.monat ??= d.getMonth(); }
    const J = V.jahr, monatlich = V.ansicht === 'monat', n = (k) => monatlich ? new Date(J, V.monat + k, 1) : new Date(J + k, V.monat, 1);
    const pfeil = (k, z, t) => `<button type="button" class="rund" data-tat="blaettern" data-j="${n(k).getFullYear()}" data-m="${n(k).getMonth()}" aria-label="${t}">${z}</button>`;
    return kopf('Reisen', S.reisen.length ? 'Wähle eine Reise aus. Unter dem Kalender steht ihr Tagebuch.' : 'Dein Kalender und dein Reisetagebuch.', knopf('neu', 'Reise eintragen', 'voll', 'data-art="reisen"')) + reiseForm() +
      (S.reisen.length ? reiseListe(sortiert()) : V.form ? '' : '<section class="leer"><p>Trag deine erste Traumreise ein. Danach bekommt jeder Reisetag eine eigene Seite im Tagebuch.</p></section>') +
      `<section class="kalender"><div class="reihe"><h2>${monatlich ? MONATE[V.monat] + ' ' : ''}${J}</h2><div class="knoepfe" style="gap:8px 16px"><div class="schalter">${[['monat', 'Monat'], ['jahr', 'Jahr']].map(([k, t]) => `<button type="button" data-tat="ansicht" data-k="${k}" aria-pressed="${V.ansicht === k}">${t}</button>`).join('')}</div><div style="display:flex;gap:6px">${pfeil(-1, '‹', 'Zurück')}${pfeil(1, '›', 'Weiter')}</div></div></div>${monatlich ? monatHtml(J, V.monat) : jahrHtml(J)}</section>` +
      (r ? `<section id="tagebuch" style="--c:${r.farbe}"><div class="reihe" style="margin:0"><h2>Reisetagebuch ${esc(r.stadt)}</h2><div class="knoepfe">${knopf('aendern', 'Reise ändern', 'link', `data-art="reisen" data-id="${r.id}"`)}${loesch('reisen:' + r.id, 'Reise löschen')}</div></div><p class="mut" style="margin-bottom:12px"><span id="reisekosten">${reiseKosten(r) ? eur(reiseKosten(r)) + ' insgesamt, ' : ''}</span>${[r.land, zeitraum(r), r.mit && 'mit ' + r.mit].filter(Boolean).map(esc).join(', ')}</p>${Array.from({ length: dauer(r) }, (_, i) => tagHtml(r, i)).join('')}</section>` : '');
  }
};
const reiseAm = (t) => S.reisen.filter((x) => x.von <= t && x.bis >= t);
function jahrHtml(J) {
  const H = iso(new Date()), akt = reise()?.id;
  return `<div class="jahr">${MONATE.map((name, m) => {
    let z = '<span></span>'.repeat((new Date(J, m, 1).getDay() + 6) % 7); const da = new Set();
    for (let d = 1; d <= new Date(J, m + 1, 0).getDate(); d++) { const t = iso(new Date(J, m, d)), l = reiseAm(t), x = l.find((y) => y.id === akt) || l[0]; if (x) da.add(x.stadt); z += `<span class="${x ? 'r' : ''} ${t === H ? 'heute' : ''}" ${x ? `style="--c:${x.farbe}"` : ''}>${d}</span>`; }
    return `<button type="button" data-tat="monatauf" data-m="${m}" aria-label="${name} ${J} öffnen${da.size ? ', Reisen: ' + esc([...da].join(', ')) : ''}"><b>${name}</b><span class="tage">${z}</span></button>`;
  }).join('')}</div>`;
}
function monatHtml(J, M) {
  const H = iso(new Date()), start = plus(new Date(J, M, 1), -((new Date(J, M, 1).getDay() + 6) % 7)), wochen = Math.ceil(((new Date(J, M, 1).getDay() + 6) % 7 + new Date(J, M + 1, 0).getDate()) / 7);
  let html = `<div class="monat"><div class="wtage">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t) => `<span>${t}</span>`).join('')}</div>`;
  for (let w = 0; w < wochen; w++) {
    const a = plus(start, w * 7), von = iso(a), bis = iso(plus(a, 6)), spuren = [];
    const zahlen = Array.from({ length: 7 }, (_, i) => { const d = plus(a, i); return `<span class="${d.getMonth() !== M ? 'fremd' : ''} ${iso(d) === H ? 'heute' : ''}" style="grid-column:${i + 1}"><i>${d.getDate()}</i></span>`; }).join('');
    const balken = sortiert().filter((x) => x.von <= bis && x.bis >= von).map((x) => {
      const s = Math.max(0, tageZw(a, datum(x.von))), e = Math.min(6, tageZw(a, datum(x.bis))); let z = spuren.findIndex((l) => l < s); if (z < 0) z = spuren.length; spuren[z] = e;
      return `<button type="button" data-tat="kalender" data-id="${x.id}" data-n="${tageZw(datum(x.von), plus(a, s))}" class="${x.von < von ? 'weiterl' : ''} ${x.bis > bis ? 'weiterr' : ''}" style="--c:${x.farbe};grid-column:${s + 1}/${e + 2};grid-row:${z + 2}" title="${esc(x.stadt)}, ${zeitraum(x)}">${esc(x.stadt)}</button>`;
    }).join('');
    html += `<div class="woche">${zahlen}${balken}</div>`;
  }
  return html + '</div>';
}
function tagHtml(r, i) {
  const t = r.tage[i], d = plus(datum(r.von), i), k = tagKosten(r, i);
  return `<div class="tag" id="tag-${i}"><div class="tagkopf"><h3>Tag ${i + 1}</h3>${k ? `<span class="tagkosten">${eur(k)}</span>` : ''}<p class="mut klein">${WTAG[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]}</p></div><div>
<input class="tagtitel" data-tagtitel="${i}" value="${esc(t?.titel || '')}" placeholder="Überschrift für den Tag" aria-label="Überschrift für Tag ${i + 1}" maxlength="80">
${(t?.punkte || []).map((p) => { const b = p.dateien.find((x) => x.typ === 'bild' && urls[x.id]); return `<button type="button" class="punktzeile" data-tat="punkt" data-n="${i}" data-id="${p.id}"><span class="ptext">${esc(p.text || 'Ohne Titel')}${p.notiz ? `<small>${esc(p.notiz.split('\n')[0])}</small>` : ''}</span>${b ? `<img src="${esc(urls[b.id])}" alt="">` : ''}${p.dateien.length ? `<span class="anz">${icon(KLAMMER)}${p.dateien.length}</span>` : ''}${p.kosten ? `<span class="zahl">${eur(p.kosten)}</span>` : ''}<span class="pfeil" aria-hidden="true">›</span></button>`; }).join('')}
<form class="neupunkt" data-n="${i}"><input placeholder="Eintrag hinzufügen" aria-label="Neuer Eintrag für Tag ${i + 1}" maxlength="200"><button class="link">Hinzufügen</button></form></div></div>`;
}
const KLAMMER = 'M20 11.500 12 19.500a5 5 0 0 1-7-7l8.500-8.500a3.300 3.300 0 0 1 4.700 4.700L9.700 17a1.700 1.700 0 0 1-2.400-2.400l7.700-7.600';

/* ---------- Ein Eintrag im Tagebuch: Menükarte, Notiz, Preis ---------- */
let P0 = null; /* { r, n, p } solange das Fenster offen ist */
const fenster = document.createElement('dialog'); fenster.id = 'fenster'; fenster.setAttribute('aria-label', 'Eintrag'); document.body.append(fenster);
function punktAuf(n, id) {
  const r = reise(), p = r?.tage[n]?.punkte.find((x) => x.id === id); if (!p) return;
  const d = plus(datum(r.von), n); P0 = { r, n, p, frage: false };
  fenster.innerHTML = `<div class="fkopf"><p class="mut klein">${esc(r.stadt)}, Tag ${n + 1}, ${d.getDate()}. ${MONATE[d.getMonth()]}</p><button type="button" class="x" data-tat="punktzu" aria-label="Schließen">×</button></div>
<input id="p-text" class="ptitel" value="${esc(p.text)}" aria-label="Was machst du?" placeholder="Essen bei …" maxlength="200">
<div class="feld"><label for="p-kosten">Was kostet es?</label><div class="euro"><input id="p-kosten" class="wert" inputmode="numeric" value="${p.kosten ? punkt(p.kosten) : ''}" placeholder="0"><span>€</span></div></div>
<div class="feld"><label for="p-notiz">Notizen</label><textarea id="p-notiz" placeholder="Was ich bestelle, Adresse, Uhrzeit …" maxlength="5000">${esc(p.notiz)}</textarea></div>
<div class="feld"><span>Menükarte und Fotos</span><div id="p-dateien" class="dateien"></div></div>
<p class="fehler" role="alert" id="p-fehler"></p><div class="unten"><span id="p-weg"></span><button type="button" class="voll" data-tat="punktzu">Fertig</button></div>`;
  punktDateien(); fenster.showModal();
}
function punktDateien() {
  $('#p-dateien').innerHTML = P0.p.dateien.map((d) => { const u = urls[d.id]; return `<div class="datei">${u ? `<a href="${esc(u)}" target="_blank" rel="noopener" title="${esc(d.name)} öffnen">${d.typ === 'bild' ? `<img src="${esc(u)}" alt="${esc(d.name)}">` : `<span>PDF</span><small>${esc(d.name)}</small>`}</a>` : '<span class="mut">Fehlt</span>'}<button type="button" class="x" data-tat="dateiweg" data-id="${d.id}" aria-label="${esc(d.name)} entfernen">×</button></div>`; }).join('') +
    `<label class="datei dazu">${icon('M12 5v14M5 12h14')}<small>Foto oder PDF</small><input id="p-datei" type="file" accept="image/*,application/pdf" multiple></label>`;
  $('#p-weg').innerHTML = P0.frage ? knopf('punktweg', 'Wirklich löschen?', 'link weg') : knopf('punktfrage', 'Löschen');
}
async function dateienDazu(liste) {
  const { p } = P0;
  for (const f of liste) {
    const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    try {
      if (pdf && f.size > 25e6) throw new Error('Die PDF ist zu groß. Höchstens 25 MB gehen.');
      const b = pdf ? new Blob([await f.arrayBuffer()], { type: 'application/pdf' }) : await verkleinern(f).catch(() => { throw new Error('Dieses Bild kann der Browser nicht öffnen. Nimm am besten JPG oder PNG.'); }), k = 'b' + neuId();
      await idb('readwrite', (s) => s.put(b, k)).catch(() => { throw new Error('Die Datei passt nicht mehr in den Speicher des Browsers.'); });
      urls[k] = URL.createObjectURL(b); p.dateien.push({ id: k, name: f.name.slice(0, 200), typ: pdf ? 'pdf' : 'bild' }); sichern();
      if (P0?.p === p) { $('#p-fehler').textContent = ''; punktDateien(); }
    } catch (e) { if (P0?.p === p) $('#p-fehler').textContent = e.message; else melde(e.message, 6000); }
  }
}
fenster.addEventListener('close', () => { const o = P0; P0 = null; malen(); if (o) $(`[data-tat="punkt"][data-id="${o.p.id}"]`)?.focus({ preventScroll: true }); });
fenster.addEventListener('click', (e) => { if (e.target === fenster) fenster.close(); });
function ding(art, titel, neu, wieviel, leer) {
  const l = S[art];
  return kopf(titel, l.length ? `${wieviel(l.length)}, zusammen ${eur(summe(l.map((x) => x.preis)))}.` : 'Noch leer.', knopf('neu', neu, 'voll', `data-art="${art}"`)) + dingForm(art) + (l.length ? karten(art, l) : V.form ? '' : `<section class="leer"><p>${leer}</p></section>`);
}
function fuss() {
  const alt = S.gesichert ? `Letzte Sicherung: ${datum(S.gesichert).toLocaleDateString('de-DE')}.` : 'Noch keine Sicherung gespeichert.';
  $('#fuss').innerHTML = (S.beispiel ? `<div class="leer" style="margin-bottom:18px;color:var(--ink)"><p>Das sind Beispiele. Wenn du bereit bist, leere alles und fang mit deinen eigenen Träumen an.</p>${V.frage === 'alles' ? knopf('leeren', 'Wirklich alles leeren?', 'link weg') : knopf('fragen', 'Leeren und selbst anfangen', 'link', 'data-key="alles"')}</div>` : '') +
    (V.import ? `<div class="leer" style="margin-bottom:18px;color:var(--ink)"><p>Die Sicherung ersetzt alles, was jetzt hier steht. Trotzdem laden?</p><div class="knoepfe">${knopf('importja', 'Ja, laden', 'voll')}${knopf('importnein', 'Abbrechen')}</div></div>` : '') +
    `<p>Deine Daten und Bilder liegen nur in diesem Browser. Browser können sie nach längerer Pause löschen, deshalb speichere ab und zu eine Sicherung. ${alt}</p><div class="knoepfe">${knopf('export', 'Sicherung speichern')}<label class="link" style="position:relative;cursor:pointer">Sicherung laden<input id="importdatei" type="file" accept=".json,application/json" style="position:absolute;inset:0;opacity:0;min-height:0;height:100%;cursor:pointer"></label></div>`;
}
const gibts = (k, i) => SEITEN.some((s) => s[0] === k) || (k === 'person' && alleLeute().some((p) => p.id === i));
function malen() {
  if (!gibts(V.seite, V.inv)) { V.seite = 'uebersicht'; V.inv = null; }
  document.body.dataset.seite = V.seite;
  $('#menue').innerHTML = SEITEN.map(([k, t, d]) => `<a href="#${k}" class="b-${k}" ${V.seite === k || (k === 'uebersicht' && V.seite === 'person') ? 'aria-current="page"' : ''}>${icon(d)}<span>${{ investitionen: 'Invest<s>itionen</s>', ausgaben: '<s>Alltags</s><b>ausgaben</b>' }[k] || t}</span></a>`).join(''); const m = $('#menue'), a = $('[aria-current]', m); if (a && m.scrollWidth > m.clientWidth) m.scrollLeft = a.offsetLeft - (m.clientWidth - a.offsetWidth) / 2;
  $('#seite').innerHTML = P[V.seite](); fuss(); karteMalen(); const w = $('.pwer'), wa = w && $('[aria-current]', w); if (wa) w.scrollLeft = wa.offsetLeft - (w.clientWidth - wa.offsetWidth) / 2;
  const g = $('.weltkarte.gross'); if (g) karteBedienen(g);
}
function wechsel() {
  hinzuLesen();
  const [k, i = null] = location.hash.slice(1).split('/'), n = gibts(k, i) ? k : 'uebersicht';
  if (n !== V.seite || i !== V.inv) { if (topfFenster.open) topfFenster.close(); if (kontoFenster.open) kontoFenster.close(); if (kaufFenster.open) kaufFenster.close(); if (eintragFenster.open) eintragFenster.close(); if (leuteFenster.open) { Z0 = null; leuteFenster.close(); } V.probe = V.invAuf = null; V.inv = i; formZu(); V.frage = V.setzen = V.sicht = V.autoNeu = null; V.jahr = V.monat = null; V.seite = n; malen(); window.scrollTo({ top: 0, behavior: 'instant' }); $('h1').focus({ preventScroll: true }); }
  hinzuZeigen();
}
function gehe(k) { if (V.seite === k && V.inv !== 'shopping') malen(); else { history.pushState(null, '', '#' + k); wechsel(); } }
function formZu() { if (V.form?.vorschau) URL.revokeObjectURL(V.form.vorschau); V.form = null; }
function formLesen() { const f = V.form; if (!f || !$('#form')) return; for (const [id, k] of [['f-name', 'name'], ['f-stadt', 'stadt'], ['f-stadt2', 'stadt'], ['f-ort', 'ort'], ['f-status', 'status'], ['f-mit', 'mit'], ['f-land', 'land'], ['f-von', 'von'], ['f-bis', 'bis']]) { const e = $('#' + id); if (e) f[k] = e.value.trim(); } if ($('#f-preis')) f.preis = zahl($('#f-preis').value); if ($('#f-kosten')) f.kosten = zahl($('#f-kosten').value); }
function formAuf(art, x) {
  if (V.seite !== art) gehe(art); /* erst die Seite wechseln, sonst wird das neue Formular gleich wieder geschlossen */
  formZu(); V.frage = null; V.form = x ? { ...x, art } : { art, name: '', stadt: '', ort: '', status: '', mit: '', preis: 0, bild: '', von: '', bis: '', land: '', kosten: 0, farbe: naechsteFarbe(S.reisen) };
  if (V.form.lat != null) V.form.ortVon = V.form.stadt;
  gehe(art); $('#form').scrollIntoView({ block: 'start' }); (art === 'reisen' ? $('#f-stadt') : $('#f-name')).focus({ preventScroll: true });
}

/* ---------- Klicks ---------- */
const T = {
  neu: (d) => formAuf(d.art), aendern: (d) => { const x = finde(d.art + ':' + d.id); if (x) formAuf(d.art, x); },
  abbrechen: () => { formZu(); malen(); },
  bildraus: () => { formLesen(); if (V.form.vorschau) URL.revokeObjectURL(V.form.vorschau); Object.assign(V.form, { vorschau: '', blob: null, ohneBild: true }); malen(); },
  fragen: (d) => { V.frage = d.key; formLesen(); malen(); $(`[data-tat="loeschen"][data-key="${d.key}"],[data-tat="leeren"]`)?.focus(); },
  loeschen: (d) => { const [a, id] = d.key.split(':'), x = finde(d.key); V.frage = null; S[a] = S[a].filter((y) => y.id !== id); if (a === 'personen') { if (S.konten.some((y) => y.fuer === id)) { S.leute.push(x); S.ohne = [...new Set([...S.ohne, id])]; } S.investitionen = S.investitionen.filter((y) => y.fuer !== id); S.investitionen.forEach((y) => { y.geteilt = y.geteilt.filter((g) => g.mit !== id); }); } if (V.form?.id === id) formZu(); if (a === 'reisen') { V.reise = null; } if (sichern()) { melde('Gelöscht.'); if (x?.bild) bildWeg(x.bild); if (a === 'reisen') anlagen(x).forEach(bildWeg); } malen(); },
  person: () => { const p = { id: neuId(), name: '' }; S.personen.push(p); V.person = p.id; sichern(); malen(); const e = $(`.titel[data-inv="${p.id}"]`); e.focus(); e.scrollIntoView({ block: 'center' }); },
  teilmit: (d) => {
    const x = finde('investitionen:' + d.id), da = x.geteilt.some((g) => g.mit === d.mit);
    x.geteilt = da ? x.geteilt.filter((g) => g.mit !== d.mit) : [...x.geteilt, { mit: d.mit, monat: 0 }]; V.teilen = x.id; sichern(); malen();
    if (!da) melde(`Steht jetzt auch bei ${wen(person(d.mit))}. Trag dort den Monatsbetrag ein.`, 6000);
    $('#mit-' + x.id)?.parentNode.focus({ preventScroll: true });
  },
  kaltag: (d) => { const f = V.form; if (f.von && !f.bis && d.tag >= f.von) f.bis = d.tag; else { f.von = d.tag; f.bis = ''; } $('#fehler').textContent = ''; kalMalen(`[data-tag="${d.tag}"]`); },
  kalweiter: (d) => { V.form.kal += +d.n; kalMalen(`[data-tat=kalweiter][data-n="${d.n}"]`); },
  hinzuzu: () => hinzuFenster.close(),
  hinzuneu: () => { const x = { ...H0.x, fuer: H0.wem }; S.investitionen.push(x); hinzuTeilen(x); hinzuFertig(x.id); },
  hinzuin: (d) => { const y = finde('investitionen:' + d.id), { x } = H0; y.toepfe = x.toepfe; y.gebuehr = x.gebuehr; y.fluss = x.fluss; y.aus = x.aus; if (!y.summe) y.summe = x.summe; if (x.monat) y.monat = x.monat; hinzuTeilen(y); hinzuFertig(y.id); },
  hinzuplan: (d) => {
    const y = finde('investitionen:' + d.id), { x } = H0, m = paare(x, y), neu = (id) => m.get(x.toepfe.find((t) => t.id === id)).id;
    m.forEach((q, t) => { if (topfKern(q) === topfKern(t)) q.name = t.name; q.zins = t.zins; q.kurs = t.kurs; q.art = t.art; q.ziel = m.get(x.toepfe.find((z) => z.id === t.ziel))?.id || (t.ziel === 'bleibt' ? 'bleibt' : ''); });
    x.fluss.forEach((f) => { const g = { ...f, von: neu(f.von), nach: neu(f.nach) }; y.fluss = y.fluss.filter((q) => ['von', 'nach', 'wann'].some((k) => q[k] !== g[k])); y.fluss.push(g); });
    y.gebuehr = x.gebuehr; if (x.monat) y.monat = x.monat; hinzuTeilen(y); hinzuFertig(y.id);
  },
  zuperson: (d) => { V.person = d.id; gehe('investitionen'); },
  personauf: (d) => { V.person = d.id; malen(); $(`.ptabs [data-id="${d.id}"]`)?.focus(); },
  kachel: (d) => { const x = { id: neuId(), name: '', summe: 0, ...{ schulden: { bezahlt: 0 }, ausgaben: { an: '' }, investitionen: { monat: 0, fuer: d.fuer, geteilt: [], toepfe: [], fluss: [], gebuehr: 0 } }[d.art] }; S[d.art].push(x); if (d.art === 'investitionen') { V.invAuf = x.id; V.person = d.fuer; } sichern(); malen(); const e = $(`.titel[data-inv="${x.id}"]`); e.focus(); e.scrollIntoView({ block: 'center' }); },
  allesweg: (d) => { const x = finde('schulden:' + d.id); x.bezahlt = x.summe; sichern(); malen(); },
  reise: (d) => { V.reise = d.id; V.jahr = V.monat = V.frage = null; if (V.seite !== 'reisen') gehe('reisen'); else malen(); },
  kalender: (d) => { V.reise = d.id; V.frage = null; malen(); $('#tag-' + d.n)?.scrollIntoView({ block: 'start' }); },
  blaettern: (d) => { V.jahr = +d.j; V.monat = +d.m; malen(); }, ansicht: (d) => { V.ansicht = d.k; malen(); }, monatauf: (d) => { V.monat = +d.m; V.ansicht = 'monat'; malen(); $('.kalender').scrollIntoView({ block: 'nearest' }); },
  invauf: (d) => { V.invAuf = d.id; malen(); $(`.titel[data-inv="${d.id}"]`).focus(); }, invfertig: () => { const id = V.invAuf; V.invAuf = null; malen(); $(`[data-tat=invauf][data-id="${id}"]`)?.focus({ preventScroll: true }); },
  zukunft: (d) => { V.jahre = +d.n; $('#zukunft').outerHTML = zukunft(); $(`[data-tat=zukunft][data-n="${d.n}"]`).focus({ preventScroll: true }); },
  flussart: (d) => { V.flussart = d.k; flussNeu(invOffen()); $(`[data-tat=flussart][data-k="${d.k}"]`).focus({ preventScroll: true }); },
  uebernehmen: () => { const x = invOffen(); x.monat = V.probe.monat; V.probe = null; sichern(); malen(); melde(`Entnahme ist jetzt ${eur(x.monat)} im Monat.`); },
  eintragen: eintragenAuf, eintragenzu: () => eintragFenster.close(),
  eintrag: (d) => { eintragFenster.close(); if (d.k === 'konto') T.kontoneu({}); else if (d.k === 'investitionen' || d.k === 'ausgaben') { V.person = S.personen.some((p) => p.id === V.person) ? V.person : S.personen[0].id; gehe(d.k); T.kachel({ art: d.k, fuer: V.person }); } else T.neu({ art: d.k }); },
  topf: (d) => { const x = invOffen(); fensterAuf({ x, t: x.toepfe.find((t) => t.id === d.id) }, '#q-name'); },
  topfneu: () => { const x = invOffen(), n = TOPFFARBEN.findIndex((_, i) => !x.toepfe.some((t) => t.farbe === i)), t = { id: neuId(), name: '', zins: 0, kurs: 0, ziel: '', art: '', farbe: n < 0 ? x.toepfe.length % TOPFFARBEN.length : n, teile: [{ id: neuId(), bank: '', summe: 0, worin: '' }] }; x.toepfe.push(t); fensterAuf({ x, t }, '#q-name'); },
  teilneu: () => { const { t } = Q0; t.teile.push({ id: neuId(), bank: '', summe: 0, worin: '' }); sichern(); fensterMalen(); $('#q-bank' + (t.teile.length - 1)).focus(); },
  teilweg: (d) => { Q0.t.teile.splice(+d.nr, 1); sichern(); fensterMalen(); },
  fluss: (d) => { const x = invOffen(); fensterAuf({ x, f: x.fluss.find((f) => f.id === d.id) }, '#q-betrag'); },
  flussneu: () => { const x = invOffen(), f = { id: neuId(), von: x.toepfe.find((t) => t !== quelle(x)).id, nach: quelle(x).id, betrag: 0, wann: 0 }; x.fluss.push(f); fensterAuf({ x, f }, '#q-betrag'); },
  konto: (d) => kontoAuf(finde('konten:' + d.id), false, d.feld ? '#k-von' : '#k-stand'),
  kontoneu: (d) => { const x = { id: neuId(), bank: d.bank || '', art: '', stand: 0, zweck: '', von: '', fuer: '' }; S.konten.push(x); kontoAuf(x, true, d.bank ? '#k-stand' : '#k-bank'); },
  leuteneu: () => leuteAuf({ p: { id: neuId(), name: '' }, neu: true }, '#l-name'), leutestift: () => leuteAuf({ p: alleLeute().find((p) => p.id === V.inv) }, '#l-name'), leutezu: () => leuteFenster.close(),
  zuordnen: (d) => leuteAuf({ p: alleLeute().find((p) => p.id === V.inv), k: d.k }, 'input,.voll'),
  leutename: (d) => { $('#l-name').value = d.n; T.leutefertig(); },
  leutefertig: () => {
    const { p, neu } = Z0, n = $('#l-name').value.trim(), gleich = (q) => q !== p && klein(q.name.trim()) === klein(n); let da = alleLeute().find(gleich); if (!n) { $('#l-name').focus(); return; }
    if (da && !neu) { melde(`${n} gibt es schon.`); return; }
    if (!da && neu && (da = jeder().find(gleich))) { S.ohne = S.ohne.filter((i) => i !== da.id); sichern(); } /* war gelöscht, kommt zurück */
    if (!da) { p.name = n; if (neu) S.leute.push(p); if ($('#l-ich')?.checked) { S.ich = p.id; S.konten.forEach((x) => { if (x.fuer === p.id) x.fuer = ''; }); } sichern(); }
    leuteFenster.close(); if (neu) gehe('person/' + (da || p).id); else malen();
  },
  leutefrage: () => leuteAuf({ p: alleLeute().find((p) => p.id === V.inv), weg: true }, '.link'),
  leuteweg: () => { const { p } = Z0; if (S.personen.includes(p) || p === ichPerson() || kontenVon(p).length) S.ohne.push(p.id); else S.leute = S.leute.filter((q) => q !== p); delete S.profil[p.id]; sichern(); leuteFenster.close(); gehe('uebersicht'); melde('Dashboard gelöscht.'); },
  leuteeintrag: (d) => { Z0 = null; leuteFenster.close(); T.eintrag(d); },
  leuteinv: () => { const p = S.leute.find((q) => q.id === V.inv); S.leute = S.leute.filter((q) => q !== p); S.personen.push(p); V.person = p.id; sichern(); gehe('investitionen'); },
  kaufneu: () => kaufAuf(null), kauf: (d) => kaufAuf(finde('shopping:' + d.id)), kaufzu: () => kaufFenster.close(),
  kauffrage: () => { $('#e-weg').innerHTML = knopf('kaufweg', 'Wirklich löschen?', 'link weg'); $('[data-tat=kaufweg]').focus(); },
  kaufweg: () => { const { alt } = E0, da = finde('konten:' + alt.konto) && alt.ab; E0 = null; gutschreiben(alt); S.shopping = S.shopping.filter((y) => y !== alt); sichern(); kaufFenster.close(); malen(); melde(da ? `Gelöscht. ${eur(da)} sind wieder auf dem Konto.` : 'Gelöscht.'); },
  kontozu: () => kontoFenster.close(), kontofrage: () => { K0.frage = true; kontoMalen(); $('[data-tat=kontoweg]').focus(); },
  kontoweg: () => { const { x } = K0; S.konten = S.konten.filter((y) => y !== x); S.shopping.forEach((y) => { if (y.konto === x.id) y.konto = y.ab ? '-' : ''; }); kontoFenster.close(); melde('Gelöscht.'); },
  aushier: () => { ausTopf(Q0.x, Q0.t.id); fensterMalen(); $('#q-aus').focus(); },
  fensterzu: () => topfFenster.close(), qfrage: () => { Q0.frage = true; fensterMalen(); $('[data-tat=qweg]').focus(); },
  qweg: () => { const { x, t, f } = Q0; if (t) topfWeg(x, t); else x.fluss = x.fluss.filter((y) => y !== f); topfFenster.close(); melde('Gelöscht.'); },
  summesetzen: () => { const x = invOffen(); x.summe = summe(x.toepfe.map(topfSumme)); sichern(); malen(); },
  punkt: (d) => punktAuf(+d.n, d.id), punktzu: () => fenster.close(), punktfrage: () => { P0.frage = true; punktDateien(); },
  punktweg: () => { const { r, n, p } = P0; r.tage[n].punkte = r.tage[n].punkte.filter((x) => x !== p); if (sichern()) p.dateien.forEach((d) => bildWeg(d.id)); fenster.close(); },
  dateiweg: (d) => { P0.p.dateien = P0.p.dateien.filter((x) => x.id !== d.id); if (sichern()) bildWeg(d.id); punktDateien(); },
  pin: (d) => { V.pin = d.key; if (V.seite === 'karte') malen(); else gehe('karte'); },
  setzen: (d) => { V.setzen = V.pin = d.key; malen(); window.scrollTo({ top: 0 }); }, nichtsetzen: () => { V.setzen = null; malen(); },
  zoom: (d) => { V.sicht.w *= +d.f; karteMalen(); }, sicht: (d) => { V.sicht = d.s === 'welt' ? { x: 1000, y: 800, w: 2000 } : null; karteMalen(); },
  beispiele: () => { S = beispiele(); sichern(); malen(); }, leeren: async () => { const alt = eigene(S); S = start(); V.frage = null; V.reise = null; sichern(); gehe('uebersicht'); for (const b of alt) await bildWeg(b); },
  export: exportieren, importnein: () => { V.import = null; fuss(); }, importja: importieren
};
document.addEventListener('click', (e) => {
  if (!e.target.closest('#stadtbox')) trefferZu();
  document.querySelectorAll('details.mit[open]').forEach((m) => { if (!m.parentNode.contains(e.target)) m.open = false; });
  const b = e.target.closest('[data-tat]'); if (b) { T[b.dataset.tat](b.dataset); return; }
  if (V.frage && !e.target.closest('input,label,a,textarea')) { V.frage = null; formLesen(); malen(); }
});
document.addEventListener('toggle', (e) => { if (e.target.matches?.('.genau')) V.genau = e.target.open; }, true);
document.addEventListener('mouseover', (e) => hervor(e.target)); document.addEventListener('focusin', (e) => hervor(e.target));
function hervor(el) { const m = $('#mitte'); if (!m) return; const x = el.closest?.('[data-i]'), i = x ? +x.dataset.i : null; if (m.dataset.i === String(i)) return; m.dataset.i = String(i); m.innerHTML = mitte(teile(), i); document.querySelectorAll('.kreis [data-i]').forEach((c) => c.setAttribute('stroke-width', +c.dataset.i === i ? 52 : 44)); document.querySelectorAll('.liste a').forEach((a) => a.classList.toggle('an', +a.dataset.i === i)); }
document.addEventListener('input', (e) => {
  const el = e.target, d = el.dataset;
  if (d.auto) { const x = finde('autos:' + d.auto); if (el.value === '+') V.autoNeu = x.id; else { x.fuer = el.value; sichern(); } malen(); $(`[data-auto="${x.id}"],[data-autoneu="${x.id}"]`)?.focus({ preventScroll: true }); return; }
  if (d.zu && Z0?.k === 'konten') { finde('konten:' + d.zu).fuer = el.checked ? Z0.p.id : ''; sichern(); return; }
  if (d.zu && Z0) { (S.profil[Z0.p.id] ||= {})[Z0.k] = [...leuteFenster.querySelectorAll('[data-zu]:checked')].map((c) => c.dataset.zu); sichern(); return; }
  if (el.id === 'k-herkunft' && K0) { const { x } = K0; x.von = el.checked ? [...vonWahl(x)].sort((a, b) => b.monat - a.monat)[0].id : ''; sichern(); kontoMalen(); $(el.checked ? '#k-von' : '#k-herkunft').focus(); return; }
  if (el.id === 'k-neu' && K0) { K0.name = el.value; return; }
  if (d.e && E0) { E0.x[d.e] = d.e === 'summe' ? Math.min(1e12, Math.round(parseFloat(el.value.replace(/[^\d,]/g, '').replace(',', '.')) || 0)) : d.e === 'wann' ? el.value || E0.x.wann : el.value; if (d.e === 'summe' || d.e === 'konto') kaufRest(); return; }
  if (d.k && K0) { const neuP = K0.x.fuer === '+'; K0.x[d.k] = d.k === 'stand' ? zahl(el.value) : el.value; sichern(); if (d.k === 'fuer' && (neuP || el.value === '+')) { kontoMalen(); $(el.value === '+' ? '#k-neu' : '#k-fuer').focus(); } return; }
  if (d.probe) { const x = invOffen(), p = probeWerte(x); p[d.probe] = +el.value; $('#pm').textContent = eur(p.monat); $('#pj').textContent = p.jahre; $('#probebild').innerHTML = probeBild(x); return; }
  if (d.q) { if (Q0) fensterEingabe(el); return; }
  if (el.id === 'gebuehr') { const x = invOffen(); x.gebuehr = Math.min(20, Math.max(0, parseFloat(el.value.replace(',', '.')) || 0)); sichern(); $('#inv-gewinn').innerHTML = gewinnText(x); planNeu(x); return; }
  if (d.anteil) { finde('investitionen:' + d.anteil).geteilt.find((g) => g.mit === d.mit).monat = zahl(el.value); sichern(); invNeu(); return; }
  if (d.teilen) { const x = finde('investitionen:' + d.teilen); V.teilen = el.checked ? x.id : null; if (!el.checked) x.geteilt = []; sichern(); malen(); $(`[data-teilen="${x.id}"]`)?.focus({ preventScroll: true }); return; }
  if (d.inv) { const x = finde(d.art + ':' + d.inv); if (!x) return; x[d.f] = el.classList.contains('wert') ? zahl(el.value) : el.value; sichern(); if (el.id === 'inv-summe') { $('#inv-rest').innerHTML = restText(x); $('#entnahme').innerHTML = entnahme(x); return; }
    if (el.id === 'inv-monat') { $('#entnahme').innerHTML = entnahme(x); planNeu(x); return; } if (d.f === 'fuer') { V.teilen = null; malen(); melde(`Verschoben zu ${wen(finde('personen:' + x.fuer))}.`); return; } if (d.art === 'investitionen' || d.art === 'personen') { invNeu(); return; } $('#invsumme').innerHTML = { schulden: schuldSumme, ausgaben: ausgabenSumme }[d.art](); if (d.art === 'schulden') $('#stand-' + x.id).innerHTML = schuldStand(x); if (d.f === 'an') S[d.art].forEach((y) => { $('#kreis-' + y.id).innerHTML = gesicht(y.an); }); }
  if (d.tagtitel) { const r = reise(); (r.tage[d.tagtitel] ||= { titel: '', punkte: [] }).titel = el.value; sichern(); }
  if (P0 && el.id.startsWith('p-') && el.type !== 'file') { const { p } = P0; if (el.id === 'p-kosten') p.kosten = zahl(el.value); else p[el.id.slice(2)] = el.value; sichern(); }
  if (el.id === 'budget') { S.budget = zahl(el.value); sichern(); const b = teile(); $('#kreis').innerHTML = kreis(b); $('#legende').innerHTML = legende(b); $('#frei').textContent = freiText(b); }
  if (el.id === 'f-stadt') { V.form.lat = V.form.lon = undefined; V.form.ortVon = null; trefferAuf(el.value); if (!STAEDTE) staedte.then(() => { if ($('#f-stadt') === el) trefferAuf(el.value); }); }
});
document.addEventListener('change', async (e) => {
  if (e.target.id === 'inv-aus') { const x = invOffen(); ausTopf(x, e.target.value); $('#entnahme').innerHTML = entnahme(x); planNeu(x); return; }
  if (e.target.dataset.autoneu) {
    const x = finde('autos:' + e.target.dataset.autoneu), n = e.target.value.trim(); V.autoNeu = null;
    if (n && x) { let p = S.autoleute.find((y) => klein(y.name.trim()) === klein(n)); if (!p) S.autoleute.push(p = { id: neuId(), name: n }); x.fuer = p.id; sichern(); }
    malen(); return;
  }
  const el = e.target;
  if (el.id === 'p-datei') { const l = [...el.files]; el.value = ''; await dateienDazu(l); return; }
  if (el.classList.contains('wert')) { const n = zahl(el.value); el.value = n ? punkt(n) : ''; el.style.setProperty('--z', el.value.length || 1); }
  if (el.id === 'hinzu-wem') { H0.wem = el.value; hinzuMit(); hinzuMalen(); return; }
  if (el.id === 'hinzu-mit') { H0.mit = el.value; return; }
  if (el.id === 'kal-jahr') { V.form.kal = +el.value * 12 + V.form.kal % 12; kalMalen('#kal-jahr'); return; }
  if (el.id === 'f-bild' && el.files[0]) {
    const f = V.form;
    try { const b = await verkleinern(el.files[0]); if (V.form !== f) return; if (f.vorschau) URL.revokeObjectURL(f.vorschau); f.blob = b; f.vorschau = URL.createObjectURL(b); f.ohneBild = false; const v = $('#f-vorschau'); v.src = f.vorschau; v.hidden = false; $('#fehler').textContent = ''; } catch (_) { $('#fehler').textContent = 'Dieses Bild kann der Browser nicht öffnen. Nimm am besten JPG oder PNG.'; }
    el.value = '';
  }
  if (el.id === 'importdatei' && el.files[0]) {
    try { const o = JSON.parse(await el.files[0].text()); if (o.app !== 'traumleben' || !o.daten) throw 0; V.import = o; fuss(); } catch (_) { melde('Das ist keine Sicherung von „Mein Traumleben“.', 6000); }
    el.value = '';
  }
});

/* ---------- Städtesuche ---------- */
let treffer = [], wahl = -1;
function trefferZu() { const t = $('#treffer'); if (t && !t.hidden) { t.hidden = true; $('#f-stadt').setAttribute('aria-expanded', 'false'); $('#f-stadt').removeAttribute('aria-activedescendant'); } treffer = []; wahl = -1; }
function trefferAuf(q) {
  const t = $('#treffer'); treffer = suche(q); wahl = -1; t.hidden = !treffer.length; $('#f-stadt').setAttribute('aria-expanded', String(!!treffer.length));
  t.innerHTML = treffer.map((s, i) => `<button type="button" role="option" tabindex="-1" id="tr-${i}" data-stadt="${i}">${esc(s.name)} <span class="mut">${esc(landName(s.land))}</span></button>`).join('');
}
function nimm(i) { const s = treffer[i]; if (!s) return; Object.assign(V.form, { lat: s.lat, lon: s.lon, ortVon: s.name }); $('#f-stadt').value = s.name; if ($('#f-land')) $('#f-land').value = landName(s.land); trefferZu(); $('#f-stadt').focus(); }
document.addEventListener('mousedown', (e) => { const b = e.target.closest('[data-stadt]'); if (b) { e.preventDefault(); nimm(+b.dataset.stadt); } });
document.addEventListener('keydown', (e) => {
  if (e.target.id !== 'f-stadt' || !treffer.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); wahl = (wahl + (e.key === 'ArrowDown' ? 1 : -1) + treffer.length) % treffer.length; document.querySelectorAll('#treffer button').forEach((b, i) => { b.classList.toggle('an', i === wahl); b.setAttribute('aria-selected', String(i === wahl)); }); e.target.setAttribute('aria-activedescendant', 'tr-' + wahl); }
  else if (e.key === 'Enter' && wahl >= 0) { e.preventDefault(); nimm(wahl); } else if (e.key === 'Escape') trefferZu(); else if (e.key === 'Tab') trefferZu();
});

/* ---------- Formulare ---------- */
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (e.target.classList.contains('neupunkt')) {
    const n = e.target.dataset.n, text = $('input', e.target).value.trim(), r = reise(); if (!text) { $('input', e.target).focus(); return; }
    (r.tage[n] ||= { titel: '', punkte: [] }).punkte.push({ id: neuId(), text, notiz: '', kosten: 0, dateien: [] }); sichern(); malen(); $(`#tag-${n} .neupunkt input`).focus(); return;
  }
  if (e.target.id === 'startform') { const n = zahl($('#startbudget').value); if (!n) { $('#startbudget').focus(); return; } S.budget = n; sichern(); malen(); return; }
  if (e.target.id !== 'form' || V.form.laeuft) return;
  formLesen(); const f = V.form, fehler = (t, id) => { $('#fehler').textContent = t; $(id).focus(); };
  if (f.art === 'reisen' ? !f.stadt : !f.name) return f.art === 'reisen' ? fehler('Bitte eine Stadt eintragen.', '#f-stadt') : fehler('Bitte einen Namen eintragen.', '#f-name');
  if (f.art === 'reisen') {
    if (!f.von) return fehler('Bitte im Kalender den ersten Tag anklicken.', '#f-kal button');
    f.bis ||= f.von;
    if (dauer(f) > 366) return fehler('Eine Reise kann höchstens ein Jahr dauern.', '#f-kal button');
  }
  f.laeuft = true;
  if (f.art !== 'autos' && f.stadt && f.lat == null) { await staedte; const q = klein(f.stadt), s = STAEDTE.find((x) => x.s === q || x.a === q); if (s) { f.lat = s.lat; f.lon = s.lon; if (f.art === 'reisen' && !f.land) f.land = landName(s.land); } }
  const alt = f.id ? finde(f.art + ':' + f.id) : null, altBild = alt?.bild || '';
  let bild = f.ohneBild ? '' : altBild;
  if (f.blob) { bild = 'b' + neuId(); try { await idb('readwrite', (s) => s.put(f.blob, bild)); urls[bild] = URL.createObjectURL(f.blob); } catch (_) { f.laeuft = false; return fehler('Das Bild passt nicht mehr in den Speicher des Browsers.', '#f-name'); } }
  const x = pruefen({ [f.art]: [{ ...f, id: f.id || neuId(), bild, tage: alt?.tage || {} }] })[f.art][0];
  if (f.art === 'autos') x.fuer = alt?.fuer || '';
  if (alt) S[f.art][S[f.art].indexOf(alt)] = x; else S[f.art].push(x);
  if (!sichern()) { if (alt) S[f.art][S[f.art].indexOf(x)] = alt; else S[f.art].pop(); f.laeuft = false; return; }
  if (altBild && altBild !== bild) bildWeg(altBild);
  if (f.art === 'reisen') { V.reise = x.id; V.jahr = V.monat = null; } V.sicht = null;
  formZu(); malen(); navigator.storage?.persist?.().catch(() => {});
  melde(f.art !== 'autos' && f.stadt && x.lat == null ? 'Gespeichert. Diese Stadt kenne ich nicht, setz den Pin einfach auf der Karte.' : 'Gespeichert.', x.lat == null && f.art !== 'autos' && f.stadt ? 7000 : 3500);
});

/* ---------- Sicherung ---------- */
async function exportieren() {
  const bilder = {};
  for (const k of eigene(S)) {
    try { const b = await idb('readonly', (s) => s.get(k)); if (b) bilder[k] = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); }); } catch (_) { melde('Ein Bild konnte nicht gesichert werden.', 6000); return; }
  }
  const heute = iso(new Date()), a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'traumleben', daten: { ...S, gesichert: heute }, bilder })], { type: 'application/json' }));
  a.download = `traumleben-sicherung-${heute}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  S.gesichert = heute; sichern(); fuss(); melde('Sicherung ist in deinen Downloads.');
}
async function importieren() {
  const o = V.import; V.import = null;
  try {
    const neu = pruefen(o.daten), namen = {};
    for (const k of new Set(eigene(neu))) {
      const m = typeof o.bilder?.[k] === 'string' && o.bilder[k].match(/^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,(.*)$/s); if (!m) continue;
      const n = 'b' + neuId(); await idb('readwrite', (s) => s.put(new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] }), n)); namen[k] = n;
    }
    const um = (k) => k.startsWith('bilder/') ? k : namen[k] || '';
    for (const x of [...neu.immobilien, ...neu.autos]) x.bild = um(x.bild);
    for (const x of neu.reisen) for (const t of Object.values(x.tage)) for (const p of t.punkte) p.dateien = p.dateien.map((d) => ({ ...d, id: um(d.id) })).filter((d) => d.id);
    const alt = S; S = neu; if (!sichern()) { S = alt; malen(); return; }
    for (const k of eigene(alt)) await bildWeg(k);
    formZu(); V.reise = V.pin = V.sicht = V.jahr = V.monat = null; await ladeBilder(); malen(); melde('Sicherung geladen.');
  } catch (_) { malen(); melde('Die Sicherung konnte nicht geladen werden. Deine Daten sind unverändert.', 7000); }
}

/* ---------- Beispiele ---------- */
function beispiele() {
  const h = (name, stadt, ort, preis, status, bild, lat, lon) => ({ id: neuId(), name, stadt, ort, preis, status, bild: `bilder/${bild}.svg`, lat, lon });
  const o = start(); o.budget = 1e7;
  const topf = (name, zins, kurs, farbe, ...teile) => ({ id: neuId(), name, zins, kurs, farbe, teile: teile.map(([bank, summe, worin]) => ({ id: neuId(), bank, summe, worin })) });
  const tt = [topf('Topf 1: Sicherheit', 2, 0, 0, ['Hausbank', 2e5, 'Tagesgeld']), topf('Topf 2: Stabilität', 3.25, 0, 1, ['Hausbank', 5e5, 'Staatsanleihen, gestaffelt über 1–10 Jahre']), topf('Topf 3: Wachstum', 2, 4.5, 2, ['Hausbank', 3e5, 'Aktien-ETFs mit Dividenden'], ['Direktbank', 4e5, 'Weltweite Aktien-ETFs']), topf('Krisenschutz', 0, 4, 3, ['Direktbank', 1e5, 'Gold'])];
  const depot = { toepfe: tt, gebuehr: 0.7, fluss: [] };
  const personen = ['Ich', 'Mama und Papa', 'Meine Schwester'].map((name) => ({ id: neuId(), name }));
  const inv = (name, summe, monat, i) => ({ id: neuId(), name, summe, monat, fuer: personen[i].id, geteilt: [], toepfe: [], fluss: [], gebuehr: 0 });
  const tag = (titel, ...l) => ({ titel, punkte: l.map(([text, kosten = 0, notiz = '']) => ({ id: neuId(), text, kosten, notiz, dateien: [] })) });
  const J = new Date().getFullYear() + 1;
  const r = pruefen({
    ...o, beispiel: true,
    personen, autoleute: personen, investitionen: [{ ...inv('Mein Vermögen', 15e5, 45e2, 0), ...depot }, inv('Mietshaus', 9e5, 32e2, 1), inv('Festgeld', 4e5, 9e2, 2), inv('Startup einer Freundin', 1e5, 0, 0)],
    immobilien: [h('Mein Haus', 'Hamburg', 'Blankenese', 185e4, 'Traum', 'haus-hamburg', 53.55, 9.99), h('Haus meiner Eltern', 'Antalya', 'Lara', 78e4, 'Geplant', 'haus-antalya', 36.91, 30.7), h('Stadtwohnung', 'New York', 'Brooklyn', 115e4, 'Traum', 'wohnung-newyork', 40.71, -74.01), h('Ferienwohnung', 'Lissabon', 'Alfama', 57e4, 'Traum', 'wohnung-lissabon', 38.72, -9.13)],
    autos: [h('Sportwagen', 'Dunkelblau', '', 145e3, 'Traum', 'auto-coupe'), h('Geländewagen', 'Salbeigrün, mit Dachträger', '', 165e3, 'Traum', 'auto-gelaende'), h('Reisebus', 'Blau-weiß, zum Campen', '', 7e4, 'Geplant', 'auto-bus'), h('Kleiner Stadtwagen', 'Ziegelrot mit weißem Dach', '', 4e4, 'Traum', 'auto-klein')].map((x, i) => ({ ...x, fuer: personen[[0, 0, 1, 2][i]].id })),
    konten: [['Deutsche Bank', 'Girokonto', 32e2, 'Alltag und Miete'], ['Deutsche Bank', 'Tagesgeld', 25e3, 'Notgroschen'], ['UBS', 'Girokonto', 84e2, 'Für die Entnahme'], ['Sparkasse', 'Sparkonto', 4e3, 'Urlaubskasse']].map(([bank, art, stand, zweck]) => ({ id: neuId(), bank, art, stand, zweck })),
    schulden: [['Haus', 24e4, 9e4], ['Auto', 18e3, 18e3]].map(([name, summe, bezahlt]) => ({ id: neuId(), name, summe, bezahlt })),
    ausgaben: [['Führerschein', 35e2, 'Cousin'], ['Gold', 2e4, 'Familie']].map(([name, summe, an]) => ({ id: neuId(), name, summe, an })),
    reisen: [
      { stadt: 'Istanbul', land: 'Türkei', mit: 'Mama und Papa', kosten: 24e2, farbe: FARBEN[6], von: `${J}-02-12`, bis: `${J}-02-15`, lat: 41.01, lon: 28.95, tage: {} },
      { stadt: 'New York', land: 'USA', mit: 'meiner Schwester', kosten: 62e2, farbe: FARBEN[0], von: `${J}-05-10`, bis: `${J}-05-16`, lat: 40.71, lon: -74.01, tage: {
        0: tag('Ankommen', ['Schlüssel holen und auspacken'], ['Essen bei einem Italiener in Brooklyn', 85, 'Ich nehme die Pizza mit Burrata, danach Tiramisu'], ['Spaziergang am Wasser']),
        1: tag('Manhattan zu Fuß', ['Frühstück in einem Diner', 48, 'Pancakes mit Blaubeeren'], ['Empire State Building', 110, 'Zum Sonnenuntergang hoch']), 2: tag('Kunst und Park', ['Vormittags ins MoMA', 60], ['Nachmittags durch den Central Park']) } },
      { stadt: 'Tokio', land: 'Japan', mit: 'Freunden', kosten: 98e2, farbe: FARBEN[3], von: `${J}-10-01`, bis: `${J}-10-14`, lat: 35.69, lon: 139.69, tage: {} }]
  });
  const h2 = (i) => [r.immobilien[i].id];
  r.profil = { [personen[0].id]: { immobilien: h2(0) }, [personen[1].id]: { immobilien: h2(1) }, [personen[2].id]: { immobilien: h2(2) } }; r.konten[3].fuer = personen[1].id;
  return r;
}

window.addEventListener('hashchange', wechsel); window.addEventListener('popstate', wechsel);
let breit; window.addEventListener('resize', () => { clearTimeout(breit); breit = setTimeout(karteMalen, 80); });
window.addEventListener('storage', (e) => { if (e.key === KEY && e.newValue && !V.form && !P0 && !Q0 && !H0 && !K0 && !Z0) { try { S = pruefen(JSON.parse(e.newValue)); ladeBilder().then(malen); } catch (_) { /* andere Version */ } } });
ladeBilder().then(() => { hinzuLesen(); const [k, i = null] = location.hash.slice(1).split('/'); if (gibts(k, i)) { V.seite = k; V.inv = i; } malen(); hinzuZeigen(); if (kaputt) melde('Deine Daten waren beschädigt. Lade am besten deine letzte Sicherung.', 9000); });
