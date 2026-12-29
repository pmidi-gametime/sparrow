// MYMA — Spinnable 3D Shattered Ring Map Diorama (Pure WebGL)

const canvas = document.getElementById("dioramaCanvas");
const gl = canvas.getContext("webgl", { antialias: true });
if (!gl) {
  alert("WebGL is required for the 3D Diorama.");
  throw new Error("WebGL unavailable");
}

const labelLayer = document.getElementById("labelLayer");
const elevSlider = document.getElementById("elevSlider");
const elevVal = document.getElementById("elevVal");
const waterSlider = document.getElementById("waterSlider");
const waterVal = document.getElementById("waterVal");
const spinBtn = document.getElementById("spinBtn");
const labelsBtn = document.getElementById("labelsBtn");
const timeBtn = document.getElementById("timeBtn");
const heatmapBtn = document.getElementById("heatmapBtn");
const presetBtns = document.querySelectorAll(".preset-btn");

// ---------------------------------------------------------------------------
// Deterministic Noise & 5-Biome Shattered Ring Heightfield
// ---------------------------------------------------------------------------
const WORLD_SIZE = 320;
const HALF = WORLD_SIZE / 2;
const GRID = 220;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}
function mix3(a, b, t) {
  const s = 1 - t;
  return [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t];
}
function buildSmoothSpline(pts, closed = false, subs = 8) {
  const n = pts.length;
  const out = [];
  const getPt = (i) => closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = getPt(i - 1), p1 = getPt(i), p2 = getPt(i + 1), p3 = getPt(i + 2);
    for (let s = 0; s < subs; s++) {
      const t = s / subs, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, z]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x, z, octaves = 4) {
  let v = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * (smoothNoise(x * freq, z * freq) * 2 - 1);
    freq *= 2.03;
    amp *= 0.5;
  }
  return v;
}

function distToPolyline(x, z, pts, closed = false) {
  let minD = Infinity;
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % pts.length];
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < minD) minD = d;
  }
  return minD;
}

const RING_LOOP_CTRL = [
  [0, 78], [-32, 62], [-62, 26], [-84, -8], [-54, -36],
  [-14, -46], [22, -46], [46, -42], [46, -12], [44, 24],
  [54, 58], [28, 76]
];
const RING_LOOP = buildSmoothSpline(RING_LOOP_CTRL, true, 8);
const DESERT_NORTH_TRAIL = buildSmoothSpline([[-108, -22], [-116, -46], [-112, -68], [-102, -86], [-78, -94], [-46, -90], [-14, -76]], false, 8);
const DESERT_SOUTH_TRAIL = buildSmoothSpline([[-106, 4], [-116, 26], [-122, 46], [-110, 64], [-98, 74], [-72, 74], [-42, 66]], false, 8);
const DESERT_RUINS_SPUR = buildSmoothSpline([[-116, -46], [-126, -50], [-132, -54]], false, 6);

function ringRoadDist(x, z) {
  const dRing = distToPolyline(x, z, RING_LOOP, true);
  const dSouthSpoke = z > 24 && z < 114 ? Math.abs(x - Math.sin(z * 0.04) * 5) : 999;
  const dNorthSpoke = z < -24 && z > -126 ? Math.abs(x - Math.sin(z * 0.045) * 4) : 999;
  const dWestSpoke = x < -76 && x > -128 ? Math.abs(z - (-18 + Math.sin(x * 0.05) * 4)) : 999;
  const dCanopySpoke = x > 54 && x < 120 && z > 56 && z < 112 ? Math.abs((x - 54) - (z - 56)) * 0.707 : 999;
  let d = Math.min(dRing, dSouthSpoke, dNorthSpoke, dWestSpoke, dCanopySpoke);
  if (x < -8) {
    d = Math.min(
      d,
      distToPolyline(x, z, DESERT_NORTH_TRAIL, false) + 0.35,
      distToPolyline(x, z, DESERT_SOUTH_TRAIL, false) + 0.35,
      distToPolyline(x, z, DESERT_RUINS_SPUR, false) + 0.50
    );
  }
  return d;
}

function getBiomeWeights(x, z) {
  const dCrater = Math.hypot(x, z);
  // Frostspire Mountains contained to the north-center wedge around Iron Keep (0, -124)
  const wFrostLat = Math.max(0, Math.min(1, (-42 - z) / 42));
  const wFrostLon = Math.max(0, 1 - Math.abs(x) / 68);
  const wFrost = wFrostLat * wFrostLon;
  // Sunreach Desert expands all the way into the NW corner
  const wSun = Math.max(0, Math.min(1, (-42 - x) / 44)) * (1 - wFrost * 0.85);
  // Mirehollow Swamp expands all the way into the NE corner
  const wMire = Math.max(0, Math.min(1, (x - 42) / 40)) * Math.max(0, Math.min(1, (36 - z) / 42)) * (1 - wFrost * 0.85);
  // Verdant Canopy covers the SE forest quadrant
  const wCanopy = Math.max(0, Math.min(1, (x - 34) / 42)) * Math.max(0, Math.min(1, (z - 20) / 40));
  const wOak = Math.max(0, 1 - Math.max(wFrost, wSun, wMire, wCanopy));
  return { dCrater, wFrost, wSun, wMire, wCanopy, wOak };
}

function getHeight(x, z) {
  const { dCrater, wFrost, wSun, wMire, wCanopy } = getBiomeWeights(x, z);

  // Base gentle valley hills
  let h = 2.8 + fbm(x * 0.018, z * 0.018, 4) * 5.2 + fbm(x * 0.055, z * 0.055, 2) * 1.1;

  // Oakhaven Village Square plateau (0, 80), Cold-Open Clearing (0, 114), & Valley Pond (-38, 92)
  const dOakVillage = Math.hypot(x, z - 80);
  if (dOakVillage < 24) {
    const t = 1 - dOakVillage / 24;
    h = h * (1 - t * 0.8) + 3.2 * (t * 0.8);
  }
  const dOakRim = Math.hypot(x, z - 114);
  if (dOakRim < 18) {
    const t = 1 - dOakRim / 18;
    h = h * (1 - t * 0.8) + 3.6 * (t * 0.8);
  }
  const dOakPond = Math.hypot(x + 38, z - 92);
  if (dOakPond < 13) {
    const t = 1 - dOakPond / 13;
    h = h * (1 - t * 0.85) + (0.2) * (t * 0.85);
  }

  // Frostspire Mountains (contained north-center wedge): dramatic peaks + Glacial Lake (-32, -106)
  if (wFrost > 0) {
    const ridge = 1 - Math.abs(fbm(x * 0.025 + 2.1, z * 0.025 - 1.4, 4));
    const passCarve = Math.exp(-Math.pow(x / 18, 2));
    h += wFrost * (11 + ridge * 32) * (1 - passCarve * 0.65);
  }
  const dFrostLake = Math.hypot(x + 32, z + 106);
  if (dFrostLake < 13) {
    const t = 1 - dFrostLake / 13;
    h = h * (1 - t * 0.9) + 9.2 * (t * 0.9);
  }

  // Sunreach Mesas (West + NW corner): sculpted sandstone plateaus + Desert Settlements & Oases
  if (wSun > 0) {
    const mesaRaw = smoothNoise(x * 0.036 + 7, z * 0.036 + 3);
    const mStep = mesaRaw * 4;
    const mBase = Math.floor(mStep);
    const terraced = (mBase + smoothstep(0.28, 0.72, mStep - mBase)) / 4;
    h += wSun * (4.0 + terraced * 16.5);
  }
  const dCistern = Math.hypot(x + 122, z - 4);
  if (dCistern < 17) { const t = smoothstep(17, 0, dCistern); h = h * (1 - t * 0.9) + (-0.2) * (t * 0.9); }
  const dRedDune = Math.hypot(x + 102, z + 86);
  if (dRedDune < 20) { const t = smoothstep(20, 0, dRedDune); h = h * (1 - t * 0.85) + 7.2 * (t * 0.85); }
  const dNorthPond = Math.hypot(x + 114, z + 94);
  if (dNorthPond < 11) { const t = smoothstep(11, 0, dNorthPond); h = h * (1 - t * 0.9) + 5.2 * (t * 0.9); }
  const dScorpion = Math.hypot(x + 98, z - 74);
  if (dScorpion < 20) { const t = smoothstep(20, 0, dScorpion); h = h * (1 - t * 0.85) + 6.4 * (t * 0.85); }
  const dSunSpire = Math.hypot(x + 132, z + 54);
  if (dSunSpire < 19) { const t = smoothstep(19, 0, dSunSpire); h = h * (1 - t * 0.88) + 8.6 * (t * 0.88); }
  const dMirage = Math.hypot(x + 128, z - 46);
  if (dMirage < 15) { const t = smoothstep(15, 0, dMirage); h = h * (1 - t * 0.9) + 1.8 * (t * 0.9); }

  // Mirehollow Swamp Basin (East): deep sunken marsh below local swamp water (y = -0.35)
  if (wMire > 0) {
    const islet = smoothNoise(x * 0.08 + 3, z * 0.08 - 2);
    const basin = -3.8 + (islet > 0.68 ? (islet - 0.68) * 12 : 0);
    h = h * (1 - wMire * 0.9) + basin * (wMire * 0.9);
  }

  // Verdant Canopy Forest (Southeast): lush terraced highland hills
  if (wCanopy > 0) {
    h += wCanopy * (7.5 + fbm(x * 0.03 + 5, z * 0.03 + 5, 3) * 6.5);
  }

  // Great Conduit Crater (Center 0, 0) — completely dry, flat mystic stone floor at bottom
  if (dCrater < 38) {
    const rim = Math.exp(-Math.pow((dCrater - 27) / 5.5, 2)) * 10.5;
    const pit = Math.max(0, 1 - dCrater / 21) * -11.5;
    h += rim + pit;
    if (dCrater < 14) {
      const flatT = 1 - dCrater / 14;
      h = h * (1 - flatT * 0.85) + (-7.5) * (flatT * 0.85);
    }
  }

  return h;
}

