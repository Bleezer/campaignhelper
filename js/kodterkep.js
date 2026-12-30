// Ködtérkép: egy kis fekete-fehér kép arról, hol van köd.
// Fehér = ismeretlen, fekete = jártunk ott, szürke = hallottunk róla.
const TISZTA = { jartunk: 1, hallottunk: .3, ismeretlen: 0 };

export class Kodterkep {
  constructor(W, H, helyek, utak, nyugodt) {
    Object.assign(this, { W, H, helyek, utak, nyugodt });
    this.kep = document.createElement('canvas');
    this.kep.width = 512; this.kep.height = Math.round(512 * H / W);
    this.g = this.kep.getContext('2d');
    for (const h of helyek) h.tiszta = TISZTA[h.allapot] ?? 0;
    this.felfedve = 0;               // DM módban 1-re nő: mindenhonnan eltűnik a köd
    this.dm = false;
    this.#rajzol();
  }

  // Lassan közelíti az új állapotot. Igazat ad vissza, ha újra kellett rajzolni.
  leptet(dt) {
    let valtozott = false;
    const c = this.dm ? 1 : 0;
    if (Math.abs(c - this.felfedve) > .004) { this.felfedve = this.nyugodt ? c : this.felfedve + (c - this.felfedve) * (1 - Math.exp(-dt * 1.8)); valtozott = true; }
    else if (this.felfedve !== c) { this.felfedve = c; valtozott = true; }
    for (const h of this.helyek) {
      const cel = TISZTA[h.allapot] ?? 0, k = cel - h.tiszta;
      if (Math.abs(k) < .004) continue;
      h.tiszta = this.nyugodt ? cel : h.tiszta + k * (1 - Math.exp(-dt * 1.4)); valtozott = true;
    }
    if (valtozott) this.#rajzol();
    return valtozott;
  }

  #rajzol() {
    const { g, kep } = this, s = kep.width / this.W;
    g.fillStyle = '#fff'; g.fillRect(0, 0, kep.width, kep.height);
    g.lineCap = g.lineJoin = 'round';
    for (const ut of this.utak) for (let i = 5; i > 0; i--) {   // az út széle felé ritkul
      g.strokeStyle = `rgba(0,0,0,${.4})`; g.lineWidth = ut.szelesseg * s * i / 2.6; g.beginPath();
      ut.pontok.forEach(([x, y], n) => n ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s)); g.stroke();
    }
    for (const h of this.helyek) if (h.tiszta > .003) {
      const x = h.x * s, y = h.y * s, r = h.sugar * s * 1.25, f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, `rgba(0,0,0,${h.tiszta})`); f.addColorStop(.5, `rgba(0,0,0,${h.tiszta * .93})`); f.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    if (this.felfedve) { g.fillStyle = `rgba(0,0,0,${this.felfedve})`; g.fillRect(0, 0, kep.width, kep.height); }
  }
}
