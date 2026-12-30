// A gombostűk tárolása. Most a böngésző saját tárában vannak, ezért csak ezen az eszközön látszanak.
// Később ugyanezt a három műveletet (mind, ment, torol) a közös adatbázis végzi majd,
// az oldal többi részéhez akkor nem kell hozzányúlni.
const KULCS = 'kampany.gombostuk.v1';
let memoria = [];

function olvas() { try { return JSON.parse(localStorage.getItem(KULCS)) || []; } catch { return memoria; } }
function ir(lista) { memoria = lista; try { localStorage.setItem(KULCS, JSON.stringify(lista)); return true; } catch { return false; } }

export const tarolo = {
  async mind() { return olvas(); },
  async ment(tu) { return ir([...olvas().filter(t => t.id !== tu.id), tu]); },   // hamis, ha nem sikerült tartósan menteni
  async torol(id) { return ir(olvas().filter(t => t.id !== id)); },
};
