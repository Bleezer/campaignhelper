// Képek kiválasztása és feltöltése egy űrlapban. A nagy fotókat a böngésző kicsinyíti le feltöltés előtt.
import { api, kepCim } from './api.js';
import { uj } from './elem.js';
const LEGNAGYOBB = 1800;

async function kicsinyit(fajl) {
  let b; try { b = await createImageBitmap(fajl, { imageOrientation: 'from-image' }); } catch { throw Error(`Ezt a képet nem tudom megnyitni: ${fajl.name}. JPG, PNG vagy WebP kell.`); }
  const k = Math.min(1, LEGNAGYOBB / Math.max(b.width, b.height)), c = uj('canvas', '', { width: Math.round(b.width * k), height: Math.round(b.height * k) }), g = c.getContext('2d');
  const ment = (tipus, m) => new Promise(r => c.toBlob(r, tipus, m)); g.drawImage(b, 0, 0, c.width, c.height);
  let ki = await ment('image/webp', .85);
  if (ki?.type !== 'image/webp') { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); ki = await ment('image/jpeg', .87); }   // régebbi Safari nem tud WebP-t menteni
  return ki;
}

// kezdo: a mostani képek útvonalai, az első a borító. Az ertek() a szerkesztett lista.
export function kepMezo(kezdo, mappa = 'feltoltes') {
  let lista = [...kezdo], fut = 0;
  const d = uj('div', '', { className: 'kepmezo' }), sor = uj('div', '', { className: 'kepsor' }), l = uj('label', '+ Kép', { className: 'mellek kepvalaszto' }), be = uj('input', '', { type: 'file', accept: 'image/*', multiple: true }), allapot = uj('p', '', { className: 'meta' }); allapot.setAttribute('role', 'status');
  const rajzol = () => sor.replaceChildren(...lista.map((ut, i) => {
    const e = uj('div', '', { className: 'kepelem' }), img = uj('img', '', { alt: `${i + 1}. kép` }); kepCim(ut).then(c => img.src = c, () => {}); e.append(img);
    const g = (jel, nev, f) => { const b = uj('button', jel, { type: 'button', title: nev, onclick: () => { f(); rajzol(); } }); b.setAttribute('aria-label', `${i + 1}. kép: ${nev}`); e.append(b); };
    if (i) g('★', 'legyen ez a borító', () => { lista.splice(i, 1); lista.unshift(ut); }); g('×', 'levétel', () => lista.splice(i, 1)); return e;
  }));
  be.onchange = async () => {
    const fajlok = [...be.files]; be.value = ''; fut++; const hibak = [];
    for (const [i, f] of fajlok.entries()) {
      allapot.textContent = `Feltöltés: ${i + 1}/${fajlok.length}`;
      try { if (lista.length > 30) throw Error('Egyszerre legfeljebb 31 kép tartozhat ide.'); const b = await kicsinyit(f), ut = `${mappa}/${crypto.randomUUID()}.${b.type === 'image/webp' ? 'webp' : 'jpg'}`; await api.feltolt(ut, b, false); lista.push(ut); rajzol(); }
      catch (x) { hibak.push(x.message); }
    }
    fut--; allapot.textContent = hibak.join(' ') || 'A képek a Mentés gombbal kerülnek a helyükre.';
  };
  l.append(be); d.append(sor, l, allapot); rajzol();
  return { elem: d, ertek: () => lista, get fut() { return fut > 0; } };
}