function getTerrainColor(x, z, h, slope) {
  const { dCrater, wFrost, wSun, wMire, wCanopy, wOak } = getBiomeWeights(x, z);
  const dRoad = ringRoadDist(x, z);
  const n = smoothNoise(x * 0.08, z * 0.08);

  const oakFlat = [0.38 + n * 0.14, 0.51 + n * 0.09, 0.24 + n * 0.05];
  const oakCol = mix3(oakFlat, [0.42, 0.41, 0.37], smoothstep(0.34, 0.50, slope));
  const snowAmt = smoothstep(16.5, 21.5, h) * smoothstep(0.52, 0.34, slope);
  const frostCol = mix3([0.43, 0.47, 0.54], [0.89, 0.93, 0.98], snowAmt);
  const sunSand = [0.78 + (n - 0.5) * 0.08, 0.54 + (n - 0.5) * 0.06, 0.31 + (n - 0.5) * 0.04];
  const sunCol = mix3(sunSand, [0.64, 0.32, 0.19], smoothstep(0.24, 0.44, slope));
  const mireCol = mix3([0.10, 0.24, 0.21], [0.18, 0.36, 0.26], smoothstep(-0.4, 0.8, h));
  const canopyCol = mix3([0.16, 0.38, 0.19], [0.34, 0.36, 0.32], smoothstep(0.35, 0.50, slope));

  const wSum = (wOak + wFrost + wSun + wMire + wCanopy) || 1;
  let col = [
    (oakCol[0] * wOak + frostCol[0] * wFrost + sunCol[0] * wSun + mireCol[0] * wMire + canopyCol[0] * wCanopy) / wSum,
    (oakCol[1] * wOak + frostCol[1] * wFrost + sunCol[1] * wSun + mireCol[1] * wMire + canopyCol[1] * wCanopy) / wSum,
    (oakCol[2] * wOak + frostCol[2] * wFrost + sunCol[2] * wSun + mireCol[2] * wMire + canopyCol[2] * wCanopy) / wSum,
  ];
  if (z < -22) {
    const hiSnow = smoothstep(20, 25, h) * smoothstep(-22, -36, z) * smoothstep(0.52, 0.34, slope);
    if (hiSnow > 0) col = mix3(col, [0.89, 0.93, 0.98], hiSnow);
  }
  const dOasis = Math.min(Math.hypot(x + 122, z - 4), Math.hypot(x + 128, z - 46) * 1.15, Math.hypot(x + 114, z + 94) * 1.35);
  if (dOasis < 23) {
    const oasisT = smoothstep(23, 14, dOasis) * (1 - smoothstep(14, 9, dOasis) * 0.35);
    col = mix3(col, [0.30, 0.52, 0.24], oasisT * 0.72);
  }
  const roadT = smoothstep(3.8, 1.85, dRoad) * smoothstep(0.54, 0.22, wMire) * smoothstep(0.52, 0.32, slope);
  if (roadT > 0.001) {
    const roadTone = wSun > 0.35 ? [0.67, 0.49, 0.29] : [0.59, 0.46, 0.28];
    col = mix3(col, roadTone, roadT);
  }
  const craterT = smoothstep(19.8, 15.4, dCrater);
  if (craterT > 0.001) {
    const g = smoothstep(15.0, 2.0, dCrater);
    const craterCol = [0.14 + g * 0.07, 0.17 + g * 0.15, 0.23 + g * 0.21];
    col = mix3(col, craterCol, craterT);
  }
  return col;
}

// ---------------------------------------------------------------------------
// WebGL Shaders (with Live Elevation Scale, Local Lake Offset & Heatmap Mode)
// ---------------------------------------------------------------------------
const VS_SRC = `
  attribute vec3 aPos;
  attribute vec3 aNorm;
  attribute vec3 aColor;
  attribute float aEmissive;
  attribute float aScaleY;

  uniform mat4 uProj;
  uniform mat4 uView;
  uniform float uElevScale;
  uniform float uWaterOffset;

  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec3 vColor;
  varying float vEmissive;

  void main() {
    vec3 p = aPos;
    p.y *= uElevScale;
    if (aScaleY < 0.5) {
      p.y += uWaterOffset;
    }
    vec3 n = aNorm;
    if (aScaleY > 0.5) {
      n = normalize(vec3(n.x, n.y / max(0.25, uElevScale), n.z));
    }
    vWorldPos = p;
    vNorm = n;
    vColor = aColor;
    vEmissive = aEmissive;
    gl_Position = uProj * uView * vec4(p, 1.0);
  }
`;

const FS_SRC = `
  precision mediump float;

  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec3 vColor;
  varying float vEmissive;

  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uAmbientSky;
  uniform vec3 uAmbientGround;
  uniform float uHeatmap;
  uniform float uAlpha;

  vec3 heatmapColor(float h) {
    float t = clamp((h + 10.0) / 44.0, 0.0, 1.0);
    vec3 c0 = vec3(0.10, 0.28, 0.62);
    vec3 c1 = vec3(0.18, 0.68, 0.52);
    vec3 c2 = vec3(0.76, 0.78, 0.26);
    vec3 c3 = vec3(0.88, 0.42, 0.18);
    vec3 c4 = vec3(0.96, 0.96, 0.98);
    vec3 col = t < 0.25 ? mix(c0, c1, t * 4.0)
             : t < 0.50 ? mix(c1, c2, (t - 0.25) * 4.0)
             : t < 0.75 ? mix(c2, c3, (t - 0.50) * 4.0)
             : mix(c3, c4, (t - 0.75) * 4.0);
    float contour = abs(fract(h * 0.25) - 0.5);
    if (contour < 0.035) col *= 0.65;
    return col;
  }

  void main() {
    vec3 N = normalize(vNorm);
    float ndl = max(dot(N, normalize(uSunDir)), 0.0);
    float hemi = N.y * 0.5 + 0.5;
    vec3 light = mix(uAmbientGround, uAmbientSky, hemi) + uSunColor * ndl;

    vec3 base = uHeatmap > 0.5 && vEmissive < 0.2 ? heatmapColor(vWorldPos.y) : vColor;
    vec3 finalCol = base * light + vColor * vEmissive;
    gl_FragColor = vec4(finalCol, uAlpha);
  }
`;

