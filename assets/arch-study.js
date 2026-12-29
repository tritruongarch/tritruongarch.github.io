/**
 * TristanArchDigitalAI — Architectural Study Plate & Progressive Controls
 * Tier 1: WebGPU (WGSL) -> Tier 2: WebGL2 (GLSL ES 3.00) -> Tier 3: Canvas 2D -> Tier 4: Static inline SVG.
 * Respects DPR cap (<= 2), prefers-reduced-motion, visibilitychange, contentvisibilityautostatechange + IntersectionObserver.
 * Zero external dependencies. Never blocks LCP or text rendering.
 */

const MODES = ['diagrid', 'ribbon', 'splat'];
const MAX_DPR = 2;

const WGSL_SHADER = /* wgsl */ `
struct Uniforms {
  res: vec2f,
  time: f32,
  mode: f32,
  dark: f32,
  pad0: f32,
  pointer: vec2f,
};

@group(0) @binding(0) var<uniform> u: Uniforms;

struct VSOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

@vertex
fn vs(@builtin(vertex_index) idx: u32) -> VSOut {
  var p = array<vec2f, 3>(
    vec2f(-1.0, -1.0),
    vec2f(3.0, -1.0),
    vec2f(-1.0, 3.0)
  );
  var out: VSOut;
  let xy = p[idx];
  out.pos = vec4f(xy, 0.0, 1.0);
  out.uv = xy * 0.5 + 0.5;
  return out;
}

fn sdBox(p: vec2f, b: vec2f) -> f32 {
  let d = abs(p) - b;
  return length(max(d, vec2f(0.0))) + min(max(d.x, d.y), 0.0);
}

fn towerMask(p: vec2f, centerX: f32, halfWBase: f32, height: f32, taper: f32) -> f32 {
  let y = p.y;
  let t = clamp(y / height, 0.0, 1.0);
  let w = halfWBase * (1.0 - taper * pow(t, 1.15));
  let dx = abs(p.x - centerX) - w;
  let dy = max(-y, y - height);
  return max(dx, dy);
}

fn lineHit(d: f32, width: f32) -> f32 {
  return 1.0 - smoothstep(width * 0.5, width * 1.45, abs(d));
}

fn hash21(p: vec2f) -> f32 {
  var q = fract(p * vec2f(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}

@fragment
fn fs(in: VSOut) -> @location(0) vec4f {
  let aspect = u.res.x / max(u.res.y, 1.0);
  // Normalize so vertical span is [-0.14, 1.08] for clean elevation framing
  var p = vec2f((in.uv.x - 0.5) * aspect, in.uv.y * 1.22 - 0.14);
  let drift = sin(u.time * 0.28) * 0.014;
  p.x += (u.pointer.x - 0.5) * 0.045 + drift * 0.35;

  // Material palette: warm drafting paper vs basalt board
  let paper = mix(vec3f(0.980, 0.976, 0.961), vec3f(0.094, 0.090, 0.078), u.dark);
  let ink = mix(vec3f(0.122, 0.114, 0.094), vec3f(0.945, 0.933, 0.902), u.dark);
  let clay = mix(vec3f(0.651, 0.239, 0.110), vec3f(0.941, 0.541, 0.388), u.dark);
  let bronze = mix(vec3f(0.557, 0.431, 0.267), vec3f(0.784, 0.655, 0.482), u.dark);
  let ruleCol = mix(vec3f(0.840, 0.816, 0.761), vec3f(0.240, 0.228, 0.196), u.dark);

  var col = paper;

  // Fine architectural drafting grid & elevation datum lines
  let gx = abs(fract(p.x * 6.0 + 0.5) - 0.5) / 6.0;
  let gy = abs(fract(p.y * 6.0 + 0.5) - 0.5) / 6.0;
  let grid = max(lineHit(gx, 0.0018), lineHit(gy, 0.0018));
  col = mix(col, ruleCol, grid * 0.55);

  // Subtle datum horizontal ticks (every 0.20 normalized unit)
  let datum = lineHit(fract(p.y * 5.0 + 0.5) - 0.5, 0.009);
  col = mix(col, ruleCol, datum * 0.38);

  // Ground / detention water horizon
  let horizon = lineHit(p.y, 0.0045);
  col = mix(col, ink, horizon * 0.85);

  // Podium tiered massing (shared architectural anchor)
  let podA = sdBox(p - vec2f(0.0, 0.032), vec2f(0.46, 0.032));
  let podB = sdBox(p - vec2f(0.0, 0.072), vec2f(0.36, 0.016));
  let podFill = max(1.0 - smoothstep(-0.002, 0.002, podA), 1.0 - smoothstep(-0.002, 0.002, podB));
  col = mix(col, mix(paper, bronze, 0.14), podFill);
  let podEdge = max(lineHit(podA, 0.003), lineHit(podB, 0.003));
  col = mix(col, ink, podEdge * 0.72);

  // Asymmetric twin towers silhouette
  let leftX = -0.175;
  let rightX = 0.185;
  let dL = towerMask(p, leftX, 0.098, 0.86, 0.34);
  let dR = towerMask(p, rightX, 0.088, 0.72, 0.30);
  let insideL = 1.0 - smoothstep(-0.002, 0.002, dL);
  let insideR = 1.0 - smoothstep(-0.002, 0.002, dR);
  let insideBoth = max(insideL, insideR);

  // Skybridge spanning between the towers
  let bridge = sdBox(p - vec2f(0.005, 0.44 + sin(u.time * 0.35) * 0.004), vec2f(0.16, 0.022));
  let bridgeIn = 1.0 - smoothstep(-0.002, 0.002, bridge);
  col = mix(col, mix(paper, bronze, 0.22), insideBoth * 0.82);
  col = mix(col, mix(paper, clay, 0.16), bridgeIn * 0.9);

  // Subtle vertical sunlight wash across elevation
  let sunBand = 0.5 + 0.5 * sin(p.x * 2.2 - 0.6 + u.time * 0.22);
  col = mix(col, mix(paper, bronze, 0.08), insideBoth * sunBand * 0.45);

  if (u.mode < 0.5) {
    // MODE 0: DIAGRID — triangulated white/bronze structural shell lattice
    let phase = u.time * 0.06;
    let diagA = abs(fract((p.x + p.y * 0.72) * 18.0 + phase) - 0.5);
    let diagB = abs(fract((p.x - p.y * 0.72) * 18.0 - phase) - 0.5);
    let ring = abs(fract(p.y * 14.0) - 0.5);
    let mesh = max(max(lineHit(diagA, 0.05), lineHit(diagB, 0.05)), lineHit(ring, 0.032) * 0.55);
    col = mix(col, ink, mesh * insideBoth * 0.62);
    // Node dots along diagrid intersections
    let node = smoothstep(0.08, 0.015, max(diagA, diagB));
    col = mix(col, clay, node * insideBoth * 0.75);
    // Truss inside skybridge
    let bDiag = max(lineHit(abs(fract((p.x + p.y) * 26.0) - 0.5), 0.07), lineHit(abs(fract((p.x - p.y) * 26.0) - 0.5), 0.07));
    col = mix(col, clay, bDiag * bridgeIn * 0.8);
  } else if (u.mode < 1.5) {
    // MODE 1: RIBBON — B-spline undulating floor slabs & green terraces
    let waveL = sin(p.y * 19.0 + u.time * 0.45) * 0.016 + sin(p.y * 7.0 - 0.8) * 0.01;
    let waveR = sin(p.y * 17.0 - u.time * 0.40 + 1.4) * 0.015;
    let floors = abs(fract((p.y + waveL * 0.38 * insideL + waveR * 0.38 * insideR) * 24.0) - 0.5);
    let slab = lineHit(floors, 0.075);
    let atrium = lineHit(p.x - leftX - waveL * 0.9, 0.008) * insideL + lineHit(p.x - rightX + waveR * 0.9, 0.008) * insideR;
    col = mix(col, bronze, slab * insideBoth * 0.88);
    col = mix(col, clay, clamp(atrium, 0.0, 1.0) * 0.78);
    // Skybridge ribbon deck lines
    let bLine = lineHit(abs(p.y - 0.44) - 0.012, 0.003);
    col = mix(col, clay, bLine * bridgeIn * 0.85);
    // Subtle topographic ripples in foreground basin
    let waterY = step(p.y, 0.0);
    let rip = lineHit(abs(fract((p.y * 16.0 - sin(p.x * 7.0 + u.time * 0.4) * 0.25)) - 0.5), 0.045);
    col = mix(col, bronze, rip * waterY * smoothstep(0.65, 0.05, abs(p.x)) * 0.45);
  } else {
    // MODE 2: SPLAT — Gaussian splat elevation field sampling the twin towers
    let cell = vec2f(42.0, 32.0);
    let g = p * cell;
    let id = floor(g);
    let f = fract(g) - 0.5;
    let rnd = hash21(id);
    let jitter = vec2f(rnd - 0.5, hash21(id + 17.3) - 0.5) * 0.36;
    let dist = length(f - jitter);
    let sampleP = (id + 0.5) / cell;
    let sL = towerMask(sampleP, leftX, 0.105, 0.86, 0.34);
    let sR = towerMask(sampleP, rightX, 0.095, 0.72, 0.30);
    let sB = sdBox(sampleP - vec2f(0.005, 0.44), vec2f(0.16, 0.025));
    let sP = sdBox(sampleP - vec2f(0.0, 0.04), vec2f(0.46, 0.042));
    let near = min(min(sL, sR), min(sB, sP));
    let pulse = 0.85 + 0.15 * sin(u.time * 1.1 + rnd * 6.2831);
    let rad = mix(0.30, 0.09, clamp(near * 6.0 + 0.35, 0.0, 1.0)) * pulse;
    let gaussian = exp(-(dist * dist) / max(rad * rad * 0.55, 0.002));
    let weight = smoothstep(0.085, -0.02, near);
    let splatCol = mix(bronze, clay, step(0.68, rnd));
    let finalCol = mix(ink, splatCol, step(0.35, rnd));
    col = mix(col, finalCol, gaussian * weight * 0.88);
    // Faint surrounding context field splats
    let farDot = exp(-(dist * dist) / 0.012) * smoothstep(0.28, 0.05, abs(sampleP.y - 0.02)) * step(0.55, rnd);
    col = mix(col, bronze, farDot * 0.38);
  }

  // Crisp elevation outlines
  col = mix(col, ink, lineHit(dL, 0.0042) * 0.9);
  col = mix(col, ink, lineHit(dR, 0.0042) * 0.9);
  col = mix(col, clay, lineHit(bridge, 0.0038) * 0.9);

  // Axis centerlines (architectural drawing discipline)
  let axisL = lineHit(p.x - leftX, 0.0018) * step(0.0, p.y) * step(p.y, 0.95);
  let axisR = lineHit(p.x - rightX, 0.0018) * step(0.0, p.y) * step(p.y, 0.82);
  let dash = step(0.45, fract(p.y * 20.0));
  col = mix(col, clay, max(axisL, axisR) * dash * 0.45);

  // Subtle side elevation silhouette profiles (far right & far left)
  let profX = abs(p.x) - 0.62;
  let profBar = lineHit(profX, 0.0025) * step(0.0, p.y) * step(p.y, 0.85);
  col = mix(col, ruleCol, profBar * 0.8);

  return vec4f(col, 1.0);
}
`;

