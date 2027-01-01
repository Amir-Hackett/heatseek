// Solid models: the Wraith's head and the fighter as distance fields, ray-marched in WebGL and baked once: a teal
// hide, a furnace throat, a fighter that glows. Without WebGL: null (painted art).

const FRAG = `
precision highp float;
uniform vec2 uFull, uOff;
uniform vec3 uCamPos, uCamTgt; uniform float uFov;
uniform mat3 uHeadRot; uniform vec3 uHeadPos; uniform float uHeadScale, uHeadOn;
uniform float uJaw, uSquint, uFire, uGlee, uHurt, uNeck; uniform vec3 uLook;
uniform mat3 uShipRot; uniform vec3 uShipPos; uniform float uShipScale, uShipOn, uHeat, uCrumple;
uniform vec3 uKey, uRim, uFireP; uniform float uRimK, uFireK;

float gGlass = 1.0;
mat3 tr(mat3 m) { return mat3(m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float sdE(vec3 p, vec3 r) { float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
float sdRC(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(r1, r2, h);
}

// The lower jaw swings down about its hinge between the cheek plates.
vec3 jawFrame(vec3 p) {
  float a = uJaw * 0.75;
  vec3 h = vec3(0.0, -0.2, -0.08);
  vec3 q = p - h;
  float c = cos(a), s = sin(a);
  return vec3(q.x, c * q.y + s * q.z, -s * q.y + c * q.z) + h;
}

// Materials: 0 armour, 1 tooth, 2 gum and throat, 3 eye, 4 horn, 5 hull, 6 canopy, 7 engine.
// The right eye's own frame: centred in its socket, tilted so the outer corner rises.
vec3 eyeFrame(vec3 q) {
  vec3 e = q - vec3(0.25, 0.16 - 0.02 * uSquint, 0.56);
  float a = 0.5 + 0.08 * uSquint;
  float c = cos(a), s = sin(a);
  return vec3(c * e.x + s * e.y, -s * e.x + c * e.y, e.z);
}
// A horn segment: tapered, ringed with ridges.
float horn(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(r1, r2, h) * (1.0 - 0.09 * abs(sin(h * 12.0)));
}
vec2 headMap(vec3 p) {
  vec3 q = vec3(abs(p.x), p.y, p.z);
  float sq = uSquint;
  float skull = sdE(p - vec3(0.0, 0.12, -0.12), vec3(0.55, 0.44, 0.58)) + 0.006 * sin(p.x * 23.0 + sin(p.y * 17.0)) * sin(p.y * 19.0 + sin(p.z * 13.0)) * sin(p.z * 21.0);
  float brow = sdRC(q, vec3(0.02, 0.21 - 0.05 * sq, 0.68), vec3(0.58, 0.38 + 0.03 * sq, 0.3), 0.11, 0.075);
  float snout = sdE(p - vec3(0.0, -0.07, 0.5), vec3(0.29, 0.17, 0.58));
  float ridge = sdRC(p, vec3(0.0, 0.06, 1.0), vec3(0.0, 0.46, 0.1), 0.04, 0.07);
  float cheek = sdE(q - vec3(0.46, -0.2, 0.02), vec3(0.18, 0.24, 0.3)) + 0.012 * (abs(sin(q.y * 50.0 + q.z * 42.0)) - 0.6);
  float a = smin(skull, snout, 0.14);
  // Armour plates with grooves between them, then the brow, the ridge and the jaw muscle.
  vec2 c = abs(fract(vec2(p.x * 6.0, p.z * 5.0 + p.y * 3.0)) - 0.5);
  a = smin(a + 0.012 * smoothstep(0.36, 0.5, max(c.x, c.y)), brow, 0.08);
  a = smin(a, ridge, 0.05);
  a = smin(a, cheek, 0.06);
  a = max(a, -sdRC(q, vec3(0.06, 0.03, 1.03), vec3(0.11, 0.04, 0.95), 0.018, 0.012));
  // The neck, in overlapping plates; the jaw muscle over the hinge.
  vec3 na = vec3(0.0, -0.15, -0.36), nb = vec3(0.0, -1.25, -1.5);
  float t = clamp(dot(p - na, nb - na) / dot(nb - na, nb - na), 0.0, 1.0);
  if (uNeck > 0.5) a = smin(a, sdRC(p, na, nb, 0.33, 0.5) - 0.08 * sqrt(fract(t * 7.0 + 0.3)), 0.1);
  a = smin(a, sdE(q - vec3(0.43, -0.24, -0.08), vec3(0.12, 0.18, 0.24)), 0.12);
  vec3 ef = eyeFrame(q);
  a = max(a, -sdE(ef, vec3(0.2, 0.1, 0.12)));
  // The palate, hollowed under the muzzle.
  float cut = sdE(p - vec3(0.0, -0.26, 0.46), vec3(0.25, 0.1, 0.57));
  vec2 r = vec2(max(a, -cut), (-cut > a) ? 2.0 : 0.0);
  // Horns swept back (hurt: the right one broken), and the crest.
  float br = uHurt * step(0.0, p.x);
  vec3 h1 = vec3(0.6, 0.5, -0.3), h2 = vec3(0.86, 0.66, -0.72), h3 = mix(vec3(0.98, 0.62, -1.18), h2, 0.6 * br);
  float hn = smin(horn(q, vec3(0.3, 0.28, 0.02), h1, 0.14, 0.105), horn(q, h1, h2, 0.105, 0.065), 0.04);
  hn = smin(hn, horn(q, h2, h3, 0.065, 0.004 + 0.04 * br), 0.03);
  float crest = horn(p, vec3(0.0, 0.46, -0.06), vec3(0.0, 0.9, -0.7), 0.1, 0.006);
  float hc = min(hn, crest);
  float grown = smin(r.x, hc, 0.09);
  if (grown < r.x - 0.002) r = vec2(grown, hc < r.x ? 4.0 : r.y);
  // The eyes (gleeful: the lower lid rises to a crescent).
  float eye = sdE(ef + vec3(0.0, 0.0, 0.04), vec3(0.18, 0.08, 0.075));
  if (uGlee > 0.0) eye = max(eye, -sdE(ef - vec3(0.0, -0.1, 0.0), vec3(0.25, 0.1 * uGlee, 0.3)));
  if (eye < r.x) r = vec2(eye, 3.0);
  // Seen whole (with its neck): a heavy lid over the top of each eye, the brow come down hard.
  float lid = max(sdE(ef, vec3(0.2, 0.1, 0.11)), 0.15 - 0.5 * (q.z - 0.56) - q.y);
  if (uNeck > 0.5 && lid < r.x) r = vec2(lid, 0.0);
  float throat = sdE(p - vec3(0.0, -0.32, 0.02), vec3(0.23, 0.08 + 0.17 * uJaw, 0.2));
  if (throat < r.x) r = vec2(throat, 2.0);
  // Upper teeth rooted in a red gum line; the second is a long fang.
  float gum = max(abs(sdE(p - vec3(0.0, -0.19, 0.44), vec3(0.23, 0.07, 0.56))) - 0.03, p.y + 0.15);
  if (gum < r.x) r = vec2(gum, 2.0);
  for (int i = 0; i < 5; i++) {
    float f = 0.2 + float(i) * 0.33;
    vec3 b = vec3(0.225 * sin(f), -0.2, 0.46 + 0.53 * cos(f));
    float len = (i == 1) ? 0.34 : 0.1 + 0.12 * fract(float(i) * 0.37 + 0.4);
    float tooth = sdRC(q, b, b + vec3(-0.015, -len, 0.02 - 0.04 * len), 0.058, 0.004);
    if (tooth < r.x) r = vec2(tooth, 1.0);
  }
  // The lower jaw, hinged at the cheeks, with its own gum and teeth.
  vec3 pj = jawFrame(p);
  vec3 qj = vec3(abs(pj.x), pj.y, pj.z);
  float jaw = sdE(pj - vec3(0.0, -0.37, 0.4), vec3(0.34, 0.11, 0.62));
  jaw = smin(jaw, sdE(qj - vec3(0.42, -0.27, -0.02), vec3(0.12, 0.17, 0.22)), 0.08);
  jaw = smin(jaw, sdRC(pj, vec3(0.0, -0.44, 0.9), vec3(0.0, -0.6, 1.1), 0.06, 0.005), 0.04);
  float jcut = sdE(pj - vec3(0.0, -0.27, 0.44), vec3(0.27, 0.08, 0.54));
  float jw = max(jaw, -jcut);
  if (jw < r.x) r = vec2(jw, (-jcut > jaw) ? 2.0 : 0.0);
  for (int i = 0; i < 4; i++) {
    float f = 0.36 + float(i) * 0.36;
    vec3 b = vec3(0.215 * sin(f), -0.29, 0.44 + 0.5 * cos(f));
    float len = (i == 0) ? 0.23 : 0.07 + 0.11 * fract(float(i) * 0.53 + 0.2);
    float tooth = sdRC(qj, b, b + vec3(-0.012, len * 1.15, 0.01), 0.052, 0.004);
    if (tooth < r.x) r = vec2(tooth, 1.0);
  }
  return r;
}

// The fighter, nose along +z: a long nose, swept wings, a canopy on top, twin engines under twin tails.
vec2 hull(vec3 p) {
  vec3 q = vec3(abs(p.x), p.y, p.z);
  float a = smin(sdE(p - vec3(0.0, 0.0, 0.15), vec3(0.12, 0.1, 0.95)), sdRC(q, vec3(0.15, -0.01, -0.68), vec3(0.1, 0.0, 0.2), 0.085, 0.055), 0.08);
  float t = clamp((q.x - 0.1) / 0.72, 0.0, 1.0);
  float w2 = max(max((q.z - mix(0.3, -0.36, t)) * 0.74, mix(-0.52, -0.5, t) - q.z), q.x - 0.82);
  a = smin(a, max(w2, abs(p.y + 0.02 + 0.04 * t) - 0.03 * (1.0 - 0.6 * t)) - 0.008, 0.04);
  vec3 f = q - vec3(0.17, 0.05, -0.52);
  f.xy = vec2(f.x * 0.94 - f.y * 0.34, f.x * 0.34 + f.y * 0.94);
  float ft = clamp(f.y / 0.26, 0.0, 1.0);
  a = smin(a, max(max(abs(f.x) - 0.012, max(-f.y, f.y - 0.26)), max((f.z - mix(0.1, -0.1, ft)) * 0.8, mix(-0.2, -0.22, ft) - f.z)) - 0.006, 0.03);
  vec2 r = vec2(a, 5.0);
  float can = sdE(p - vec3(0.0, 0.13, 0.32), vec3(0.14, 0.16, 0.33));
  if (gGlass > 0.5 && can < r.x) r = vec2(can, 6.0);
  // Under the bubble, the pilot: helmet (8), and body and an arm hard on the stick (9).
  float hel = length(p - vec3(0.0, 0.17, 0.3)) - 0.1;
  if (hel < r.x) r = vec2(hel, 8.0);
  float suit = min(sdE(p - vec3(0.0, 0.06, 0.27), vec3(0.08, 0.06, 0.06)), sdRC(p, vec3(0.06, 0.08, 0.28), vec3(0.02, 0.05, 0.4), 0.022, 0.017));
  if (suit < r.x) r = vec2(suit, 9.0);
  float noz = sdE(q - vec3(0.15, -0.01, -0.73), vec3(0.06, 0.06, 0.03));
  if (noz < r.x) r = vec2(noz, 7.0);
  return r;
}
vec2 shipMap(vec3 p) {
  if (uCrumple <= 0.0) return hull(p);
  // Snapped in two behind the canopy, the nose half kicked up and twisted; the break burns (material 7).
  float k = uCrumple, jag = 0.03 * sin(p.x * 40.0) * sin(p.y * 30.0);
  vec3 f = p - vec3(0.06, 0.1, 0.12) * k - vec3(0.0, 0.0, 0.12);
  float c = cos(0.7 * k), s = sin(0.7 * k);
  f = vec3(c * f.x + s * f.y, -s * f.x + c * f.y, f.z);
  f.yz = vec2(f.y * cos(0.5 * k) - f.z * sin(0.5 * k), f.y * sin(0.5 * k) + f.z * cos(0.5 * k)) + vec2(0.0, 0.12);
  vec2 a = hull(f), b = hull(p);
  float ca = 0.12 - f.z + jag, cb = p.z - 0.12 + jag;
  a = vec2(max(a.x, ca), ca > a.x ? 7.0 : a.y);
  b = vec2(max(b.x, cb), cb > b.x ? 7.0 : b.y);
  return a.x < b.x ? a : b;
}

vec2 map(vec3 p) {
  vec2 r = vec2(1e5, 0.0);
  if (uHeadOn > 0.5) {
    vec2 h = headMap((tr(uHeadRot) * (p - uHeadPos)) / uHeadScale);
    r = vec2(h.x * uHeadScale, h.y);
  }
  if (uShipOn > 0.5) {
    vec2 s = shipMap((tr(uShipRot) * (p - uShipPos)) / uShipScale);
    s.x *= uShipScale;
    if (s.x < r.x) r = s;
  }
  return r;
}

vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.0015, -0.0015);
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}
float shadow(vec3 ro, vec3 rd, float far) {
  float res = 1.0, t = 0.02;
  for (int i = 0; i < 40; i++) {
    float h = map(ro + rd * t).x;
    res = min(res, 10.0 * h / t);
    t += clamp(h, 0.01, 0.2);
    if (res < 0.01 || t > far) break;
  }
  return clamp(res, 0.0, 1.0);
}
float occlusion(vec3 p, vec3 n) {
  float o = 0.0, w = 1.0;
  for (int i = 1; i <= 5; i++) { float h = 0.03 * float(i); o += (h - map(p + n * h).x) * w; w *= 0.7; }
  return clamp(1.0 - 3.0 * o, 0.0, 1.0);
}

vec3 furnace() { return uHeadPos + uHeadRot * (vec3(0.0, -0.3 - 0.12 * uJaw, 0.34) * uHeadScale); }
vec3 hotColour(float k) { return mix(vec3(1.0, 0.35, 0.05), vec3(1.0, 0.95, 0.8), k); }

vec3 shade(vec3 p, vec3 n, vec3 v, float m) {
  vec3 L = normalize(uKey);
  float dif = max(dot(n, L), 0.0);
  if (dif > 0.0) dif *= shadow(p + n * 0.004, L, 4.0);
  vec3 H = normalize(L + v);
  float ao = occlusion(p, n);
  float fres = 1.0 - max(dot(n, v), 0.0);
  float rim = smoothstep(0.45, 0.85, fres) * uRimK;
  // The furnace light, shadowed, falling on teeth, jaw and fighter; and the fighter's engines, the key light.
  vec3 fp = furnace();
  vec3 fl = fp - p; float fd = length(fl); fl /= fd;
  float fdif = max(dot(n, fl), 0.0);
  if (fdif > 0.0 && uHeadOn > 0.5) fdif *= shadow(p + n * 0.004, fl, fd - 0.02);
  vec3 fire = hotColour(0.3) * uFire * 2.4 * fdif / (1.0 + fd * fd * 9.0 / (uHeadScale * uHeadScale));
  vec3 el = uFireP - p; float ed = length(el);
  if (m < 4.5) fire += vec3(1.0, 0.45, 0.1) * uFireK * max(dot(n, el / ed), 0.0) / (0.3 + ed * ed);
  vec3 keyC = vec3(0.55, 0.72, 1.0) * 1.15;
  vec3 col;
  if (m < 0.5 || (m > 3.5 && m < 4.5)) {
    // Hide: a deep teal middle tone, horn rougher and darker; gills on the cheeks and the neck plates' edges burn
    // with the heat it has eaten.
    vec3 ph = tr(uHeadRot) * (p - uHeadPos) / uHeadScale;
    vec3 alb = (m > 3.5) ? vec3(0.09, 0.07, 0.08) : vec3(0.06, 0.22, 0.27);
    float sp = pow(max(dot(n, H), 0.0), m > 3.5 ? 12.0 : 50.0) * dif;
    col = alb * (keyC * dif * 1.6 + vec3(0.1, 0.16, 0.24)) * ao + vec3(0.4, 0.9, 1.0) * sp * (m > 3.5 ? 0.15 : 0.9) + fire * 0.45;
    col += uRim * rim * ao;
    // An old scar slashed across the muzzle.
    col = mix(col, vec3(0.55, 0.2, 0.25) * (dif + 0.4), smoothstep(0.014, 0.004, abs(ph.y - 0.5 * ph.x - 0.02 + 0.015 * sin(ph.x * 50.0))) * step(abs(ph.x), 0.4) * step(0.45, ph.z) * (m < 0.5 ? 1.0 : 0.0));
    float gill = smoothstep(0.36, 0.44, abs(ph.x)) * smoothstep(0.15, 0.07, abs(ph.y + 0.25)) * smoothstep(0.17, 0.08, abs(ph.z + 0.08)) * smoothstep(0.1, 0.0, 0.5 - abs(fract((ph.z - 0.4 * ph.y) * 9.0) - 0.5));
    col += vec3(1.0, 0.2, 0.04) * 1.6 * uFire * gill * (m < 0.5 ? 1.0 : 0.0);
    if (uHurt > 0.0) {
      // Cracks burning through the armour.
      float n = sin(ph.x * 29.0 + 3.0 * sin(ph.y * 11.0 + ph.z * 9.0)) * sin(ph.y * 23.0 + 2.0 * sin(ph.x * 13.0));
      float cr = abs(n) * 0.08 + max(0.0, length(ph - vec3(0.28, 0.32, 0.4)) - 0.2);
      col += vec3(1.0, 0.35, 0.06) * 1.6 * uHurt * smoothstep(0.015, 0.004, cr);
    }
  } else if (m < 1.5) {
    // Wet white teeth.
    vec3 alb = vec3(1.0, 0.96, 0.88);
    float sp = pow(max(dot(n, H), 0.0), 70.0) * dif;
    col = alb * (keyC * dif * 0.9 + vec3(0.22, 0.22, 0.26)) * ao + alb * fire * 2.0 + sp * 1.5 + uRim * rim * 0.5;
  } else if (m < 2.5) {
    // Wet gum and throat: dark red at the lips, a furnace of orange to white-gold at the back.
    float glow = exp(-length(p - fp) / uHeadScale * 5.0);
    col = vec3(0.5, 0.03, 0.06) * (keyC * dif * 0.4 + 0.1) * ao + vec3(0.9, 0.08, 0.05) * fire * ao * 0.6 + pow(max(dot(n, H), 0.0), 90.0) * (dif + 0.3) * 1.5 + mix(mix(vec3(0.4, 0.02, 0.02), vec3(1.0, 0.3, 0.03), smoothstep(0.25, 0.6, glow)), vec3(1.0, 0.88, 0.55), smoothstep(0.62, 0.9, glow)) * (0.2 + 2.6 * glow) * uFire * 0.6;
  } else if (m < 3.5) {
    // Burning eyes, white-hot at the centre, each with a black slit aimed along uLook.
    vec3 ph = tr(uHeadRot) * (p - uHeadPos) / uHeadScale;
    vec3 ef = eyeFrame(vec3(abs(ph.x), ph.y, ph.z));
    vec3 L = tr(uHeadRot) * uLook;
    if (ph.x < 0.0) L.x = -L.x;
    L = normalize(L);
    vec3 e3 = normalize(vec3(abs(ph.x), ph.y, ph.z) - vec3(0.25, 0.16 - 0.02 * uSquint, 0.5));
    float fc = dot(e3, L), edge = smoothstep(0.12, 0.05, length(ef.xy / vec2(0.15, 0.065)) * 0.1);
    col = mix(vec3(1.0, 0.3, 0.02), vec3(1.0, 0.95, 0.55), smoothstep(0.6, 1.0, fc)) * 2.2 * (0.45 + 0.55 * edge);
    // The pupil: a thin upright slit on the side that faces its prey.
    col = mix(col, vec3(0.02, 0.0, 0.0), smoothstep(0.06, 0.04, abs(dot(e3, normalize(cross(L, vec3(0.0, 1.0, 0.0)))))) * smoothstep(0.5, 0.7, fc));
  } else if (m < 5.5) {
    // The fighter's hull gives off light: white-hot down the spine, orange toward the edges, neon lines along the
    // wing edges and panels (snapped: dimmer, the break burning).
    vec3 ps = tr(uShipRot) * (p - uShipPos) / uShipScale, qs = vec3(abs(ps.x), ps.y, ps.z);
    float tq = clamp((qs.x - 0.1) / 0.72, 0.0, 1.0), wing = step(0.14, qs.x);
    float edge = min(min(abs((qs.z - mix(0.3, -0.36, tq)) * 0.74), abs(qs.z - mix(-0.52, -0.5, tq))), abs(qs.x - 0.82));
    float neon = wing * (smoothstep(0.03, 0.012, edge) + smoothstep(0.014, 0.004, abs(qs.x - 0.46))) * (1.0 - 0.6 * uCrumple);
    vec3 alb = mix(vec3(1.0, 0.3, 0.02), vec3(1.0, 0.92, 0.7), smoothstep(0.2, 0.02, qs.x));
    float sp = pow(max(dot(n, H), 0.0), 60.0) * dif * 0.4;
    float hot = max(smoothstep(0.05, 0.0, ps.z - mix(-0.52, -0.5, tq)) * step(0.12, qs.x) * step(abs(ps.y), 0.06), smoothstep(-0.64, -0.7, ps.z) * step(length(qs.xy - vec2(0.15, -0.01)), 0.1));
    col = alb * (1.0 - 0.4 * uCrumple + 0.4 * dif) * (0.5 + 0.5 * ao) + sp + hotColour(hot) * hot * (0.4 + 2.0 * uHeat) + hotColour(0.8) * 1.4 * smoothstep(0.13, 0.0, qs.x) * step(qs.y, 0.2) * (1.0 - 0.6 * uCrumple);
    col = mix(col, vec3(0.2, 1.4, 1.6), min(neon, 1.0));
    col = col * (1.0 - 0.5 * smoothstep(0.004, 0.0, abs(fract(ps.z * 4.0 + 0.5) - 0.5) * 0.25) * (1.0 - wing)) + uRim * rim * 0.7;
  } else if (m < 6.5) {
    col = vec3(0.02, 0.05, 0.1) + vec3(1.0, 0.95, 0.9) * pow(max(dot(n, H), 0.0), 80.0) + vec3(0.3, 0.7, 1.0) * fres;
  } else if (m < 7.5) {
    col = hotColour(0.9) * 3.0;
  } else {
    // The pilot, twisted round over the right shoulder to look back into the jaws: visor up, eyes wide, mouth open.
    vec3 hp = (tr(uShipRot) * (p - uShipPos) / uShipScale - vec3(0.0, 0.17, 0.3)) / 0.1;
    vec3 f = vec3(dot(hp, vec3(0.387, 0.0, 0.922)), dot(hp, vec3(-0.682, 0.672, 0.286)), dot(hp, vec3(0.62, 0.74, -0.26)));
    vec2 e = vec2(f.x - sign(f.x) * 0.25, f.y - 0.08);
    float face = step(length(f.xy + vec2(0.0, 0.1)), 0.7) * step(0.3, f.z);
    vec3 alb = mix(vec3(0.92, 0.94, 1.0), vec3(1.0, 0.35, 0.05), step(abs(f.x), 0.13) * step(f.z, 0.2));
    alb = mix(alb, vec3(0.04, 0.08, 0.16), step(0.5, f.y) * step(f.y, 0.85) * step(0.0, f.z));
    vec3 skin = mix(vec3(0.9, 0.6, 0.45), vec3(1.0), step(length(e), 0.15));
    skin = mix(skin, vec3(0.03), max(step(length(e + vec2(0.05, 0.0)), 0.06), step(abs(length(e + vec2(0.0, 0.1)) - 0.27), 0.035) * step(0.14, e.y)));
    skin = mix(skin, vec3(0.25, 0.02, 0.02), step(length((f.xy + vec2(0.0, 0.34)) / vec2(0.13, 0.1)), 1.0));
    alb = m > 8.5 ? vec3(0.1, 0.12, 0.2) : mix(alb, skin, face);
    col = alb * (keyC * dif + 0.35) * ao + pow(max(dot(n, H), 0.0), 40.0) * dif * 0.5 + fire * alb * 2.0 + uRim * rim * 0.4;
  }
  // The burst's light along one side of the fighter.
  if (m > 4.5 && abs(m - 6.0) > 0.5) col += vec3(1.0, 0.45, 0.75) * pow(max(dot(n, normalize(vec3(0.6, 0.5, -0.6))), 0.0), 2.0) * 0.6;
  return col;
}

// March a ray from t: (distance, material, coverage), a ray grazing an edge within a pixel making it soft.
vec3 march(vec3 ro, vec3 rd, float t) {
  float mk = 2.0, tm = 0.0, px = 2.0 * tan(uFov * 0.5) / uFull.y;
  for (int i = 0; i < 170; i++) {
    vec2 h = map(ro + rd * t);
    float k = h.x / (t * px);
    if (k < 0.3) return vec3(t, h.y, 1.0);
    if (k < mk) { mk = k; tm = t; }
    t += h.x * 0.8;
    if (t > 40.0) break;
  }
  return vec3(tm, map(ro + rd * tm).y, min(2.0 - mk, 1.0));
}

void main() {
  vec2 uv = (gl_FragCoord.xy + uOff - 0.5 * uFull) / uFull.y;
  vec3 fw = normalize(uCamTgt - uCamPos);
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  vec3 rd = normalize(fw / tan(uFov * 0.5) * 0.5 + uv.x * rt + uv.y * up);
  vec3 r = march(uCamPos, rd, 0.01);
  if (r.z <= 0.0) { gl_FragColor = vec4(0.0); return; }
  vec3 p = uCamPos + rd * r.x, n = normalAt(p);
  vec3 col = shade(p, n, -rd, r.y);
  if (r.y > 5.5 && r.y < 6.5) {
    // Through the glass to the pilot, the light glancing off it.
    gGlass = 0.0;
    vec3 s = march(uCamPos, rd, r.x), q = uCamPos + rd * s.x;
    float fr = 1.0 - abs(dot(n, rd));
    if (s.z > 0.0) col = mix(shade(q, normalAt(q), -rd, s.y), col, 0.2 + 0.6 * fr * fr); else r.z *= 0.3 + 0.7 * fr;
  }
  col = pow(1.0 - exp(-col * 1.25), vec3(0.88));
  gl_FragColor = vec4(col, r.z);
}`;