function compileShader(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

const prog = gl.createProgram();
gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, VS_SRC));
gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, FS_SRC));
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);

const loc = {
  aPos: gl.getAttribLocation(prog, "aPos"),
  aNorm: gl.getAttribLocation(prog, "aNorm"),
  aColor: gl.getAttribLocation(prog, "aColor"),
  aEmissive: gl.getAttribLocation(prog, "aEmissive"),
  aScaleY: gl.getAttribLocation(prog, "aScaleY"),
  uProj: gl.getUniformLocation(prog, "uProj"),
  uView: gl.getUniformLocation(prog, "uView"),
  uElevScale: gl.getUniformLocation(prog, "uElevScale"),
  uWaterOffset: gl.getUniformLocation(prog, "uWaterOffset"),
  uSunDir: gl.getUniformLocation(prog, "uSunDir"),
  uSunColor: gl.getUniformLocation(prog, "uSunColor"),
  uAmbientSky: gl.getUniformLocation(prog, "uAmbientSky"),
  uAmbientGround: gl.getUniformLocation(prog, "uAmbientGround"),
  uHeatmap: gl.getUniformLocation(prog, "uHeatmap"),
  uAlpha: gl.getUniformLocation(prog, "uAlpha"),
};

// ---------------------------------------------------------------------------
// Mesh Builder & Diorama Geometry
// ---------------------------------------------------------------------------
class MeshBuilder {
  constructor() {
    this.pos = []; this.norm = []; this.col = []; this.em = []; this.scaleY = [];
  }
  pushTri(p1, p2, p3, color, emissive = 0, scaleY = 1, customNorm = null) {
    let nx, ny, nz;
    if (customNorm) {
      [nx, ny, nz] = customNorm;
    } else {
      const ux = p2[0] - p1[0], uy = p2[1] - p1[1], uz = p2[2] - p1[2];
      const vx = p3[0] - p1[0], vy = p3[1] - p1[1], vz = p3[2] - p1[2];
      nx = uy * vz - uz * vy;
      ny = uz * vx - ux * vz;
      nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
    }
    for (const p of [p1, p2, p3]) {
      this.pos.push(p[0], p[1], p[2]);
      this.norm.push(nx, ny, nz);
      this.col.push(color[0], color[1], color[2]);
      this.em.push(emissive);
      this.scaleY.push(scaleY);
    }
  }
  pushTriSmooth(p1, p2, p3, n1, n2, n3, c1, c2, c3, e1 = 0, e2 = 0, e3 = 0, scaleY = 1) {
    this.pos.push(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
    this.norm.push(n1[0], n1[1], n1[2], n2[0], n2[1], n2[2], n3[0], n3[1], n3[2]);
    this.col.push(c1[0], c1[1], c1[2], c2[0], c2[1], c2[2], c3[0], c3[1], c3[2]);
    this.em.push(e1, e2, e3);
    this.scaleY.push(scaleY, scaleY, scaleY);
  }
  addBox(cx, cy, cz, sx, sy, sz, color, emissive = 0, scaleY = 1, rotY = 0) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const pt = (lx, ly, lz) => [cx + lx * c - lz * s, cy + ly, cz + lx * s + lz * c];
    const v = [
      pt(-hx, -hy, hz), pt(hx, -hy, hz), pt(hx, hy, hz), pt(-hx, hy, hz),
      pt(-hx, -hy, -hz), pt(hx, -hy, -hz), pt(hx, hy, -hz), pt(-hx, hy, -hz)
    ];
    for (const [a, b, d, e] of [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]]) {
      this.pushTri(v[a], v[b], v[d], color, emissive, scaleY);
      this.pushTri(v[a], v[d], v[e], color, emissive, scaleY);
    }
  }
  addPyramid(cx, baseY, cz, radius, height, sides, color, emissive = 0, scaleY = 1) {
    const tip = [cx, baseY + height, cz];
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2;
      const a1 = ((i + 1) / sides) * Math.PI * 2;
      this.pushTri(
        [cx + Math.cos(a0) * radius, baseY, cz + Math.sin(a0) * radius],
        tip,
        [cx + Math.cos(a1) * radius, baseY, cz + Math.sin(a1) * radius],
        color, emissive, scaleY
      );
    }
  }
  addDisc(cx, y, cz, rx, rz, segs, color, emissive = 0, scaleY = 0) {
    const center = [cx, y, cz];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * rx, y, cz + Math.sin(a0) * rz];
      const p1 = [cx + Math.cos(a1) * rx, y, cz + Math.sin(a1) * rz];
      this.pushTri(center, p1, p0, color, emissive, scaleY, [0, 1, 0]);
    }
  }
  upload() {
    const make = (arr) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      return b;
    };
    return {
      count: this.pos.length / 3,
      pos: make(this.pos), norm: make(this.norm), col: make(this.col), em: make(this.em), scaleY: make(this.scaleY)
    };
  }
}

function addMangroveTree(mb, x, y, z, s) {
  const bark = [0.24, 0.17, 0.12];
  const leafDark = [0.14, 0.34, 0.20];
  const leafMoss = [0.18, 0.42, 0.24];
  // 4 splayed stilt roots rising out of the swamp water
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + x * 0.1;
    const rx = x + Math.cos(a) * 1.4 * s;
    const rz = z + Math.sin(a) * 1.4 * s;
    mb.addBox((x + rx) * 0.5, y + 1.1 * s, (z + rz) * 0.5, 0.32 * s, 2.4 * s, 0.32 * s, bark, 0, 1, a);
  }
  // Gnarled trunk & wide mossy canopy
  mb.addBox(x, y + 2.7 * s, z, 0.65 * s, 2.0 * s, 0.65 * s, bark, 0, 1, 0.2);
  mb.addPyramid(x, y + 3.2 * s, z, 2.5 * s, 2.4 * s, 7, leafDark, 0, 1);
  mb.addPyramid(x + 0.4 * s, y + 4.1 * s, z - 0.3 * s, 1.8 * s, 1.8 * s, 6, leafMoss, 0, 1);
  // Bioluminescent mushroom/moss speck on roots
  mb.addBox(x + 0.7 * s, y + 0.9 * s, z + 0.4 * s, 0.3 * s, 0.3 * s, 0.3 * s, [0.25, 0.92, 0.88], 0.85, 1);
}

