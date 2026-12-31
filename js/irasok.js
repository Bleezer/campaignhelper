// A játékosok írásai és képei. A Krónikában időrendben állnak, és megjelennek a helyük, NPC-jük vagy gombostűjük kártyáján is.
// Piszkozatot csak a szerző lát (a DM sem), a közzétettet az egész csapat. Szerkeszteni a szerző tud.
import { api, kepCim } from './api.js';
import { uj } from './elem.js';
import { kepMezo } from './kepfeltoltes.js';
import { proza, nagyithato } from './szoveg.js';
import { doltBeillesztes } from './beillesztes.js';

const nap = d => new Date(d + 'T12:00').toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' });
const honap = d => new Date(d + 'T12:00').toLocaleDateString('hu-HU', { year: 'numeric', month: 'long' });
const gomb = (szoveg, onclick, className = 'kis') => uj('button', szoveg, { type: 'button', className, onclick });
const olvasottHely = () => 'kampany.olvasott.' + api.id;
const lato = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { lato.unobserve(e.target); kepCim(e.target.dataset.ut).then(c => e.target.src = c, () => {}); } });   // a kis képek csak akkor töltődnek le, ha látszanak

export class Irasok {
  // helyek: [[hely, városId|null]]. A lap(l) kirak egy lapot a Krónikába, a jegyzetek a gombostűkhöz kell.
  constructor({ profilok, szemelyek }, helyek, jegyzetek, valtozott) {
    Object.assign(this, { profilok, szemelyek, helyek, jegyzetek, valtozott, lista: new Map(), elolFriss: true });
    this.en = profilok.get(api.id); try { this.olvasott = new Set(JSON.parse(localStorage.getItem(olvasottHely())) || []); } catch { this.olvasott = new Set(); }
  }

