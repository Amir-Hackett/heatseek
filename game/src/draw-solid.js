// Solid models: the Wraith's head and the fighter as signed distance fields, ray-marched in a WebGL shader and baked
// once to offscreen canvases. Near-black armour lit by a cold key light, a hard teal rim all the way round and the
// furnace in the Wraith's throat, with soft shadows, contact shadows and gloss. The Wraith's one feature of its own:
// gunsights for pupils, locked on its prey. Without WebGL every bake returns null and the painted art is used.

const FRAG = `
precision highp float;
uniform vec2 uRes, uFull, uOff;
uniform vec3 uCamPos, uCamTgt; uniform float uFov;
uniform mat3 uHeadRot; uniform vec3 uHeadPos; uniform float uHeadScale, uHeadOn;
uniform float uJaw, uSquint, uFire, uGlee, uHurt; uniform vec3 uLook;
uniform mat3 uShipRot; uniform vec3 uShipPos; uniform float uShipScale, uShipOn, uHeat, uCrumple;
uniform vec3 uKey, uRim; uniform float uRimK;

mat3 tr(mat3 m) { return mat3(m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float sdE(vec3 p, vec3 r) { float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
float sdRC(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(r1, r2, h);
}
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }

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
vec2 headMap(vec3 p) {
  vec3 q = vec3(abs(p.x), p.y, p.z);
  float sq = uSquint;
  float skull = sdE(p - vec3(0.0, 0.12, -0.12), vec3(0.55, 0.44, 0.58));
  float brow = sdRC(q, vec3(0.02, 0.2 - 0.05 * sq, 0.66), vec3(0.56, 0.36 + 0.03 * sq, 0.3), 0.085, 0.06);
  float snout = sdE(p - vec3(0.0, -0.07, 0.5), vec3(0.29, 0.17, 0.58));
  float ridge = sdRC(p, vec3(0.0, 0.06, 1.0), vec3(0.0, 0.46, 0.1), 0.04, 0.07);
  float cheek = sdE(q - vec3(0.46, -0.2, 0.02), vec3(0.18, 0.24, 0.3));
  float a = smin(skull, brow, 0.08);
  a = smin(a, snout, 0.14);
  a = smin(a, ridge, 0.05);
  a = smin(a, cheek, 0.08);
  a = max(a, -sdRC(q, vec3(0.06, 0.03, 1.03), vec3(0.11, 0.04, 0.95), 0.018, 0.012));
  // The neck, in ringed armour.
  vec3 na = vec3(0.0, -0.15, -0.36), nb = vec3(0.0, -1.25, -1.5);
  float t = clamp(dot(p - na, nb - na) / dot(nb - na, nb - na), 0.0, 1.0);
  float neck = sdRC(p, na, nb, 0.33, 0.5) + 0.025 * smoothstep(0.2, 0.9, sin(t * 16.0));
  a = smin(a, neck, 0.14);
  float plate = sdBox(q - vec3(0.55, -0.2, -0.02), vec3(0.035, 0.14, 0.17)) - 0.025;
  a = smin(a, plate, 0.04);
  vec3 ef = eyeFrame(q);
  a = max(a, -sdE(ef, vec3(0.19, 0.09, 0.11)));
  // The palate, hollowed under the muzzle.
  float cut = sdE(p - vec3(0.0, -0.26, 0.46), vec3(0.25, 0.1, 0.57));
  vec2 r = vec2(max(a, -cut), (-cut > a) ? 2.0 : 0.0);
  // Horns swept back (hurt: the right one broken), and the crest.
  float br = uHurt * step(0.0, p.x);
  float horn = min(sdRC(q, vec3(0.32, 0.32, -0.02), vec3(0.82, 0.58, -0.44), 0.12, 0.07), sdRC(q, vec3(0.82, 0.58, -0.44), mix(vec3(1.05, 1.0, -1.0), vec3(0.9, 0.7, -0.6), br), 0.07, 0.006 + 0.05 * br));
  float crest = sdRC(p, vec3(0.0, 0.48, -0.08), vec3(0.0, 0.98, -0.66), 0.1, 0.008);
  float hc = min(horn, crest);
  if (hc < r.x) r = vec2(smin(r.x, hc, 0.05), 4.0);
  // The eyes (gleeful: the lower lid rises to a crescent).
  float eye = sdE(ef + vec3(0.0, 0.0, 0.025), vec3(0.165, 0.066, 0.07));
  if (uGlee > 0.0) eye = max(eye, -sdE(ef - vec3(0.0, -0.1, 0.0), vec3(0.25, 0.1 * uGlee, 0.3)));
  if (eye < r.x) r = vec2(eye, 3.0);
  float throat = sdE(p - vec3(0.0, -0.3, -0.05), vec3(0.19, 0.08 + 0.1 * uJaw, 0.16));
  if (throat < r.x) r = vec2(throat, 2.0);
  // Upper teeth rooted in the gum; the third is a long fang.
  for (int i = 0; i < 6; i++) {
    float f = 0.15 + float(i) * 0.27;
    vec3 b = vec3(0.225 * sin(f), -0.2, 0.46 + 0.53 * cos(f));
    float len = (i == 2) ? 0.27 : 0.13 - 0.012 * float(i);
    float tooth = sdRC(q, b, b + vec3(-0.012, -len, -0.03), 0.033, 0.003);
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
  for (int i = 0; i < 6; i++) {
    float f = 0.25 + float(i) * 0.27;
    vec3 b = vec3(0.215 * sin(f), -0.29, 0.44 + 0.5 * cos(f));
    float len = (i == 1) ? 0.21 : 0.11 - 0.008 * float(i);
    float tooth = sdRC(qj, b, b + vec3(-0.01, len, -0.025), 0.03, 0.003);
    if (tooth < r.x) r = vec2(tooth, 1.0);
  }
  return r;
}

vec2 shipMap(vec3 p) {
  if (uCrumple > 0.0) {
    p += uCrumple * 0.05 * vec3(sin(p.z * 13.0 + p.x * 7.0), sin(p.x * 11.0 + 2.0), sin(p.y * 17.0 + p.z * 5.0));
    p.y += uCrumple * 0.5 * p.x * abs(p.x);
  }
  float fus = sdRC(p, vec3(0.0, 0.0, -0.55), vec3(0.0, 0.0, 0.8), 0.19, 0.015);
  float pod = sdRC(vec3(abs(p.x), p.y, p.z), vec3(0.2, -0.02, -0.55), vec3(0.2, -0.02, 0.05), 0.085, 0.06);
  fus = smin(fus, pod, 0.06);
  vec3 w = vec3(abs(p.x), p.y, p.z);
  w.z += w.x * 0.75;
  float span = clamp(w.x / 0.78, 0.0, 1.0);
  float wing = sdBox(w - vec3(0.42, -0.02, -0.12 - 0.05 * span), vec3(0.42, 0.028 * (1.0 - 0.6 * span), 0.24 * (1.0 - 0.7 * span))) - 0.015;
  vec2 r = vec2(smin(fus, wing, 0.05), 5.0);
  float fin = sdBox(p - vec3(0.0, 0.14, -0.42), vec3(0.012, 0.12, 0.12)) - 0.008;
  r.x = smin(r.x, fin, 0.03);
  float can = sdE(p - vec3(0.0, 0.11, 0.2), vec3(0.075, 0.06, 0.2));
  if (can < r.x) r = vec2(can, 6.0);
  float eng = sdE(vec3(abs(p.x), p.y, p.z) - vec3(0.2, -0.02, -0.6), vec3(0.07, 0.07, 0.04));
  if (eng < r.x) r = vec2(eng, 7.0);
  // The crumple bends space, so its distances are only bounds: step shorter through it.
  r.x /= 1.0 + 3.5 * uCrumple;
  return r;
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
  float rim = smoothstep(0.6, 0.78, fres) * uRimK;
  // The furnace light, shadowed, falling on teeth, jaw and fighter.
  vec3 fp = furnace();
  vec3 fl = fp - p; float fd = length(fl); fl /= fd;
  float fdif = max(dot(n, fl), 0.0);
  if (fdif > 0.0 && uHeadOn > 0.5) fdif *= shadow(p + n * 0.004, fl, fd - 0.02);
  vec3 fire = hotColour(0.3) * uFire * 2.4 * fdif / (1.0 + fd * fd * 9.0 / (uHeadScale * uHeadScale));
  vec3 keyC = vec3(0.55, 0.72, 1.0) * 1.15;
  vec3 col;
  if (m < 0.5 || (m > 3.5 && m < 4.5)) {
    vec3 alb = (m > 3.5) ? vec3(0.02, 0.02, 0.025) : vec3(0.01, 0.03, 0.04);
    float sp = pow(max(dot(n, H), 0.0), 60.0) * dif;
    float sp2 = pow(max(dot(n, H), 0.0), 6.0) * dif * 0.2;
    col = alb * (keyC * dif * 3.0 + vec3(0.03, 0.07, 0.1)) * ao + vec3(0.35, 0.95, 1.0) * (sp * 1.6 + sp2 * 2.0) + alb * 8.0 * fire + fire * 0.35;
    col += uRim * rim * ao;
    if (uHurt > 0.0) {
      // Cracks burning through the armour.
      vec3 ph = tr(uHeadRot) * (p - uHeadPos) / uHeadScale;
      float n = sin(ph.x * 29.0 + 3.0 * sin(ph.y * 11.0 + ph.z * 9.0)) * sin(ph.y * 23.0 + 2.0 * sin(ph.x * 13.0));
      float cr = abs(n) * 0.08 + max(0.0, length(ph - vec3(0.28, 0.32, 0.4)) - 0.2);
      col += vec3(1.0, 0.75, 0.4) * 2.5 * uHurt * smoothstep(0.02, 0.004, cr);
    }
  } else if (m < 1.5) {
    vec3 alb = vec3(0.85, 0.8, 0.7);
    float sp = pow(max(dot(n, H), 0.0), 30.0) * dif;
    col = alb * (keyC * dif * 0.9 + vec3(0.16, 0.17, 0.2)) * ao + alb * fire * 2.0 + sp * 0.8 + uRim * rim * 0.5;
  } else if (m < 2.5) {
    float glow = exp(-length(p - fp) / uHeadScale * 7.0);
    col = vec3(0.1, 0.005, 0.02) * (keyC * dif * 0.4 + 0.04) * ao + vec3(0.5, 0.02, 0.02) * fire * ao + hotColour(glow * glow) * glow * glow * uFire * 3.2;
  } else if (m < 3.5) {
    // Burning yellow eyes, each with a red gunsight for a pupil, aimed along uLook.
    vec3 ph = tr(uHeadRot) * (p - uHeadPos) / uHeadScale;
    vec3 ef = eyeFrame(vec3(abs(ph.x), ph.y, ph.z));
    vec3 look = tr(uHeadRot) * uLook;
    if (ph.x < 0.0) look.x = -look.x;
    vec2 d = ef.xy - look.xy * vec2(0.08, 0.03);
    float rr = length(d * vec2(1.0, 1.6));
    float ring = smoothstep(0.011, 0.0, abs(rr - 0.05 - 0.01 * uGlee));
    float hair = smoothstep(0.008, 0.0, min(abs(d.x), abs(d.y))) * step(rr, 0.078) * step(0.018, rr);
    float dot1 = smoothstep(0.014, 0.007, rr);
    float edge = smoothstep(0.12, 0.05, length(ef.xy / vec2(0.14, 0.058)) * 0.1);
    vec3 iris = mix(vec3(1.0, 0.5, 0.03), vec3(1.0, 0.97, 0.6), smoothstep(0.12, 0.0, length(ef.xy / vec2(1.0, 2.2))));
    col = iris * 1.7 * (0.55 + 0.45 * edge);
    col = mix(col, vec3(1.0, 0.03, 0.06) * 1.5, max(ring, max(hair, dot1)));
  } else if (m < 5.5) {
    // The fighter's hull: cold steel, or white-hot from within (crumpled: scorched, with fire in the cracks).
    vec3 alb = mix(vec3(0.5, 0.55, 0.65), vec3(0.6, 0.35, 0.2), uHeat);
    float sp = pow(max(dot(n, H), 0.0), 40.0) * dif;
    col = alb * (keyC * dif + 0.1) * ao * (1.0 - 0.6 * uHeat) + sp * 0.8 + alb * fire * 1.5 + hotColour(pow(1.0 - fres, 2.5)) * uHeat * (1.0 + 1.3 * fres);
    if (uCrumple > 0.0) {
      // Crumpled: scorched dark metal, glossy where it is bent, with a net of cracks burning through it.
      vec3 ps = tr(uShipRot) * (p - uShipPos) / uShipScale;
      float net = abs(sin(ps.x * 23.0 + 3.0 * sin(ps.z * 11.0)) * sin(ps.z * 19.0 + 2.0 * sin(ps.x * 17.0)));
      vec3 burnt = vec3(0.07, 0.05, 0.06) * (keyC * dif * 2.0 + 0.2) * ao + sp * 0.9 + vec3(0.9, 0.3, 0.1) * fire * 0.8;
      col = mix(col, burnt, min(1.0, uCrumple * 1.6)) + hotColour(0.55) * 3.0 * smoothstep(0.16, 0.02, net) * uCrumple;
    }
    col += vec3(0.6, 0.9, 1.0) * rim * 0.6;
  } else if (m < 6.5) {
    float sp = pow(max(dot(n, H), 0.0), 80.0);
    col = vec3(0.02, 0.05, 0.1) + vec3(0.5, 0.9, 1.0) * sp + vec3(0.2, 0.6, 1.0) * fres * 0.5;
  } else {
    col = hotColour(0.9) * 3.0;
  }
  return col;
}

void main() {
  vec2 uv = (gl_FragCoord.xy + uOff - 0.5 * uFull) / uFull.y;
  vec3 fw = normalize(uCamTgt - uCamPos);
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  vec3 rd = normalize(fw / tan(uFov * 0.5) * 0.5 + uv.x * rt + uv.y * up);
  float t = 0.0; vec2 h = vec2(0.0); bool hit = false;
  for (int i = 0; i < 160; i++) {
    h = map(uCamPos + rd * t);
    if (h.x < 0.0008 * t) { hit = true; break; }
    t += h.x * 0.8;
    if (t > 40.0) break;
  }
  if (!hit) { gl_FragColor = vec4(0.0); return; }
  vec3 p = uCamPos + rd * t;
  vec3 col = shade(p, normalAt(p), -rd, h.y);
  col = pow(1.0 - exp(-col * 1.25), vec3(0.88));
  gl_FragColor = vec4(col, 1.0);
}`;