function buildDioramaMesh() {
  const mb = new MeshBuilder();
  const step = WORLD_SIZE / GRID;

  const heights = Array.from({ length: GRID + 1 }, (_, iz) =>
    Array.from({ length: GRID + 1 }, (_, ix) => getHeight(-HALF + ix * step, -HALF + iz * step))
  );
  const normals = Array.from({ length: GRID + 1 }, (_, iz) =>
    Array.from({ length: GRID + 1 }, (_, ix) => {
      const hl = heights[iz][Math.max(0, ix - 1)];
      const hr = heights[iz][Math.min(GRID, ix + 1)];
      const hd = heights[Math.max(0, iz - 1)][ix];
      const hu = heights[Math.min(GRID, iz + 1)][ix];
      const nx = hl - hr, ny = 2 * step, nz = hd - hu;
      const len = Math.hypot(nx, ny, nz) || 1;
      return [nx / len, ny / len, nz / len];
    })
  );

  // Terrain surface (smooth per-vertex colors, normals & adaptive diagonal split)
  const vCols = Array.from({ length: GRID + 1 }, (_, iz) =>
    Array.from({ length: GRID + 1 }, (_, ix) => {
      const wx = -HALF + ix * step, wz = -HALF + iz * step;
      return getTerrainColor(wx, wz, heights[iz][ix], 1 - normals[iz][ix][1]);
    })
  );
  const vEms = Array.from({ length: GRID + 1 }, (_, iz) =>
    Array.from({ length: GRID + 1 }, (_, ix) => {
      const dC = Math.hypot(-HALF + ix * step, -HALF + iz * step);
      return smoothstep(16.5, 5.0, dC) * 0.14;
    })
  );
  for (let iz = 0; iz < GRID; iz++) {
    for (let ix = 0; ix < GRID; ix++) {
      const x0 = -HALF + ix * step, z0 = -HALF + iz * step;
      const x1 = x0 + step, z1 = z0 + step;
      const h00 = heights[iz][ix], h10 = heights[iz][ix + 1];
      const h01 = heights[iz + 1][ix], h11 = heights[iz + 1][ix + 1];
      const p00 = [x0, h00, z0], p10 = [x1, h10, z0], p01 = [x0, h01, z1], p11 = [x1, h11, z1];
      const n00 = normals[iz][ix], n10 = normals[iz][ix + 1], n01 = normals[iz + 1][ix], n11 = normals[iz + 1][ix + 1];
      const c00 = vCols[iz][ix], c10 = vCols[iz][ix + 1], c01 = vCols[iz + 1][ix], c11 = vCols[iz + 1][ix + 1];
      const e00 = vEms[iz][ix], e10 = vEms[iz][ix + 1], e01 = vEms[iz + 1][ix], e11 = vEms[iz + 1][ix + 1];
      if (Math.abs(h00 - h11) <= Math.abs(h10 - h01)) {
        mb.pushTriSmooth(p00, p01, p11, n00, n01, n11, c00, c01, c11, e00, e01, e11, 1);
        mb.pushTriSmooth(p00, p11, p10, n00, n11, n10, c00, c11, c10, e00, e11, e10, 1);
      } else {
        mb.pushTriSmooth(p00, p01, p10, n00, n01, n10, c00, c01, c10, e00, e01, e10, 1);
        mb.pushTriSmooth(p10, p01, p11, n10, n01, n11, c10, c01, c11, e10, e01, e11, 1);
      }
    }
  }

  // Diorama plinth skirt walls
  const skirtCol = [0.13, 0.15, 0.19];
  const baseY = -16;
  for (let i = 0; i < GRID; i++) {
    const t0 = -HALF + i * step, t1 = t0 + step;
    mb.pushTri([t0, baseY, HALF], [t1, baseY, HALF], [t1, heights[GRID][i + 1], HALF], skirtCol, 0, 1);
    mb.pushTri([t0, baseY, HALF], [t1, heights[GRID][i + 1], HALF], [t0, heights[GRID][i], HALF], skirtCol, 0, 1);
    mb.pushTri([t1, baseY, -HALF], [t0, baseY, -HALF], [t0, heights[0][i], -HALF], skirtCol, 0, 1);
    mb.pushTri([t1, baseY, -HALF], [t0, heights[0][i], -HALF], [t1, heights[0][i + 1], -HALF], skirtCol, 0, 1);
    mb.pushTri([-HALF, baseY, t0], [-HALF, baseY, t1], [-HALF, heights[i + 1][0], t1], skirtCol, 0, 1);
    mb.pushTri([-HALF, baseY, t0], [-HALF, heights[i + 1][0], t1], [-HALF, heights[i][0], t0], skirtCol, 0, 1);
    mb.pushTri([HALF, baseY, t1], [HALF, baseY, t0], [HALF, heights[i][GRID], t0], skirtCol, 0, 1);
    mb.pushTri([HALF, baseY, t1], [HALF, heights[i][GRID], t0], [HALF, heights[i + 1][GRID], t1], skirtCol, 0, 1);
  }

  // Oakhaven Landmarks
  const cartY = getHeight(-6, 110);
  mb.addBox(-6, cartY + 0.9, 110, 3.2, 1.4, 2.0, [0.42, 0.25, 0.14], 0, 1);
  mb.addPyramid(-6, cartY + 1.5, 110, 1.2, 2.4, 5, [1.0, 0.56, 0.14], 0.95, 1);

  const wsY = getHeight(6, 98);
  mb.addBox(6, wsY + 2.4, 98, 1.4, 4.8, 1.4, [0.48, 0.52, 0.56], 0, 1);
  mb.addBox(6, wsY + 2.8, 98, 1.5, 0.9, 1.5, [0.30, 0.90, 1.0], 0.95, 1);

  const hallY = getHeight(0, 78);
  mb.addBox(0, hallY + 2.4, 78, 8.5, 4.8, 6.0, [0.76, 0.68, 0.54], 0, 1);
  mb.addPyramid(0, hallY + 4.8, 78, 6.2, 3.2, 4, [0.64, 0.28, 0.18], 0, 1);

  const wmY = getHeight(-16, 72);
  mb.addBox(-16, wmY + 3.5, 72, 3.6, 7.0, 3.6, [0.58, 0.42, 0.26], 0, 1);
  mb.addPyramid(-16, wmY + 7.0, 72, 2.8, 2.4, 4, [0.62, 0.28, 0.18], 0, 1);

  // Frostspire Iron Keep deeper in the mountain pass (0, -124)
  const keepY = getHeight(0, -124);
  mb.addBox(0, keepY + 3.5, -124, 11, 7, 9, [0.36, 0.40, 0.47], 0, 1);
  mb.addBox(-5, keepY + 5.5, -124, 3.2, 11, 3.2, [0.42, 0.46, 0.54], 0, 1);
  mb.addBox(5, keepY + 5.5, -124, 3.2, 11, 3.2, [0.42, 0.46, 0.54], 0, 1);

  // Sunreach Cistern Pavilion deeper in the desert (-124, -18) overlooking Oasis Lake (-122, 4)
  const sunY = Math.max(2.6, getHeight(-124, -18));
  mb.addBox(-124, sunY + 3.0, -18, 8.5, 4.5, 8.5, [0.86, 0.74, 0.54], 0, 1);
  mb.addPyramid(-124, sunY + 5.2, -18, 5.4, 3.4, 8, [0.24, 0.68, 0.72], 0.15, 1);
  for (let i = 0; i < 4; i++) {
    const px = -108 + i * 8, pz = -8;
    mb.addBox(px, getHeight(px, pz) + 2.5, pz, 1.4, 5, 1.4, [0.78, 0.60, 0.40], 0, 1);
  }

  // Red-Dune Outpost (NW Desert Frontier Settlement: -102, -86)
  const rdY = getHeight(-102, -86);
  mb.addBox(-102, rdY + 2.4, -86, 7.2, 4.4, 6.2, [0.84, 0.66, 0.44], 0, 1);
  mb.addBox(-94, rdY + 4.4, -82, 2.8, 8.8, 2.8, [0.72, 0.48, 0.30], 0, 1);
  mb.addBox(-108, rdY + 1.8, -80, 4.6, 3.4, 4.2, [0.82, 0.62, 0.40], 0, 1);

  // Sunken Sun-Spire Ruins (Far-West Desert Monument: -132, -54)
  const spY = getHeight(-132, -54);
  mb.addBox(-132, spY + 1.6, -54, 13.0, 3.2, 13.0, [0.80, 0.58, 0.34], 0, 1);
  mb.addBox(-132, spY + 4.2, -54, 9.0, 2.6, 9.0, [0.84, 0.64, 0.38], 0, 1);
  mb.addPyramid(-132, spY + 5.5, -54, 5.2, 7.2, 4, [0.90, 0.72, 0.36], 0.12, 1);
  mb.addBox(-132, spY + 13.2, -54, 1.3, 2.6, 1.3, [1.0, 0.86, 0.30], 0.95, 1);

  // Whispering Arch & Mirage Oasis (SW Desert Landmark: -128, 46)
  const maY = getHeight(-128, 46);
  mb.addBox(-134, maY + 4.2, 46, 2.6, 8.4, 2.6, [0.74, 0.42, 0.24], 0, 1);
  mb.addBox(-122, maY + 4.2, 46, 2.6, 8.4, 2.6, [0.74, 0.42, 0.24], 0, 1);
  mb.addBox(-128, maY + 8.6, 46, 14.5, 2.2, 2.8, [0.78, 0.46, 0.26], 0, 1);

  // Scorpion Ridge Trading Post (SW Desert Settlement: -98, 74)
  const scY = getHeight(-98, 74);
  mb.addBox(-98, scY + 2.2, 74, 7.4, 4.2, 6.0, [0.84, 0.68, 0.46], 0, 1);
  mb.addBox(-90, scY + 1.8, 78, 4.5, 3.2, 4.5, [0.78, 0.54, 0.32], 0, 1);
  mb.addPyramid(-104, scY + 1.8, 70, 3.6, 2.8, 4, [0.86, 0.30, 0.22], 0, 1);

  // Mirehollow Deep Swamp Village (116, -24) + Long Winding Stilted Boardwalk
  const mirDeckY = 0.85;
  for (let bx = 64; bx <= 116; bx += 4) {
    const bz = -20 + Math.sin(bx * 0.12) * 6;
    mb.addBox(bx, mirDeckY, bz, 4.4, 0.35, 2.2, [0.45, 0.31, 0.19], 0, 1);
    mb.addBox(bx, mirDeckY - 1.2, bz, 0.4, 2.2, 0.4, [0.28, 0.19, 0.12], 0, 1);
  }
  // Stilted Swamp Huts around (116, -24)
  for (const [hx, hz, w, d] of [[116, -24, 8.5, 6.5], [124, -32, 5.5, 4.5], [110, -34, 5.0, 4.2]]) {
    mb.addBox(hx, mirDeckY, hz, w, 0.45, d, [0.46, 0.32, 0.19], 0, 1);
    mb.addBox(hx, mirDeckY + 1.8, hz, w * 0.68, 3.0, d * 0.68, [0.36, 0.32, 0.22], 0, 1);
    mb.addPyramid(hx, mirDeckY + 3.3, hz, w * 0.52, 2.2, 4, [0.28, 0.34, 0.20], 0, 1);
  }
  // Glowing Swamp Shrine Monolith deep in the NE corner (132, -72)
  mb.addBox(132, mirDeckY + 2.5, -72, 1.8, 6.5, 1.8, [0.28, 0.88, 0.84], 0.85, 1);

  // ~60 Mangrove Trees reaching deep into the expanded E/NE Mirehollow Swamp
  for (let i = 0; i < 64; i++) {
    const mx = 56 + hash2(i, 71) * 92;
    const mz = -142 + hash2(i, 83) * 168;
    if (Math.hypot(mx - 116, mz + 24) < 13) continue;
    if (Math.abs(mz - (-20 + Math.sin(mx * 0.12) * 6)) < 4.5 && mx >= 62 && mx <= 120) continue;
    if (mx < 70 && mz < -46) continue; // Keep Frostspire transition clear
    const s = 0.85 + hash2(i, 91) * 0.65;
    addMangroveTree(mb, mx, -0.8, mz, s);
  }

  // Great Conduit Dry Crater — Spooky Stonehenge Mystic Circle at Center Bottom (0, 0)
  const craterFloorY = getHeight(0, 0);
  const hengeR = 10.5;
  const stoneDark = [0.26, 0.28, 0.33];
  const stoneLintel = [0.31, 0.33, 0.38];
  const runeCyan = [0.28, 0.88, 1.0];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const sx = Math.cos(a) * hengeR;
    const sz = Math.sin(a) * hengeR;
    const sy = getHeight(sx, sz);
    const tilt = i === 3 || i === 7 ? 0.22 : 0.0;
    const hStone = i === 3 ? 4.2 : 6.2;
    mb.addBox(sx, sy + hStone * 0.5 - 0.3, sz, 1.9, hStone, 1.3, stoneDark, 0, 1, a + tilt);
    // Glowing mystic rune band on inner side
    mb.addBox(sx * 0.94, sy + hStone * 0.52, sz * 0.94, 0.6, 1.6, 0.6, runeCyan, 0.85, 1, a);
    // Trilithon stone lintels bridging pairs (0-1, 4-5, 8-9)
    if (i === 0 || i === 4 || i === 8) {
      const aNext = ((i + 1) / 10) * Math.PI * 2;
      const nx = Math.cos(aNext) * hengeR;
      const nz = Math.sin(aNext) * hengeR;
      const midA = (a + aNext) * 0.5;
      mb.addBox((sx + nx) * 0.5, sy + 6.2, (sz + nz) * 0.5, 1.6, 1.1, 7.6, stoneLintel, 0, 1, midA);
    }
  }
  // Central Mystic Altar inside the Stonehenge circle
  mb.addBox(0, craterFloorY + 0.6, 0, 3.6, 1.2, 3.6, stoneDark, 0, 1, 0.3);
  mb.addBox(0, craterFloorY + 1.5, 0, 1.4, 0.8, 1.4, [0.42, 0.82, 1.0], 0.95, 1, 0.3);

  // Verdant Canopy Ancient Mother-Trees deeper in SE forest (118, 108) + Dense Forest (~250 trees)
  const canY = getHeight(118, 108);
  mb.addBox(118, canY + 5.0, 108, 4.2, 10.0, 4.2, [0.34, 0.20, 0.12], 0, 1);
  mb.addPyramid(118, canY + 8.5, 108, 9.2, 8.5, 7, [0.16, 0.44, 0.22], 0, 1);
  for (const [gx, gz] of [[104, 96], [132, 94], [104, 122], [134, 122]]) {
    const gy = getHeight(gx, gz);
    mb.addBox(gx, gy + 4.0, gz, 2.8, 8.0, 2.8, [0.32, 0.19, 0.11], 0, 1);
    mb.addPyramid(gx, gy + 6.8, gz, 6.8, 6.5, 7, [0.14, 0.40, 0.20], 0, 1);
  }

  // Dense Verdant Canopy Forest Trees
  for (let i = 0; i < 250; i++) {
    const tx = 36 + hash2(i, 19) * (HALF - 44);
    const tz = 20 + hash2(i, 23) * (HALF - 28);
    if (Math.hypot(tx - 118, tz - 108) < 11) continue;
    if (ringRoadDist(tx, tz) < 4.5) continue;
    const ty = getHeight(tx, tz);
    const s = 0.95 + hash2(i, 41) * 0.75;
    mb.addBox(tx, ty + 1.1 * s, tz, 0.55 * s, 2.2 * s, 0.55 * s, [0.28, 0.18, 0.10], 0, 1);
    mb.addPyramid(tx, ty + 2.0 * s, tz, 2.1 * s, 3.8 * s, 6, i % 2 === 0 ? [0.14, 0.36, 0.18] : [0.18, 0.42, 0.21], 0, 1);
    mb.addPyramid(tx, ty + 3.8 * s, tz, 1.5 * s, 3.0 * s, 6, [0.19, 0.45, 0.23], 0, 1);
  }

  // Oakhaven & Frostspire Foothill Trees
  for (let i = 0; i < 90; i++) {
    const tx = (hash2(i, 13) * 2 - 1) * (HALF - 16);
    const tz = (hash2(i, 37) * 2 - 1) * (HALF - 16);
    if (tx > 32 && tz > 16) continue; // Already densely forested
    if (tx > 38 && tz < 32) continue; // Mirehollow uses mangroves
    if (tx < -38) continue;            // Keep Sunreach desert open
    if (Math.hypot(tx, tz) < 34) continue;
    if (Math.hypot(tx + 38, tz - 92) < 14) continue;
    if (ringRoadDist(tx, tz) < 5.5) continue;
    const ty = getHeight(tx, tz);
    if (ty > 20) continue;
    const s = 0.85 + hash2(i, 53) * 0.4;
    mb.addBox(tx, ty + 1.0 * s, tz, 0.5 * s, 2.0 * s, 0.5 * s, [0.30, 0.19, 0.11], 0, 1);
    mb.addPyramid(tx, ty + 1.8 * s, tz, 1.8 * s, 3.6 * s, 6, [0.15, 0.37, 0.19], 0, 1);
  }

  return mb.upload();
}