const VERT = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';

let gl = null, prog = null, glCanvas = null, failed = false;

function setup() {
  if (gl || failed) return !!gl;
  try {
    // ?solid=0 shows the painted art, as does a software renderer (its first bake takes seconds) unless ?solid=1.
    const want = new URLSearchParams(location.search).get('solid');
    if (want === '0') throw new Error('off by request');
    glCanvas = document.createElement('canvas');
    gl = glCanvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false });
    if (!gl) throw new Error('no webgl');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rn = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';
    if (want !== '1' && /swiftshader|llvmpipe|software/i.test(rn)) throw new Error('software renderer');
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    return true;
  } catch (e) {
    console.warn('solid models off: ' + e.message);
    failed = true; gl = null;
    return false;
  }
}

/** A rotation matrix (column-major, for GLSL) from yaw (about y), pitch (about x) and roll (about z), in radians. */
export function rot(yaw = 0, pitch = 0, roll = 0) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const m = [
    [cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp],
    [cp * sr, cp * cr, -sp],
    [-sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp],
  ];
  return [m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]];
}
const apply = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];

/** The world point of a point given in a model's own units (o: pos, yaw, pitch, roll, scale). */
export function worldOf(o, local) {
  const lv = apply(rot(o.yaw, o.pitch, o.roll), local);
  return [o.pos[0] + lv[0] * o.scale, o.pos[1] + lv[1] * o.scale, o.pos[2] + lv[2] * o.scale];
}

