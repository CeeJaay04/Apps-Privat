'use strict';
/* Mein Traumleben: alle Daten liegen nur in diesem Browser.
   Texte und Zahlen: localStorage "traumleben-v1". Bilder: IndexedDB "traumleben-bilder". */
const KEY = 'traumleben-v1';
/* Kalenderfarben für Reisen und Investitionen */
const FARBEN = [['#d9574f', 'Rot'], ['#e8903d', 'Orange'], ['#dfb02f', 'Gelb'], ['#4fa872', 'Grün'], ['#36a3ad', 'Türkis'], ['#4a86d8', 'Blau'], ['#8d73cf', 'Lila'], ['#d56a9a', 'Rosa']];
const F = { immobilien: '#5b8def', autos: '#eda745', investitionen: '#b8487a', reisen: '#4fae8a', frei: '#e6e8ec' };
const naechsteFarbe = (l) => (FARBEN.find(([f]) => !l.some((x) => x.farbe === f)) || FARBEN[l.length % FARBEN.length])[0];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const SEITEN = [
  ['uebersicht', 'Übersicht', 'M4 11 12 4l8 7v9h-5v-6H9v6H4Z'],
  ['immobilien', 'Immobilien', 'M4 20V8l7-4v16M11 9h9v11M3 20h18M7 10v0M7 14v0M15 13v0M15 16v0'],
  ['autos', 'Autos', 'M4 16v-4l2-5h12l2 5v4ZM4 12h16M7 16v2M17 16v2'],
  ['investitionen', 'Investitionen', 'M4 19h16M6 16v-4M11 16V9M16 16V5M4 8l5-4 3 2 6-4'],
  ['karte', 'Karte', 'M12 21c-4-6-6-8-6-11a6 6 0 0 1 12 0c0 3-2 5-6 11ZM12 10v0'],
  ['reisen', 'Reisen', 'M5 6h14v14H5ZM5 10h14M9 3v5M15 3v5']];

const $ = (s, w = document) => w.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const neuId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const zahl = (s) => Math.min(1e12, Number(String(s).split(',')[0].replace(/\D/g, '')) || 0);
const punkt = (n) => Math.round(n).toLocaleString('de-DE');
const eur = (n) => punkt(n) + ' €';
const summe = (a) => a.reduce((x, y) => x + y, 0);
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
function countdown(r) {
  const h = new Date(), n = tageZw(h, datum(r.von));
  if (n > 1) return `Noch ${n} Tage`;
  if (n === 1) return 'Morgen geht es los';
  return tageZw(h, datum(r.bis)) >= 0 ? 'Gerade unterwegs' : 'Schon erlebt';
}