function buildRegionalWaterMesh() {
  const mb = new MeshBuilder();
  // 1. Mirehollow Swamp Water (expanded all the way into the NE corner)
  const swampCol = [0.09, 0.38, 0.36];
  const wy = -0.35;
  mb.pushTri([50, wy, -148], [50, wy, 28], [154, wy, 28], swampCol, 0.10, 0, [0, 1, 0]);
  mb.pushTri([50, wy, -148], [154, wy, 28], [154, wy, -148], swampCol, 0.10, 0, [0, 1, 0]);

  // 2. Sunreach Desert Oases (Cistern Oasis, Mirage Oasis Pool & Red-Dune Spring)
  mb.addDisc(-122, 1.2, 4, 14.5, 14.5, 24, [0.16, 0.68, 0.74], 0.12, 0);
  mb.addDisc(-128, 3.1, 46, 10.5, 10.5, 24, [0.14, 0.74, 0.78], 0.14, 0);
  mb.addDisc(-114, 6.2, -94, 7.2, 7.2, 20, [0.18, 0.70, 0.76], 0.12, 0);

  // 3. Frostspire Glacial Lake (-32, -106)
  mb.addDisc(-32, 11.0, -106, 12.0, 12.0, 24, [0.22, 0.60, 0.84], 0.08, 0);

  // 4. Oakhaven Valley Pond (-38, 92)
  mb.addDisc(-38, 1.6, 92, 10.5, 10.5, 20, [0.18, 0.54, 0.72], 0.08, 0);

  return mb.upload();
}