/** Where a point given in a model's own units (`part`: 'head' or 'ship') lands on a w x h frame of scene `s`. */
export function project(s, part, local, w, h) {
  const p = worldOf(s[part], local);
  const cam = s.cam;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const fw = norm(sub(cam.tgt, cam.pos)), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw);
  const d = sub(p, cam.pos);
  const k = (0.5 / Math.tan(cam.fov / 2)) / dot(d, fw);
  return [w / 2 + dot(d, rt) * k * h, h / 2 - dot(d, up) * k * h];
}

/** Render scene `s` in a fw x fh frame, keeping only `box` [x, y, w, h]: a canvas, or null. */
export function renderSolid(s, fw, fh, box = [0, 0, fw, fh]) {
  if (!setup()) return null;
  const [bx, by, w, h] = box.map(Math.round);
  glCanvas.width = w; glCanvas.height = h;
  gl.viewport(0, 0, w, h);
  const u = (n) => gl.getUniformLocation(prog, n);
  gl.uniform2f(u('uFull'), fw, fh);
  gl.uniform2f(u('uOff'), bx, fh - by - h);
  gl.uniform3fv(u('uCamPos'), s.cam.pos); gl.uniform3fv(u('uCamTgt'), s.cam.tgt); gl.uniform1f(u('uFov'), s.cam.fov);
  const hd = s.head;
  gl.uniform1f(u('uHeadOn'), hd && !s.shipOnly ? 1 : 0);
  if (hd) {
    gl.uniformMatrix3fv(u('uHeadRot'), false, rot(hd.yaw, hd.pitch, hd.roll));
    gl.uniform3fv(u('uHeadPos'), hd.pos); gl.uniform1f(u('uHeadScale'), hd.scale);
    gl.uniform1f(u('uJaw'), hd.jaw ?? 0.5); gl.uniform1f(u('uSquint'), hd.squint ?? 0);
    gl.uniform1f(u('uFire'), hd.fire ?? 1); gl.uniform1f(u('uGlee'), hd.glee ?? 0); gl.uniform1f(u('uHurt'), hd.hurt ?? 0);
    gl.uniform3fv(u('uLook'), hd.look ?? [0, 0, 1]); gl.uniform1f(u('uNeck'), hd.neck ?? 1);
  } else {
    gl.uniform1f(u('uFire'), 0);
  }
  const sp = s.ship;
  gl.uniform1f(u('uShipOn'), sp && !s.headOnly ? 1 : 0);
  if (sp) {
    gl.uniformMatrix3fv(u('uShipRot'), false, rot(sp.yaw, sp.pitch, sp.roll));
    gl.uniform3fv(u('uShipPos'), sp.pos); gl.uniform1f(u('uShipScale'), sp.scale);
    gl.uniform1f(u('uHeat'), sp.heat ?? 1); gl.uniform1f(u('uCrumple'), sp.crumple ?? 0);
  }
  gl.uniform3fv(u('uFireP'), sp ? worldOf(sp, [0, 0, -1.1]) : [0, 0, 0]);
  gl.uniform1f(u('uFireK'), sp ? (sp.burn ?? 1) * sp.scale * sp.scale : 0);
  gl.uniform3fv(u('uKey'), s.key ?? [-0.5, 0.7, 0.6]);
  gl.uniform3fv(u('uRim'), s.rim ?? [0.1, 1.0, 0.9]);
  gl.uniform1f(u('uRimK'), s.rimK ?? 1.6);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(glCanvas, 0, 0);
  return c;
}

const baked = new Map();
/** A scene part's render, baked once at 1.5x for `box` of the frame; null without WebGL. */
export function bakeSolid(key, s, part = 'both', box = [0, 0, 960, 600]) {
  const k = key + ':' + part;
  if (!baked.has(k)) {
    const c = renderSolid({ ...s, headOnly: part === 'head', shipOnly: part === 'ship' }, 1440, 900, box.map((v) => v * 1.5));
    baked.set(k, c && { c, box });
  }
  return baked.get(k);
}

/** Draw a baked render in its place, moved by (dx, dy). */
export function drawSolid(ctx, b, dx = 0, dy = 0) {
  ctx.drawImage(b.c, b.box[0] + dx, b.box[1] + dy, b.box[2], b.box[3]);
}

/** Whether solid models can be drawn here (WebGL works). */
export function solidsOn() {
  return setup();
}
