// Hosszabb szövegek kirakása: üres sor vagy sortörés = új bekezdés, "# " a sor elején = alcím.
import { uj } from './elem.js';
import { kepCim } from './api.js';
const kepbe = (img, ut) => { kepCim(ut).then(c => img.src = c, () => img.alt += ' (a kép nem töltődött be)'); return img; };
export const bekezdesek = szoveg => (szoveg || '').split(/\n+/).filter(s => s.trim()).map(s => s.startsWith('# ') ? uj('h4', s.slice(2)) : uj('p', s));

// Kép, ami kattintásra teljes méretben nyílik meg
export function nagyithato(src, alt) {
  const b = uj('button', '', { className: 'kepgomb', type: 'button', onclick: () => kepnezo(src, alt) });
  b.setAttribute('aria-label', alt + ', nagyítás'); b.append(kepbe(uj('img', '', { alt }), src)); return b;
}
// A borítón túli képek, kicsiben
export function galeria({ kepek, nev, cim }) { const d = uj('div', '', { className: 'galeria' }); d.append(...(kepek || []).map((k, i) => nagyithato(k, `${nev || cim}, ${i + 2}. kép`))); return d; }
function kepnezo(src, alt) {
  const d = uj('dialog', '', { className: 'kepnezo' }), k = kepbe(uj('img', '', { alt }), src), be = uj('button', '×', { className: 'x', onclick: () => d.close() });
  be.setAttribute('aria-label', 'Bezárás'); k.onclick = () => d.classList.toggle('teljes'); d.onclick = e => e.target === d && d.close();
  d.onkeydown = e => e.stopPropagation(); d.onclose = () => d.remove(); const g = uj('div'); g.append(k); d.append(g, be); document.body.append(d); d.showModal();
}