  // ---------- Adatok ----------
  // Előbb csak a verziószámokat kérjük el, és csak a megváltozott írásokat töltjük le.
  async betolt() {
    if (!this.lista.size) { for (const r of await api.olvas('iras')) this.lista.set(r.id, r); return this.lista.size > 0; }
    const most = new Map((await api.olvas('iras', '', 'id,verzio')).map(r => [r.id, r.verzio])), kell = [...most].filter(([id, v]) => this.lista.get(id)?.verzio !== v).map(([id]) => id); let mas = kell.length > 0;
    for (const id of [...this.lista.keys()]) if (!most.has(id)) { this.lista.delete(id); mas = true; }
    for (let i = 0; i < kell.length; i += 50) for (const r of await api.olvas('iras', `id=in.(${kell.slice(i, i + 50)})`)) this.lista.set(r.id, r);
    return mas;
  }
  async #modosit(i, valtozas) {
    const r = await api.modosit('iras', i, valtozas); if (r) { this.lista.set(r.id, r); return r; }
    const [friss] = await api.olvas('iras', 'id=eq.' + i.id); if (friss) this.lista.set(friss.id, friss); else this.lista.delete(i.id); return null;
  }

  #enyem(i) { return i.szerzo === api.id; }
  #irhato(i) { return this.#enyem(i) || (i.feltolto === api.id && !!i.kozzeteve); }
  #uj(i) { return !!i.kozzeteve && !this.#enyem(i) && i.feltolto !== api.id && !this.olvasott.has(i.id); }
  #nev(id) { return this.profilok.get(id)?.nev ?? 'ismeretlen'; }
  // Időrendben, a legrégebbivel az elején
  #sorban(szuro = () => true) { return [...this.lista.values()].filter(i => !i.torolve && szuro(i)).sort((a, b) => a.datum.localeCompare(b.datum) || a.letrehozva.localeCompare(b.letrehozva)); }
  vanUj() { return [...this.lista.values()].some(i => !i.torolve && this.#uj(i)); }
  vanTu(j) { return this.#sorban(i => i.tu_id === j.id).length > 0; }
  vanItt(h) {
    const npck = new Set(h.npck.map(n => n.id)); if (this.#sorban(i => i.hely_id === h.id || npck.has(i.npc_id)).length) return true;
    return !!h.terkep && (this.helyek.some(([x, v]) => v === h.terkep && this.vanItt(x)) || this.#sorban(i => this.jegyzetek.tu(i.tu_id)?.terkep_id === h.terkep).length > 0);
  }
  // Hol játszódik? { nev, hely, varos } vagy { nev, tu } vagy null
  #hol(i) {
    if (i.tu_id) { const tu = this.jegyzetek.tu(i.tu_id); return tu && { nev: tu.cim || 'Gombostű', tu }; }
    for (const [hely, varos] of this.helyek) { if (hely.id === i.hely_id) return { nev: hely.nev, hely, varos }; const n = i.npc_id && hely.npck.find(n => n.id === i.npc_id); if (n) return { nev: n.nev, hely, varos }; }
    const n = i.npc_id && this.szemelyek.find(n => n.id === i.npc_id); return n ? { nev: n.nev } : null;
  }

  // ---------- Lista ----------
  #sor(i, helyNelkul) {
    const b = uj('button', '', { type: 'button', className: 'irassor', onclick: () => this.nyit(this.lapja(i.id)) }), sz = uj('span', '', { className: 'irasszoveg' }), hol = !helyNelkul && this.#hol(i);
    if (i.kepek[0]) { const k = uj('img', '', { alt: '' }); k.dataset.ut = i.kepek[0]; lato.observe(k); b.append(k); }
    const cim = uj('b', i.cim); if (this.#uj(i)) cim.append(uj('i', 'új', { className: 'ujjel' })); if (!i.kozzeteve) cim.append(uj('i', 'piszkozat', { className: 'ujjel piszkozat' }));
    sz.append(cim, uj('span', [this.#nev(i.szerzo), nap(i.datum), hol?.nev].filter(Boolean).join(' · '), { className: 'meta' })); b.append(sz); return b;
  }
  // Egy hely, NPC vagy gombostű írásai a kártyán. cel: { hely_id } | { npc_id } | { tu_id }
  doboz(cel, csakHaVan) {
    const [m, v] = Object.entries(cel)[0], itt = this.#sorban(i => i[m] === v); if (csakHaVan && !itt.length) return null;
    const d = uj('section', '', { className: 'irasok' }); if (itt.length) d.append(uj('h4', 'Írások és képek'), ...itt.map(i => this.#sor(i, true)));
    d.append(gomb('+ Írás vagy kép', () => this.nyit(this.urlapja(null, cel)), 'mellek')); return d;
  }

  // ---------- Lapok a Krónikába: { id, cim, rajzol(doboz) } ----------
  menu() {
    const db = (nev, n) => `${nev} (${n})`, l = [this.idorend()], kint = this.#sorban(i => i.kozzeteve);
    for (const p of [...this.profilok.values()].sort((a, b) => a.nev.localeCompare(b.nev, 'hu'))) { const n = kint.filter(i => i.szerzo === p.id).length; if (n) l.push({ ...this.idorend('szerzo-' + p.id, p.nev, i => i.kozzeteve && i.szerzo === p.id), felirat: db(p.nev, n) }); }
    const p = this.#sorban(i => !i.kozzeteve).length, t = [...this.lista.values()].filter(i => i.torolve).length;
    if (p) l.push({ ...this.idorend('piszkozat', 'Piszkozataim', i => !i.kozzeteve, 'Ezeket csak te látod, a DM sem.'), felirat: db('Piszkozataim', p) });
    if (t) l.push({ id: 'irasok-torolt', cim: 'Törölt írások', felirat: db('Törölt írások', t), rajzol: c => this.#toroltek(c) });
    return l;
  }
  idorend(id = 'mind', cim = 'Időrendben', szuro, alcim) {
    return { id: 'irasok-' + id, cim, rajzol: c => {
      const mind = this.#sorban(szuro), fej = uj('div', '', { className: 'irasfej' }); if (this.elolFriss) mind.reverse();
      fej.append(gomb('+ Új írás vagy kép', () => this.nyit(this.urlapja()), 'fo'));
      if (mind.length > 1) fej.append(gomb(this.elolFriss ? 'Legfrissebb elöl ⇅' : 'Legrégebbi elöl ⇅', () => { this.elolFriss = !this.elolFriss; this.nyit(this.idorend(id, cim, szuro, alcim)); }));
      c.append(uj('h2', id === 'mind' ? 'Írások és képek' : cim)); if (alcim) c.append(uj('p', alcim, { className: 'ures' })); c.append(fej);
      if (!mind.length) c.append(uj('p', 'Még nincs itt semmi.', { className: 'ures' }));
      let elozo; for (const i of mind) { const h = honap(i.datum); if (h !== elozo) c.append(uj('h4', elozo = h)); c.append(this.#sor(i)); }
    } };
  }
  #toroltek(c) {
    c.append(uj('h2', 'Törölt írások'));
    for (const i of [...this.lista.values()].filter(i => i.torolve)) {
      const d = uj('div', '', { className: 'jegyzet toroltiras' }), g = uj('div', '', { className: 'gombok' }), hiba = uj('p', '', { className: 'hiba', hidden: true });
      const probal = async (b, f) => { b.disabled = true; hiba.hidden = true; try { await f(); this.valtozott(); } catch (x) { hiba.textContent = x.message; hiba.hidden = false; b.disabled = false; } };
      const vegleg = gomb('Végleges törlés', () => { if (!vegleg.dataset.biztos) { vegleg.dataset.biztos = 1; vegleg.textContent = 'Végleg törlöd? Nem vonható vissza.'; return; } probal(vegleg, () => this.#vegleg(i)); });
      g.append(gomb('Visszaállítás', e => probal(e.target, () => this.#modosit(i, { torolve: null }))), vegleg);
      d.append(uj('b', i.cim), uj('p', `${this.#nev(i.szerzo)} · ${nap(i.datum)}`, { className: 'meta' }), g, hiba); c.append(d);
    }
  }
  // Az írás, a korábbi változatai és a képei is eltűnnek. Előbb a képek mennek, mert a jogot rájuk az írás adja.
  async #vegleg(i) {
    const regi = await api.olvas('naplo', `tabla=eq.iras&sor_id=eq.${i.id}`), kepek = new Set([i, ...regi.map(n => n.regi)].flatMap(r => r.kepek || []).filter(k => k.startsWith('irasok/')));
    for (const x of this.lista.values()) if (x.id !== i.id) for (const k of x.kepek) kepek.delete(k);
    await api.torolFajl([...kepek]); if (!await api.torol('iras', i.id)) throw Error('Nem sikerült törölni. Lehet, hogy közben visszaállították.'); this.lista.delete(i.id);
  }

  lapja(id) { return { id: 'iras-' + id, rajzol: c => this.#olvaso(c, id) }; }
  #olvaso(c, id) {
    const i = this.lista.get(id); if (!i || i.torolve) return this.idorend().rajzol(c);
    if (i.kozzeteve && !this.olvasott.has(id)) { this.olvasott.add(id); try { localStorage.setItem(olvasottHely(), JSON.stringify([...this.olvasott])); } catch { /* akkor legközelebb is újnak látszik */ } queueMicrotask(() => this.jelez?.()); }
    const lap = uj('div', '', { className: 'iras' }), hol = this.#hol(i), [borito, ...tobbi] = i.kepek, kep = (k, n) => nagyithato(k, `${i.cim}, ${n}. kép`);
    lap.append(uj('h2', i.cim), uj('p', `${this.#nev(i.szerzo)} · ${nap(i.datum)}`, { className: 'meta' })); if (!i.kozzeteve) lap.append(uj('p', 'Piszkozat: csak te látod, a DM sem.', { className: 'ures' }));
    if (borito) lap.append(kep(borito, 1)); lap.append(...proza(i.szoveg), ...tobbi.map((k, n) => kep(k, n + 2)));
    const g = uj('div', '', { className: 'gombok' }), hiba = uj('p', '', { className: 'hiba', hidden: true });
    const probal = async (b, v) => { b.disabled = true; hiba.hidden = true; try { if (await this.#modosit(i, v)) return this.valtozott(); hiba.textContent = 'Közben megváltozott. Nyisd meg újra, és próbáld ismét.'; } catch (x) { hiba.textContent = x.message; } hiba.hidden = false; b.disabled = false; };
    if (hol?.hely || hol?.tu) lap.append(gomb(`Mutasd a térképen: ${hol.nev}`, () => this.ugras(hol), 'mellek'));
    if (this.#irhato(i)) {
      g.append(gomb('Szerkesztés', () => this.nyit(this.urlapja(i))));
      const t = gomb('Törlés', () => { if (!t.dataset.biztos) { t.dataset.biztos = 1; t.textContent = 'Biztosan törlöd?'; return; } probal(t, { torolve: new Date().toISOString() }); });
      if (this.#enyem(i) && i.kozzeteve) g.append(gomb('Vissza piszkozatba', e => probal(e.target, { kozzeteve: null }))); g.append(t);
      if (this.#enyem(i) && i.verzio > 1) g.append(gomb('Korábbi változatok', async e => { e.target.disabled = true; try { lap.append(await this.#elozmeny(i, probal)); } catch (x) { hiba.textContent = x.message; hiba.hidden = false; e.target.disabled = false; } }));
    }
    lap.append(g, hiba);
    if (i.kozzeteve) { const s = this.#sorban(x => x.kozzeteve), n = s.findIndex(x => x.id === id), lapoz = uj('nav', '', { className: 'lapozo' }); lapoz.setAttribute('aria-label', 'Lapozás időrendben');
      if (s[n - 1]) lapoz.append(gomb('‹ ' + s[n - 1].cim, () => this.nyit(this.lapja(s[n - 1].id)))); if (s[n + 1]) lapoz.append(gomb(s[n + 1].cim + ' ›', () => this.nyit(this.lapja(s[n + 1].id)), 'kis kovetkezo')); lap.append(lapoz); }
    c.append(lap);
  }
  async #elozmeny(i, probal) {
    const d = uj('div', '', { className: 'elozmeny' }); let elozo = i;
    for (const { regi: r } of await api.olvas('naplo', `tabla=eq.iras&sor_id=eq.${i.id}&order=id.desc&limit=30`)) {
      if (r.cim === elozo.cim && r.szoveg === elozo.szoveg) continue; elozo = r;
      const s = uj('details'); s.append(uj('summary', `${new Date(r.modositva).toLocaleString('hu-HU', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · ${r.cim}`), ...proza(r.szoveg), gomb('Ezt állítsd vissza', e => probal(e.target, { cim: r.cim, szoveg: r.szoveg }))); d.append(s);
    }
    if (!d.childNodes.length) d.append(uj('p', 'Nincs korábbi szöveg.', { className: 'meta' })); return d;
  }

  // ---------- Űrlap ----------
  // i: szerkesztett írás, vagy null. cel: ahonnan indult, például { hely_id }
  urlapja(i, cel) { return { id: 'iras-urlap', cim: 'Írás', rajzol: c => this.#urlap(c, i, cel) }; }
  #urlap(c, i, cel) {
    const f = uj('form', '', { className: 'urlap iras' }), hiba = uj('p', '', { className: 'hiba', hidden: true }); hiba.setAttribute('role', 'alert');
    const szol = s => { hiba.textContent = s; hiba.hidden = false; hiba.scrollIntoView({ block: 'nearest' }); }, mezo = (nev, m) => { const l = uj('label', nev); l.append(m); return l; };
    const cim = uj('input', '', { required: true, maxLength: 120, value: i?.cim || '', autocomplete: 'off' }), sz = uj('textarea', '', { rows: 16, maxLength: 200000, value: i?.szoveg || '' }); doltBeillesztes(sz);
    const datum = uj('input', '', { type: 'date', required: true, value: i?.datum || new Date().toLocaleDateString('sv') }), hova = this.#hova(i || cel || {}), kepek = kepMezo(i?.kepek || [], 'irasok');
    f.append(uj('h2', i ? 'Szerkesztés' : 'Új írás vagy kép'), mezo('Cím', cim), mezo('Szöveg (képhez elhagyható)', sz), uj('p', 'Üres sor: új bekezdés. *Csillagok között*: dőlt betű. „# ” a sor elején: alcím.', { className: 'meta' }), kepek.elem, mezo('Hová tartozik?', hova), mezo('Mikor készült?', datum));
    const tuJel = uj('p', 'Ez a te sárga gombostűd, a többiek nem látják. Közzétételkor kék, vagyis közös lesz, a szövegével együtt.', { className: 'meta' }); f.append(tuJel);
    let szerzo; if (this.en.dm && (!i || i.feltolto === api.id) && (!i || i.kozzeteve)) { szerzo = uj('select'); szerzo.append(...[...this.profilok.values()].map(p => uj('option', p.id === api.id ? `${p.nev} (én)` : p.nev, { value: p.id, selected: p.id === (i?.szerzo ?? api.id) }))); f.append(mezo('Szerző', szerzo)); }
    const ki = () => szerzo?.value ?? i?.szerzo ?? api.id, kint = !!i?.kozzeteve, fo = uj('button', kint ? 'Mentés' : 'Közzététel', { className: 'fo' }), piszk = gomb('Mentés piszkozatként', () => f.reportValidity() && ment(false), 'mellek'), gombok = uj('div', '', { className: 'gombok' });
    const sargaTu = () => { const [m, v] = hova.value.split(':'), j = m === 'tu_id' && this.jegyzetek.tu(v); return j && j.fajta === 'sajat' ? j : null; };
    const igazit = () => { tuJel.hidden = !sargaTu(); piszk.hidden = kint || ki() !== api.id; }; igazit();
    f.oninput = () => { f.piszkos = true; f.biztos = false; igazit(); };
    // Mentetlen szöveget elsőre nem dobunk el
    f.elengedi = () => { if (kepek.fut) { szol('Várd meg, amíg a képek feltöltődnek.'); return false; } if (!f.biztos && (f.piszkos || JSON.stringify(kepek.ertek()) !== JSON.stringify(i?.kepek || []))) { f.biztos = true; szol('Ez még nincs elmentve. Ha mégis eldobod, kattints még egyszer.'); return false; } return true; };
    gombok.append(fo, piszk, gomb('Mégse', () => this.nyit(i ? this.lapja(i.id) : this.idorend()), 'mellek')); f.append(hiba, gombok);
    const ment = async kozze => {
      hiba.hidden = true; if (kepek.fut) return szol('Várd meg, amíg a képek feltöltődnek.');
      if (!cim.value.trim()) return cim.focus(); if (kozze && !sz.value.trim() && !kepek.ertek().length) return szol('Írj szöveget, vagy tegyél fel egy képet.');
      const [m, v] = hova.value.split(':'), sor = { cim: cim.value.trim(), szoveg: sz.value.trim(), kepek: kepek.ertek(), datum: datum.value, hely_id: null, npc_id: null, tu_id: null, ...(v && { [m]: v }), szerzo: ki(), kozzeteve: kozze ? i?.kozzeteve || new Date().toISOString() : null };
      fo.disabled = piszk.disabled = true;
      try {
        const tu = kozze && sargaTu(); if (tu && !await this.jegyzetek.kozosse(tu)) throw Error('A gombostű közben megváltozott. Próbáld újra.');
        let r; if (i) { r = await this.#modosit(i, sor); if (!r) { i = this.lista.get(i.id); if (i) return szol('Közben egy másik ablakban vagy más módosította. Ha újra mentesz, ez a változat marad meg, a másik a korábbiak közé kerül.'); throw Error('Ezt az írást közben törölték vagy visszavonták.'); } }
        else { r = await api.uj('iras', { id: crypto.randomUUID(), ...sor }); this.lista.set(r.id, r); }
        f.remove(); this.nyit(this.lapja(r.id)); this.valtozott();
      } catch (x) { szol(x.message + ' A szöveged megmaradt.'); } finally { fo.disabled = piszk.disabled = false; }
    };
    f.onsubmit = e => { e.preventDefault(); ment(true); }; c.append(f); if (!i) setTimeout(() => cim.focus());
  }
  #hova(most) {
    const s = uj('select'), csop = (nev, l) => { if (!l.length) return; const g = uj('optgroup', '', { label: nev }); g.append(...l.map(([m, id, n]) => uj('option', n, { value: `${m}:${id}`, selected: most[m] === id }))); s.append(g); };
    const abc = l => l.sort((a, b) => a[2].localeCompare(b[2], 'hu')), itt = v => abc(this.helyek.filter(([, x]) => x === v).map(([h]) => ['hely_id', h.id, h.nev]));
    s.append(uj('option', 'Sehová, csak a Krónikába', { value: '' }));
    csop('Gombostűk', abc(this.jegyzetek.valaszthatoTuk().map(j => ['tu_id', j.id, j.cim + (j.fajta === 'sajat' ? ' (saját)' : '')])));
    csop('Vidék', itt(null)); for (const v of new Set(this.helyek.map(([, v]) => v).filter(Boolean))) csop(this.helyek.find(([h]) => h.terkep === v)?.[0].nev ?? v, itt(v));
    csop('Személyek', abc([...this.helyek.flatMap(([h]) => h.npck), ...this.szemelyek].map(n => ['npc_id', n.id, n.nev]))); return s;
  }
}