const VERT = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';

let gl = null, prog = null, glCanvas = null, failed = false;

function setup() {
  if (gl || failed) return !!gl;
  try {
    // ?solid=0 shows the painted art, as a machine without WebGL would.
    if (new URLSearchParams(location.search).get('solid') === '0') throw new Error('off by request');
    glCanvas = document.createElement('canvas');
    gl = glCanvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false });
    if (!gl) throw new Error('no webgl');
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

/**
 * Render scene `s` (cam, head and/or ship, each with pos, yaw/pitch/roll and scale) as seen in a full frame of
 * fw x fh px, keeping only the window `box` = [x, y, w, h] of it. A new canvas of w x h, or null without WebGL.
 */
export function renderSolid(s, fw, fh, box = [0, 0, fw, fh]) {
  if (!setup()) return null;
  const [bx, by, w, h] = box.map(Math.round);
  glCanvas.width = w; glCanvas.height = h;
  gl.viewport(0, 0, w, h);
  const u = (n) => gl.getUniformLocation(prog, n);
  gl.uniform2f(u('uRes'), w, h);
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
    gl.uniform3fv(u('uLook'), hd.look ?? [0, 0, 1]);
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
/**
 * A scene's render, baked once at 1.5x and kept (`part`: 'head', 'ship' or both; `box`: the window of the 960 x 600
 * frame it fills, in frame px). Draw it with drawSolid. Null without WebGL.
 */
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