const dioramaMesh = buildDioramaMesh();
const waterMesh = buildRegionalWaterMesh();

// ---------------------------------------------------------------------------
// Landmark Pins (3D -> 2D Screen Projection)
// ---------------------------------------------------------------------------
const LANDMARKS = [
  { name: "Oakhaven Village", x: 0, z: 78 },
  { name: "Frostspire Iron Keep", x: 0, z: -124 },
  { name: "Sunreach Cisterns", x: -124, z: -18 },
  { name: "Red-Dune Outpost", x: -102, z: -86 },
  { name: "Sun-Spire Ruins", x: -132, z: -54 },
  { name: "Mirage Oasis", x: -128, z: 46 },
  { name: "Scorpion Ridge", x: -98, z: 74 },
  { name: "Mirehollow Bog Village", x: 116, z: -24 },
  { name: "Verdant Canopy", x: 118, z: 108 },
  { name: "Great Conduit Stonehenge", x: 0, z: 0 },
];

const pinEls = LANDMARKS.map((lm) => {
  const el = document.createElement("div");
  el.className = "map-pin";
  el.textContent = lm.name;
  labelLayer.appendChild(el);
  return { lm, el, yBase: Math.max(2, getHeight(lm.x, lm.z)) + 8 };
});

// ---------------------------------------------------------------------------
// Matrix & Camera Orbit State
// ---------------------------------------------------------------------------
function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0
  ]);
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;
  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1
  ]);
}

function mulMat4Vec4(m, v) {
  return [
    m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12] * v[3],
    m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13] * v[3],
    m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14] * v[3],
    m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15] * v[3],
  ];
}

const PRESETS = {
  full:       { tx: 0, ty: 2, tz: 0, az: 0.45, el: 0.62, dist: 270 },
  oakhaven:   { tx: 0, ty: 4, tz: 84, az: 0.25, el: 0.45, dist: 95 },
  frostspire: { tx: 0, ty: 14, tz: -112, az: 0.35, el: 0.42, dist: 108 },
  sunreach:   { tx: -112, ty: 6, tz: -10, az: -1.15, el: 0.48, dist: 102 },
  mirehollow: { tx: 110, ty: 1, tz: -24, az: 1.25, el: 0.48, dist: 102 },
  canopy:     { tx: 108, ty: 8, tz: 100, az: 0.85, el: 0.46, dist: 96 },
  conduit:    { tx: 0, ty: -4, tz: 0, az: 0.55, el: 0.52, dist: 58 },
  eye:        { tx: 0, ty: 6, tz: 20, az: 0.05, el: 0.09, dist: 94 },
};

const isEmbed = new URLSearchParams(location.search).get("embed") === "1";
if (isEmbed) document.body.classList.add("embed-mode");

const cam = { ...PRESETS.full };
let camGoal = null;
let autoSpin = !isEmbed;
let showLabels = true;
let isNight = false;
let heatmapMode = false;
let elevScale = 1.0;
let waterOffset = 0.0;

let livePlayer = null;
let liveObjectives = [];
let liveWaypoint = null;
let lastProj = null;
let lastView = null;

const mymaPinEl = document.createElement("div");
mymaPinEl.className = "map-pin myma-pin";
mymaPinEl.style.display = "none";
mymaPinEl.textContent = "▲ SPARROW (YOU)";
labelLayer.appendChild(mymaPinEl);

let objPinPool = [];

const wpPinEl = document.createElement("div");
wpPinEl.className = "map-pin wp-pin";
wpPinEl.style.display = "none";
wpPinEl.textContent = "♠ WAYPOINT";
labelLayer.appendChild(wpPinEl);

function rebuildObjectivePins(list) {
  for (const item of objPinPool) item.el.remove();
  objPinPool = [];
  for (const obj of list) {
    const el = document.createElement("div");
    el.className = "map-pin obj-pin" + (obj.tracked ? " tracked" : "") + (obj.kind === "gold" ? " gold-pin" : "");
    el.style.display = "none";
    el.textContent = `${obj.glyph || "★"} ${obj.label}`;
    labelLayer.appendChild(el);
    objPinPool.push({ obj, el });
  }
}

window.addEventListener("message", (ev) => {
  if (!ev.data || ev.data.type !== "MYMA_MAP_UPDATE") return;
  livePlayer = ev.data.player || null;
  liveWaypoint = ev.data.waypoint || null;
  if (Array.isArray(ev.data.objectives)) {
    liveObjectives = ev.data.objectives;
  } else if (ev.data.objective) {
    liveObjectives = [{ ...ev.data.objective, tracked: true }];
  } else {
    liveObjectives = [];
  }
  rebuildObjectivePins(liveObjectives);
});

