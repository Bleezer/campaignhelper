// Krónika: a világ leírásai, a személyek, a céhek, az újság és a hírnév egy helyen.
import { $, uj } from './elem.js';
import { bekezdesek, nagyithato } from './szoveg.js';

export class Kronika {
  // ugras(hely, varosId): a térképre visz
  constructor({ cikkek, szemelyek }, helyek, varosok, ugras) {
    const mind = [...helyek.map(h => [h, null]), ...Object.entries(varosok).flatMap(([id, v]) => v.helyek.map(h => [h, id]))];
    this.dm = false; this.lapok = [...cikkek];
    for (const [h, v] of mind) if (h.ceh) this.lapok.push({ csoport: 'Céhek', id: 'ceh-' + h.id, cim: h.nev, kep: h.kep, szoveg: h.leiras, dm: h.dm, npck: h.npck, hely: h, varos: v });
    for (const [h, v] of mind) for (const n of h.npck || []) this.lapok.push({ ...n, csoport: 'Személyek', cim: n.nev, szoveg: n.leiras, hely: h, varos: v });
    for (const n of szemelyek) this.lapok.push({ ...n, csoport: 'Személyek', cim: n.nev, szoveg: n.leiras });
    this.ugras = ugras; $('kronika-gomb').onclick = () => this.nyit(); $('kronika-be').onclick = () => this.bezar();
    $('kronika-vissza').onclick = () => this.#lista();
    $('kronika').addEventListener('close', () => $('kronika-gomb').focus());
    $('kronika').addEventListener('keydown', e => e.stopPropagation());    // az Esc itt csak a krónikát zárja be
  }

  nyit(id) { this.#menu(); if (id) this.#lap(this.lapok.find(l => l.id === id)); else this.#lista(); if (!$('kronika').open) $('kronika').showModal(); }
  bezar() { $('kronika').close(); }

  #lista() { $('kronika').classList.remove('olvas'); if (!this.most && innerWidth > 760) this.#lap(this.lapok[0]); }

  #menu() {
    const m = $('kronika-menu'), csop = {}; m.replaceChildren();
    for (const l of this.lapok) if (this.dm || !l.titkos) (csop[l.csoport] ??= []).push(l);
    for (const nev of ['Vidék', 'Személyek', 'Céhek', 'Álarc Nélkül', 'Csapat', ...Object.keys(csop)]) {
      if (!csop[nev]) continue; m.append(uj('h3', nev));
      for (const l of csop[nev]) { const b = uj('button', l.cim, { onclick: () => this.#lap(l) }); if (l === this.most) b.setAttribute('aria-current', 'true'); m.append(b); }
      delete csop[nev];
    }
  }

  #lap(l) {
    if (!l) return; this.most = l; this.#menu(); $('kronika').classList.add('olvas');
    const c = $('kronika-lap'); c.replaceChildren(uj('h2', l.cim)); c.scrollTop = 0;
    const doboz = uj('div', '', { className: 'cikk' + (l.nagy ? ' ujsag' : l.csoport === 'Személyek' || l.csoport === 'Céhek' ? ' alak' : '') });
    if (l.kep) doboz.append(nagyithato(l.kep, l.cim));
    const sz = uj('div', '', { className: 'szoveg' }); sz.append(...bekezdesek(l.szoveg));
    if (!l.szoveg && !l.nagy && !l.tabla) sz.append(uj('p', 'Még nincs leírás.', { className: 'ures' }));
    if (l.npck?.length) { sz.append(uj('h4', 'Személyek')); for (const n of l.npck) if (this.dm || !n.titkos) sz.append(uj('button', n.nev, { className: 'mellek', onclick: () => this.#lap(this.lapok.find(x => x.id === n.id)) })); }
    if (l.tabla) sz.append(this.#tabla(l.tabla));
    if (this.dm && l.dm) sz.append(uj('h4', 'Mesélői jegyzet'), uj('p', l.dm, { className: 'mesel' }));
    if (l.hely) sz.append(uj('button', `Mutasd a térképen: ${l.hely.nev}`, { className: 'fo', onclick: () => { this.bezar(); this.ugras(l.hely, l.varos); } }));
    if (sz.childNodes.length) doboz.append(sz); c.append(doboz);
  }

  #tabla([fej, ...sorok]) {
    const g = uj('div', '', { className: 'gorget' }), t = uj('table'), th = uj('thead'), tb = uj('tbody'), r = uj('tr');
    r.append(...fej.map(f => uj('th', f))); th.append(r);
    for (const s of sorok) { const tr = uj('tr'); s.forEach((v, i) => tr.append(uj(i ? 'td' : 'th', v ?? '–', { className: v == null ? 'nincs' : '' }))); tb.append(tr); }
    t.append(th, tb); g.append(t); return g;
  }
}
