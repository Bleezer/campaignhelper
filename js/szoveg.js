// Hosszabb szövegek kirakása: üres sor vagy sortörés = új bekezdés, "# " a sor elején = alcím.
import { uj } from './elem.js';
import { kepCim } from './api.js';
const kepbe = (img, ut) => { kepCim(ut).then(c => img.src = c, () => img.alt += ' (a kép nem töltődött be)'); return img; };
export const bekezdesek = szoveg => (szoveg || '').split(/\n+/).filter(s => s.trim()).map(s => s.startsWith('# ') ? uj('h4', s.slice(2)) : uj('p', s));

// Hosszabb írások. Ha van benne üres sor, az választja el a bekezdéseket, a sima sortörés pedig sortörés marad (vers).
// *csillagok között* dőlt betű, a csak jelekből álló sor (***) elválasztó.
export const proza = szoveg => {
  const t = (szoveg || '').replace(/\r/g, ''); return t.split(/\n[ \t]*\n/.test(t) ? /\n(?:[ \t]*\n)+/ : /\n/).map(s => s.trim()).filter(Boolean).map(s => {
    if (/^[*\-–—~_#•. ]{1,12}$/.test(s) && !/^\.+$/.test(s)) return uj('p', s, { className: 'elvalaszto' }); if (s.startsWith('# ')) return uj('h4', s.slice(2));
    const p = uj('p'); s.split(/\*([^*\n]+)\*/).forEach((r, i) => p.append(i % 2 ? uj('em', r) : r)); return p;
  });
};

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
