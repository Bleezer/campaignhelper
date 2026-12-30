// Jelszócsere. A DM-nél a titkosító kulcsot is átcsomagolja az új jelszóhoz.
import { api } from './api.js';
import { titok } from './titok.js';
import { uj } from './elem.js';

export function jelszoCsere(en) {
  const d = uj('dialog', '', { className: 'ablak' }), f = uj('form', '', { className: 'urlap' }), hiba = uj('p', '', { className: 'hiba', hidden: true }); hiba.setAttribute('role', 'alert');
  const mezo = (nev, id, ac) => { const l = uj('label', nev), m = uj('input', '', { type: 'password', id, required: true, autocomplete: ac }); l.append(m); f.append(l); return m; };
  f.append(uj('h2', 'Jelszócsere')); if (en.dm) f.append(uj('p', 'Ez a jelszó nyitja a titkos jegyzeteidet is. Ha elfelejted, azokat senki sem tudja visszaállítani.'));
  const regi = mezo('Mostani jelszó', 'regi-jelszo', 'current-password'), m1 = mezo('Új jelszó (legalább 6 karakter)', 'uj-jelszo', 'new-password'), m2 = mezo('Új jelszó még egyszer', 'uj-jelszo2', 'new-password');
  const ok = uj('button', 'Csere', { className: 'fo' }), megse = uj('button', 'Mégse', { type: 'button', className: 'mellek', onclick: () => d.close() }); f.append(hiba, ok, megse); d.append(f); document.body.append(d);
  const szol = s => { hiba.textContent = s; hiba.hidden = false; };
  f.onsubmit = async e => {
    e.preventDefault(); hiba.hidden = true;
    if (m1.value.length < 6) return szol('Legalább 6 karakter legyen.');
    if (m1.value !== m2.value) return szol('A két új jelszó nem egyezik.');
    if (m1.value === regi.value) return szol('Az új jelszó ugyanaz, mint a régi.');
    ok.disabled = true;
    try {
      if (!await api.ellenoriz(en.nev, regi.value)) return szol('A mostani jelszó hibás.');
      const atcsomagol = en.dm ? await titok.csere(regi.value) : null;
      await api.ujJelszo(m1.value); await atcsomagol?.(m1.value);
      f.replaceChildren(uj('h2', 'Kész'), uj('p', 'Mostantól az új jelszóval lépsz be.'), uj('button', 'Rendben', { type: 'button', className: 'fo', onclick: () => d.close() }));
    } catch (x) { szol(x.message); } finally { ok.disabled = false; }
  };
  d.onkeydown = e => e.stopPropagation(); d.onclose = () => d.remove(); d.showModal();
}
