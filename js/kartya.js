// A kártya: ugyanazt használja a domaintérkép, a várostérkép és a gombostűk űrlapja.
import { $, uj } from './elem.js';
import { bekezdesek, nagyithato } from './szoveg.js';
const ALLAPOT = { jartunk: 'Jártunk itt', hallottunk: 'Hallottunk róla', ismeretlen: 'Ismeretlen vidék' };

export class Kartya {
  constructor() {
    this.dm = false; $('kartya-be').onclick = () => this.bezar();
    addEventListener('keydown', e => { if (e.key === 'Escape' && !$('kartya').hidden) { this.bezar(); e.stopImmediatePropagation(); } });
  }

  // tartalom: HTML-elemek listája. zaraskor: lefut, amikor a kártya bezárul.
  mutat(cim, tartalom, zaraskor) {
    this.bezar(); this.zaraskor = zaraskor;
    $('kartya-tartalom').replaceChildren(uj('h2', cim), ...tartalom.filter(Boolean));
    $('kartya').hidden = false; $('kartya').scrollTop = 0; $('sugo').hidden = true;
  }
  bezar() { const z = this.zaraskor; this.zaraskor = null; this.ujra = this.nyitottHely = null; $('kartya').hidden = true; z?.(); }

  // Egy hely adatlapja
  hely(h, { zaraskor, gombok = [] } = {}) {
    const ki = [h.alcim && uj('p', h.alcim, { className: 'ures' }), h.allapot && uj('p', ALLAPOT[h.allapot], { className: 'allapot' })];
    if (h.kep) ki.push(nagyithato(h.kep, h.nev));
    ki.push(...(h.leiras ? bekezdesek(h.leiras) : [uj('p', 'Még nincs leírás.', { className: 'ures' })]));
    const npck = (h.npck || []).filter(n => this.dm || !n.titkos);
    if (npck.length) ki.push(uj('h3', 'NPC-k'), ...npck.map(n => {
      const d = uj('div', '', { className: 'npc' }); if (n.kep) d.append(nagyithato(n.kep, n.nev));
      d.append(uj('b', n.nev), ...bekezdesek(n.leiras)); if (this.dm && n.dm) d.append(uj('span', n.dm, { className: 'mesel' })); return d;
    }));
    if (this.dm) ki.push(uj('h3', 'Mesélői jegyzet'), uj('p', h.dm || 'Nincs mesélői jegyzet.', { className: h.dm ? 'mesel' : 'ures' }));
    if (/^https:\/\//.test(h.link?.url)) ki.push(uj('a', h.link.nev || 'Megnyitás', { href: h.link.url, target: '_blank', rel: 'noopener', className: 'fo' }));
    this.mutat(h.nev, [...gombok, ...ki], zaraskor);
    this.nyitottHely = h;
    this.ujra = () => this.hely(h, { zaraskor, gombok });       // DM mód váltásakor újrarajzoljuk
  }
}
