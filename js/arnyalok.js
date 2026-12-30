// Árnyalók (shaderek): ezek a kis programok a videokártyán futnak.
// A "csucs" megmondja, hova kerül egy pont, a "szin" pedig, milyen színű egy képpont.
export function arnyalok(W, H, S) {
  const w = (W / S).toFixed(3), h = (H / S).toFixed(3);
  const EG = 'vec3(.290,.337,.325)';                 // a háttér színe
  const KOZOS = `
uniform sampler2D zaj, kodterkep, magassag; uniform float kod, ido;
float z(vec2 p){ return texture2D(zaj, p).r; }
// 1 = ismeretlen vidék, 0 = jártunk ott. A zaj szaggatja a szélét.
float ismeretlen(vec2 uv, float r){ float m = texture2D(kodterkep, uv).r; return smoothstep(.12, .95, m + r * .55 * m * (2. - m)); }
// a világ széle
float perem(vec2 uv, float r){ vec2 d = min(uv, 1. - uv) * vec2(${W}., ${H}.); return 1. - smoothstep(6., 110., min(d.x, d.y) + r * 60.); }`;
  return {
    talaj: {
      csucs: `attribute vec2 p; uniform mat4 M; uniform float dombor; uniform sampler2D magassag; varying vec2 uv; varying float m;
void main(){ uv = p; m = texture2D(magassag, p).r; gl_Position = M * vec4((p.x - .5) * ${w}, m * dombor, (p.y - .5) * ${h}, 1.); }`,
      szin: `precision highp float; varying vec2 uv; varying float m; uniform sampler2D felszin; uniform float dombor; ${KOZOS}
void main(){
  vec2 e = vec2(${(3 / W).toFixed(6)}, ${(3 / H).toFixed(6)});
  float dx = texture2D(magassag, uv + vec2(e.x, 0.)).r - texture2D(magassag, uv - vec2(e.x, 0.)).r;
  float dz = texture2D(magassag, uv + vec2(0., e.y)).r - texture2D(magassag, uv - vec2(0., e.y)).r;
  vec3 N = normalize(vec3(-dx * dombor / (2. * e.x * ${w}), 1., -dz * dombor / (2. * e.y * ${h})));
  float feny = dot(N, normalize(vec3(-.62, .62, -.3)));          // a fény balról, hátulról jön
  vec3 c = texture2D(felszin, uv).rgb;
  c *= mix(vec3(.50, .56, .68), vec3(1.24, 1.14, .96), smoothstep(-.1, 1.05, feny));
  c *= .84 + .22 * m;
  float r = z(uv * vec2(2.9, 1.6) + ido * .006) - .5, u = ismeretlen(uv, r);
  c = mix(c, vec3(dot(c, vec3(.33))) * vec3(.80, .92, .95), u * .5);   // az ismeretlen föld fakóbb
  c = mix(c, ${EG}, clamp(perem(uv, r) * 1.05 + u * .30 * min(kod, 1.), 0., 1.));
  gl_FragColor = vec4(c, 1.);
}` },
    elem: {
      csucs: `attribute vec3 p; attribute vec2 t; attribute vec3 g; uniform mat4 M; varying vec2 uv, hely; varying float fel;
void main(){ uv = t; hely = g.xy; fel = g.z; gl_Position = M * vec4(p, 1.); }`,
      szin: `precision highp float; varying vec2 uv, hely; varying float fel; uniform sampler2D elemek; ${KOZOS}
void main(){
  vec4 a = texture2D(elemek, uv); if (a.a < .35 || perem(hely, 0.) > .72) discard;
  float r = z(hely * vec2(2.9, 1.6) + ido * .006) - .5;
  float q = z(hely * vec2(2.9, 1.6) + vec2(uv.x * 2.6 + ido * .012, fel * .25)) - .5;
  vec3 c = a.rgb * mix(vec3(.74, .77, .80), vec3(1.12, 1.08, 1.), fel);
  float u = ismeretlen(hely, r);
  c = mix(c, vec3(dot(c, vec3(.33))) * vec3(.80, .92, .95), u * .5);
  // az elem saját köde: alul sűrűbb
  float f = max(max(u * (.80 - .42 * fel), perem(hely, r) * (1. - .22 * fel)), smoothstep(.42 + q * .3, 0., fel) * .30) * min(kod, 1.);
  gl_FragColor = vec4(mix(c, mix(vec3(.50, .565, .55), vec3(.66, .715, .695), .5 + q), clamp(f, 0., 1.)),
    smoothstep(.35, .7, a.a) * (1. - smoothstep(.45, .72, perem(hely, 0.))));
}` },
    kod: {
      csucs: `attribute vec2 p; uniform mat4 M; uniform float y; varying vec2 uv;
void main(){ uv = p * 1.16 - .08; gl_Position = M * vec4((uv.x - .5) * ${w}, y, (uv.y - .5) * ${h}, 1.); }`,
      szin: `precision highp float; varying vec2 uv; uniform float y, dombor, k; ${KOZOS}
void main(){
  vec2 q = uv * vec2(2.75, 1.47);
  float a = z(q * 1.1 + vec2(ido * .0075, ido * .002) + k * .37), b = z(q * 2.7 - vec2(ido * .011, -ido * .004) + k * .61);
  float f = a * .66 + b * .34, r = a - .5; vec2 cu = clamp(uv, 0., 1.);
  float u = ismeretlen(cu, r), e = perem(cu, r);
  float volgy = smoothstep(.55, .75, f) * (1. - k) * .32;                                   // vékony pára a völgyekben
  float suru = max(u * .62, e * .82) * smoothstep(.20 + .32 * k, .62 + .22 * k, f) * .72;    // az ismeretlen fölött
  float d = max(volgy, suru) * kod * smoothstep(0., .2, y - texture2D(magassag, cu).r * dombor);
  vec2 o = max(-uv, uv - 1.); d *= 1. - smoothstep(0., .075, max(o.x, o.y));
  gl_FragColor = vec4(mix(vec3(.40, .46, .45), vec3(.80, .84, .81), f * .75 + k * .3), clamp(d, 0., .92));
}` },
  };
}
