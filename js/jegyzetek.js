// Jegyzetek és gombostűk. Ugyanaz a dolog: a jegyzet egy helyhez vagy NPC-hez tartozik, a gombostű a térkép egy pontjához.
//   dm    (piros)  csak a DM látja, titkosítva tároljuk
//   kozos (kék)    mindenki látja és szerkesztheti
//   sajat (sárga)  a szerző és a DM látja, csak a szerző szerkeszti
import { api } from './api.js';
import { titok } from './titok.js';
import { $, uj } from './elem.js';
import { bekezdesek } from './szoveg.js';

const NEV = { dm: 'DM', kozos: 'Közös', sajat: 'Saját' };
const ido = s => new Date(s).toLocaleString('hu-HU', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const gomb = (szoveg, onclick, osztaly = 'kis') => uj('button', szoveg, { type: 'button', className: osztaly, onclick });

export class Jegyzetek {
  constructor(kartya, profilok, valtozott) {
    Object.assign(this, { kartya, profilok, valtozott, dm: false, leszuras: false, lista: new Map(), tuk: new Map() });
    this.en = profilok.get(api.id); $('tu').onclick = () => this.mod(!this.leszuras); addEventListener('keydown', e => e.key === 'Escape' && this.mod(false));
  }

  // ---------- Adatok ----------
  async betolt() {
    const sorok = await api.olvas('jegyzet', 'order=letrehozva'), uj = new Map(); let mas = sorok.length !== this.lista.size;
    for (const r of sorok) { const regi = this.lista.get(r.id); if (regi?.verzio === r.verzio) uj.set(r.id, regi); else { uj.set(r.id, r); mas = true; } }
    this.lista = uj; await this.#kinyit(); return mas;
  }
  async #kinyit() { if (titok.nyitva) for (const j of this.lista.values()) if (j.titok && !j.nyitott) await this.#egy(j); }
  async #egy(j) { try { Object.assign(j, await titok.nyit(j.id, j.titok)); } catch { j.cim = 'Nem olvasható'; j.szoveg = 'Ezt a jegyzetet egy másik DM-felhasználó titkosította.'; j.serult = true; } j.nyitott = true; }
  async dmMod(be) { this.dm = be; if (be) await this.#kinyit(); }

  #latszik(j) { return j.fajta === 'kozos' || (j.fajta === 'sajat' && (j.szerzo === api.id || this.dm)) || (j.fajta === 'dm' && this.dm && titok.nyitva); }
  #irhato(j) { return !j.serult && (j.fajta !== 'sajat' || j.szerzo === api.id); }
  #ide(cel, torolt = false) { const [m, v] = Object.entries(cel)[0]; return [...this.lista.values()].filter(j => j[m] === v && !!j.torolve === torolt && this.#latszik(j)); }
  vanItt(h) { return this.#ide({ hely_id: h.id }).length > 0 || h.npck.some(n => this.#ide({ npc_id: n.id }).length > 0); }
  #ki(id) { return this.profilok.get(id)?.nev ?? 'ismeretlen'; }

  async #sor(j, { fajta, cim, szoveg }) {
    cim = cim?.trim() || null; szoveg = szoveg?.trim() || null;
    return fajta === 'dm' ? { fajta, cim: null, szoveg: null, titok: await titok.zar(j.id, { cim, szoveg }) } : { fajta, cim, szoveg, titok: null };
  }
  async #atvesz(r) { this.lista.set(r.id, r); if (r.titok && titok.nyitva) await this.#egy(r); return r; }
  // Mentés. Ha közben más módosította, hamisat ad, és a listában már az új változat van.
  async #modosit(j, valtozas) {
    const r = await api.modosit('jegyzet', j, valtozas); if (r) { await this.#atvesz(r); return true; }
    const [friss] = await api.olvas('jegyzet', 'id=eq.' + j.id); if (friss) await this.#atvesz(friss); else this.lista.delete(j.id); return false;
  }

  // Az írásokhoz: egy látható gombostű, a választhatók listája, és a sárga gombostű közössé tétele
  tu(id) { const j = this.lista.get(id); return j && j.terkep_id && !j.torolve && this.#latszik(j) ? j : null; }
  valaszthatoTuk() { return [...this.lista.values()].filter(j => j.terkep_id && !j.torolve && (j.fajta === 'kozos' || (j.fajta === 'sajat' && j.szerzo === api.id))); }
  kozosse(j) { return this.#modosit(j, { fajta: 'kozos' }); }

  // ---------- Kártyára kerülő részek ----------
  // Egy helyhez vagy NPC-hez tartozó jegyzetek, alul a hozzáadás gombbal. cel: { hely_id } vagy { npc_id }
  doboz(cel) {
    const d = uj('section', '', { className: 'jegyzetek' }), torolt = this.#ide(cel, true);
    d.append(...this.#ide(cel).map(j => this.#elem(j)));
    const b = gomb('+ Jegyzet', () => b.replaceWith(this.#urlap({ ...cel }, () => this.valtozott())), 'mellek uj-jegyzet'); d.append(b);
    if (torolt.length) { const t = gomb(`Törölt jegyzetek (${torolt.length})`, () => t.replaceWith(...torolt.map(j => this.#toroltElem(j)))); d.append(t); }
    return d;
  }

  #elem(j, cimNelkul = false) {
    const d = uj('div', '', { className: 'jegyzet ' + j.fajta }), idegen = j.fajta === 'sajat' && j.szerzo !== api.id;
    d.append(uj('p', idegen ? `${this.#ki(j.szerzo)} saját jegyzete` : NEV[j.fajta], { className: 'fajta' }));
    if (j.cim && !cimNelkul) d.append(uj('b', j.cim)); d.append(...bekezdesek(j.szoveg));
    d.append(uj('p', `${this.#ki(j.szerzo)} írta` + (j.verzio > 1 ? `, módosította ${this.#ki(j.modosito)}` : '') + ` · ${ido(j.modositva)}`, { className: 'meta' }));
    const g = uj('div', '', { className: 'gombok' }), hiba = uj('p', '', { className: 'hiba', hidden: true });
    const probal = async (b, f) => { b.disabled = true; try { if (await f()) return this.valtozott(); hiba.textContent = 'Közben valaki módosította. Nézd meg az új változatot, és próbáld újra.'; this.valtozott(); } catch (e) { hiba.textContent = e.message; } hiba.hidden = false; b.disabled = false; };
    const ketszer = (nev, kerdes, f) => { const b = gomb(nev, () => { if (!b.dataset.biztos) { b.dataset.biztos = 1; b.textContent = kerdes; return; } probal(b, f); }); return b; };
    if (this.#irhato(j)) {
      g.append(gomb('Szerkesztés', () => d.replaceWith(this.#urlap(j, () => this.valtozott()))));
      if (j.fajta === 'dm') g.append(ketszer('Felfedés', 'Mindenki lássa?', async () => this.#modosit(j, await this.#sor(j, { ...j, fajta: 'kozos' }))));
      g.append(ketszer('Törlés', 'Biztosan törlöd?', () => this.#modosit(j, { torolve: new Date().toISOString() })));
    }
    if (j.verzio > 1) { const e = gomb('Előzmények', async () => { e.disabled = true; try { e.replaceWith(await this.#elozmeny(j)); } catch (x) { hiba.textContent = x.message; hiba.hidden = false; e.disabled = false; } }); g.append(e); }
    d.append(g, hiba); return d;
  }

  #toroltElem(j) {
    const d = uj('div', '', { className: 'jegyzet torolt ' + j.fajta }); if (j.cim) d.append(uj('b', j.cim)); d.append(...bekezdesek(j.szoveg));
    if (this.#irhato(j)) d.append(gomb('Visszaállítás', async e => { e.target.disabled = true; try { await this.#modosit(j, { torolve: null }); this.valtozott(); } catch (x) { e.target.textContent = x.message; } })); return d;
  }

  async #elozmeny(j) {
    const d = uj('div', '', { className: 'elozmeny' });
    for (const n of await api.olvas('naplo', `tabla=eq.jegyzet&sor_id=eq.${j.id}&order=id.desc&limit=20`)) {
      const r = { ...n.regi }; if (r.titok) { if (!titok.nyitva) continue; await this.#egy(r); }
      if (r.cim === j.cim && r.szoveg === j.szoveg) continue;
      const s = uj('div'); s.append(uj('p', `${this.#ki(r.modosito)} · ${ido(r.modositva)}`, { className: 'meta' })); if (r.cim) s.append(uj('b', r.cim)); s.append(...bekezdesek(r.szoveg));
      if (this.#irhato(j) && !r.serult) s.append(gomb('Ezt állítsd vissza', async e => { e.target.disabled = true; try { await this.#modosit(j, await this.#sor(j, { fajta: j.fajta, cim: r.cim, szoveg: r.szoveg })); this.valtozott(); } catch (x) { e.target.textContent = x.message; } })); d.append(s);
    }
    if (!d.childNodes.length) d.append(uj('p', 'Nincs korábbi szöveg.', { className: 'meta' })); return d;
  }

  // Új jegyzet (j.id nélkül) vagy szerkesztés. A kesz() mentés vagy mégse után fut le.
  #urlap(j, kesz) {
    const friss = !j.id, tu = !!j.terkep_id, f = uj('form', '', { className: 'urlap jegyzet ' + (j.fajta || 'kozos') }), hiba = uj('p', '', { className: 'hiba', hidden: true }); hiba.setAttribute('role', 'alert');
    const cim = uj('input', '', { required: tu, maxLength: 80, value: j.cim || '', autocomplete: 'off' }), sz = uj('textarea', '', { rows: 4, maxLength: 10000, value: j.szoveg || '' });
    const mezo = (nev, m) => { const l = uj('label', nev); l.append(m); return l; };
    const fajtak = [['kozos', 'Közös: mindenki látja és szerkesztheti']];
    if (friss || j.szerzo === api.id) fajtak.push(['sajat', this.en.dm ? 'Saját: csak én látom' : 'Saját: csak én és a DM látjuk']);
    if (this.dm) fajtak.push(['dm', 'DM: titkosítva, csak a DM látja']);
    const valaszt = fajtak.map(([ertek, nev]) => { const l = uj('label', '', { className: 'radio ' + ertek }); l.append(uj('input', '', { type: 'radio', name: 'fajta', value: ertek, checked: (j.fajta || 'kozos') === ertek }), uj('span', nev)); return l; });
    const ment = uj('button', 'Mentés', { className: 'fo' });
    f.append(mezo(tu ? 'Cím' : 'Cím (nem kötelező)', cim), mezo('Jegyzet', sz), ...valaszt, hiba, ment, gomb('Mégse', () => { f.remove(); kesz(); }, 'mellek'));
    f.onchange = () => f.className = 'urlap jegyzet ' + f.elements.fajta.value;
    f.onsubmit = async e => {
      e.preventDefault(); if (!cim.value.trim() && !sz.value.trim()) return sz.focus(); ment.disabled = true; hiba.hidden = true;
      const uj = { fajta: f.elements.fajta.value, cim: cim.value, szoveg: sz.value };
      try {
        if (friss) { const id = crypto.randomUUID(), r = await this.#atvesz(await api.uj('jegyzet', { id, hely_id: j.hely_id, npc_id: j.npc_id, terkep_id: j.terkep_id, x: j.x, y: j.y, szerzo: api.id, ...await this.#sor({ id }, uj) })); f.remove(); return kesz(r); }
        if (await this.#modosit(j, await this.#sor(j, uj))) { f.remove(); return kesz(this.lista.get(j.id)); }
        // ütközés: a beírt szöveg megmarad, a másik változatot megmutatjuk fölötte
        const m = this.lista.get(j.id); if (!m || m.torolve) hiba.textContent = 'Közben valaki törölte ezt a jegyzetet. A szövegedet másold ki, mielőtt bezárod.';
        else { j = m; hiba.textContent = `Közben ${this.#ki(m.modosito)} is módosította. Az ő változata: „${[m.cim, m.szoveg].filter(Boolean).join(' – ')}” Ha most mentesz, a tiéd marad meg, az övé az előzményekbe kerül.`; }
      } catch (x) { hiba.textContent = x.message + ' A szöveged megmaradt, próbáld újra.'; }
      hiba.hidden = false; ment.disabled = false;
    };
    setTimeout(() => (tu && friss ? cim : sz).focus()); return f;
  }

  // ---------- Gombostűk ----------
  mod(be) { this.leszuras = be; $('tu').setAttribute('aria-pressed', be); $('tipp').hidden = !be; document.body.classList.toggle('szur', be); }

  // Igazat ad, ha a koppintás gombostű lett.
  koppintas(terkep_id, x, y) {
    if (!this.leszuras) return false; this.mod(false);
    this.kartya.mutat('Új gombostű', [this.#urlap({ terkep_id, x: Math.round(x), y: Math.round(y) }, r => { this.valtozott(); r ? this.mutat(r) : this.kartya.bezar(); })]); return true;
  }
  mutat(j) {
    this.ujdonsagok.latta(e => e.kulcs === 'jegyzet:' + j.id);
    this.kartya.mutat(j.cim || 'Gombostű', [this.#elem(j, true), j.fajta !== 'dm' && this.irasok.doboz({ tu_id: j.id }, j.fajta === 'sajat' && j.szerzo !== api.id)]);
    this.kartya.ujra = () => { const m = this.lista.get(j.id); m && !m.torolve && this.#latszik(m) ? this.mutat(m) : this.kartya.bezar(); };
  }

  // A gombostűk gombjait a látható jegyzetekhez igazítja
  frissit() {
    const kell = [...this.lista.values()].filter(j => j.terkep_id && !j.torolve && this.#latszik(j)), idk = new Set(kell.map(j => j.id));
    for (const [id, t] of this.tuk) if (!idk.has(id)) { t.gomb.remove(); this.tuk.delete(id); }
    for (const j of kell) {
      let t = this.tuk.get(j.id); if (!t) { t = { gomb: uj('button') }; $(j.terkep_id === 'domain' ? 'feliratok' : 'varos-feliratok').append(t.gomb); this.tuk.set(j.id, t); }
      t.j = j; Object.assign(t.gomb, { className: 'tu ' + j.fajta + (this.irasok.vanTu(j) ? ' irasos' : '') + (this.ujdonsagok.vanTu(j.id) ? ' friss' : ''), title: j.cim || '', onclick: () => this.mutat(j) }); t.gomb.setAttribute('aria-label', `Gombostű (${NEV[j.fajta]}): ${j.cim || ''}`);
    }
    const torolt = [...this.lista.values()].filter(j => j.terkep_id && j.torolve && this.#latszik(j) && this.#irhato(j)), d = $('torolt-tuk'); d.hidden = !torolt.length;
    d.replaceChildren(uj('summary', `Törölt gombostűk (${torolt.length})`), ...torolt.map(j => this.#toroltElem(j)));
  }
  elhelyez(terkep, pont) {
    for (const { j, gomb: g } of this.tuk.values()) {
      const itt = j.terkep_id === terkep; g.hidden = !itt; if (!itt) continue;
      const [x, y, w] = pont(j); g.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; g.style.visibility = w > 0 ? '' : 'hidden';
    }
  }
}
