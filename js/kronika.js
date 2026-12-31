// Krónika: a hősök, a csapat írásai, a bástyák, a világ leírásai, a személyek, a céhek, az újság és a hírnév egy helyen.
import { $, uj } from './elem.js';
import { bekezdesek, galeria, nagyithato } from './szoveg.js';
import { api } from './api.js';
import { irhato, kornyezet, szerkesztoGomb, ujArcGomb, ujNpcGomb } from './szerkeszto.js';

export class Kronika {
  // ugras(hely, varosId): a térképre visz
  constructor({ cikkek, szemelyek, helyek }, irasok, jegyzetek, ugras, valtozott) {
    Object.assign(this, { cikkek, szemelyek, irasok, jegyzetek, ugras, valtozott, dm: false });
    this.mind = helyek; this.#osszeallit();   // [[hely, városId|null]]
    irasok.nyit = l => { this.#lap(l); if (!$('kronika').open) $('kronika').showModal(); }; irasok.jelez = () => { this.#menu(); this.jelez(); };
    $('kronika-gomb').onclick = () => this.nyit(); $('kronika-be').onclick = () => this.bezar(); $('kronika-vissza').onclick = () => this.#szabad() && this.#lista();
    $('kronika').addEventListener('close', () => $('kronika-gomb').focus());
    $('kronika').addEventListener('cancel', e => { if (this.irnak) e.preventDefault(); });   // félbehagyott űrlapot az Esc nem dob el
    $('kronika').addEventListener('keydown', e => e.stopPropagation());
  }
  get irnak() { return $('kronika').open && !!$('kronika-lap').querySelector('form'); }
  jelez() { $('kronika-gomb').classList.toggle('vanuj', this.irasok.vanUj()); }
  // Félbehagyott írást elsőre nem enged eldobni
  #szabad() { return $('kronika-lap').querySelector('form')?.elengedi?.() ?? true; }
  frissit() { this.#osszeallit(); this.jelez(); if (!$('kronika').open || !this.most) return; const c = $('kronika-lap'), y = c.scrollTop, o = $('kronika').classList.contains('olvas'); this.#lap(this.most.rajzol ? this.most : this.lapok.find(l => l.id === this.most.id) ?? this.lapok[0]); c.scrollTop = y; $('kronika').classList.toggle('olvas', o); }

  // A lapok a helyekből, az NPC-kből és a cikkekből állnak össze. A tabla és a sor mondja meg, mit szerkeszt a DM.
  #osszeallit() {
    // Aki hőshöz vagy bástyához tartozik, az a menüben alatta áll (szulo), nem a Személyek között
    const elo = new Set([...this.mind.flatMap(([h]) => h.npck), ...this.szemelyek].map(n => n.id)), szulo = (n, h) => n.hos ? null : elo.has(kornyezet.adatok.hosFeje(n.gazda_id)) ? kornyezet.adatok.hosFeje(n.gazda_id) : h?.bastya ? 'bastya-' + h.id : null;
    const npc = (n, h, v) => ({ id: n.id, csoport: n.hos ? 'Hősök' : 'Személyek', szulo: szulo(n, h), ujCel: n.hos && { gazda_id: n.id }, cim: n.nev, kep: n.kep, kepek: n.kepek, szoveg: n.leiras, hely: h, varos: v, tabla_: 'npc', sor_: n, cel: { npc_id: n.id } });
    this.lapok = this.cikkek.map(c => ({ ...c, tabla_: c.tabla || c.nagy ? null : 'cikk', sor_: c }));
    for (const [h, v] of this.mind) if (h.ceh || h.bastya) this.lapok.push({ id: (h.bastya ? 'bastya-' : 'ceh-') + h.id, csoport: h.bastya ? 'Bástyák' : 'Céhek', ujCel: h.bastya && { hely_id: h.id }, cim: h.nev, kep: h.kep, kepek: h.kepek, szoveg: h.leiras, npck: h.npck, hely: h, varos: v, tabla_: 'hely', sor_: h, cel: { hely_id: h.id } });
    for (const [h, v] of this.mind) for (const n of h.npck) this.lapok.push(npc(n, h, v));
    for (const n of this.szemelyek) this.lapok.push(npc(n));
    for (const n of kornyezet.adatok.arcok) this.lapok.push({ ...npc(n), rejtett: true, ujCel: null });   // a nem aktív alteregók csak a hős lapján, fülként látszanak
  }

  nyit(id) { this.#menu(); if (id) this.#lap(this.lapok.find(l => l.id === id)); else this.#lista(); if (!$('kronika').open) $('kronika').showModal(); }
  bezar() { if (!this.#szabad()) return false; const f = $('kronika-lap').querySelector('form'); $('kronika').close(); if (f) { f.remove(); this.#lap(this.irasok.idorend()); } return true; }

  #lista() { $('kronika').classList.remove('olvas'); if (!this.most && innerWidth > 760) this.#lap(this.lapok[0]); }

  #menu() {
    const m = $('kronika-menu'), csop = {}, mostId = this.most?.rejtett ? kornyezet.adatok.hosFeje(this.most.id) : this.most?.id, gomb = (l, nev = l.cim) => { const b = uj('button', nev, { onclick: () => this.#lap(l) }); if (l.id === mostId) b.setAttribute('aria-current', 'true'); return b; };
    const abc = l => l.sort((a, b) => a.cim.localeCompare(b.cim, 'hu')); m.replaceChildren();
    for (const l of this.lapok) if (!l.szulo && !l.rejtett) (csop[l.csoport] ??= []).push(l);
    for (const nev of ['Hősök', 'Írások és képek', 'Bástyák', 'Vidék', 'Személyek', 'Céhek', 'Álarc Nélkül', 'Csapat', ...Object.keys(csop)]) {
      if (nev === 'Írások és képek') { m.append(uj('h3', nev), ...this.irasok.menu().map(l => gomb(l, l.felirat))); continue; }
      if (!csop[nev]) continue; if (nev !== 'Álarc Nélkül') abc(csop[nev]);   // az újság a megjelenés sorrendjében marad
      m.append(uj('h3', nev));
      for (const l of csop[nev]) m.append(gomb(l), ...abc(this.lapok.filter(x => x.szulo === l.id)).map(x => { const b = gomb(x); b.classList.add('al'); return b; }));
      delete csop[nev];
    }
  }

  #lap(l) {
    if (!l || !this.#szabad()) return; this.most = l; this.#menu(); $('kronika').classList.add('olvas');
    if (!l.rajzol) this.ujdonsagok.latta(e => !e.kulcs.startsWith('iras:') && (e.kulcs === 'cikk:' + l.id || (l.tabla_ === 'hely' ? e.hely === l.hely : !!e.npc && e.npc === l.id)));
    const c = $('kronika-lap'); c.scrollTop = 0; if (l.rajzol) { c.replaceChildren(); return l.rajzol(c); } c.replaceChildren(uj('h2', l.cim)); if (l.csoport === 'Hősök') this.#arcok(c, l.sor_);
    const doboz = uj('div', '', { className: 'cikk' + (l.nagy ? ' ujsag' : ['Hősök', 'Személyek', 'Céhek', 'Bástyák'].includes(l.csoport) ? ' alak' : '') });
    if (l.kep) { const k = uj('div'); k.append(nagyithato(l.kep, l.cim), galeria(l)); doboz.append(k); }
    const sz = uj('div', '', { className: 'szoveg' }); sz.append(...bekezdesek(l.szoveg));
    if (!l.szoveg && !l.nagy && !l.tabla) sz.append(uj('p', 'Még nincs leírás.', { className: 'ures' }));
    const nevsor = (cim, lista) => { if (!lista.length) return; sz.append(uj('h4', cim)); for (const n of lista) sz.append(uj('button', n.nev, { className: 'mellek', onclick: () => this.#lap(this.lapok.find(x => x.id === n.id)) })); };
    if (l.npck) { nevsor('Hősök', l.npck.filter(n => n.hos)); nevsor('Személyek', l.npck.filter(n => !n.hos)); }
    if (l.csoport === 'Hősök') nevsor('Hozzá tartoznak', this.lapok.filter(x => x.szulo === l.id).map(x => x.sor_));
    if (l.ujCel) sz.append(ujNpcGomb(l.ujCel, () => this.valtozott()));
    if (l.tabla) sz.append(this.#tabla(l.tabla));
    if (l.tabla_ && irhato(l.sor_, this.dm)) sz.append(szerkesztoGomb(l.tabla_, l.sor_, () => this.valtozott(), this.dm));
    if (l.cel) sz.append(this.irasok.doboz(l.cel), this.jegyzetek.doboz(l.cel));
    if (l.hely) sz.append(uj('button', `Mutasd a térképen: ${l.hely.nev}`, { className: 'fo', onclick: () => { this.bezar(); this.ugras(l.hely, l.varos); } }));
    if (sz.childNodes.length) doboz.append(sz); c.append(doboz);
  }

  // Egy hős alteregói fülekként, és ami az éppen nyitottról tudnivaló
  #arcok(c, n) {
    const { hosok, arcok } = kornyezet.adatok, mind = [...hosok, ...arcok].filter(x => x.hos === n.hos), enyem = n.hos === api.id, nav = uj('nav', '', { className: 'arcok' }); nav.setAttribute('aria-label', 'Alteregók');
    if (mind.length > 1) for (const x of mind) { const b = uj('button', x.nev, { type: 'button', className: 'ful', onclick: () => this.#lap(this.lapok.find(l => l.id === x.id)) }); if (x === n) b.setAttribute('aria-current', 'true'); nav.append(b); }
    if (enyem) nav.append(ujArcGomb(() => this.valtozott())); if (nav.childNodes.length) c.prepend(nav);
    const mi = [n.valodi && 'Az igazi énje', n.hol && `Itt ismerik: ${n.hol}`].filter(Boolean).join(' · '); if (mi) c.append(uj('p', mi, { className: 'arcsor' }));
    if (n.titkos && !n.aktiv) c.append(uj('p', 'A karakterek ezt nem tudják.', { className: 'arctitok' }));
    if (enyem && !n.aktiv) c.append(uj('button', 'Legyen ez az aktív', { type: 'button', className: 'mellek arcvalto', onclick: async e => {
      const b = e.target; b.disabled = true; try { await api.hivd('aktiv_arc', { uj: n.id }); await kornyezet.adatok.frissit(); this.valtozott(); } catch (x) { b.textContent = x.message; b.disabled = false; }
    } }));
  }

  #tabla([fej, ...sorok]) {
    const g = uj('div', '', { className: 'gorget' }), t = uj('table'), th = uj('thead'), tb = uj('tbody'), r = uj('tr');
    r.append(...fej.map(f => uj('th', f))); th.append(r);
    for (const s of sorok) { const tr = uj('tr'); s.forEach((v, i) => tr.append(uj(i ? 'td' : 'th', v ?? '–', { className: v == null ? 'nincs' : '' }))); tb.append(tr); }
    t.append(th, tb); g.append(t); return g;
  }
}