/* ---------- Speichern ---------- */
const start = () => ({
  v: 1, beispiel: false, gesichert: '', budget: 0, immobilien: [], autos: [], investitionen: [], reisen: []
});
/* Nimmt nur bekannte Felder mit dem richtigen Typ an, auch aus Sicherungsdateien. */
function pruefen(o) {
  const txt = (s, n = 300) => typeof s === 'string' ? s.slice(0, n) : '', arr = (a) => Array.isArray(a) ? a.filter((x) => x && typeof x === 'object') : [];
  const id = (s) => typeof s === 'string' && /^[\w-]{1,40}$/.test(s) ? s : neuId(), num = (n) => Number.isFinite(n) ? Math.max(0, Math.min(1e12, n)) : 0;
  const tag = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(datum(s)) ? iso(datum(s)) : '';
  const bild = (s) => typeof s === 'string' && /^(bilder\/[\w-]+\.svg|b[\w]{1,40})$/.test(s) ? s : '';
  const ort = (x) => Number.isFinite(x.lat) && Number.isFinite(x.lon) && Math.abs(x.lat) <= 85 && Math.abs(x.lon) <= 180 ? { lat: x.lat, lon: x.lon } : {};
  const farbe = (f, i) => FARBEN.some(([g]) => g === f) ? f : FARBEN[i % FARBEN.length][0];
  const ding = (x) => ({ id: id(x.id), name: txt(x.name), stadt: txt(x.stadt), ort: txt(x.ort), preis: num(x.preis), status: txt(x.status), bild: bild(x.bild), ...ort(x) });
  const r = {
    v: 1, beispiel: !!o.beispiel, gesichert: tag(o.gesichert), immobilien: arr(o.immobilien).map(ding), autos: arr(o.autos).map(ding),
    budget: num(o.budget),
    investitionen: arr(o.investitionen).map((x, i) => ({ id: id(x.id), name: txt(x.name), summe: num(x.summe), monat: num(x.monat), an: txt(x.an), farbe: farbe(x.farbe, i) })),
    reisen: arr(o.reisen).map((x, i) => ({
      id: id(x.id), name: txt(x.name), stadt: txt(x.stadt), land: txt(x.land), kosten: num(x.kosten), farbe: farbe(x.farbe, i), notiz: txt(x.notiz), von: tag(x.von), bis: tag(x.bis), ...ort(x),
      tage: Object.fromEntries(Object.entries(x.tage && typeof x.tage === 'object' ? x.tage : {}).filter(([k, t]) => /^\d{1,3}$/.test(k) && t && typeof t === 'object')
        .map(([k, t]) => [k, { titel: txt(t.titel), zeilen: Array.isArray(t.zeilen) ? t.zeilen.map((z) => txt(z, 1000)).filter(Boolean) : [] }]))
    })).filter((x) => x.von && x.bis >= x.von && dauer(x) <= 366)
  };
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
async function ladeBilder() {
  for (const x of [...S.immobilien, ...S.autos]) if (x.bild.startsWith('b') && !x.bild.startsWith('bilder/') && !urls[x.bild]) {
    try { const b = await idb('readonly', (s) => s.get(x.bild)); if (b) urls[x.bild] = URL.createObjectURL(b); } catch (e) { /* ohne Bild weiter */ }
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
const V = { seite: 'uebersicht', form: null, reise: null, jahr: null, tag: null, pin: null, setzen: null, frage: null, import: null, sicht: null, ansicht: 'jahr', monat: null };
const reise = () => S.reisen.find((r) => r.id === V.reise) || naechste()[0] || null;
const sortiert = () => [...S.reisen].sort((a, b) => a.von < b.von ? -1 : 1);
function naechste() { const h = iso(new Date()), k = sortiert().filter((r) => r.bis >= h); return k.length ? k : sortiert().reverse(); }

/* ---------- Budget ---------- */
function teile() {
  const t = [['Immobilien', summe(S.immobilien.map((x) => x.preis)), 'immobilien'], ['Autos', summe(S.autos.map((x) => x.preis)), 'autos'], ['Investitionen', summe(S.investitionen.map((x) => x.summe)), 'investitionen'], ['Reisen', summe(S.reisen.map((x) => x.kosten)), 'reisen']]
    .map(([name, wert, ziel]) => ({ name, wert, ziel, farbe: F[ziel] }));
  const weg = summe(t.map((x) => x.wert)), frei = S.budget - weg;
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
const mitte = (b, i) => i == null ? `<span>Mein Budget</span><strong>${eur(b.gesamt)}</strong>` : `<span>${esc(b.t[i].name)}</span><strong>${eur(b.t[i].wert)}</strong><span>${b.t[i].pct}</span>`;
const legende = (b) => `<div class="liste">${b.t.map((x, i) => `<a href="#${x.ziel}" data-i="${i}"><i style="background:${x.farbe}"></i><span>${esc(x.name)}</span><b class="zahl">${eur(x.wert)}</b><span class="zahl">${x.pct}</span></a>`).join('')}</div>`;

/* ---------- Bausteine ---------- */
const kopf = (t, u, k = '') => `<header class="kopf"><div><h1 tabindex="-1">${t}</h1><p>${u}</p></div>${k}</header>`;
const reihe = (t, k = '') => `<div class="reihe"><h2>${t}</h2>${k}</div>`;
const knopf = (tat, t, kl = 'link', d = '') => `<button type="button" class="${kl}" data-tat="${tat}" ${d}>${t}</button>`;
const loesch = (key, t = 'Löschen') => V.frage === key ? knopf('loeschen', 'Wirklich löschen?', 'link weg', `data-key="${key}"`) : knopf('fragen', t, 'link', `data-key="${key}"`);
function karten(art, liste, kl = '') {
  const auto = art === 'autos';
  return `<div class="karten ${kl} ${auto ? 'auto' : ''}">${liste.map((x) => {
    const u = bildUrl(x.bild), d = `data-art="${art}" data-id="${x.id}"`;
    return `<article>${u ? `<img class="bild" src="${esc(u)}" alt="${esc(x.name)}">` : `<button type="button" class="bild leerbild" data-tat="aendern" ${d}>${icon(SEITEN[auto ? 3 : 2][2])}Bild hinzufügen</button>`}
<div><h3>${esc(x.name)}</h3><p class="mut klein">${esc([x.stadt, x.ort].filter(Boolean).join(', '))}</p></div>
<div class="unten"><strong class="zahl">${eur(x.preis)}</strong><span class="mut">${esc(x.status)}</span></div>
${kl ? '' : `<div class="knoepfe">${knopf('aendern', 'Ändern', 'link', d)}${loesch(art + ':' + x.id)}</div>`}</article>`;
  }).join('')}</div>`;
}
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
const farbwahl = (wahl, extra = '') => `<fieldset class="farben"><legend>Farbe</legend>${FARBEN.map(([f, n]) => `<label title="${n}" style="--c:${f}"><input type="radio" name="farbe${extra}" value="${f}" ${f === wahl ? 'checked' : ''} aria-label="${n}" ${extra ? `data-farbe="${extra}"` : ''}><i></i></label>`).join('')}</fieldset>`;
function reiseForm() {
  const f = V.form; if (!f || f.art !== 'reisen') return '';
  return `<form class="form" id="form" autocomplete="off"><h2>${f.id ? 'Reise ändern' : 'Neue Reise'}</h2><div class="felder">
${stadtFeld(f)}${feld('f-land', 'Land', f.land, 'maxlength="60" placeholder="Wird automatisch ergänzt"')}
${feld('f-name', 'Titel (optional)', f.name, 'maxlength="80" placeholder="Sommerurlaub"')}${feld('f-kosten', 'Kosten in Euro (optional)', f.kosten ? punkt(f.kosten) : '', 'inputmode="numeric" class="wert"')}
${feld('f-von', 'Erster Tag', f.von, 'type="date"')}${feld('f-bis', 'Letzter Tag', f.bis, 'type="date"')}
${feld('f-notiz', 'Notiz', f.notiz, 'maxlength="120" placeholder="Mit wem? Wofür?"')}${farbwahl(f.farbe)}</div>
<div class="knoepfe"><button class="voll">${f.id ? 'Speichern' : 'Reise eintragen'}</button>${knopf('abbrechen', 'Abbrechen')}<span class="fehler" role="alert" id="fehler"></span></div></form>`;
}
const reiseListe = (l) => `<div class="reisen">${l.map((r) => `<button type="button" data-tat="reise" data-id="${r.id}" style="--c:${r.farbe}" class="${V.seite === 'reisen' && reise()?.id === r.id ? 'an' : ''}"><strong>${esc(r.stadt || r.name)}</strong>${r.land ? `<b>${esc(r.land)}</b>` : ''}<span>${zeitraum(r)}</span>${r.stadt && r.name && r.name !== r.stadt ? `<span>${esc(r.name)}</span>` : ''}<em>${countdown(r)}</em></button>`).join('')}</div>`;

/* ---------- Karte ---------- */
let KARTE = null, STAEDTE = null;
fetch('karte.json').then((r) => r.ok ? r.json() : Promise.reject()).then((k) => { KARTE = k; if (V.seite === 'karte' || V.seite === 'uebersicht') karteMalen(); }).catch(() => melde('Die Karte konnte nicht geladen werden.'));
const klein = (s) => s.toLocaleLowerCase('de').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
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
  return h.concat(sortiert().map((r) => ({ key: 'reisen:' + r.id, art: 'reisen', id: r.id, name: r.name || r.stadt, farbe: r.farbe, kurz: r.stadt || r.name, sub: [r.stadt, zeitraum(r)].filter(Boolean).join(', '), fuss: r.notiz, bild: '', lat: r.lat, lon: r.lon, haus: false })));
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
function invSumme() {
  const l = S.investitionen, monat = summe(l.map((x) => x.monat)), an = new Map();
  for (const x of l) if (x.monat) { const n = x.an.trim() || 'Noch offen', k = klein(n), a = an.get(k) || { n, w: 0 }; a.w += x.monat; an.set(k, a); }
  const leute = [...an.values()].sort((a, b) => b.w - a.w);
  return `<section class="zwei mitte"><div class="gross"><p>Jeden Monat</p><strong>${eur(monat)}</strong><p>${eur(monat * 12)} im Jahr, ${eur(summe(l.map((x) => x.summe)))} investiert</p></div><div><h2>Wer bekommt wie viel im Monat?</h2>${leute.length ? leute.map((a) => `<div class="wer"><span>${esc(a.n)}</span><b class="zahl">${eur(a.w)}</b><i style="width:${a.w / leute[0].w * 100}%"></i></div>`).join('') : '<p class="mut">Sobald du eine Ausschüttung einträgst, siehst du es hier.</p>'}</div></section>`;
}

/* ---------- Seiten ---------- */
const P = {
  uebersicht() {
    const b = teile(), leer = !b.basis && !S.reisen.length, inv = S.investitionen;
    if (leer) return kopf('Mein Traumleben', 'Hier siehst du bald alles auf einen Blick.') + `<section class="leer"><h2>Wie groß ist dein Traumbudget?</h2><form id="startform" class="knoepfe"><input id="startbudget" class="wert" inputmode="numeric" placeholder="10.000.000" aria-label="Traumbudget in Euro" style="width:220px"><button class="voll">Los geht es</button></form>${knopf('beispiele', 'Lieber erst Beispiele ansehen')}</section>`;
    const naechst = naechste()[0], h = iso(new Date());
    return kopf('Mein Traumleben', 'Alles auf einen Blick.') +
      `<div class="zahlen">${[['immobilien', 'Immobilien', S.immobilien.length, eur(b.t[0].wert)], ['autos', 'Autos', S.autos.length, eur(b.t[1].wert)], ['investitionen', 'Monatlich ausgeschüttet', eur(summe(inv.map((x) => x.monat))), `${eur(b.t[2].wert)} investiert`], ['reisen', naechst && naechst.bis >= h ? 'Nächste Reise' : 'Reisen', naechst && naechst.bis >= h ? naechst.stadt || naechst.name : S.reisen.length, naechst && naechst.bis >= h ? countdown(naechst) : 'Noch nichts geplant']].map(([k, t, z, u]) => `<a href="#${k}" class="b-${k}"><span>${t}</span><strong>${esc(z)}</strong><span>${esc(u)}</span></a>`).join('')}</div>
<section>${reihe('Mein Budget', `<label class="budget"><span>Gesamt in Euro</span><input id="budget" class="wert" inputmode="numeric" value="${b.gesamt ? punkt(b.gesamt) : ''}" placeholder="0"></label>`)}<div class="zwei mitte"><div><div id="kreis">${kreis(b)}</div><p id="frei" role="status">${freiText(b)}</p></div><div id="legende">${legende(b)}</div></div></section>
<section>${reihe('Meine Immobilien', '<a class="link" href="#immobilien">Alle ansehen</a>')}${S.immobilien.length ? karten('immobilien', S.immobilien.slice(0, 4), 'vier') : '<p class="mut">Noch keine Immobilie eingetragen.</p>'}</section>
<div class="halb"><section>${reihe('Wo alles steht', '<a class="link" href="#karte">Karte öffnen</a>')}${kartenBox(false)}</section>
<section>${reihe('Meine Reisen', '<a class="link" href="#reisen">Kalender öffnen</a>')}${S.reisen.length ? reiseListe(naechste().slice(0, 4)) : '<p class="mut">Noch keine Reise geplant.</p>'}</section></div>`;
  },
  immobilien: () => ding('immobilien', 'Immobilien', 'Immobilie eintragen', (n) => n === 1 ? '1 Adresse' : `${n} Adressen`, 'Trag dein erstes Traumhaus ein, mit Bild, Stadt und Preis.'),
  autos: () => ding('autos', 'Autos', 'Auto eintragen', (n) => n === 1 ? '1 Auto' : `${n} Autos`, 'Trag dein erstes Traumauto ein, mit Bild und Preis.'),
  investitionen() {
    const l = S.investitionen;
    return kopf('Investitionen', 'Klicke in ein Feld und schreib los. Alles speichert sich von selbst.', knopf('kachel', 'Investition eintragen', 'voll')) +
      (l.length ? `<div id="invsumme">${invSumme()}</div><div class="inv">${l.map((x) => `<article style="--c:${x.farbe}"><input class="titel" data-inv="${x.id}" data-f="name" value="${esc(x.name)}" placeholder="Überschrift" aria-label="Überschrift" maxlength="60">
${[['summe', 'Investiert', 1], ['monat', 'Ausschüttung im Monat', 1], ['an', 'Geht an', 0]].map(([k, t, geld]) => `<div class="feld"><label for="${k}-${x.id}">${t}</label>${geld ? `<div class="euro"><input id="${k}-${x.id}" class="wert" data-inv="${x.id}" data-f="${k}" value="${x[k] ? punkt(x[k]) : ''}" placeholder="0" inputmode="numeric"><span>€</span></div>` : `<input id="${k}-${x.id}" data-inv="${x.id}" data-f="${k}" value="${esc(x[k])}" placeholder="z. B. Mama" maxlength="60" list="leute">`}</div>`).join('')}
<div class="unten">${farbwahl(x.farbe, x.id)}${loesch('investitionen:' + x.id)}</div></article>`).join('')}</div><datalist id="leute">${[...new Set(l.map((x) => x.an.trim()).filter(Boolean))].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`
        : '<section class="leer"><p>Trag deine erste Investition ein: wie viel du anlegst, was jeden Monat ausgeschüttet wird und wer es bekommt.</p></section>');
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
      (r ? `<section id="tagebuch" style="--c:${r.farbe}"><div class="reihe" style="margin:0"><h2>Reisetagebuch: ${esc(r.stadt || r.name)}</h2><div class="knoepfe">${knopf('aendern', 'Reise ändern', 'link', `data-art="reisen" data-id="${r.id}"`)}${loesch('reisen:' + r.id, 'Reise löschen')}</div></div><p class="mut" style="margin-bottom:12px">${[r.land, r.name !== r.stadt && r.name, zeitraum(r), r.notiz, r.kosten && eur(r.kosten)].filter(Boolean).map(esc).join(', ')}</p>${Array.from({ length: dauer(r) }, (_, i) => tagHtml(r, i)).join('')}</section>` : '');
  }
};
const reiseAm = (t) => S.reisen.filter((x) => x.von <= t && x.bis >= t);
function jahrHtml(J) {
  const H = iso(new Date()), akt = reise()?.id;
  return `<div class="jahr">${MONATE.map((name, m) => {
    let z = '<span></span>'.repeat((new Date(J, m, 1).getDay() + 6) % 7); const da = new Set();
    for (let d = 1; d <= new Date(J, m + 1, 0).getDate(); d++) { const t = iso(new Date(J, m, d)), l = reiseAm(t), x = l.find((y) => y.id === akt) || l[0]; if (x) da.add(x.stadt || x.name); z += `<span class="${x ? 'r' : ''} ${t === H ? 'heute' : ''}" ${x ? `style="--c:${x.farbe}"` : ''}>${d}</span>`; }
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
      return `<button type="button" data-tat="kalender" data-id="${x.id}" data-n="${tageZw(datum(x.von), plus(a, s))}" class="${x.von < von ? 'weiterl' : ''} ${x.bis > bis ? 'weiterr' : ''}" style="--c:${x.farbe};grid-column:${s + 1}/${e + 2};grid-row:${z + 2}" title="${esc(x.stadt || x.name)}, ${zeitraum(x)}">${esc(x.stadt || x.name)}</button>`;
    }).join('');
    html += `<div class="woche">${zahlen}${balken}</div>`;
  }
  return html + '</div>';
}
function tagHtml(r, i) {
  const t = r.tage[i], d = plus(datum(r.von), i), auf = V.tag === i;
  return `<div class="tag" id="tag-${i}"><div><h3>Tag ${i + 1}</h3><p class="mut klein">${WTAG[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]}</p></div><div>${auf
    ? `<form id="tagform" data-n="${i}" style="display:flex;flex-direction:column;gap:12px">${feld('t-titel', 'Überschrift', t?.titel || '', 'maxlength="80" placeholder="Ankommen"')}<div class="feld"><label for="t-text">Was machen wir? Jede Zeile ist ein Punkt.</label><textarea id="t-text">${esc((t?.zeilen || []).join('\n'))}</textarea></div><div class="knoepfe"><button class="voll">Speichern</button>${knopf('tagzu', 'Abbrechen')}</div></form>`
    : `${t?.titel ? `<h4>${esc(t.titel)}</h4>` : ''}${t?.zeilen.length ? t.zeilen.map((z) => `<p>${esc(z)}</p>`).join('') : t?.titel ? '' : '<p class="mut">Noch nichts geplant.</p>'}${knopf('tagauf', t ? 'Tag bearbeiten' : 'Tag planen', 'link', `data-n="${i}" aria-label="Tag ${i + 1} ${t ? 'bearbeiten' : 'planen'}"`)}`}</div></div>`;
}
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
function malen() {
  document.body.dataset.seite = V.seite;
  $('#menue').innerHTML = SEITEN.map(([k, t, d]) => `<a href="#${k}" class="b-${k}" ${V.seite === k ? 'aria-current="page"' : ''}>${icon(d)}<span>${t}</span></a>`).join('');
  $('#seite').innerHTML = P[V.seite](); fuss(); karteMalen();
  const g = $('.weltkarte.gross'); if (g) karteBedienen(g);
}
function wechsel() {
  const k = location.hash.slice(1), n = SEITEN.some((s) => s[0] === k) ? k : 'uebersicht';
  if (n !== V.seite) { formZu(); V.tag = V.frage = V.setzen = V.sicht = null; V.jahr = V.monat = null; V.seite = n; malen(); window.scrollTo({ top: 0, behavior: 'instant' }); $('h1').focus({ preventScroll: true }); }
}
function gehe(k) { if (V.seite === k) malen(); else { history.pushState(null, '', '#' + k); wechsel(); } }
function formZu() { if (V.form?.vorschau) URL.revokeObjectURL(V.form.vorschau); V.form = null; }
function formLesen() { const f = V.form; if (!f || !$('#form')) return; for (const [id, k] of [['f-name', 'name'], ['f-stadt', 'stadt'], ['f-stadt2', 'stadt'], ['f-ort', 'ort'], ['f-status', 'status'], ['f-notiz', 'notiz'], ['f-land', 'land'], ['f-von', 'von'], ['f-bis', 'bis']]) { const e = $('#' + id); if (e) f[k] = e.value.trim(); } if ($('#f-preis')) f.preis = zahl($('#f-preis').value); if ($('#f-kosten')) f.kosten = zahl($('#f-kosten').value); const c = $('#form [name=farbe]:checked'); if (c) f.farbe = c.value; }
function formAuf(art, x) {
  formZu(); V.frage = null; V.form = x ? { ...x, art } : { art, name: '', stadt: '', ort: '', status: '', notiz: '', preis: 0, bild: '', von: '', bis: '', land: '', kosten: 0, farbe: naechsteFarbe(S.reisen) };
  if (V.form.lat != null) V.form.ortVon = V.form.stadt;
  gehe(art); $('#form').scrollIntoView({ block: 'start' }); (art === 'reisen' ? $('#f-stadt') : $('#f-name')).focus({ preventScroll: true });
}

/* ---------- Klicks ---------- */
const T = {
  neu: (d) => formAuf(d.art), aendern: (d) => { const x = finde(d.art + ':' + d.id); if (x) formAuf(d.art, x); },
  abbrechen: () => { formZu(); malen(); },
  bildraus: () => { formLesen(); if (V.form.vorschau) URL.revokeObjectURL(V.form.vorschau); Object.assign(V.form, { vorschau: '', blob: null, ohneBild: true }); malen(); },
  fragen: (d) => { V.frage = d.key; formLesen(); malen(); $(`[data-tat="loeschen"][data-key="${d.key}"],[data-tat="leeren"]`)?.focus(); },
  loeschen: (d) => { const [a, id] = d.key.split(':'), x = finde(d.key); V.frage = null; S[a] = S[a].filter((y) => y.id !== id); if (V.form?.id === id) formZu(); if (a === 'reisen') { V.reise = V.tag = null; } if (sichern()) { melde('Gelöscht.'); if (x?.bild) bildWeg(x.bild); } malen(); },
  kachel: () => { const x = { id: neuId(), name: '', summe: 0, monat: 0, an: '', farbe: naechsteFarbe(S.investitionen) }; S.investitionen.push(x); sichern(); malen(); const e = $(`.titel[data-inv="${x.id}"]`); e.focus(); e.scrollIntoView({ block: 'center' }); },
  reise: (d) => { V.reise = d.id; V.jahr = V.monat = V.tag = V.frage = null; if (V.seite !== 'reisen') gehe('reisen'); else malen(); },
  kalender: (d) => { V.reise = d.id; V.tag = V.frage = null; malen(); $('#tag-' + d.n)?.scrollIntoView({ block: 'start' }); },
  blaettern: (d) => { V.jahr = +d.j; V.monat = +d.m; malen(); }, ansicht: (d) => { V.ansicht = d.k; malen(); }, monatauf: (d) => { V.monat = +d.m; V.ansicht = 'monat'; malen(); $('.kalender').scrollIntoView({ block: 'nearest' }); }, tagauf: (d) => { V.tag = +d.n; malen(); $('#t-titel').focus(); }, tagzu: () => { V.tag = null; malen(); },
  pin: (d) => { V.pin = d.key; if (V.seite === 'karte') malen(); else gehe('karte'); },
  setzen: (d) => { V.setzen = V.pin = d.key; malen(); window.scrollTo({ top: 0 }); }, nichtsetzen: () => { V.setzen = null; malen(); },
  zoom: (d) => { V.sicht.w *= +d.f; karteMalen(); }, sicht: (d) => { V.sicht = d.s === 'welt' ? { x: 1000, y: 800, w: 2000 } : null; karteMalen(); },
  beispiele: () => { S = beispiele(); sichern(); malen(); }, leeren: async () => { const alt = [...S.immobilien, ...S.autos].map((x) => x.bild); S = start(); V.frage = null; V.reise = null; sichern(); gehe('uebersicht'); for (const b of alt) await bildWeg(b); },
  export: exportieren, importnein: () => { V.import = null; fuss(); }, importja: importieren
};
document.addEventListener('click', (e) => {
  if (!e.target.closest('#stadtbox')) trefferZu();
  const b = e.target.closest('[data-tat]'); if (b) { T[b.dataset.tat](b.dataset); return; }
  if (V.frage && !e.target.closest('input,label,a,textarea')) { V.frage = null; formLesen(); malen(); }
});
document.addEventListener('mouseover', (e) => hervor(e.target)); document.addEventListener('focusin', (e) => hervor(e.target));
function hervor(el) { const m = $('#mitte'); if (!m) return; const x = el.closest?.('[data-i]'), i = x ? +x.dataset.i : null; if (m.dataset.i === String(i)) return; m.dataset.i = String(i); m.innerHTML = mitte(teile(), i); document.querySelectorAll('.kreis [data-i]').forEach((c) => c.setAttribute('stroke-width', +c.dataset.i === i ? 52 : 44)); document.querySelectorAll('.liste a').forEach((a) => a.classList.toggle('an', +a.dataset.i === i)); }
document.addEventListener('input', (e) => {
  const el = e.target, d = el.dataset;
  if (d.inv) { const x = finde('investitionen:' + d.inv); if (!x) return; x[d.f] = el.classList.contains('wert') ? zahl(el.value) : el.value; sichern(); $('#invsumme').innerHTML = invSumme(); }
  if (el.id === 'budget') { S.budget = zahl(el.value); sichern(); const b = teile(); $('#kreis').innerHTML = kreis(b); $('#legende').innerHTML = legende(b); $('#frei').textContent = freiText(b); }
  if (el.id === 'f-stadt') { V.form.lat = V.form.lon = undefined; V.form.ortVon = null; trefferAuf(el.value); if (!STAEDTE) staedte.then(() => { if ($('#f-stadt') === el) trefferAuf(el.value); }); }
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.dataset.farbe) { const x = finde('investitionen:' + el.dataset.farbe); x.farbe = el.value; sichern(); el.closest('article').style.setProperty('--c', el.value); }
  if (el.classList.contains('wert')) { const n = zahl(el.value); el.value = n ? punkt(n) : ''; }
  if (el.id === 'f-von' && el.value && (!$('#f-bis').value || $('#f-bis').value < el.value)) $('#f-bis').value = el.value;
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
  if (e.target.id === 'tagform') {
    const r = reise(), n = +e.target.dataset.n, titel = $('#t-titel').value.trim(), zeilen = $('#t-text').value.split('\n').map((z) => z.trim()).filter(Boolean);
    if (titel || zeilen.length) r.tage[n] = { titel, zeilen }; else delete r.tage[n];
    V.tag = null; if (sichern()) melde('Gespeichert.'); malen(); return;
  }
  if (e.target.id === 'startform') { const n = zahl($('#startbudget').value); if (!n) { $('#startbudget').focus(); return; } S.budget = n; sichern(); malen(); return; }
  if (e.target.id !== 'form' || V.form.laeuft) return;
  formLesen(); const f = V.form, fehler = (t, id) => { $('#fehler').textContent = t; $(id).focus(); };
  if (f.art === 'reisen' && !f.name) f.name = f.stadt;
  if (!f.name) return f.art === 'reisen' ? fehler('Bitte eine Stadt oder einen Titel eintragen.', '#f-stadt') : fehler('Bitte einen Namen eintragen.', '#f-name');
  if (f.art === 'reisen') {
    if (!f.von) return fehler('Bitte den ersten Tag wählen.', '#f-von');
    if (!f.bis || f.bis < f.von) return fehler('Der letzte Tag muss nach dem ersten liegen.', '#f-bis');
    if (dauer(f) > 366) return fehler('Eine Reise kann höchstens ein Jahr dauern.', '#f-bis');
  }
  f.laeuft = true;
  if (f.art !== 'autos' && f.stadt && f.lat == null) { await staedte; const q = klein(f.stadt), s = STAEDTE.find((x) => x.s === q || x.a === q); if (s) { f.lat = s.lat; f.lon = s.lon; if (f.art === 'reisen' && !f.land) f.land = landName(s.land); } }
  const alt = f.id ? finde(f.art + ':' + f.id) : null, altBild = alt?.bild || '';
  let bild = f.ohneBild ? '' : altBild;
  if (f.blob) { bild = 'b' + neuId(); try { await idb('readwrite', (s) => s.put(f.blob, bild)); urls[bild] = URL.createObjectURL(f.blob); } catch (_) { f.laeuft = false; return fehler('Das Bild passt nicht mehr in den Speicher des Browsers.', '#f-name'); } }
  const x = pruefen({ [f.art]: [{ ...f, id: f.id || neuId(), bild, tage: alt?.tage || {} }] })[f.art][0];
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
  for (const x of [...S.immobilien, ...S.autos]) if (x.bild && !x.bild.startsWith('bilder/')) {
    try { const b = await idb('readonly', (s) => s.get(x.bild)); if (b) bilder[x.bild] = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); }); } catch (_) { melde('Ein Bild konnte nicht gesichert werden.', 6000); return; }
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
    for (const x of [...neu.immobilien, ...neu.autos]) if (x.bild && !x.bild.startsWith('bilder/')) {
      const d = o.bilder?.[x.bild];
      if (typeof d === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(d)) { const [, m, b64] = d.match(/^data:([^;]+);base64,(.*)$/s), b = new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: m }); const n = namen[x.bild] ||= 'b' + neuId(); await idb('readwrite', (s) => s.put(b, n)); x.bild = n; } else x.bild = '';
    }
    const alt = S; S = neu; if (!sichern()) { S = alt; malen(); return; }
    for (const x of [...alt.immobilien, ...alt.autos]) await bildWeg(x.bild);
    formZu(); V.reise = V.pin = V.sicht = V.tag = V.jahr = V.monat = null; await ladeBilder(); malen(); melde('Sicherung geladen.');
  } catch (_) { malen(); melde('Die Sicherung konnte nicht geladen werden. Deine Daten sind unverändert.', 7000); }
}

/* ---------- Beispiele ---------- */
function beispiele() {
  const h = (name, stadt, ort, preis, status, bild, lat, lon) => ({ id: neuId(), name, stadt, ort, preis, status, bild: `bilder/${bild}.svg`, lat, lon });
  const o = start(); o.budget = 1e7;
  const inv = (name, summe, monat, an, i) => ({ id: neuId(), name, summe, monat, an, farbe: FARBEN[i][0] });
  const J = new Date().getFullYear() + 1;
  return pruefen({
    ...o, beispiel: true,
    investitionen: [inv('Aktienfonds', 15e5, 45e2, 'Mich', 5), inv('Mietshaus', 9e5, 32e2, 'Mama und Papa', 3), inv('Festgeld', 4e5, 9e2, 'Meine Schwester', 6), inv('Startup einer Freundin', 1e5, 0, '', 1)],
    immobilien: [h('Mein Haus', 'Hamburg', 'Blankenese', 185e4, 'Traum', 'haus-hamburg', 53.55, 9.99), h('Haus meiner Eltern', 'Antalya', 'Lara', 78e4, 'Geplant', 'haus-antalya', 36.91, 30.7), h('Stadtwohnung', 'New York', 'Brooklyn', 115e4, 'Traum', 'wohnung-newyork', 40.71, -74.01), h('Ferienwohnung', 'Lissabon', 'Alfama', 57e4, 'Traum', 'wohnung-lissabon', 38.72, -9.13)],
    autos: [h('Sportwagen', 'Dunkelblau', '', 145e3, 'Traum', 'auto-coupe'), h('Geländewagen', 'Salbeigrün, mit Dachträger', '', 165e3, 'Traum', 'auto-gelaende'), h('Reisebus', 'Blau-weiß, zum Campen', '', 7e4, 'Geplant', 'auto-bus'), h('Kleiner Stadtwagen', 'Ziegelrot mit weißem Dach', '', 4e4, 'Traum', 'auto-klein')],
    reisen: [
      { name: 'Mit meinen Eltern', stadt: 'Istanbul', land: 'Türkei', kosten: 6e3, farbe: FARBEN[0][0], notiz: '', von: `${J}-02-12`, bis: `${J}-02-15`, lat: 41.01, lon: 28.95, tage: {} },
      { name: 'Eine Woche Großstadt', stadt: 'New York', land: 'USA', kosten: 18e3, farbe: FARBEN[5][0], notiz: 'Eine Woche in der eigenen Wohnung', von: `${J}-05-10`, bis: `${J}-05-16`, lat: 40.71, lon: -74.01, tage: {
        0: { titel: 'Ankommen', zeilen: ['Flug nach New York', 'Schlüssel holen, Koffer auspacken in Brooklyn', 'Abends am Wasser entlang mit Blick auf Manhattan'] }, 1: { titel: 'Manhattan zu Fuß', zeilen: ['Grand Central und Bryant Park', 'Sonnenuntergang vom Empire State Building'] }, 2: { titel: 'Kunst und Park', zeilen: ['Vormittags ins MoMA', 'Nachmittags durch den Central Park'] } } },
      { name: 'Zwei Wochen Herbst', stadt: 'Tokio', land: 'Japan', kosten: 32e3, farbe: FARBEN[7][0], notiz: 'Mit Kyoto', von: `${J}-10-01`, bis: `${J}-10-14`, lat: 35.69, lon: 139.69, tage: {} }]
  });
}

window.addEventListener('hashchange', wechsel); window.addEventListener('popstate', wechsel);
let breit; window.addEventListener('resize', () => { clearTimeout(breit); breit = setTimeout(karteMalen, 80); });
window.addEventListener('storage', (e) => { if (e.key === KEY && e.newValue && !V.form && V.tag == null) { try { S = pruefen(JSON.parse(e.newValue)); ladeBilder().then(malen); } catch (_) { /* andere Version */ } } });
ladeBilder().then(() => { const k = location.hash.slice(1); if (SEITEN.some((s) => s[0] === k)) V.seite = k; malen(); if (kaputt) melde('Deine Daten waren beschädigt. Lade am besten deine letzte Sicherung.', 9000); });