const GLSL_VERT = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const GLSL_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform vec2 u_res;
uniform float u_time;
uniform float u_mode;
uniform float u_dark;
uniform vec2 u_pointer;

float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float towerMask(vec2 p, float cx, float hb, float h, float tp) {
  float t = clamp(p.y / h, 0.0, 1.0);
  float w = hb * (1.0 - tp * pow(t, 1.15));
  return max(abs(p.x - cx) - w, max(-p.y, p.y - h));
}
float lineHit(float d, float w) {
  return 1.0 - smoothstep(w * 0.5, w * 1.45, abs(d));
}
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
void main() {
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y * 1.22 - 0.14);
  float drift = sin(u_time * 0.28) * 0.014;
  p.x += (u_pointer.x - 0.5) * 0.045 + drift * 0.35;

  vec3 paper = mix(vec3(0.980, 0.976, 0.961), vec3(0.094, 0.090, 0.078), u_dark);
  vec3 ink = mix(vec3(0.122, 0.114, 0.094), vec3(0.945, 0.933, 0.902), u_dark);
  vec3 clay = mix(vec3(0.651, 0.239, 0.110), vec3(0.941, 0.541, 0.388), u_dark);
  vec3 bronze = mix(vec3(0.557, 0.431, 0.267), vec3(0.784, 0.655, 0.482), u_dark);
  vec3 ruleCol = mix(vec3(0.840, 0.816, 0.761), vec3(0.240, 0.228, 0.196), u_dark);

  vec3 col = paper;
  float gx = abs(fract(p.x * 6.0 + 0.5) - 0.5) / 6.0;
  float gy = abs(fract(p.y * 6.0 + 0.5) - 0.5) / 6.0;
  col = mix(col, ruleCol, max(lineHit(gx, 0.0018), lineHit(gy, 0.0018)) * 0.55);
  col = mix(col, ruleCol, lineHit(fract(p.y * 5.0 + 0.5) - 0.5, 0.009) * 0.38);
  col = mix(col, ink, lineHit(p.y, 0.0045) * 0.85);

  float podA = sdBox(p - vec2(0.0, 0.032), vec2(0.46, 0.032));
  float podB = sdBox(p - vec2(0.0, 0.072), vec2(0.36, 0.016));
  float podFill = max(1.0 - smoothstep(-0.002, 0.002, podA), 1.0 - smoothstep(-0.002, 0.002, podB));
  col = mix(col, mix(paper, bronze, 0.14), podFill);
  col = mix(col, ink, max(lineHit(podA, 0.003), lineHit(podB, 0.003)) * 0.72);

  float leftX = -0.175;
  float rightX = 0.185;
  float dL = towerMask(p, leftX, 0.098, 0.86, 0.34);
  float dR = towerMask(p, rightX, 0.088, 0.72, 0.30);
  float insideL = 1.0 - smoothstep(-0.002, 0.002, dL);
  float insideR = 1.0 - smoothstep(-0.002, 0.002, dR);
  float insideBoth = max(insideL, insideR);
  float bridge = sdBox(p - vec2(0.005, 0.44 + sin(u_time * 0.35) * 0.004), vec2(0.16, 0.022));
  float bridgeIn = 1.0 - smoothstep(-0.002, 0.002, bridge);
  col = mix(col, mix(paper, bronze, 0.22), insideBoth * 0.82);
  col = mix(col, mix(paper, clay, 0.16), bridgeIn * 0.9);
  col = mix(col, mix(paper, bronze, 0.08), insideBoth * (0.5 + 0.5 * sin(p.x * 2.2 - 0.6 + u_time * 0.22)) * 0.45);

  if (u_mode < 0.5) {
    float ph = u_time * 0.06;
    float da = abs(fract((p.x + p.y * 0.72) * 18.0 + ph) - 0.5);
    float db = abs(fract((p.x - p.y * 0.72) * 18.0 - ph) - 0.5);
    float ring = abs(fract(p.y * 14.0) - 0.5);
    float mesh = max(max(lineHit(da, 0.05), lineHit(db, 0.05)), lineHit(ring, 0.032) * 0.55);
    col = mix(col, ink, mesh * insideBoth * 0.62);
    col = mix(col, clay, smoothstep(0.08, 0.015, max(da, db)) * insideBoth * 0.75);
    float bd = max(lineHit(abs(fract((p.x + p.y) * 26.0) - 0.5), 0.07), lineHit(abs(fract((p.x - p.y) * 26.0) - 0.5), 0.07));
    col = mix(col, clay, bd * bridgeIn * 0.8);
  } else if (u_mode < 1.5) {
    float wL = sin(p.y * 19.0 + u_time * 0.45) * 0.016 + sin(p.y * 7.0 - 0.8) * 0.01;
    float wR = sin(p.y * 17.0 - u_time * 0.40 + 1.4) * 0.015;
    float fl = abs(fract((p.y + wL * 0.38 * insideL + wR * 0.38 * insideR) * 24.0) - 0.5);
    float at = lineHit(p.x - leftX - wL * 0.9, 0.008) * insideL + lineHit(p.x - rightX + wR * 0.9, 0.008) * insideR;
    col = mix(col, bronze, lineHit(fl, 0.075) * insideBoth * 0.88);
    col = mix(col, clay, clamp(at, 0.0, 1.0) * 0.78);
    col = mix(col, clay, lineHit(abs(p.y - 0.44) - 0.012, 0.003) * bridgeIn * 0.85);
    float rip = lineHit(abs(fract(p.y * 16.0 - sin(p.x * 7.0 + u_time * 0.4) * 0.25) - 0.5), 0.045);
    col = mix(col, bronze, rip * step(p.y, 0.0) * smoothstep(0.65, 0.05, abs(p.x)) * 0.45);
  } else {
    vec2 cell = vec2(42.0, 32.0);
    vec2 g = p * cell;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float rnd = hash21(id);
    vec2 jit = vec2(rnd - 0.5, hash21(id + 17.3) - 0.5) * 0.36;
    float dist = length(f - jit);
    vec2 sp = (id + 0.5) / cell;
    float near = min(min(towerMask(sp, leftX, 0.105, 0.86, 0.34), towerMask(sp, rightX, 0.095, 0.72, 0.30)),
                     min(sdBox(sp - vec2(0.005, 0.44), vec2(0.16, 0.025)), sdBox(sp - vec2(0.0, 0.04), vec2(0.46, 0.042))));
    float pulse = 0.85 + 0.15 * sin(u_time * 1.1 + rnd * 6.2831);
    float rad = mix(0.30, 0.09, clamp(near * 6.0 + 0.35, 0.0, 1.0)) * pulse;
    float gauss = exp(-(dist * dist) / max(rad * rad * 0.55, 0.002));
    float w = smoothstep(0.085, -0.02, near);
    vec3 sc = mix(ink, mix(bronze, clay, step(0.68, rnd)), step(0.35, rnd));
    col = mix(col, sc, gauss * w * 0.88);
    float farDot = exp(-(dist * dist) / 0.012) * smoothstep(0.28, 0.05, abs(sp.y - 0.02)) * step(0.55, rnd);
    col = mix(col, bronze, farDot * 0.38);
  }

  col = mix(col, ink, lineHit(dL, 0.0042) * 0.9);
  col = mix(col, ink, lineHit(dR, 0.0042) * 0.9);
  col = mix(col, clay, lineHit(bridge, 0.0038) * 0.9);
  float dash = step(0.45, fract(p.y * 20.0));
  float ax = max(lineHit(p.x - leftX, 0.0018) * step(0.0, p.y) * step(p.y, 0.95),
                 lineHit(p.x - rightX, 0.0018) * step(0.0, p.y) * step(p.y, 0.82));
  col = mix(col, clay, ax * dash * 0.45);
  col = mix(col, ruleCol, lineHit(abs(p.x) - 0.62, 0.0025) * step(0.0, p.y) * step(p.y, 0.85) * 0.8);

  fragColor = vec4(col, 1.0);
}`;

function isDarkTheme() {
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'dark') return true;
  if (attr === 'light') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function initThemeToggle() {
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;
  const syncLabel = () => {
    const dark = isDarkTheme();
    btn.setAttribute('aria-pressed', String(dark));
    btn.textContent = dark ? 'Basalt' : 'Paper';
    btn.setAttribute('aria-label', dark ? 'Basalt theme — switch to Paper light' : 'Paper theme — switch to Basalt dark');
  };
  try {
    const saved = localStorage.getItem('tristan-theme');
    if (saved === 'dark' || saved === 'light') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  } catch (_) {}
  syncLabel();
  btn.addEventListener('click', () => {
    const next = isDarkTheme() ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('tristan-theme', next); } catch (_) {}
    syncLabel();
    window.dispatchEvent(new CustomEvent('tristan:themechange'));
  });
}

function initOfflineBanner() {
  const banner = document.getElementById('offline-banner');
  if (!banner) return;
  const update = () => {
    banner.hidden = navigator.onLine !== false;
  };
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
}

function initLiveFilters() {
  const bar = document.getElementById('demo-filters');
  const list = document.getElementById('live-rows');
  const status = document.getElementById('filter-status');
  if (!bar || !list || !status) return;
  const buttons = [...bar.querySelectorAll('button[data-filter]')];
  const rows = [...list.querySelectorAll('a.row[data-kind]')];

  const applyFilter = (key, updateUrl) => {
    const valid = buttons.some(b => b.dataset.filter === key) ? key : 'all';
    let shown = 0;
    for (const row of rows) {
      const match = valid === 'all' || row.dataset.kind.split(' ').includes(valid);
      row.hidden = !match;
      if (match) shown++;
    }
    for (const b of buttons) {
      b.setAttribute('aria-pressed', String(b.dataset.filter === valid));
    }
    status.textContent = valid === 'all'
      ? `Showing all ${rows.length} live 3D entries`
      : `Showing ${shown} of ${rows.length} live entries (${valid})`;
    if (updateUrl) {
      const url = new URL(window.location.href);
      if (valid === 'all') url.searchParams.delete('demo');
      else url.searchParams.set('demo', valid);
      window.history.replaceState({}, '', url);
    }
  };

  const initial = new URLSearchParams(window.location.search).get('demo') || 'all';
  applyFilter(initial, false);

  bar.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-filter]');
    if (!btn) return;
    applyFilter(btn.dataset.filter, true);
  });

  bar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const idx = buttons.indexOf(document.activeElement);
    if (idx === -1) return;
    e.preventDefault();
    const next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].focus();
    applyFilter(buttons[next].dataset.filter, true);
  });
}

function initScrollSpy() {
  const navLinks = [...document.querySelectorAll('header nav a[href^="#"]')];
  if (!navLinks.length || !('IntersectionObserver' in window)) return;
  const sections = navLinks
    .map(a => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);
  const byId = new Map(navLinks.map(a => [a.getAttribute('href').slice(1), a]));

  const observer = new IntersectionObserver((entries) => {
    const visible = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
    if (!visible.length) return;
    const id = visible[0].target.id;
    for (const a of navLinks) {
      if (byId.get(id) === a) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  }, { rootMargin: '-25% 0px -60% 0px', threshold: [0.1, 0.5] });

  sections.forEach(s => observer.observe(s));
}

async function createWebGPURenderer(canvas) {
  if (!('gpu' in navigator) || !navigator.gpu) return null;
  let adapter;
  try {
    adapter = await navigator.gpu.requestAdapter({ powerPreference: 'low-power' });
    if (!adapter) return null;
  } catch (_) {
    return null;
  }
  let device;
  try {
    device = await adapter.requestDevice();
  } catch (_) {
    return null;
  }
  const context = canvas.getContext('webgpu');
  if (!context) return null;

  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });

  const module = device.createShaderModule({ code: WGSL_SHADER });
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' },
  });

  const uniformBuf = device.createBuffer({
    size: 32,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const bindGroup = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: uniformBuf } }],
  });
  const uniData = new Float32Array(8);
  let lost = false;

  return {
    label: 'WebGPU (WGSL)',
    onLost: (cb) => {
      device.lost.then(() => {
        if (!lost) {
          lost = true;
          cb();
        }
      });
    },
    resize: (w, h) => {
      canvas.width = w;
      canvas.height = h;
      context.configure({ device, format, alphaMode: 'opaque' });
    },
    draw: (time, modeIdx, dark, px, py) => {
      if (lost) return;
      uniData[0] = canvas.width;
      uniData[1] = canvas.height;
      uniData[2] = time;
      uniData[3] = modeIdx;
      uniData[4] = dark ? 1 : 0;
      uniData[5] = 0;
      uniData[6] = px;
      uniData[7] = py;
      device.queue.writeBuffer(uniformBuf, 0, uniData);

      const enc = device.createCommandEncoder();
      const pass = enc.beginRenderPass({
        colorAttachments: [{
          view: context.getCurrentTexture().createView(),
          clearValue: { r: dark ? 0.094 : 0.98, g: dark ? 0.09 : 0.976, b: dark ? 0.078 : 0.961, a: 1 },
          loadOp: 'clear',
          storeOp: 'store',
        }],
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindGroup);
      pass.draw(3);
      pass.end();
      device.queue.submit([enc.finish()]);
    },
  };
}

function createWebGL2Renderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power', alpha: false });
  if (!gl) return null;
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, GLSL_VERT);
  const fs = compile(gl.FRAGMENT_SHADER, GLSL_FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

  const uRes = gl.getUniformLocation(prog, 'u_res');
  const uTime = gl.getUniformLocation(prog, 'u_time');
  const uMode = gl.getUniformLocation(prog, 'u_mode');
  const uDark = gl.getUniformLocation(prog, 'u_dark');
  const uPtr = gl.getUniformLocation(prog, 'u_pointer');
  const vao = gl.createVertexArray();

  return {
    label: 'WebGL2 (GLSL)',
    onLost: (cb) => {
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        cb();
      }, { once: true });
    },
    resize: (w, h) => {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    },
    draw: (time, modeIdx, dark, px, py) => {
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, time);
      gl.uniform1f(uMode, modeIdx);
      gl.uniform1f(uDark, dark ? 1 : 0);
      gl.uniform2f(uPtr, px, py);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

function createCanvas2DRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return {
    label: 'Canvas 2D',
    onLost: () => {},
    resize: (w, h) => {
      canvas.width = w;
      canvas.height = h;
    },
    draw: (time, modeIdx, dark, px) => {
      const w = canvas.width;
      const h = canvas.height;
      const paper = dark ? '#181714' : '#faf9f5';
      const ink = dark ? '#f1eee6' : '#1f1d18';
      const clay = dark ? '#f08a63' : '#a63d1c';
      const bronze = dark ? '#c8a77b' : '#8e6e44';
      const rule = dark ? '#3a372f' : '#d9d2c4';

      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, w, h);

      // Grid
      ctx.strokeStyle = rule;
      ctx.lineWidth = Math.max(1, h * 0.002);
      const step = h / 6;
      for (let x = (w * 0.5) % step; x < w; x += step) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = step * 0.5; y < h; y += step) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      const cx = w * 0.5 + (px - 0.5) * w * 0.03 + Math.sin(time * 0.3) * w * 0.004;
      const baseY = h * 0.885;
      const unit = h * 0.82;

      // Ground horizon
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.2, h * 0.003);
      ctx.beginPath(); ctx.moveTo(0, baseY); ctx.lineTo(w, baseY); ctx.stroke();

      // Podium
      ctx.fillStyle = dark ? 'rgba(200,167,123,0.12)' : 'rgba(142,110,68,0.10)';
      ctx.fillRect(cx - unit * 0.46, baseY - unit * 0.064, unit * 0.92, unit * 0.064);
      ctx.strokeRect(cx - unit * 0.46, baseY - unit * 0.064, unit * 0.92, unit * 0.064);

      const drawTower = (ox, hw, th, taper) => {
        const tw = hw * (1 - taper);
        ctx.beginPath();
        ctx.moveTo(cx + ox - hw, baseY);
        ctx.lineTo(cx + ox - tw, baseY - th);
        ctx.lineTo(cx + ox + tw, baseY - th);
        ctx.lineTo(cx + ox + hw, baseY);
        ctx.closePath();
        ctx.fillStyle = dark ? 'rgba(200,167,123,0.16)' : 'rgba(142,110,68,0.13)';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.stroke();

        ctx.save();
        ctx.clip();
        if (modeIdx === 0) {
          ctx.strokeStyle = ink;
          ctx.globalAlpha = 0.45;
          for (let i = -14; i <= 14; i++) {
            const x0 = cx + ox + i * unit * 0.04;
            ctx.beginPath(); ctx.moveTo(x0, baseY); ctx.lineTo(x0 + th * 0.52, baseY - th); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x0, baseY); ctx.lineTo(x0 - th * 0.52, baseY - th); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (modeIdx === 1) {
          ctx.strokeStyle = bronze;
          ctx.lineWidth = Math.max(1.2, h * 0.0028);
          for (let r = 1; r <= 20; r++) {
            const y = baseY - (r / 20) * th;
            const wave = Math.sin(r * 0.55 + time * 0.5) * unit * 0.012;
            ctx.beginPath();
            ctx.moveTo(cx + ox - hw * 1.1, y + wave);
            ctx.quadraticCurveTo(cx + ox, y - wave, cx + ox + hw * 1.1, y + wave);
            ctx.stroke();
          }
        } else {
          for (let r = 1; r <= 18; r++) {
            for (let c = -4; c <= 4; c++) {
              const t = r / 18;
              const ww = hw * (1 - taper * t);
              const pxDot = cx + ox + (c / 4.2) * ww;
              const pyDot = baseY - t * th;
              const pulse = 0.8 + 0.2 * Math.sin(time * 1.3 + r * 0.7 + c * 1.1);
              ctx.fillStyle = ((r + c) % 3 === 0) ? clay : bronze;
              ctx.beginPath();
              ctx.arc(pxDot, pyDot, Math.max(1.4, unit * 0.007 * pulse), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        ctx.restore();
      };

      drawTower(-unit * 0.175, unit * 0.098, unit * 0.86, 0.34);
      drawTower(unit * 0.185, unit * 0.088, unit * 0.72, 0.30);

      // Skybridge
      const by = baseY - unit * 0.44 + Math.sin(time * 0.35) * unit * 0.004;
      ctx.fillStyle = dark ? 'rgba(240,138,99,0.22)' : 'rgba(166,61,28,0.16)';
      ctx.strokeStyle = clay;
      ctx.fillRect(cx - unit * 0.155, by - unit * 0.022, unit * 0.32, unit * 0.044);
      ctx.strokeRect(cx - unit * 0.155, by - unit * 0.022, unit * 0.32, unit * 0.044);
    },
  };
}

async function initStudyPlate() {
  const frame = document.getElementById('study-frame');
  const canvas = document.getElementById('study-canvas');
  const readout = document.getElementById('study-engine');
  const playBtn = document.getElementById('study-play');
  const modeBar = document.getElementById('study-modes');
  if (!frame || !canvas || !readout || !playBtn || !modeBar) return;

  const modeButtons = [...modeBar.querySelectorAll('button[data-mode]')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let modeIdx = 0;
  let playing = !reducedMotion.matches;
  let inView = true;
  let skipped = false;
  let pageVisible = !document.hidden;
  let rafId = 0;
  let elapsed = 0;
  let lastTs = 0;
  let pointerX = 0.5;
  let pointerY = 0.5;
  let renderer = null;

  const syncPlayBtn = () => {
    playBtn.setAttribute('aria-pressed', String(playing));
    playBtn.textContent = playing ? 'Pause' : 'Animate';
    playBtn.setAttribute('aria-label', playing ? 'Pause parametric study motion' : 'Animate parametric study motion');
  };

  const syncSize = () => {
    if (!renderer) return;
    const rect = frame.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) renderer.resize(w, h);
  };

  const renderOnce = () => {
    if (!renderer) return;
    renderer.draw(elapsed, modeIdx, isDarkTheme(), pointerX, pointerY);
  };

  const shouldRun = () => Boolean(renderer && playing && pageVisible && inView && !skipped);

  const tick = (ts) => {
    rafId = 0;
    if (!shouldRun()) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    elapsed += dt;
    renderOnce();
    rafId = window.requestAnimationFrame(tick);
  };

  const syncLoop = () => {
    if (shouldRun()) {
      if (!rafId) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    } else if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const selectFallback = async (skipWebGPU = false) => {
    let r = null;
    if (!skipWebGPU) r = await createWebGPURenderer(canvas);
    if (!r) r = createWebGL2Renderer(canvas);
    if (!r) r = createCanvas2DRenderer(canvas);
    if (!r) {
      readout.textContent = 'Renderer: SVG static';
      frame.dataset.engine = 'svg';
      return;
    }
    renderer = r;
    frame.dataset.engine = r.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    readout.textContent = `Renderer: ${r.label}`;
    canvas.hidden = false;
    syncSize();
    renderOnce();
    syncLoop();
    r.onLost(() => {
      selectFallback(true);
    });
  };

  const setMode = (idx) => {
    modeIdx = (idx + MODES.length) % MODES.length;
    modeButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === modeIdx)));
    frame.dataset.mode = MODES[modeIdx];
    renderOnce();
  };

  modeBar.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mode]');
    if (!btn) return;
    setMode(MODES.indexOf(btn.dataset.mode));
  });

  modeBar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const idx = modeButtons.indexOf(document.activeElement);
    if (idx === -1) return;
    e.preventDefault();
    const next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + modeButtons.length) % modeButtons.length;
    modeButtons[next].focus();
    setMode(next);
  });

  playBtn.addEventListener('click', () => {
    playing = !playing;
    syncPlayBtn();
    renderOnce();
    syncLoop();
  });

  frame.addEventListener('pointermove', (e) => {
    if (reducedMotion.matches) return;
    const r = frame.getBoundingClientRect();
    pointerX = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(r.width, 1)));
    pointerY = Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(r.height, 1)));
    if (!playing) renderOnce();
  });
  frame.addEventListener('pointerleave', () => {
    pointerX = 0.5;
    pointerY = 0.5;
    if (!playing) renderOnce();
  });

  document.addEventListener('visibilitychange', () => {
    pageVisible = !document.hidden;
    syncLoop();
  });

  frame.addEventListener('contentvisibilityautostatechange', (e) => {
    skipped = Boolean(e.skipped);
    syncLoop();
  });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      inView = entries.some(e => e.isIntersecting);
      syncLoop();
    }, { rootMargin: '120px' });
    io.observe(frame);
  }

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => {
      syncSize();
      renderOnce();
    });
    ro.observe(frame);
  }

  reducedMotion.addEventListener('change', (e) => {
    if (e.matches) {
      playing = false;
      syncPlayBtn();
      syncLoop();
    }
  });

  window.addEventListener('tristan:themechange', () => renderOnce());
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => renderOnce());

  syncPlayBtn();
  await selectFallback(false);
}

initThemeToggle();
initOfflineBanner();
initLiveFilters();
initScrollSpy();
initStudyPlate();
