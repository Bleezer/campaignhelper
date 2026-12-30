// Leírás és képek szerkesztése. A DM mindent átírhat, a játékosok csak a "jatekos" jelölésű helyeket.
// A szabályt az adatbázis is betartatja, a régi szöveg pedig a naplo táblában marad.
import { api } from './api.js';
import { uj } from './elem.js';
import { kepMezo } from './kepfeltoltes.js';
const ALLAPOT = [['jartunk', 'Jártunk itt'], ['hallottunk', 'Hallottunk róla'], ['ismeretlen', 'Ismeretlen vidék']];

// tabla: 'hely' | 'npc' | 'cikk'. A sor maga az adat, mentés után helyben frissül.
export function szerkesztoGomb(tabla, sor, valtozott, dm) {
  const mezo = tabla === 'cikk' ? 'szoveg' : 'leiras', kepes = tabla !== 'cikk';
  const b = uj('button', kepes ? 'Leírás és képek szerkesztése' : 'Szöveg szerkesztése', { className: 'kis', type: 'button' });
  b.onclick = () => {
    const f = uj('form', '', { className: 'urlap' }), l = uj('label', 'Leírás („# ” a sor elején alcímet jelent)'), sz = uj('textarea', '', { rows: 10, value: sor[mezo] || '' }), hiba = uj('p', '', { className: 'hiba', hidden: true }), ment = uj('button', 'Mentés', { className: 'fo' }); hiba.setAttribute('role', 'alert');
    l.append(sz); f.append(l); let all, csapat;
    const kepek = kepes && kepMezo([sor.kep, ...(sor.kepek || [])].filter(Boolean)); if (kepek) f.append(kepek.elem);
    if (dm && tabla === 'hely') {
      if (sor.allapot) { const a = uj('label', 'Felfedezés'); all = uj('select'); all.append(...ALLAPOT.map(([value, nev]) => uj('option', nev, { value, selected: value === sor.allapot }))); a.append(all); f.append(a); }
      const cs = uj('label', '', { className: 'radio' }); csapat = uj('input', '', { type: 'checkbox', checked: sor.jatekos }); cs.append(csapat, uj('span', 'A játékosok is szerkeszthetik')); f.append(cs);
    }
    f.append(hiba, ment, uj('button', 'Mégse', { type: 'button', className: 'mellek', onclick: () => { f.remove(); valtozott(); } }));
    f.onsubmit = async e => {
      e.preventDefault(); hiba.hidden = true; const szol = s => { hiba.textContent = s; hiba.hidden = false; };
      if (kepek?.fut) return szol('Várd meg, amíg a képek feltöltődnek.'); ment.disabled = true;
      try {
        const k = kepek && kepek.ertek(), r = await api.modosit(tabla, sor, { [mezo]: sz.value, ...(k && { kep: k[0] ?? null, kepek: k.slice(1) }), ...(all && { allapot: all.value }), ...(csapat && { jatekos: csapat.checked }) });
        if (r) { Object.assign(sor, r); f.remove(); return valtozott(); }
        const [m] = await api.olvas(tabla, 'id=eq.' + encodeURIComponent(sor.id)); if (m) sor.verzio = m.verzio;
        szol(`Közben más is módosította. A mostani szöveg: „${m?.[mezo] ?? ''}” Ha újra mentesz, a te szöveged és képeid maradnak meg.`);
      } catch (x) { szol(x.message + ' A szöveged megmaradt, próbáld újra.'); }
      finally { ment.disabled = false; }
    };
    b.replaceWith(f); sz.focus();
  };
  return b;
}
