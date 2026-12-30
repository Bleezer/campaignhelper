// Belépő képernyő. Akkor tér vissza, amikor van érvényes belépés.
// Ha most lépett be, a jelszót adja vissza: a DM-nél ebből nyílik a titkosítás is.
import { api } from './api.js';
import { $ } from './elem.js';

export function belepes() {
  if (api.bentVan()) return Promise.resolve(null);
  return new Promise(kesz => {
    const f = $('belepo-urlap'), hiba = $('belepo-hiba'), gomb = f.querySelector('button');
    $('belepo').hidden = false; $('uzenet').hidden = true; $('nev').focus();
    f.onsubmit = async e => {
      e.preventDefault(); hiba.hidden = true; gomb.disabled = true;
      try { const jelszo = $('jelszo').value; await api.belep($('nev').value, jelszo); $('jelszo').value = ''; $('belepo').hidden = true; $('uzenet').hidden = false; kesz(jelszo); }
      catch (x) { hiba.textContent = x.message; hiba.hidden = false; $('jelszo').select(); }
      finally { gomb.disabled = false; }
    };
  });
}
