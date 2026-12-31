// „Amíg nem jártál itt”: mit írtak, vettek fel vagy módosítottak a többiek azóta, hogy utoljára megnézted.
// A fiókhoz két dolgot tárolunk (latogatas tábla), így telefonon és laptopon is egyezik:
//   lattam  eddig az időpontig mindent láttál
//   kulon   ami azután történt, de már megnyitottad: { 'npc:azonosító': idő }
// Az idők mindig a kiszolgálótól jönnek, azonos alakban, ezért szövegként is összehasonlíthatók.
import { api } from './api.js';
import { $, uj } from './elem.js';

const ELEJE = '1970-01-01T00:00:00+00:00', kesobbi = (a, b) => a > b ? a : b;
const mikor = s => {
  const d = new Date(s), ora = d.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' }), nap = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), n = Math.round((nap(new Date()) - nap(d)) / 864e5);
  return n === 0 ? `ma ${ora}` : n === 1 ? `tegnap ${ora}` : d.toLocaleDateString('hu-HU', { month: 'long', day: 'numeric' });
};
const kivonat = s => { const t = (s || '').replace(/\s+/g, ' ').trim(); return t.length > 60 ? t.slice(0, 58) + '…' : t; };

export class Ujdonsagok {
  // helyek: [[hely, városId|null]]. ugras: { hely(h, v), tu(j), lap(id), iras(id) }. jelol: a jelölések újrarajzolása
  constructor({ adatok, helyek, jegyzetek, irasok, ugras, jelol }) {
    Object.assign(this, { adatok, helyek, jegyzetek, irasok, ugras, jelol, lista: [], sor: null });
    $('ujdonsag-gomb').onclick = () => this.nyit();
  }