function mulMat4(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function invertMat4(m) {
  const inv = new Float32Array(16);
  inv[0] = m[5]*m[10]*m[15]-m[5]*m[11]*m[14]-m[9]*m[6]*m[15]+m[9]*m[7]*m[14]+m[13]*m[6]*m[11]-m[13]*m[7]*m[10];
  inv[4] = -m[4]*m[10]*m[15]+m[4]*m[11]*m[14]+m[8]*m[6]*m[15]-m[8]*m[7]*m[14]-m[12]*m[6]*m[11]+m[12]*m[7]*m[10];
  inv[8] = m[4]*m[9]*m[15]-m[4]*m[11]*m[13]-m[8]*m[5]*m[15]+m[8]*m[7]*m[13]+m[12]*m[5]*m[11]-m[12]*m[7]*m[9];
  inv[12] = -m[4]*m[9]*m[14]+m[4]*m[10]*m[13]+m[8]*m[5]*m[14]-m[8]*m[6]*m[13]-m[12]*m[5]*m[10]+m[12]*m[6]*m[9];
  inv[1] = -m[1]*m[10]*m[15]+m[1]*m[11]*m[14]+m[9]*m[2]*m[15]-m[9]*m[3]*m[14]-m[13]*m[2]*m[11]+m[13]*m[3]*m[10];
  inv[5] = m[0]*m[10]*m[15]-m[0]*m[11]*m[14]-m[8]*m[2]*m[15]+m[8]*m[3]*m[14]+m[12]*m[2]*m[11]-m[12]*m[3]*m[10];
  inv[9] = -m[0]*m[9]*m[15]+m[0]*m[11]*m[13]+m[8]*m[1]*m[15]-m[8]*m[3]*m[13]-m[12]*m[1]*m[11]+m[12]*m[3]*m[9];
  inv[13] = m[0]*m[9]*m[14]-m[0]*m[10]*m[13]-m[8]*m[1]*m[14]+m[8]*m[2]*m[13]+m[12]*m[1]*m[10]-m[12]*m[2]*m[9];
  inv[2] = m[1]*m[6]*m[15]-m[1]*m[7]*m[14]-m[5]*m[2]*m[15]+m[5]*m[3]*m[14]+m[13]*m[2]*m[7]-m[13]*m[3]*m[6];
  inv[6] = -m[0]*m[6]*m[15]+m[0]*m[7]*m[14]+m[4]*m[2]*m[15]-m[4]*m[3]*m[14]-m[12]*m[2]*m[7]+m[12]*m[3]*m[6];
  inv[10] = m[0]*m[5]*m[15]-m[0]*m[7]*m[13]-m[4]*m[1]*m[15]+m[4]*m[3]*m[13]+m[12]*m[1]*m[7]-m[12]*m[3]*m[5];
  inv[14] = -m[0]*m[5]*m[14]+m[0]*m[6]*m[13]+m[4]*m[1]*m[14]-m[4]*m[2]*m[13]-m[12]*m[1]*m[6]+m[12]*m[2]*m[5];
  inv[3] = -m[1]*m[6]*m[11]+m[1]*m[7]*m[10]+m[5]*m[2]*m[11]-m[5]*m[3]*m[10]-m[9]*m[2]*m[7]+m[9]*m[3]*m[6];
  inv[7] = m[0]*m[6]*m[11]-m[0]*m[7]*m[10]-m[4]*m[2]*m[11]+m[4]*m[3]*m[10]+m[8]*m[2]*m[7]-m[8]*m[3]*m[6];
  inv[11] = -m[0]*m[5]*m[11]+m[0]*m[7]*m[9]+m[4]*m[1]*m[11]-m[4]*m[3]*m[9]-m[8]*m[1]*m[7]+m[8]*m[3]*m[5];
  inv[15] = m[0]*m[5]*m[10]-m[0]*m[6]*m[9]-m[4]*m[1]*m[10]+m[4]*m[2]*m[9]+m[8]*m[1]*m[6]-m[8]*m[2]*m[5];
  const det = m[0]*inv[0] + m[1]*inv[4] + m[2]*inv[8] + m[3]*inv[12];
  if (!det) return null;
  for (let i = 0; i < 16; i++) inv[i] /= det;
  return inv;
}

function pickAndSetWaypointAt(clientX, clientY) {
  if (!lastProj || !lastView) return;
  const invPV = invertMat4(mulMat4(lastProj, lastView));
  if (!invPV) return;
  const ndcX = (clientX / window.innerWidth) * 2 - 1;
  const ndcY = 1 - (clientY / window.innerHeight) * 2;
  const pN = mulMat4Vec4(invPV, [ndcX, ndcY, -1, 1]);
  const pF = mulMat4Vec4(invPV, [ndcX, ndcY, 1, 1]);
  const n = [pN[0]/pN[3], pN[1]/pN[3], pN[2]/pN[3]];
  const f = [pF[0]/pF[3], pF[1]/pF[3], pF[2]/pF[3]];
  for (let i = 0; i <= 140; i++) {
    const t = i / 140;
    const rx = n[0] + (f[0] - n[0]) * t;
    const ry = n[1] + (f[1] - n[1]) * t;
    const rz = n[2] + (f[2] - n[2]) * t;
    if (Math.abs(rx) <= HALF && Math.abs(rz) <= HALF && ry <= getHeight(rx, rz) * elevScale) {
      liveWaypoint = { dx: rx, dz: rz };
      window.parent.postMessage({ type: "MYMA_WAYPOINT_SET", dx: rx, dz: rz }, "*");
      return;
    }
  }
}

canvas.addEventListener("dblclick", (e) => {
  pickAndSetWaypointAt(e.clientX, e.clientY);
});

presetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    presetBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    camGoal = { ...PRESETS[btn.dataset.preset] };
    autoSpin = false;
    spinBtn.classList.remove("active");
    spinBtn.textContent = "Auto-Spin: OFF";
  });
});

elevSlider.addEventListener("input", () => {
  elevScale = parseFloat(elevSlider.value);
  elevVal.textContent = `${elevScale.toFixed(2).replace(/\.00$/, ".0")}×`;
});

waterSlider.addEventListener("input", () => {
  waterOffset = parseFloat(waterSlider.value);
  waterVal.textContent = `${waterOffset.toFixed(1)}m`;
});

spinBtn.addEventListener("click", () => {
  autoSpin = !autoSpin;
  spinBtn.classList.toggle("active", autoSpin);
  spinBtn.textContent = autoSpin ? "Auto-Spin: ON" : "Auto-Spin: OFF";
});

labelsBtn.addEventListener("click", () => {
  showLabels = !showLabels;
  labelsBtn.classList.toggle("active", showLabels);
  labelsBtn.textContent = showLabels ? "Labels: ON" : "Labels: OFF";
  labelLayer.style.display = showLabels ? "block" : "none";
});

timeBtn.addEventListener("click", () => {
  isNight = !isNight;
  timeBtn.classList.toggle("active", isNight);
  timeBtn.textContent = isNight ? "Moonlit Night" : "Daylight";
});

heatmapBtn.addEventListener("click", () => {
  heatmapMode = !heatmapMode;
  heatmapBtn.classList.toggle("active", heatmapMode);
  heatmapBtn.textContent = heatmapMode ? "Elev Heatmap: ON" : "Elev Heatmap: OFF";
});

let dragMode = null;
let downX = 0, downY = 0;
let lastX = 0, lastY = 0;
const keys = {};

canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("mousedown", (e) => {
  dragMode = e.button === 2 ? "pan" : "orbit";
  downX = e.clientX;
  downY = e.clientY;
  lastX = e.clientX;
  lastY = e.clientY;
  camGoal = null;
  if (dragMode === "orbit" && autoSpin) {
    autoSpin = false;
    spinBtn.classList.remove("active");
    spinBtn.textContent = "Auto-Spin: OFF";
  }
});