  // ---------- Hol tartasz? ----------
  async betolt() {
    const [r] = await api.olvas('latogatas'); if (!r) { this.sor ??= await api.uj('latogatas', { id: api.id, lattam: this.#legkesobbi(), kulon: {} }); return true; }
    if (!this.sor) { this.sor = r; return true; }
    if (r.verzio === this.sor.verzio) return false; this.#egyesit(r); return true;   // egy másik eszközön közben megnézett valamit
  }
  #egyesit(r) {
    const kulon = { ...r.kulon }; for (const [k, t] of Object.entries(this.sor.kulon)) kulon[k] = kesobbi(t, kulon[k] || '');
    this.sor = { ...r, lattam: kesobbi(r.lattam, this.sor.lattam), kulon };
  }
  #mentes() { clearTimeout(this.idozito); this.idozito = setTimeout(() => this.#ment().catch(e => console.warn('Újdonságok:', e.message)), 800); }
  async #ment() {
    for (let i = 0; i < 3; i++) {
      const { lattam, kulon } = this.sor, r = await api.modosit('latogatas', this.sor, { lattam, kulon }); if (r) { this.sor.verzio = r.verzio; return; }
      const [m] = await api.olvas('latogatas'); if (!m) return; this.#egyesit(m);
    }
  }

  // ---------- Mi történt? ----------
  #sorok() { return [...this.jegyzetek.lista.values(), ...this.irasok.lista.values(), ...this.adatok.mindenSor()]; }
  #legkesobbi() { return this.#sorok().reduce((m, r) => kesobbi(m, kesobbi(r.modositva || '', r.kozzeteve || '')), this.sor?.lattam ?? ELEJE); }

  szamol() {
    const l = []; if (!this.sor) return this.lista = l;
    const { lattam, kulon } = this.sor, helye = new Map(this.helyek.map(([h, v]) => [h.id, { hely: h, varos: v }])), npck = new Map();
    for (const [h, v] of this.helyek) for (const n of h.npck) npck.set(n.id, { n, hely: h, varos: v }); for (const n of [...this.adatok.szemelyek, ...this.adatok.arcok]) npck.set(n.id, { n });
    const fel = (kulcs, ido, ki, e) => { if (ido && ido > lattam && ki && ki !== api.id && !(kulon[kulcs] >= ido)) l.push({ kulcs, ido, ki, ...e }); };
    const helyre = x => ({ hely: x?.hely, varos: x?.varos, hol: x?.hely?.nev });

    for (const i of this.irasok.lista.values()) if (i.kozzeteve && !i.torolve && i.feltolto !== api.id) {
      const tu = i.tu_id && this.jegyzetek.tu(i.tu_id), n = npck.get(i.npc_id);
      fel('iras:' + i.id, i.kozzeteve, i.szerzo, { mi: i.szoveg ? 'új írás' : 'új kép', cim: i.cim, ...helyre(helye.get(i.hely_id) ?? n), ...(tu && { hol: tu.cim, tu: tu.id, varos: tu.terkep_id === 'domain' ? null : tu.terkep_id }), ugrik: () => this.ugras.iras(i.id) });
    }
    for (const j of this.jegyzetek.lista.values()) if (j.fajta === 'kozos' && !j.torolve) {
      const friss = j.kozos_ota > lattam, tu = !!j.terkep_id, n = npck.get(j.npc_id), x = helye.get(j.hely_id) ?? n;
      fel('jegyzet:' + j.id, j.modositva, j.modosito, { mi: tu ? (friss ? 'új gombostű' : 'módosított gombostű') : friss ? 'új jegyzet' : 'módosított jegyzet', cim: j.cim || kivonat(j.szoveg), ...helyre(x), ...(n && { npc: n.n.id, hol: n.n.nev }),
        ...(tu && { tu: j.id, varos: j.terkep_id === 'domain' ? null : j.terkep_id }), ugrik: () => tu ? this.ugras.tu(j) : n ? this.ugras.lap(n.n.id) : x && this.ugras.hely(x.hely, x.varos) });
    }
    for (const { n, ...x } of npck.values()) fel('npc:' + n.id, n.modositva, n.modosito, { mi: n.hos ? (n.letrehozva > lattam ? 'új alteregó' : 'átírt hős') : n.letrehozva > lattam ? 'új NPC' : 'módosított NPC', cim: n.nev, npc: n.id, ...helyre(x), ugrik: () => this.ugras.lap(n.id) });
    for (const [h, v] of this.helyek) fel('hely:' + h.id, h.modositva, h.modosito, { mi: 'átírt helyszín', cim: h.nev, hely: h, varos: v, ugrik: () => this.ugras.hely(h, v) });
    for (const c of this.adatok.cikkek) fel('cikk:' + c.id, c.modositva, c.modosito, { mi: 'átírt lap a Krónikában', cim: c.cim, ugrik: () => this.ugras.lap(c.id) });
    this.lista = l.sort((a, b) => b.ido.localeCompare(a.ido)); this.#gomb(); return l;
  }
  #gomb() { const n = this.lista.length; $('ujdonsag-gomb').hidden = !n; $('ujdonsag-gomb').textContent = `Újdonságok (${n})`; }

  // Mit kell megjelölni? A város neve a benne lévő újdonságokat is jelzi.
  vanItt(h) { return this.lista.some(e => e.hely === h || (h.terkep && e.varos === h.terkep)); }
  vanTu(id) { return this.lista.some(e => e.tu === id); }
  uj(kulcs) { return this.lista.some(e => e.kulcs === kulcs); }

  // Megnézte: a feltételnek megfelelő újdonságok lekerülnek a listáról
  latta(feltetel) {
    const most = this.lista.filter(feltetel); if (!most.length) return;
    for (const e of most) this.sor.kulon[e.kulcs] = e.ido;
    if (most.length === this.lista.length) return this.mind();
    this.#mentes(); this.szamol(); queueMicrotask(this.jelol);
  }
  mind() { this.sor.lattam = this.#legkesobbi(); this.sor.kulon = {}; this.#mentes(); this.szamol(); queueMicrotask(this.jelol); }

  // ---------- Lista ----------
  nyit() {
    if (!this.lista.length || document.querySelector('dialog[open]')) return;
    const d = uj('dialog', '', { className: 'ablak ujdonsagok' }), l = uj('div', '', { className: 'ujlista' }), be = uj('button', '×', { className: 'x', type: 'button', onclick: () => d.close() }); be.setAttribute('aria-label', 'Bezárás');
    for (const e of this.lista.slice(0, 100)) {
      const b = uj('button', '', { type: 'button', className: 'irassor', onclick: () => { d.close(); this.latta(x => x.kulcs === e.kulcs); e.ugrik(); } }), s = uj('span', '', { className: 'irasszoveg' });
      s.append(uj('b', e.cim || 'Névtelen'), uj('span', [`${this.adatok.profilok.get(e.ki)?.nev ?? 'Valaki'}: ${e.mi}`, e.hol, mikor(e.ido)].filter(Boolean).join(' · '), { className: 'meta' })); b.append(s); l.append(b);
    }
    const mind = uj('button', 'Mindet láttam', { type: 'button', className: 'fo', onclick: () => { this.mind(); d.close(); } });
    d.append(uj('h2', 'Amíg nem jártál itt'), be, l, mind); d.onkeydown = e => e.stopPropagation(); d.onclose = () => d.remove(); document.body.append(d); d.showModal(); mind.focus({ preventScroll: true }); l.scrollTop = 0;
  }
}