window.addEventListener("mouseup", (e) => {
  const wasOrbit = dragMode === "orbit";
  dragMode = null;
  // Single left-click (without dragging) sets a custom ♠ Waypoint right where you clicked!
  if (wasOrbit && e.button === 0 && Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
    pickAndSetWaypointAt(e.clientX, e.clientY);
  }
});

window.addEventListener("mousemove", (e) => {
  if (!dragMode) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  if (dragMode === "orbit") {
    cam.az -= dx * 0.007;
    cam.el = Math.max(0.07, Math.min(1.45, cam.el + dy * 0.006));
  } else if (dragMode === "pan") {
    const panSpeed = cam.dist * 0.0018;
    const sinA = Math.sin(cam.az), cosA = Math.cos(cam.az);
    cam.tx -= (cosA * dx + sinA * dy) * panSpeed;
    cam.tz -= (-sinA * dx + cosA * dy) * panSpeed;
    cam.tx = Math.max(-HALF, Math.min(HALF, cam.tx));
    cam.tz = Math.max(-HALF, Math.min(HALF, cam.tz));
  }
});

canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  camGoal = null;
  cam.dist = Math.max(24, Math.min(360, cam.dist * (1 + e.deltaY * 0.0011)));
}, { passive: false });

window.addEventListener("keydown", (e) => { keys[e.key.toLowerCase()] = true; });
window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);
}
window.addEventListener("resize", resize);
resize();

function bindMesh(m) {
  for (const [attr, buf, size] of [
    [loc.aPos, m.pos, 3],
    [loc.aNorm, m.norm, 3],
    [loc.aColor, m.col, 3],
    [loc.aEmissive, m.em, 1],
    [loc.aScaleY, m.scaleY, 1]
  ]) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, size, gl.FLOAT, false, 0, 0);
  }
  gl.drawArrays(gl.TRIANGLES, 0, m.count);
}

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;

  if (autoSpin) cam.az += dt * 0.14;

  let px = 0, pz = 0;
  if (keys["w"] || keys["arrowup"]) pz -= 1;
  if (keys["s"] || keys["arrowdown"]) pz += 1;
  if (keys["a"] || keys["arrowleft"]) px -= 1;
  if (keys["d"] || keys["arrowright"]) px += 1;
  if (px !== 0 || pz !== 0) {
    camGoal = null;
    const sp = cam.dist * 0.6 * dt;
    const sinA = Math.sin(cam.az), cosA = Math.cos(cam.az);
    cam.tx = Math.max(-HALF, Math.min(HALF, cam.tx + (cosA * px + sinA * pz) * sp));
    cam.tz = Math.max(-HALF, Math.min(HALF, cam.tz + (-sinA * px + cosA * pz) * sp));
  }

  if (camGoal) {
    const k = Math.min(1, dt * 6);
    cam.tx += (camGoal.tx - cam.tx) * k;
    cam.ty += (camGoal.ty - cam.ty) * k;
    cam.tz += (camGoal.tz - cam.tz) * k;
    cam.az += (camGoal.az - cam.az) * k;
    cam.el += (camGoal.el - cam.el) * k;
    cam.dist += (camGoal.dist - cam.dist) * k;
    if (Math.abs(cam.dist - camGoal.dist) < 0.2 && Math.abs(cam.az - camGoal.az) < 0.005) {
      camGoal = null;
    }
  }

  const eye = [
    cam.tx + cam.dist * Math.cos(cam.el) * Math.sin(cam.az),
    cam.ty + cam.dist * Math.sin(cam.el),
    cam.tz + cam.dist * Math.cos(cam.el) * Math.cos(cam.az),
  ];

  const sky = isNight ? [0.04, 0.07, 0.13] : [0.54, 0.70, 0.86];
  gl.clearColor(sky[0], sky[1], sky[2], 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);

  const proj = mat4Perspective((50 * Math.PI) / 180, canvas.width / canvas.height, 1.0, 900);
  const view = mat4LookAt(eye, [cam.tx, cam.ty, cam.tz], [0, 1, 0]);
  lastProj = proj;
  lastView = view;
  gl.uniformMatrix4fv(loc.uProj, false, proj);
  gl.uniformMatrix4fv(loc.uView, false, view);
  gl.uniform1f(loc.uElevScale, elevScale);
  gl.uniform1f(loc.uWaterOffset, waterOffset);
  gl.uniform1f(loc.uHeatmap, heatmapMode ? 1.0 : 0.0);

  if (isNight) {
    gl.uniform3f(loc.uSunDir, -0.4, 0.7, -0.5);
    gl.uniform3f(loc.uSunColor, 0.28, 0.36, 0.56);
    gl.uniform3f(loc.uAmbientSky, 0.18, 0.24, 0.38);
    gl.uniform3f(loc.uAmbientGround, 0.08, 0.10, 0.14);
  } else {
    gl.uniform3f(loc.uSunDir, 0.55, 0.82, 0.35);
    gl.uniform3f(loc.uSunColor, 1.0, 0.94, 0.84);
    gl.uniform3f(loc.uAmbientSky, 0.42, 0.52, 0.66);
    gl.uniform3f(loc.uAmbientGround, 0.24, 0.22, 0.18);
  }

  // Draw solid terrain + plinth + landmarks
  gl.disable(gl.BLEND);
  gl.uniform1f(loc.uAlpha, 1.0);
  bindMesh(dioramaMesh);

  // Draw self-contained regional lakes & swamp water
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1f(loc.uAlpha, 0.76);
  bindMesh(waterMesh);
  gl.disable(gl.BLEND);

  // Project landmark pins onto screen
  if (showLabels) {
    const w = window.innerWidth, h = window.innerHeight;
    for (const p of pinEls) {
      const worldY = p.yBase * elevScale;
      const vClip = mulMat4Vec4(proj, mulMat4Vec4(view, [p.lm.x, worldY, p.lm.z, 1]));
      if (vClip[3] <= 0.1) {
        p.el.style.display = "none";
        continue;
      }
      const ndcX = vClip[0] / vClip[3];
      const ndcY = vClip[1] / vClip[3];
      if (ndcX < -1.1 || ndcX > 1.1 || ndcY < -1.1 || ndcY > 1.1) {
        p.el.style.display = "none";
        continue;
      }
      p.el.style.display = "block";
      p.el.style.left = `${(ndcX * 0.5 + 0.5) * w}px`;
      p.el.style.top = `${(-ndcY * 0.5 + 0.5) * h}px`;
    }

    const projectDynPin = (el, dx, dz, yOffset) => {
      const worldY = (Math.max(1, getHeight(dx, dz)) + yOffset) * elevScale;
      const vClip = mulMat4Vec4(proj, mulMat4Vec4(view, [dx, worldY, dz, 1]));
      if (vClip[3] <= 0.1) { el.style.display = "none"; return; }
      const ndcX = vClip[0] / vClip[3], ndcY = vClip[1] / vClip[3];
      if (ndcX < -1.1 || ndcX > 1.1 || ndcY < -1.1 || ndcY > 1.1) { el.style.display = "none"; return; }
      el.style.display = "block";
      el.style.left = `${(ndcX * 0.5 + 0.5) * w}px`;
      el.style.top = `${(-ndcY * 0.5 + 0.5) * h}px`;
    };
    if (livePlayer) projectDynPin(mymaPinEl, livePlayer.dx, livePlayer.dz, 7);
    else mymaPinEl.style.display = "none";
    for (let i = 0; i < objPinPool.length; i++) {
      const { obj, el } = objPinPool[i];
      projectDynPin(el, obj.dx, obj.dz, obj.tracked ? 12 : 10);
    }
    if (liveWaypoint) projectDynPin(wpPinEl, liveWaypoint.dx, liveWaypoint.dz, 9);
    else wpPinEl.style.display = "none";
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
