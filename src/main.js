// SPARROW — Open-World 3D Archery RPG (Built on MYMA 3D WebGL Framework)
import {
  createDefaultState, loadSlot, saveSlot, eraseSlot, migrateSave,
  computeBowStats, getAlignmentInfo, isTownsHostile, isVigilanteHunted, isVillageRumored, isGoodNpcRefusing,
  isUpgradeLocked, POINT_OF_NO_RETURN_COUNT,
  VILLAGE_SIDE_JOB_CAP, VILLAGE_HEAT_HOSTILE, isVillageHot, isVillageWary, isVillageExiled, isVillageFastTravelUnlocked,
  hasClearedAllConduitWaves, getMissingWaveUpgrades, applyPlayerDamageWithShield,
} from "./state.js?v=27";
import {
  CONDUIT_WAVES, ETHEREAL_REALMS, ALL_15_UPGRADES, getWaveDef,
  createConduitSession, updateConduitSession, buildConduitSceneMeshes,
} from "./conduitWaves.js?v=22";
import {
  createDemonBossSession, updateDemonBossSession, buildDemonBossMeshes, powerSurgeDemonSession,
} from "./demonBoss.js?v=23";
import { loadGlbMesh } from "./glbLoader.js?v=51";
import { renderArcheryShopModal } from "./shopUI.js?v=25";
import { renderGamblingModal } from "./gamblingUI.js?v=2";
import {
  createCombatState, buildBowViewmodel, addAnimalMesh, addTreeTargetMesh,
  addArrowMesh, addNpcWeaponMesh, segmentHitsSphere, makeEnemyEntity,
} from "./combat.js?v=27";

const canvas = document.getElementById("glCanvas");
canvas.tabIndex = 0;
canvas.style.outline = "none";
const gl = canvas.getContext("webgl", { antialias: true });
if (!gl) {
  alert("WebGL is required for SPARROW.");
  throw new Error("WebGL unavailable");
}

// Load Sparrow Data (cache-busted so browsers always get fresh NPCs, Covens, Missions & Prices)
const [UPGRADES, NPCS, MISSIONS] = await Promise.all([
  fetch("./data/upgrades.json?v=27").then((r) => r.json()),
  fetch("./data/npcs.json?v=30").then((r) => r.json()),
  fetch("./data/missions.json?v=30").then((r) => r.json()),
]);

let state = createDefaultState(1);
let isTestBenchMode = false;
const combat = createCombatState();

function autoSave() {
  if (isTestBenchMode) return;
  state.player.x = player.x;
  state.player.z = player.z;
  state.player.yaw = player.yaw;
  state.timeOfDay.phase = player.isNight ? "NIGHT" : "DAY";
  state.timeOfDay.cycleSec = player.cycleSec;
  state.saveSlot = state.saveSlot || 1;
  saveSlot(state);
}

// ---------------------------------------------------------------------------
// Settings & Rebindable Controls
// ---------------------------------------------------------------------------
const DEFAULT_SETTINGS = {
  invertY: false,
  headBob: true,
  audio: true,
  music: true,
  musicVolume: 0.14,
  sensitivity: 1.0,
  fov: 68,
  keys: {
    forward: "w",
    back: "s",
    left: "a",
    right: "d",
    jog: "shift",
    jump: " ",
    bow: "mouse2",
    melee: "mouse0",
    zoom: "r",
    interact: "e",
    heal: "h",
    cloak: "q",
    surge: "f",
    cancel: "c",
    lantern: "l",
    time: "t",
    menu: "escape",
  },
};

function loadSettings() {
  try {
    const raw = localStorage.getItem("sparrow_settings_v2");
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_SETTINGS, ...parsed, keys: { ...DEFAULT_SETTINGS.keys, ...(parsed.keys || {}) } };
    if (!parsed._musicVol14 && (parsed.musicVolume === undefined || Math.abs(parsed.musicVolume - 0.2) < 0.001)) {
      merged.musicVolume = 0.14;
      merged._musicVol14 = true;
    }
    if (!parsed._zoomDefaultR) {
      if (merged.keys.zoom === "z") merged.keys.zoom = "r";
      if (merged.keys.cancel === "r") merged.keys.cancel = "c";
      merged._zoomDefaultR = true;
      try { localStorage.setItem("sparrow_settings_v2", JSON.stringify(merged)); } catch {}
    }
    return merged;
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}
let settings = loadSettings();
function saveSettings() {
  try { localStorage.setItem("sparrow_settings_v2", JSON.stringify(settings)); } catch {}
}

// ---------------------------------------------------------------------------
// UI Refs
// ---------------------------------------------------------------------------
const npcLabelLayer = document.getElementById("npcLabelLayer");
const worldPopupLayer = document.getElementById("worldPopupLayer");
const fadeOverlay = document.getElementById("fadeOverlay");
const killFlashOverlay = document.getElementById("killFlashOverlay");
const letterboxTop = document.getElementById("letterboxTop");
const letterboxBottom = document.getElementById("letterboxBottom");
const titleRevealOverlay = document.getElementById("titleRevealOverlay");
const damageVignette = document.getElementById("damageVignette");
const animalHitOverlay = document.getElementById("animalHitOverlay");
const cloakVignette = document.getElementById("cloakVignette");
const slowMoVignette = document.getElementById("slowMoVignette");
const startOverlay = document.getElementById("startOverlay");
const saveSlotsContainer = document.getElementById("saveSlotsContainer");
const titleSettingsBtn = document.getElementById("titleSettingsBtn");
const testModeArmedPill = document.getElementById("testModeArmedPill");
const hudEl = document.getElementById("hud");
const openTestBenchBtn = document.getElementById("openTestBenchBtn");
const testBenchModal = document.getElementById("testBenchModal");
const closeTestBenchBtn = document.getElementById("closeTestBenchBtn");
const testBenchGrid = document.getElementById("testBenchGrid");

const headingReadout = document.getElementById("headingReadout");
const compassTarget = document.getElementById("compassTarget");
const pirateDial = document.getElementById("pirateDial");
const pirateMissionNeedle = document.getElementById("pirateMissionNeedle");
const pirateWaypointNeedle = document.getElementById("pirateWaypointNeedle");
const compassFocusLabel = document.getElementById("compassFocusLabel");
const compassTrack = document.getElementById("compassTrack");
const crosshairDist = document.getElementById("crosshairDist");
const telescopeOverlay = document.getElementById("telescopeOverlay");
const clearWaypointBtn = document.getElementById("clearWaypointBtn");
const regionNameEl = document.getElementById("regionName");
const timePhasePill = document.getElementById("timePhasePill");
const altitudeReadout = document.getElementById("altitudeReadout");
const coinReadout = document.getElementById("coinReadout");
const alignBadge = document.getElementById("alignBadge");
const hpFill = document.getElementById("hpFill");
const hpText = document.getElementById("hpText");
const shieldRow = document.getElementById("shieldRow");
const shieldFill = document.getElementById("shieldFill");
const shieldText = document.getElementById("shieldText");
const healBtn = document.getElementById("healBtn");
const healStock = document.getElementById("healStock");
const cloakPill = document.getElementById("cloakPill");
const cloakText = document.getElementById("cloakText");
const surgePill = document.getElementById("surgePill");
const surgeText = document.getElementById("surgeText");
const missionStatusBox = document.getElementById("missionStatusBox");
const conduitHud = document.getElementById("conduitHud");
const chRealmBadge = document.getElementById("chRealmBadge");
const chWaveNum = document.getElementById("chWaveNum");
const chTwistTag = document.getElementById("chTwistTag");
const chWaveTitle = document.getElementById("chWaveTitle");
const chScoreVal = document.getElementById("chScoreVal");
const chTimerVal = document.getElementById("chTimerVal");
const chComboVal = document.getElementById("chComboVal");
const chLbl1 = document.getElementById("chLbl1");
const chLbl2 = document.getElementById("chLbl2");
const chLbl3 = document.getElementById("chLbl3");
const wavesSummaryTitle = document.getElementById("wavesSummaryTitle");
const wavesToolbarNote = document.getElementById("wavesToolbarNote");
const waveAutoEquipWrap = document.getElementById("waveAutoEquipWrap");
const waveAutoEquipChk = document.getElementById("waveAutoEquipChk");
const wavesTestGrid = document.getElementById("wavesTestGrid");
const testHudBtn = document.getElementById("testHudBtn");
const pauseTestTabBtn = document.getElementById("pauseTestTabBtn");
const testSuiteContainer = document.getElementById("testSuiteContainer");

const bowReticle = document.getElementById("bowReticle");
const dropTicks = document.getElementById("dropTicks");
const hitMarkerEl = document.getElementById("hitMarkerEl");
const hitLabelEl = document.getElementById("hitLabelEl");
const bowDrawBar = document.getElementById("bowDrawBar");
const bowDrawFill = document.getElementById("bowDrawFill");
const focusMeterWrap = document.getElementById("focusMeterWrap");
const focusMeterFill = document.getElementById("focusMeterFill");
const focusMeterText = document.getElementById("focusMeterText");
const bowNameTag = document.getElementById("bowNameTag");
const railBanner = document.getElementById("railBanner");
const railStepTag = document.getElementById("railStepTag");
const railMainText = document.getElementById("railMainText");
const railSubText = document.getElementById("railSubText");

const interactPrompt = document.getElementById("interactPrompt");
const lanternBtn = document.getElementById("lanternBtn");
const lanternStateEl = document.getElementById("lanternState");
const timeBtn = document.getElementById("timeBtn");
const timeStateEl = document.getElementById("timeState");
const menuBtn = document.getElementById("menuBtn");
const controlsLegend = document.getElementById("controlsLegend");
const hudKeyLantern = document.getElementById("hudKeyLantern");
const hudKeyTime = document.getElementById("hudKeyTime");
const hudKeyMenu = document.getElementById("hudKeyMenu");
const toastContainer = document.getElementById("toastContainer");

const tutorialModal = document.getElementById("tutorialModal");
const tutEyebrow = document.getElementById("tutEyebrow");
const tutTitle = document.getElementById("tutTitle");
const tutBody = document.getElementById("tutBody");
const tutActions = document.getElementById("tutActions");

const shopModal = document.getElementById("shopModal");
const shopContainer = document.getElementById("shopContainer");
const gamblingModal = document.getElementById("gamblingModal");
const gamblingContainer = document.getElementById("gamblingContainer");

const dialogueOverlay = document.getElementById("dialogueOverlay");
const dlgNameplate = document.getElementById("dlgNameplate");
const dlgText = document.getElementById("dlgText");
const dlgChoices = document.getElementById("dlgChoices");
const dlgContinue = document.getElementById("dlgContinue");

const betaModal = document.getElementById("betaModal");
const betaTitle = document.getElementById("betaTitle");
const betaBody = document.getElementById("betaBody");
const betaActions = document.getElementById("betaActions");
const betaCloseBtn = document.getElementById("betaCloseBtn");

const missionCardModal = document.getElementById("missionCardModal");
const missionCardBox = document.getElementById("missionCardBox");
const mcEyebrow = document.getElementById("mcEyebrow");
const mcTitle = document.getElementById("mcTitle");
const mcBadgeRow = document.getElementById("mcBadgeRow");
const mcBody = document.getElementById("mcBody");
const mcStepsBox = document.getElementById("mcStepsBox");
const mcFooterHint = document.getElementById("mcFooterHint");

const pauseOverlay = document.getElementById("pauseOverlay");
const pauseCloseBtn = document.getElementById("pauseCloseBtn");
const pauseTabBtns = document.querySelectorAll(".pause-tab-btn");
const dioramaMapFrame = document.getElementById("dioramaMapFrame");
const fastTravelList = document.getElementById("fastTravelList");
const missionsSummary = document.getElementById("missionsSummary");
const missionsList = document.getElementById("missionsList");
const contactsGrid = document.getElementById("contactsGrid");
const factionsPanel = document.getElementById("factionsPanel");
const packSummary = document.getElementById("packSummary");
const packList = document.getElementById("packList");
const invertYBtn = document.getElementById("invertYBtn");
const headBobBtn = document.getElementById("headBobBtn");
const audioBtn = document.getElementById("audioBtn");
const musicBtn = document.getElementById("musicBtn");
const musicVolSlider = document.getElementById("musicVolSlider");
const musicVolVal = document.getElementById("musicVolVal");
const sensSlider = document.getElementById("sensSlider");
const sensVal = document.getElementById("sensVal");
const fovSlider = document.getElementById("fovSlider");
const fovVal = document.getElementById("fovVal");
const keybindList = document.getElementById("keybindList");
const resetKeysBtn = document.getElementById("resetKeysBtn");

function toast(msg) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

// ---------------------------------------------------------------------------
// World Terrain Math (Smooth High-Res 700x700m 5-Biome Shattered Ring)
// ---------------------------------------------------------------------------
const WORLD_SIZE = 700;
const HALF = WORLD_SIZE / 2;
const GRID = 240;
const DIORAMA_SCALE = 320 / WORLD_SIZE;
const HEIGHT_SCALE = 1.45;
const toWorld = (dx, dz) => [dx / DIORAMA_SCALE, dz / DIORAMA_SCALE];

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}
function mix3(a, b, t) {
  const s = 1 - t;
  return [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t];
}
function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function smoothNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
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
  [54, 58], [28, 76],
];
const RING_LOOP = buildSmoothSpline(RING_LOOP_CTRL, true, 8);
// Smooth curved Desert Caravan Trails linking Sunreach, Red-Dune Outpost, Sun-Spire Ruins, Mirage Oasis & Scorpion Ridge!
const DESERT_NORTH_TRAIL = buildSmoothSpline([[-108, -22], [-116, -46], [-112, -68], [-102, -86], [-78, -94], [-46, -90], [-14, -76]], false, 8);
const DESERT_SOUTH_TRAIL = buildSmoothSpline([[-106, 4], [-116, 26], [-122, 46], [-110, 64], [-98, 74], [-72, 74], [-42, 66]], false, 8);
const DESERT_RUINS_SPUR = buildSmoothSpline([[-116, -46], [-126, -50], [-132, -54]], false, 6);

function ringRoadDistD(dx, dz) {
  const dRing = distToPolyline(dx, dz, RING_LOOP, true);
  const dSouthSpoke = dz > 24 && dz < 114 ? Math.abs(dx - Math.sin(dz * 0.04) * 5) : 999;
  const dNorthSpoke = dz < -24 && dz > -126 ? Math.abs(dx - Math.sin(dz * 0.045) * 4) : 999;
  const dWestSpoke = dx < -76 && dx > -128 ? Math.abs(dz - (-18 + Math.sin(dx * 0.05) * 4)) : 999;
  const dCanopySpoke = dx > 54 && dx < 120 && dz > 56 && dz < 112 ? Math.abs((dx - 54) - (dz - 56)) * 0.707 : 999;
  let d = Math.min(dRing, dSouthSpoke, dNorthSpoke, dWestSpoke, dCanopySpoke);
  if (dx < -8) {
    d = Math.min(
      d,
      distToPolyline(dx, dz, DESERT_NORTH_TRAIL, false) + 0.35,
      distToPolyline(dx, dz, DESERT_SOUTH_TRAIL, false) + 0.35,
      distToPolyline(dx, dz, DESERT_RUINS_SPUR, false) + 0.50
    );
  }
  return d;
}

function getBiomeWeightsD(dx, dz) {
  const dCrater = Math.hypot(dx, dz);
  const wFrostLat = Math.max(0, Math.min(1, (-42 - dz) / 42));
  const wFrostLon = Math.max(0, 1 - Math.abs(dx) / 68);
  const wFrost = wFrostLat * wFrostLon;
  const wSun = Math.max(0, Math.min(1, (-42 - dx) / 44)) * (1 - wFrost * 0.85);
  const wMire = Math.max(0, Math.min(1, (dx - 42) / 40)) * Math.max(0, Math.min(1, (36 - dz) / 42)) * (1 - wFrost * 0.85);
  const wCanopy = Math.max(0, Math.min(1, (dx - 34) / 42)) * Math.max(0, Math.min(1, (dz - 20) / 40));
  const wOak = Math.max(0, 1 - Math.max(wFrost, wSun, wMire, wCanopy));
  return { dCrater, wFrost, wSun, wMire, wCanopy, wOak };
}

function getHeight(wx, wz) {
  const x = wx * DIORAMA_SCALE, z = wz * DIORAMA_SCALE;
  const { dCrater, wFrost, wSun, wMire, wCanopy } = getBiomeWeightsD(x, z);
  let h = 2.8 + fbm(x * 0.018, z * 0.018, 4) * 5.2 + fbm(x * 0.055, z * 0.055, 2) * 1.1;

  const dOakVillage = Math.hypot(x, z - 80);
  if (dOakVillage < 24) { const t = 1 - dOakVillage / 24; h = h * (1 - t * 0.8) + 3.2 * (t * 0.8); }
  const dOakRim = Math.hypot(x, z - 114);
  if (dOakRim < 18) { const t = 1 - dOakRim / 18; h = h * (1 - t * 0.8) + 3.6 * (t * 0.8); }
  const dOakPond = Math.hypot(x + 38, z - 92);
  if (dOakPond < 13) { const t = 1 - dOakPond / 13; h = h * (1 - t * 0.85) + 0.2 * (t * 0.85); }

  if (wFrost > 0) {
    const ridge = 1 - Math.abs(fbm(x * 0.025 + 2.1, z * 0.025 - 1.4, 4));
    const passCarve = Math.exp(-Math.pow(x / 18, 2));
    h += wFrost * (11 + ridge * 32) * (1 - passCarve * 0.65);
  }
  const dFrostLake = Math.hypot(x + 32, z + 106);
  if (dFrostLake < 13) { const t = 1 - dFrostLake / 13; h = h * (1 - t * 0.9) + 9.2 * (t * 0.9); }
  // Flat alpine summit plateau for Frostspire Citadel & South Gatehouse approach (flush foundation, zero floating walls!)
  const dFrostCastle = Math.hypot(x / 1.15, (z + 127) / 1.15);
  if (dFrostCastle < 25) {
    const t = smoothstep(25, 13.5, dFrostCastle);
    h = h * (1 - t) + 20.0 * t;
  }

  if (wSun > 0) {
    const mesaRaw = smoothNoise(x * 0.036 + 7, z * 0.036 + 3);
    const mStep = mesaRaw * 4;
    const mBase = Math.floor(mStep);
    const smoothTerrace = (mBase + smoothstep(0.28, 0.72, mStep - mBase)) / 4;
    h += wSun * (4.0 + smoothTerrace * 16.5);
  }
  const dCistern = Math.hypot(x + 122, z - 4);
  if (dCistern < 17) { const t = smoothstep(17, 0, dCistern); h = h * (1 - t * 0.9) + (-0.2) * (t * 0.9); }
  // Flat desert plateaus & basins for Red-Dune Outpost, Scorpion Ridge, Sun-Spire Ruins & Mirage Oases!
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

  if (wMire > 0) {
    const islet = smoothNoise(x * 0.08 + 3, z * 0.08 - 2);
    // Clean 1.1m swamp water depth below wy=-0.30 so water NEVER Z-fights with the mud floor at high altitude!
    const basin = -1.15 + (islet > 0.65 ? (islet - 0.65) * 7.2 : 0);
    h = h * (1 - wMire * 0.92) + basin * (wMire * 0.92);
  }
  // Carve a clean submerged channel under the entire Mirehollow Swamp Pier so NO mud/grass islets poke through the planks!
  if (x > 54 && x < 138 && z > -46 && z < 2) {
    const dockU = smoothstep(57.5, 61.5, x) * smoothstep(134, 127, x) * smoothstep(-43, -36, z) * smoothstep(-5, -10.5, z);
    if (dockU > 0) h = h * (1 - dockU) + (-1.15) * dockU;
    // Smooth, flat, dry shoreline aprons right where the West Road Ramp & South Trail Ramp meet dry land!
    const dWestApron = Math.hypot((x - 54.5) * 0.95, (z + 21.0) * 1.15);
    if (dWestApron < 9.5) {
      const tw = smoothstep(9.5, 3.8, dWestApron);
      h = h * (1 - tw) + 0.24 * tw;
    }
    const dSouthApron = Math.hypot((x - 78.5) * 1.1, (z + 3.2) * 0.95);
    if (dSouthApron < 9.5) {
      const ts = smoothstep(9.5, 3.8, dSouthApron);
      h = h * (1 - ts) + 0.24 * ts;
    }
  }
  if (wCanopy > 0) h += wCanopy * (7.5 + fbm(x * 0.03 + 5, z * 0.03 + 5, 3) * 6.5);

  if (dCrater < 38) {
    const rim = Math.exp(-Math.pow((dCrater - 27) / 5.5, 2)) * 10.5;
    const pit = Math.max(0, 1 - dCrater / 21) * -11.5;
    h += rim + pit;
    if (dCrater < 14) { const flatT = 1 - dCrater / 14; h = h * (1 - flatT * 0.85) + (-7.5) * (flatT * 0.85); }
  }
  return h * HEIGHT_SCALE;
}

// ---------------------------------------------------------------------------
// Walkable Mirehollow Swamp Pier & Boardwalk System (Single Source of Truth)
// Shared by 3D plank geometry, shore ramps, NPC/structure snapping & player feet!
// ---------------------------------------------------------------------------
const MIRE_DOCK_Y = 1.15; // Cleanly 1.58m above swamp water (-0.435) with zero terrain poking through!
const mireRect = (dx0, dx1, dz0, dz1, plankAxis = "z") => {
  const [x0, z0] = toWorld(dx0, dz0);
  const [x1, z1] = toWorld(dx1, dz1);
  return { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), plankAxis };
};
const MIRE_DOCK_DECKS = [
  // 4 Exact Non-Overlapping Zones (ZERO overlapping planks, ZERO Z-fighting, exact 90° outer corners!)
  // 1. West Causeway Spine (connects seamlessly to West Road Ramp at dx=60 & West Pier at dx=69)
  mireRect(60, 69, -23.5, -18.5, "z"),
  // 2. West Stilt-Hut Pier (supports Healer Tamsin, Woodsman Garrick, South Marsh Ramp & western huts)
  mireRect(69, 94, -23.5, -9.5, "z"),
  // 3. Central Mirehollow Town Pier Plaza (supports Shrine, Archery Shop, Campfire, Ferryman Reed, Vespera & huts)
  mireRect(94, 120, -31.5, -15.5, "z"),
  // 4. East Boatman Pier (connects seamlessly to eastern stilt hut)
  mireRect(120, 128, -37.5, -22.5, "z"),
];
const MIRE_DOCK_RAMPS = (() => {
  const mkRamp = (dx0, dx1, dz0, dz1, axis, lowEnd) => {
    const r = mireRect(dx0, dx1, dz0, dz1, axis === "x" ? "z" : "x");
    const shoreH = 0.34; // Matches the leveled dry shoreline apron (0.24 * 1.45 = 0.348m) flush!
    return {
      ...r,
      axis,
      h0: lowEnd === 0 ? shoreH : MIRE_DOCK_Y,
      h1: lowEnd === 0 ? MIRE_DOCK_Y : shoreH,
    };
  };
  return [
    // West main road timber ramp — EXACT same width as West Causeway (-23.5..-18.5) so rails connect straight!
    mkRamp(55.0, 60.0, -23.5, -18.5, "x", 0),
    // South marsh trail ramp — plugs cleanly into Zone 2's South edge (dz=-9.5)
    mkRamp(76.0, 81.0, -9.5, -4.0, "z", 1),
  ];
})();

function isPointOnMireDock(wx, wz, pad = 0.0) {
  if (wx < 110 || wx > 286 || wz < -86 || wz > 2) return false;
  for (const d of MIRE_DOCK_DECKS) {
    if (wx >= d.x0 - pad && wx <= d.x1 + pad && wz >= d.z0 - pad && wz <= d.z1 + pad) return true;
  }
  for (const r of MIRE_DOCK_RAMPS) {
    if (wx >= r.x0 - pad && wx <= r.x1 + pad && wz >= r.z0 - pad && wz <= r.z1 + pad) return true;
  }
  return false;
}

function getMireDockHeight(wx, wz) {
  if (wx < 110 || wx > 286 || wz < -86 || wz > 2) return -999;
  let best = -999;
  for (const d of MIRE_DOCK_DECKS) {
    if (wx >= d.x0 - 0.35 && wx <= d.x1 + 0.35 && wz >= d.z0 - 0.35 && wz <= d.z1 + 0.35) {
      if (MIRE_DOCK_Y > best) best = MIRE_DOCK_Y;
    }
  }
  for (const r of MIRE_DOCK_RAMPS) {
    if (wx >= r.x0 - 0.35 && wx <= r.x1 + 0.35 && wz >= r.z0 - 0.35 && wz <= r.z1 + 0.35) {
      const t = r.axis === "x"
        ? Math.max(0, Math.min(1, (wx - r.x0) / (r.x1 - r.x0)))
        : Math.max(0, Math.min(1, (wz - r.z0) / (r.z1 - r.z0)));
      const h = r.h0 * (1 - t) + r.h1 * t;
      if (h > best) best = h;
    }
  }
  return best;
}

function nearestPointOnMireDock(wx, wz, inset = 1.6) {
  let bestX = wx, bestZ = wz, bestD2 = Infinity;
  for (const d of MIRE_DOCK_DECKS) {
    const padX = Math.min(inset, (d.x1 - d.x0) * 0.35);
    const padZ = Math.min(inset, (d.z1 - d.z0) * 0.35);
    const cx = Math.max(d.x0 + padX, Math.min(d.x1 - padX, wx));
    const cz = Math.max(d.z0 + padZ, Math.min(d.z1 - padZ, wz));
    const d2 = (wx - cx) * (wx - cx) + (wz - cz) * (wz - cz);
    if (d2 < bestD2) {
      bestD2 = d2;
      bestX = cx;
      bestZ = cz;
    }
  }
  return [bestX, bestZ];
}

// ---------------------------------------------------------------------------
// Walkable Frostspire Mountaintop Citadel & Grand Keep Interior (Single Source of Truth)
// Replaces the hollow shell with a fortified courtyard, vaulted Great Hall, hearths & Throne Dais!
// ---------------------------------------------------------------------------
const CASTLE_CX = 0;
const CASTLE_CZ = -278.0;
const CASTLE_Y = 29.0;          // Exact summit plateau height (20.0 * 1.45 = 29.0m)
const CASTLE_COURT_Y = 29.14;   // Carved courtyard flagstones
const CASTLE_HALL_Y = 30.04;    // Raised Great Hall interior floor
const CASTLE_DAIS_Y = 30.84;    // Royal Sovereign's Throne Dais
const CASTLE_WALL_BOXES = [
  // Outer Curtain Walls (8.2m-wide open South Gatehouse archway at |wx| < 4.1)
  [-22.6, -4.1, -257.6, -255.4],
  [4.1, 22.6, -257.6, -255.4],
  [-22.6, 22.6, -300.6, -298.4],
  [-22.6, -20.4, -300.6, -255.4],
  [20.4, 22.6, -300.6, -255.4],
  // Great Hall Keep Enclosure Walls (7.8m-wide open Grand Entry Archway at |wx| < 3.9)
  [-15.6, -3.9, -276.4, -274.8],
  [3.9, 15.6, -276.4, -274.8],
  [-15.6, -14.2, -297.8, -274.8],
  [14.2, 15.6, -297.8, -274.8],
  [-15.6, 15.6, -297.8, -296.4],
  // 6 Interior Fluted Nave Columns & Sovereign Throne Back
  [-8.9, -7.5, -280.2, -278.8], [7.5, 8.9, -280.2, -278.8],
  [-8.9, -7.5, -285.7, -284.3], [7.5, 8.9, -285.7, -284.3],
  [-8.9, -7.5, -291.2, -289.8], [7.5, 8.9, -291.2, -289.8],
  [-1.7, 1.7, -295.4, -293.55],
];
const CASTLE_HEARTHS = [
  { wx: -13.6, wy: CASTLE_HALL_Y, wz: -284.5, isHealFire: true, village: "Frostspire Great Hall" },
  { wx: 13.6, wy: CASTLE_HALL_Y, wz: -284.5, isHealFire: true, village: "Frostspire Great Hall" },
];
const CASTLE_HONOR_GUARDS = [
  { id: "castle_guard_l", model: "manaos_soldier", wx: -4.2, wy: CASTLE_DAIS_Y, wz: -292.6, yaw: 0.25 },
  { id: "castle_guard_r", model: "soldier", wx: 4.2, wy: CASTLE_DAIS_Y, wz: -292.6, yaw: -0.25 },
  { id: "castle_gate_l", model: "manaos_soldier", wx: -5.4, wy: CASTLE_COURT_Y, wz: -259.6, yaw: 0.35 },
  { id: "castle_gate_r", model: "soldier", wx: 5.4, wy: CASTLE_COURT_Y, wz: -259.6, yaw: -0.35 },
];

function isPointInFrostCastle(wx, wz, pad = 0.0) {
  return wx >= -22.6 - pad && wx <= 22.6 + pad && wz >= -300.6 - pad && wz <= -255.4 + pad;
}

function getCastleFloorHeight(wx, wz) {
  if (wx < -22.4 || wx > 22.4 || wz < -300.4 || wz > -255.2) return -999;
  // Elevated Royal Sovereign's Throne Dais + front ceremonial steps
  if (wx >= -6.4 && wx <= 6.4 && wz >= -296.4 && wz <= -289.2) {
    if (wz <= -291.0) return CASTLE_DAIS_Y;
    const t = Math.max(0, Math.min(1, (-289.2 - wz) / 1.8));
    return CASTLE_HALL_Y + (CASTLE_DAIS_Y - CASTLE_HALL_Y) * t;
  }
  // Grand Great Hall Keep interior floor
  if (wx >= -15.2 && wx <= 15.2 && wz >= -297.4 && wz <= -275.4) {
    return CASTLE_HALL_Y;
  }
  // Broad Ceremonial Stone Staircase rising from Courtyard to Great Hall
  if (wx >= -5.4 && wx <= 5.4 && wz >= -275.6 && wz <= -271.8) {
    const t = Math.max(0, Math.min(1, (-271.8 - wz) / 3.8));
    return CASTLE_COURT_Y + (CASTLE_HALL_Y - CASTLE_COURT_Y) * t;
  }
  // Outer Cobblestone Courtyard + South Gatehouse threshold
  if (wx >= -21.8 && wx <= 21.8 && wz >= -299.6 && wz <= -255.4) {
    return CASTLE_COURT_Y;
  }
  return -999;
}

function applyCastleWallCollision(ent, radius = 0.85) {
  if (ent.x < -25 || ent.x > 25 || ent.z < -303 || ent.z > -253) return;
  for (const [x0, x1, z0, z1] of CASTLE_WALL_BOXES) {
    const cx = Math.max(x0, Math.min(x1, ent.x));
    const cz = Math.max(z0, Math.min(z1, ent.z));
    const dx = ent.x - cx, dz = ent.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        ent.x = cx + (dx / d) * radius;
        ent.z = cz + (dz / d) * radius;
      } else {
        const penL = Math.abs(ent.x - x0), penR = Math.abs(x1 - ent.x);
        const penN = Math.abs(ent.z - z0), penS = Math.abs(z1 - ent.z);
        const m = Math.min(penL, penR, penN, penS);
        if (m === penL) ent.x = x0 - radius;
        else if (m === penR) ent.x = x1 + radius;
        else if (m === penN) ent.z = z0 - radius;
        else ent.z = z1 + radius;
      }
    }
  }
}

function getSurfaceHeight(wx, wz) {
  return Math.max(getHeight(wx, wz), getMireDockHeight(wx, wz), getCastleFloorHeight(wx, wz));
}

function getTerrainColor(wx, wz, hWorld, slope) {
  const x = wx * DIORAMA_SCALE, z = wz * DIORAMA_SCALE, h = hWorld / HEIGHT_SCALE;
  const { dCrater, wFrost, wSun, wMire, wCanopy, wOak } = getBiomeWeightsD(x, z);
  const dRoad = ringRoadDistD(x, z);
  const n = smoothNoise(x * 0.08, z * 0.08);

  // Smoothly blend all 5 biome ground palettes (no harsh blocky biome borders!)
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
  // High alpine snow cap blend in north
  if (z < -22) {
    const hiSnow = smoothstep(20, 25, h) * smoothstep(-22, -36, z) * smoothstep(0.52, 0.34, slope);
    if (hiSnow > 0) col = mix3(col, [0.89, 0.93, 0.98], hiSnow);
  }
  // Lush oasis grass halo around desert oasis pools!
  const dOasis = Math.min(Math.hypot(x + 122, z - 4), Math.hypot(x + 128, z - 46) * 1.15, Math.hypot(x + 114, z + 94) * 1.35);
  if (dOasis < 23) {
    const oasisT = smoothstep(23, 14, dOasis) * (1 - smoothstep(14, 9, dOasis) * 0.35);
    col = mix3(col, [0.30, 0.52, 0.24], oasisT * 0.72);
  }
  // Smooth feathered curved pathways (zero staircase jaggedness!)
  const roadT = smoothstep(3.8, 1.85, dRoad) * smoothstep(0.54, 0.22, wMire) * smoothstep(0.52, 0.32, slope);
  if (roadT > 0.001) {
    const roadTone = wSun > 0.35 ? [0.67, 0.49, 0.29] : [0.59, 0.46, 0.28];
    col = mix3(col, roadTone, roadT);
  }
  // Silky smooth circular Great Conduit Crater transition (zero sawtooth teeth!)
  const craterT = smoothstep(19.8, 15.4, dCrater);
  if (craterT > 0.001) {
    const g = smoothstep(15.0, 2.0, dCrater);
    const craterCol = [0.14 + g * 0.07, 0.17 + g * 0.15, 0.23 + g * 0.21];
    col = mix3(col, craterCol, craterT);
  }
  return col;
}

// ---------------------------------------------------------------------------
// WebGL1 Shaders & Matrix Helpers
// ---------------------------------------------------------------------------
const VS_SRC = `
  attribute vec3 aPos; attribute vec3 aNorm; attribute vec3 aColor; attribute float aEmissive;
  uniform mat4 uProj; uniform mat4 uView; uniform mat4 uModel;
  uniform float uWindTime; uniform float uSwayAmp;
  varying vec3 vWorldPos; varying vec3 vNorm; varying vec3 vColor; varying float vEmissive;
  void main() {
    vec3 p = aPos;
    if (uSwayAmp > 0.0) {
      float s = sin(uWindTime * 2.1 + p.x * 0.35 + p.z * 0.28) * uSwayAmp;
      p.x += s; p.z += s * 0.55;
    }
    vec4 wp = uModel * vec4(p, 1.0);
    vWorldPos = wp.xyz;
    vNorm = normalize((uModel * vec4(aNorm, 0.0)).xyz);
    vColor = aColor; vEmissive = aEmissive;
    gl_Position = uProj * uView * wp;
  }
`;
const FS_SRC = `
  precision mediump float;
  varying vec3 vWorldPos; varying vec3 vNorm; varying vec3 vColor; varying float vEmissive;
  uniform vec3 uCamPos; uniform vec3 uSunDir; uniform vec3 uSunColor;
  uniform vec3 uAmbientSky; uniform vec3 uAmbientGround;
  uniform vec3 uFogColor; uniform float uFogDensity;
  uniform vec3 uLanternPos; uniform float uLanternStrength;
  uniform vec3 uFirePos; uniform float uFireStrength; uniform float uAlpha;
  uniform float uFoliageCutout;
  uniform float uConduitY; uniform float uConduitStrength;
  void main() {
    if (uFoliageCutout > 0.5) {
      vec2 cell = fract(vec2((vWorldPos.x + vWorldPos.z) * 2.4, vWorldPos.y * 2.8)) - 0.5;
      float petal = length(vec2(cell.x * 1.15, cell.y)) + 0.08 * sin(vWorldPos.x * 9.0 + vWorldPos.z * 9.0);
      if (petal > 0.41) discard;
    }
    vec3 N = normalize(vNorm);
    float ndl = max(dot(N, normalize(uSunDir)), 0.0);
    vec3 light = mix(uAmbientGround, uAmbientSky, N.y * 0.5 + 0.5) + uSunColor * ndl;
    vec3 lVec = uLanternPos - vWorldPos; float lDist = length(lVec);
    light += vec3(1.0, 0.72, 0.34) * max(dot(N, normalize(lVec)), 0.2) * (uLanternStrength / (1.0 + 0.03 * lDist + 0.008 * lDist * lDist));
    vec3 fVec = uFirePos - vWorldPos; float fDist = length(fVec);
    light += vec3(1.0, 0.45, 0.12) * max(dot(N, normalize(fVec)), 0.2) * (uFireStrength / (1.0 + 0.04 * fDist + 0.01 * fDist * fDist));
    vec3 cVec = vec3(0.0, uConduitY, 0.0) - vWorldPos; float cDist = length(cVec);
    light += vec3(0.24, 0.84, 1.0) * (uConduitStrength / (1.0 + 0.015 * cDist + 0.0022 * cDist * cDist));
    vec3 lit = vColor * light + vColor * vEmissive;
    float fog = 1.0 - exp(-pow(length(uCamPos - vWorldPos) * uFogDensity, 2.0));
    gl_FragColor = vec4(mix(lit, uFogColor, clamp(fog, 0.0, 1.0)), uAlpha);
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
gl.useProgram(prog);

const loc = {
  aPos: gl.getAttribLocation(prog, "aPos"),
  aNorm: gl.getAttribLocation(prog, "aNorm"),
  aColor: gl.getAttribLocation(prog, "aColor"),
  aEmissive: gl.getAttribLocation(prog, "aEmissive"),
  uProj: gl.getUniformLocation(prog, "uProj"),
  uView: gl.getUniformLocation(prog, "uView"),
  uModel: gl.getUniformLocation(prog, "uModel"),
  uCamPos: gl.getUniformLocation(prog, "uCamPos"),
  uSunDir: gl.getUniformLocation(prog, "uSunDir"),
  uSunColor: gl.getUniformLocation(prog, "uSunColor"),
  uAmbientSky: gl.getUniformLocation(prog, "uAmbientSky"),
  uAmbientGround: gl.getUniformLocation(prog, "uAmbientGround"),
  uFogColor: gl.getUniformLocation(prog, "uFogColor"),
  uFogDensity: gl.getUniformLocation(prog, "uFogDensity"),
  uLanternPos: gl.getUniformLocation(prog, "uLanternPos"),
  uLanternStrength: gl.getUniformLocation(prog, "uLanternStrength"),
  uFirePos: gl.getUniformLocation(prog, "uFirePos"),
  uFireStrength: gl.getUniformLocation(prog, "uFireStrength"),
  uAlpha: gl.getUniformLocation(prog, "uAlpha"),
  uWindTime: gl.getUniformLocation(prog, "uWindTime"),
  uSwayAmp: gl.getUniformLocation(prog, "uSwayAmp"),
  uFoliageCutout: gl.getUniformLocation(prog, "uFoliageCutout"),
  uConduitY: gl.getUniformLocation(prog, "uConduitY"),
  uConduitStrength: gl.getUniformLocation(prog, "uConduitStrength"),
};

const MAT4_ID = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
function mat4Character(x, y, z, yaw, sx, sy, sz, tiltZ = 0) {
  const cy = Math.cos(yaw), syw = Math.sin(yaw);
  const ct = Math.cos(tiltZ), st = Math.sin(tiltZ);
  return new Float32Array([
    cy * ct * sx, st * sx, -syw * ct * sx, 0,
    -cy * st * sy, ct * sy, syw * st * sy, 0,
    syw * sz, 0, cy * sz, 0,
    x, y, z, 1,
  ]);
}

// ---------------------------------------------------------------------------
// 3D GLB Character & Structure Assets (Same Art Library as MYMA 3D)
// ---------------------------------------------------------------------------
const MODEL_FILES = {
  wizard: "./assets/models/wizard.glb",
  wizardus_maximus: "./assets/models/wizardus_maximus.glb",
  farmer: "./assets/models/farmer.glb",
  adventurer: "./assets/models/adventurer.glb",
  viking: "./assets/models/viking.glb",
  vapor_knight: "./assets/models/vapor_knight.glb",
  soldier: "./assets/models/soldier.glb",
  manaos_soldier: "./assets/models/manaos_soldier.glb",
  witch: "./assets/models/witch.glb",
  pm_wizard: "./assets/models/pm_wizard.glb",
  tariq_templar: "./assets/models/tariq_templar.glb",
  man_long_sleeves: "./assets/models/man_long_sleeves.glb",
  mask_woman: "./assets/models/mask_woman.glb",
  swat: "./assets/models/swat.glb",
  evil_wizard: "./assets/models/evil_wizard.glb",
  hooded_stranger: "./assets/models/hooded_stranger.glb",
  scifi_char: "./assets/models/scifi_char.glb",
  pyresorcerer: "./assets/models/pyresorcerer.glb",
  hooded_adventurer: "./assets/models/hooded_adventurer.glb",
  cloaked_assassin: "./assets/models/cloaked_assassin.glb",
  tribal_man: "./assets/models/tribal_man.glb",
  rigged_robot: "./assets/models/rigged_robot.glb",
  eye_cleric: "./assets/models/eye_cleric.glb",
  eye_fighter: "./assets/models/eye_fighter.glb",
  eye_summoner: "./assets/models/eye_summoner.glb",
};
const MODEL_HEIGHT_MULT = {
  tariq_templar: 1.24, witch: 1.12, wizardus_maximus: 1.12, wizard: 1.10,
  eye_cleric: 1.12, eye_summoner: 1.12, hooded_stranger: 1.06,
};
const VILLAGER_MODELS = [
  "man_long_sleeves", "soldier", "manaos_soldier", "adventurer", "farmer",
  "wizard", "wizardus_maximus", "swat", "eye_fighter", "hooded_adventurer",
  "viking", "tribal_man",
];
const GLB_CACHE = {};

const STRUCT_FILES = {
  house_medieval: ["./assets/structures/house_medieval.glb", 7.8],
  tavern:         ["./assets/structures/tavern.glb",         9.6],
  windmill:       ["./assets/structures/windmill.glb",      13.5],
  fort_castle:    ["./assets/structures/fort_castle.glb",   16.0],
  watchtower:     ["./assets/structures/watchtower.glb",    13.5],
  desert_house:   ["./assets/structures/desert_house.glb",   6.8],
  tent_bazaar:    ["./assets/structures/tent_bazaar.glb",    4.6],
  swamp_hut:      ["./assets/structures/swamp_hut.glb",      6.4],
  treehouse:      ["./assets/structures/treehouse.glb",     14.5],
  market_stall:   ["./assets/structures/market_stall.glb",   3.9],
  wagon_cart:     ["./assets/structures/wagon_cart.glb",     3.3],
  well:           ["./assets/structures/well.glb",           3.4],
  crates:         ["./assets/structures/crates.glb",         1.6],
  chest:          ["./assets/structures/chest.glb",          1.4],
  shrine:         ["./assets/structures/shrine.glb",         6.4],
  campfire:       ["./assets/structures/campfire.glb",       1.5],
  anvil_forge:    ["./assets/structures/anvil_forge.glb",    1.7],
};
const STRUCT_CACHE = {};

(async function runGlbQueue() {
  // Prioritize ALL named NPC models + core structures, and load concurrently in batches of 6 (with retry)
  // so no NPC ever falls back to a placeholder box!
  const namedCharModels = [...new Set(NPCS.map((n) => n.model).filter((m) => MODEL_FILES[m]))];
  const remainingChars = Object.keys(MODEL_FILES).filter((k) => !namedCharModels.includes(k));
  const priorityStructs = ["tavern", "windmill", "house_medieval", "market_stall", "well", "campfire", "wagon_cart"];
  const remainingStructs = Object.keys(STRUCT_FILES).filter((k) => !priorityStructs.includes(k));

  const loadChar = async (k) => {
    const url = MODEL_FILES[k];
    const h = 2.85 * (MODEL_HEIGHT_MULT[k] || 1.0);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        GLB_CACHE[k] = await loadGlbMesh(gl, url, h);
        return;
      } catch (e) {
        if (attempt === 1) console.warn(`GLB char load failed (${k}):`, e);
      }
    }
  };
  const loadStruct = async (k) => {
    const [url, th] = STRUCT_FILES[k];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        STRUCT_CACHE[k] = await loadGlbMesh(gl, url, th, "idle", true);
        return;
      } catch (e) {
        if (attempt === 1) console.warn(`GLB struct load failed (${k}):`, e);
      }
    }
  };

  const jobs = [
    ...namedCharModels.map((k) => () => loadChar(k)),
    ...priorityStructs.map((k) => () => loadStruct(k)),
    ...remainingChars.map((k) => () => loadChar(k)),
    ...remainingStructs.map((k) => () => loadStruct(k)),
  ];
  const BATCH = 6;
  for (let i = 0; i < jobs.length; i += BATCH) {
    await Promise.allSettled(jobs.slice(i, i + BATCH).map((fn) => fn()));
  }
})();

const WORLD_STRUCTURES = (() => {
  const specs = [
    // Oakhaven (Plains) + Archery Shop Stall
    { key: "wagon_cart",     dx: -6,   dz: 110, yaw: 0.4,  scale: 1.05, colR: 2.2 },
    { key: "tavern",         dx: 0,    dz: 78,  yaw: 0.0,  scale: 1.0,  colR: 5.2 },
    { key: "windmill",       dx: -16,  dz: 72,  yaw: 0.6,  scale: 1.0,  colR: 3.8 },
    { key: "well",           dx: 6,    dz: 84,  yaw: 0.2,  scale: 1.0,  colR: 1.6 },
    { key: "house_medieval", dx: 18,   dz: 84,  yaw: -0.9, scale: 0.95, colR: 4.2 },
    { key: "house_medieval", dx: 22,   dz: 68,  yaw: -1.4, scale: 1.0,  colR: 4.2 },
    { key: "house_medieval", dx: -14,  dz: 88,  yaw: 1.1,  scale: 0.92, colR: 4.2 },
    { key: "house_medieval", dx: -24,  dz: 76,  yaw: 1.5,  scale: 1.0,  colR: 4.2 },
    { key: "house_medieval", dx: 8,    dz: 64,  yaw: 2.9,  scale: 0.90, colR: 4.0 },
    { key: "market_stall",   dx: -8,   dz: 79,  yaw: 0.8,  scale: 1.0,  colR: 2.0 },
    { key: "market_stall",   dx: 4,    dz: 90,  yaw: 3.1,  scale: 1.0,  colR: 2.0 },
    { key: "wagon_cart",     dx: 15,   dz: 72,  yaw: 1.2,  scale: 1.0,  colR: 2.2 },
    { key: "crates",         dx: 17,   dz: 75,  yaw: 0.3,  scale: 1.0,  colR: 0 },
    { key: "campfire",       dx: 2,    dz: 87,  yaw: 0.0,  scale: 1.0,  colR: 0, isHealFire: true, village: "Oakhaven" },

    // Frostspire (Mountains — Citadel & Grand Keep Interior built custom at (0, -278)!)
    { key: "watchtower",     dx: -18,  dz: -116, yaw: 0.4, scale: 1.0,  colR: 3.2 },
    { key: "watchtower",     dx: 18,   dz: -114, yaw: -0.4,scale: 1.0,  colR: 3.2 },
    { key: "watchtower",     dx: 0,    dz: -78,  yaw: 0.0, scale: 1.0,  colR: 3.2 },
    { key: "house_medieval", dx: -14,  dz: -102, yaw: 0.9, scale: 0.92, colR: 4.0 },
    { key: "house_medieval", dx: 14,   dz: -104, yaw: -0.8,scale: 0.92, colR: 4.0 },
    { key: "house_medieval", dx: -26,  dz: -108, yaw: 1.2, scale: 0.88, colR: 4.0 },
    { key: "anvil_forge",    dx: 17,   dz: -119, yaw: -0.5,scale: 1.1,  colR: 1.4 },
    { key: "crates",         dx: 18,   dz: -120, yaw: 0.7, scale: 1.0,  colR: 0 },
    { key: "campfire",       dx: 4,    dz: -112, yaw: 0.0, scale: 1.1,  colR: 0, isHealFire: true, village: "Frostspire" },

    // Sunreach (Desert Main Oasis)
    { key: "desert_house",   dx: -124, dz: -18, yaw: 0.5,  scale: 1.15, colR: 5.0 },
    { key: "desert_house",   dx: -118, dz: -4,  yaw: 1.2,  scale: 0.95, colR: 4.2 },
    { key: "desert_house",   dx: -106, dz: -26, yaw: -0.4, scale: 0.90, colR: 4.0 },
    { key: "desert_house",   dx: -126, dz: 6,   yaw: 1.7,  scale: 0.95, colR: 4.2 },
    { key: "desert_house",   dx: -96,  dz: -24, yaw: -0.9, scale: 0.88, colR: 4.0 },
    { key: "tent_bazaar",    dx: -98,  dz: -12, yaw: 0.3,  scale: 1.05, colR: 2.4 },
    { key: "tent_bazaar",    dx: -104, dz: -8,  yaw: 1.4,  scale: 1.0,  colR: 2.4 },
    { key: "tent_bazaar",    dx: -94,  dz: -4,  yaw: -0.8, scale: 1.0,  colR: 2.4 },
    { key: "tent_bazaar",    dx: -112, dz: -14, yaw: 2.1,  scale: 1.0,  colR: 2.4 },
    { key: "market_stall",   dx: -108, dz: -2,  yaw: -1.1, scale: 1.0,  colR: 2.0 },
    { key: "well",           dx: -110, dz: 4,   yaw: 0.0,  scale: 1.05, colR: 1.6 },
    { key: "wagon_cart",     dx: -92,  dz: -14, yaw: 0.5,  scale: 1.0,  colR: 2.2 },
    { key: "campfire",       dx: -106, dz: -12, yaw: 0.0,  scale: 1.0,  colR: 0, isHealFire: true, village: "Sunreach" },

    // Red-Dune Outpost (NW Desert Frontier Settlement)
    { key: "desert_house",   dx: -106, dz: -90, yaw: 0.4,  scale: 1.10, colR: 4.6 },
    { key: "desert_house",   dx: -96,  dz: -92, yaw: -0.7, scale: 0.96, colR: 4.2 },
    { key: "desert_house",   dx: -108, dz: -80, yaw: 1.3,  scale: 0.92, colR: 4.0 },
    { key: "watchtower",     dx: -93,  dz: -82, yaw: -0.4, scale: 1.0,  colR: 3.2 },
    { key: "tent_bazaar",    dx: -101, dz: -78, yaw: 0.2,  scale: 1.0,  colR: 2.4 },
    { key: "tent_bazaar",    dx: -96,  dz: -86, yaw: 1.9,  scale: 1.0,  colR: 2.4 },
    { key: "well",           dx: -103, dz: -84, yaw: 0.0,  scale: 1.0,  colR: 1.6 },
    { key: "wagon_cart",     dx: -90,  dz: -88, yaw: 0.9,  scale: 1.0,  colR: 2.2 },
    { key: "crates",         dx: -98,  dz: -81, yaw: 0.5,  scale: 1.0,  colR: 0 },
    { key: "campfire",       dx: -102, dz: -86, yaw: 0.0,  scale: 1.05, colR: 0, isHealFire: true, village: "Red-Dune Outpost" },

    // Sunken Sun-Spire Ruins Camp (Far-West Desert Monument)
    { key: "tent_bazaar",    dx: -120, dz: -46, yaw: 0.8,  scale: 1.0,  colR: 2.4 },
    { key: "crates",         dx: -122, dz: -43, yaw: 0.2,  scale: 1.0,  colR: 0 },
    { key: "chest",          dx: -125, dz: -45, yaw: 1.1,  scale: 1.1,  colR: 0 },
    { key: "campfire",       dx: -122, dz: -48, yaw: 0.0,  scale: 1.0,  colR: 0, isHealFire: true, village: "Sun-Spire Camp" },

    // Whispering Arch & Mirage Oasis (SW Desert Oasis Landmark)
    { key: "shrine",         dx: -134, dz: 40,  yaw: 0.6,  scale: 0.95, colR: 2.8 },
    { key: "wagon_cart",     dx: -119, dz: 50,  yaw: -0.7, scale: 1.0,  colR: 2.2 },
    { key: "chest",          dx: -131, dz: 52,  yaw: 0.4,  scale: 1.1,  colR: 0 },

    // Scorpion Ridge Trading Post (SW Desert Settlement)
    { key: "desert_house",   dx: -102, dz: 78,  yaw: 0.6,  scale: 1.12, colR: 4.6 },
    { key: "desert_house",   dx: -106, dz: 68,  yaw: 1.4,  scale: 0.95, colR: 4.2 },
    { key: "desert_house",   dx: -92,  dz: 68,  yaw: -0.9, scale: 0.92, colR: 4.0 },
    { key: "tent_bazaar",    dx: -98,  dz: 66,  yaw: 0.3,  scale: 1.05, colR: 2.4 },
    { key: "tent_bazaar",    dx: -104, dz: 74,  yaw: -1.2, scale: 1.0,  colR: 2.4 },
    { key: "market_stall",   dx: -95,  dz: 74,  yaw: 1.6,  scale: 1.0,  colR: 2.0 },
    { key: "anvil_forge",    dx: -94,  dz: 64,  yaw: 0.4,  scale: 1.05, colR: 1.4 },
    { key: "wagon_cart",     dx: -86,  dz: 72,  yaw: 0.2,  scale: 1.0,  colR: 2.2 },
    { key: "campfire",       dx: -98,  dz: 74,  yaw: 0.0,  scale: 1.05, colR: 0, isHealFire: true, village: "Scorpion Ridge" },

    // Sand-Rock Outlaw Hollow (Deep SW Rural Outlaw Camp)
    { key: "tent_bazaar",    dx: -127, dz: 98,  yaw: 0.7,  scale: 0.95, colR: 2.2 },
    { key: "campfire",       dx: -125, dz: 95,  yaw: 0.0,  scale: 1.0,  colR: 0, isHealFire: true, village: "Sand-Rock Hollow" },

    // Mirehollow (Swamp)
    { key: "swamp_hut",      dx: 116,  dz: -24, yaw: -0.6, scale: 1.15, colR: 4.2 },
    { key: "swamp_hut",      dx: 124,  dz: -34, yaw: -1.1, scale: 0.95, colR: 3.8 },
    { key: "swamp_hut",      dx: 84,   dz: -16, yaw: 0.8,  scale: 0.95, colR: 3.8 },
    { key: "swamp_hut",      dx: 98,   dz: -28, yaw: 0.2,  scale: 0.92, colR: 3.8 },
    { key: "swamp_hut",      dx: 72,   dz: -14, yaw: 1.4,  scale: 0.88, colR: 3.6 },
    { key: "crates",         dx: 110,  dz: -20, yaw: 0.5,  scale: 1.0,  colR: 0 },
    { key: "campfire",       dx: 102,  dz: -22, yaw: 0.0,  scale: 1.0,  colR: 0, isHealFire: true, village: "Mirehollow" },
    { key: "shrine",         dx: 126,  dz: -58, yaw: 0.3,  scale: 1.0,  colR: 3.2 },

    // Verdant Canopy (Forest)
    { key: "treehouse",      dx: 118,  dz: 108, yaw: -0.7, scale: 1.10, colR: 4.2 },
    { key: "treehouse",      dx: 104,  dz: 112, yaw: 0.8,  scale: 0.95, colR: 3.8 },
    { key: "treehouse",      dx: 126,  dz: 96,  yaw: -1.4, scale: 0.95, colR: 3.8 },
    { key: "treehouse",      dx: 110,  dz: 88,  yaw: 0.4,  scale: 0.90, colR: 3.6 },
    { key: "watchtower",     dx: 92,   dz: 86,  yaw: -0.5, scale: 0.95, colR: 3.0 },
    { key: "shrine",         dx: 108,  dz: 96,  yaw: 1.1,  scale: 0.95, colR: 3.0 },
    { key: "campfire",       dx: 114,  dz: 100, yaw: 0.0,  scale: 1.0,  colR: 0, isHealFire: true, village: "Verdant Canopy" },

    // Outlaw Ridge Safe Camp (for Evil Respawn!)
    { key: "tent_bazaar",    dx: 44,   dz: 32,  yaw: 0.7,  scale: 0.95, colR: 2.2 },
    { key: "campfire",       dx: 46,   dz: 35,  yaw: 0.0,  scale: 1.0,  colR: 0, isHealFire: true, village: "Outlaw Ridge Camp" },

    // Road Landmarks (aligned with distant mission sites!)
    { key: "shrine",         dx: 62,   dz: 46,  yaw: 0.5,  scale: 0.90, colR: 2.8 },
    { key: "wagon_cart",     dx: -74,  dz: 38,  yaw: 0.8,  scale: 1.0,  colR: 2.2 },
    { key: "wagon_cart",     dx: -44,  dz: 24,  yaw: -0.5, scale: 1.0,  colR: 2.2 },
  ];
  return specs.map((s) => {
    const [wx, wz] = toWorld(s.dx, s.dz);
    return { ...s, wx, wy: getSurfaceHeight(wx, wz), wz };
  });
})();

// 6 Interactive Archery Shop Hut Buildings (every village + Scorpion Ridge Desert Outpost, decorated with hanging bows & arrows!)
const ARCHERY_SHOPS = [
  { id: "shop_oakhaven",   name: "Oakhaven Archery Shop",       village: "Oakhaven",       dx: 12,   dz: 77,   yaw: -0.6 },
  { id: "shop_frostspire", name: "Frostspire Archery Shop",     village: "Frostspire",     dx: 14,   dz: -115, yaw: -0.5 },
  { id: "shop_sunreach",   name: "Sunreach Archery Shop",       village: "Sunreach",       dx: -100, dz: -16,  yaw: 0.9  },
  { id: "shop_scorpion",   name: "Scorpion Ridge Archery Shop", village: "Sunreach",       dx: -91,  dz: 78,   yaw: -0.7 },
  { id: "shop_mirehollow", name: "Mirehollow Archery Shop",     village: "Mirehollow",     dx: 108,  dz: -20,  yaw: -0.6 },
  { id: "shop_canopy",     name: "Canopy Archery Shop",         village: "Verdant Canopy", dx: 104,  dz: 103,  yaw: 0.6  },
].map((s) => {
  const [wx, wz] = toWorld(s.dx, s.dz);
  return { ...s, kind: "shop_hut", key: "market_stall", scale: 1.12, colR: 2.3, wx, wy: getSurfaceHeight(wx, wz), wz };
});

// Include shop huts in solid building collision
for (const sh of ARCHERY_SHOPS) WORLD_STRUCTURES.push(sh);

// Snap each Roadside Gambler booth cleanly onto the exact grassy outer shoulder of RING_LOOP, facing 90° straight at the path!
function snapGamblerToRoadShoulder(approxDx, approxDz, offsetD = 3.85) {
  let bestD = Infinity, bestX = approxDx, bestZ = approxDz, bestTx = 1, bestTz = 0;
  for (let i = 0; i < RING_LOOP.length; i++) {
    const [ax, az] = RING_LOOP[i];
    const [bx, bz] = RING_LOOP[(i + 1) % RING_LOOP.length];
    const vx = bx - ax, vz = bz - az;
    const len2 = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((approxDx - ax) * vx + (approxDz - az) * vz) / len2));
    const px = ax + vx * t, pz = az + vz * t;
    const d = Math.hypot(approxDx - px, approxDz - pz);
    if (d < bestD) {
      bestD = d; bestX = px; bestZ = pz;
      const l = Math.hypot(vx, vz) || 1;
      bestTx = vx / l; bestTz = vz / l;
    }
  }
  let nx = -bestTz, nz = bestTx;
  if (nx * bestX + nz * bestZ < 0) { nx = -nx; nz = -nz; }
  return {
    dx: bestX + nx * offsetD,
    dz: bestZ + nz * offsetD,
    yaw: Math.atan2(-nx, -nz), // Faces perpendicularly INWARD straight toward the road!
    roadDx: bestX,
    roadDz: bestZ,
  };
}

// 4 Roadside Hustlers / Gamblers seated right off the main Ring Road between villages (Blackjack, Crown & Anchor, High-Low!)
const ROADSIDE_GAMBLERS = [
  {
    id: "gambler_barnaby",
    name: "Slick Barnaby",
    roadLabel: "Oakhaven ↔ Sunreach Road",
    model: "man_long_sleeves",
    approxDx: -45, approxDz: 44,
    greeting: "Quick hands, quicker coin! Pull up a stool—care for Head-to-Head Blackjack, Crown & Anchor, or High-Low?",
    winLine: "Blasted card-shark! Take your silver before I go broke!",
    loseLine: "Ha! The house takes that hand, archer. Double or nothing?",
  },
  {
    id: "gambler_margo",
    name: "Lucky Margo",
    roadLabel: "Oakhaven ↔ Verdant Canopy Trail",
    model: "witch",
    approxDx: 42, approxDz: 66,
    greeting: "Gold won on the open road spends sweetest. Fancy a hand of Blackjack or a toss of the ivory dice?",
    winLine: "Well played, Sparrow! Fortune smiles on steady hands.",
    loseLine: "Better luck on the next deal, friend—coin always circles back!",
  },
  {
    id: "gambler_vance",
    name: "Dice-Eye Vance",
    roadLabel: "Sunreach ↔ Frostspire Pass",
    model: "hooded_adventurer",
    approxDx: -28, approxDz: -45,
    greeting: "Cold mountain wind, hot blackjack & tavern dice. Step out of the draft and double your purse!",
    winLine: "Ice in your veins! Here's your payout, fair and square.",
    loseLine: "Oof, cold draw! Shake off the frost and try another round?",
  },
  {
    id: "gambler_sal",
    name: "Three-Finger Sal",
    roadLabel: "Mirehollow ↔ Frostspire Road",
    model: "farmer",
    approxDx: 46, approxDz: -26,
    greeting: "Head-to-head Blackjack, fair shoe, honest hands—mostly! Step up and name your wager!",
    winLine: "Can't beat a natural draw like that! Take the pot!",
    loseLine: "House edge got you, eh? Happens to the best shots on the Ring!",
  },
].map((g) => {
  const placed = snapGamblerToRoadShoulder(g.approxDx, g.approxDz, 4.15);
  const [twx, twz] = toWorld(placed.dx, placed.dz);
  const wy = getSurfaceHeight(twx, twz);
  // Seat gambler right behind their gilded casino counter (away from road), facing straight toward the path!
  const fx = Math.sin(placed.yaw), fz = Math.cos(placed.yaw);
  const seatX = twx - fx * 1.18, seatZ = twz - fz * 1.18;
  return {
    ...g,
    dx: placed.dx, dz: placed.dz, yaw: placed.yaw,
    kind: "roadside_gambler",
    tableX: twx, tableZ: twz, tableY: wy,
    wx: seatX, wz: seatZ, wy: wy + 0.24,
    colR: 2.2,
  };
});
// Keep players from walking straight through the showman gambling cart
for (const gm of ROADSIDE_GAMBLERS) {
  WORLD_STRUCTURES.push({ kind: "gamble_table", wx: gm.tableX, wy: gm.tableY, wz: gm.tableZ, colR: 2.15 });
}

// 5 Village Sanctuary Shrines (Myma Waystone Obelisk Art — Restore 100% HP + Fill +50 Shield + Unlock Fast Travel!)
const VILLAGE_SHRINES = [
  { id: "shrine_oakhaven",   villageKey: "oakhaven",   name: "Oakhaven Sanctuary Shrine",   village: "Oakhaven",       dx: 6,    dz: 98   },
  { id: "shrine_frostspire", villageKey: "frostspire", name: "Frostspire Sanctuary Shrine", village: "Frostspire",     dx: -4,   dz: -108 },
  { id: "shrine_sunreach",   villageKey: "sunreach",   name: "Sunreach Sanctuary Shrine",   village: "Sunreach",       dx: -106, dz: -8   },
  { id: "shrine_mirehollow", villageKey: "mirehollow", name: "Mirehollow Sanctuary Shrine", village: "Mirehollow",     dx: 102,  dz: -24  },
  { id: "shrine_canopy",     villageKey: "canopy",     name: "Canopy Sanctuary Shrine",     village: "Verdant Canopy", dx: 96,   dz: 98   },
].map((sh) => {
  const [wx, wz] = toWorld(sh.dx, sh.dz);
  const wy = getSurfaceHeight(wx, wz);
  // 10 orbiting glowing cyan & white floating pyramid shards (matching Myma's iconic Waystone!)
  const orbs = [];
  const orbCols = [[0.24, 0.90, 1.0], [0.48, 0.96, 1.0], [0.96, 0.99, 1.0]];
  for (let i = 0; i < 10; i++) {
    const h1 = hash2(i + sh.dx, 911), h2 = hash2(i + sh.dz, 919), h3 = hash2(i * 7, 929);
    orbs.push({
      yBase: wy + 1.1 + h1 * 4.7,
      r: 1.9 + h2 * 2.9,
      ang0: h3 * Math.PI * 2,
      speed: (i % 2 ? 1 : -1) * (0.45 + h1 * 0.75),
      size: 0.22 + h2 * 0.24,
      phase: h3 * 6.28,
      col: orbCols[i % orbCols.length],
    });
  }
  return { ...sh, kind: "sanctuary_shrine", colR: 1.4, wx, wy, wz, orbs };
});
for (const sr of VILLAGE_SHRINES) WORLD_STRUCTURES.push(sr);

// Center Crater Ethereal Conduit Portal (0, 0) — Gateway to all 30 Ethereal Range Waves & 3 Moving Platforms!
const CONDUIT_PORTAL = {
  id: "conduit_portal",
  kind: "conduit_portal",
  name: "Great Conduit Ethereal Portal",
  wx: 0,
  wy: getHeight(0, 0),
  wz: 0,
};

// Mirehollow Swamp Cursed Monolith (126, -58) — Clicking opens Ethereal Abyss Boss Battle vs. Malvex, Floating Demon Spirit!
const MIRE_MONOLITH = (() => {
  const [wx, wz] = toWorld(126, -58);
  return {
    id: "mire_monolith",
    kind: "mire_monolith",
    name: "Mirehollow Cursed Monolith",
    wx, wy: getHeight(wx, wz), wz,
  };
})();

const CAMPFIRES = [...WORLD_STRUCTURES.filter((s) => s.isHealFire), ...CASTLE_HEARTHS];

// ---------------------------------------------------------------------------
// Mesh Builder
// ---------------------------------------------------------------------------
class MeshBuilder {
  constructor() { this.pos = []; this.norm = []; this.col = []; this.em = []; }
  pushTri(p1, p2, p3, color, emissive = 0, customNorm = null) {
    let nx, ny, nz;
    if (customNorm) { [nx, ny, nz] = customNorm; }
    else {
      const ux = p2[0]-p1[0], uy = p2[1]-p1[1], uz = p2[2]-p1[2];
      const vx = p3[0]-p1[0], vy = p3[1]-p1[1], vz = p3[2]-p1[2];
      nx = uy*vz - uz*vy; ny = uz*vx - ux*vz; nz = ux*vy - uy*vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
    }
    for (const p of [p1, p2, p3]) {
      this.pos.push(p[0], p[1], p[2]);
      this.norm.push(nx, ny, nz);
      this.col.push(color[0], color[1], color[2]);
      this.em.push(emissive);
    }
  }
  pushTriSmooth(p1, p2, p3, n1, n2, n3, c1, c2, c3, e1 = 0, e2 = 0, e3 = 0) {
    this.pos.push(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
    this.norm.push(n1[0], n1[1], n1[2], n2[0], n2[1], n2[2], n3[0], n3[1], n3[2]);
    this.col.push(c1[0], c1[1], c1[2], c2[0], c2[1], c2[2], c3[0], c3[1], c3[2]);
    this.em.push(e1, e2, e3);
  }
  addBox(cx, cy, cz, sx, sy, sz, color, emissive = 0, rotY = 0) {
    const hx = sx/2, hy = sy/2, hz = sz/2, c = Math.cos(rotY), s = Math.sin(rotY);
    const pt = (lx, ly, lz) => [cx + lx*c - lz*s, cy + ly, cz + lx*s + lz*c];
    const v = [pt(-hx,-hy,hz), pt(hx,-hy,hz), pt(hx,hy,hz), pt(-hx,hy,hz), pt(-hx,-hy,-hz), pt(hx,-hy,-hz), pt(hx,hy,-hz), pt(-hx,hy,-hz)];
    for (const [a,b,d,e] of [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]]) {
      this.pushTri(v[a], v[b], v[d], color, emissive);
      this.pushTri(v[a], v[d], v[e], color, emissive);
    }
  }
  addPyramid(cx, baseY, cz, radius, height, sides, color, emissive = 0) {
    const tip = [cx, baseY + height, cz];
    for (let i = 0; i < sides; i++) {
      const a0 = (i/sides)*Math.PI*2, a1 = ((i+1)/sides)*Math.PI*2;
      this.pushTri([cx+Math.cos(a0)*radius, baseY, cz+Math.sin(a0)*radius], tip, [cx+Math.cos(a1)*radius, baseY, cz+Math.sin(a1)*radius], color, emissive);
    }
  }
  addDisc(cx, y, cz, rx, rz, segs, color, emissive = 0) {
    const center = [cx, y, cz];
    for (let i = 0; i < segs; i++) {
      const a0 = (i/segs)*Math.PI*2, a1 = ((i+1)/segs)*Math.PI*2;
      this.pushTri(center, [cx+Math.cos(a1)*rx, y, cz+Math.sin(a1)*rz], [cx+Math.cos(a0)*rx, y, cz+Math.sin(a0)*rz], color, emissive, [0,1,0]);
    }
  }
  addSphere(cx, cy, cz, rx, ry, rz, color, emissive = 0) {
    const segs = 10, rings = 6;
    for (let ir = 0; ir < rings; ir++) {
      const p0 = -Math.PI * 0.5 + (ir / rings) * Math.PI;
      const p1 = -Math.PI * 0.5 + ((ir + 1) / rings) * Math.PI;
      const cp0 = Math.cos(p0), sp0 = Math.sin(p0), cp1 = Math.cos(p1), sp1 = Math.sin(p1);
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
        const v00 = [cx + Math.cos(a0)*cp0*rx, cy + sp0*ry, cz + Math.sin(a0)*cp0*rz];
        const v10 = [cx + Math.cos(a1)*cp0*rx, cy + sp0*ry, cz + Math.sin(a1)*cp0*rz];
        const v01 = [cx + Math.cos(a0)*cp1*rx, cy + sp1*ry, cz + Math.sin(a0)*cp1*rz];
        const v11 = [cx + Math.cos(a1)*cp1*rx, cy + sp1*ry, cz + Math.sin(a1)*cp1*rz];
        if (ir < rings - 1) this.pushTri(v00, v01, v11, color, emissive);
        if (ir > 0) this.pushTri(v00, v11, v10, color, emissive);
      }
    }
  }
  addCylinder(cx, baseY, cz, rBot, rTop, height, sides, color, emissive = 0, rotY = 0) {
    const topY = baseY + height;
    const cTop = [cx, topY, cz], cBot = [cx, baseY, cz];
    for (let i = 0; i < sides; i++) {
      const a0 = rotY + (i / sides) * Math.PI * 2;
      const a1 = rotY + ((i + 1) / sides) * Math.PI * 2;
      const ca0 = Math.cos(a0), sa0 = Math.sin(a0), ca1 = Math.cos(a1), sa1 = Math.sin(a1);
      const b0 = [cx + ca0 * rBot, baseY, cz + sa0 * rBot];
      const b1 = [cx + ca1 * rBot, baseY, cz + sa1 * rBot];
      const t0 = [cx + ca0 * rTop, topY, cz + sa0 * rTop];
      const t1 = [cx + ca1 * rTop, topY, cz + sa1 * rTop];
      this.pushTri(b0, t0, t1, color, emissive);
      this.pushTri(b0, t1, b1, color, emissive);
      if (rTop > 0.001) this.pushTri(cTop, t1, t0, color, emissive, [0, 1, 0]);
      if (rBot > 0.001) this.pushTri(cBot, b0, b1, color, emissive, [0, -1, 0]);
    }
  }
  addOctahedron(cx, cy, cz, rx, ry, rz, color, emissive = 0, rotY = 0) {
    const top = [cx, cy + ry, cz], bot = [cx, cy - ry, cz];
    const ring = [];
    for (let i = 0; i < 4; i++) {
      const a = rotY + (i / 4) * Math.PI * 2;
      ring.push([cx + Math.cos(a) * rx, cy, cz + Math.sin(a) * rz]);
    }
    for (let i = 0; i < 4; i++) {
      const p0 = ring[i], p1 = ring[(i + 1) % 4];
      this.pushTri(p0, top, p1, color, emissive);
      this.pushTri(p1, bot, p0, color, emissive);
    }
  }
  upload() {
    const make = (arr) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      return b;
    };
    return { count: this.pos.length / 3, pos: make(this.pos), norm: make(this.norm), col: make(this.col), em: make(this.em) };
  }
}

// ---------------------------------------------------------------------------
// World Static Meshes (Terrain, Groves, Water, Stars, Foliage)
// ---------------------------------------------------------------------------
function addMangroveTree(mb, x, y, z, s) {
  const bark = [0.24, 0.17, 0.12];
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + x * 0.1;
    mb.addCylinder(x + Math.cos(a) * 1.15 * s, y, z + Math.sin(a) * 1.15 * s, 0.24 * s, 0.16 * s, 2.6 * s, 5, bark, 0, a);
    mb.addBox(x + Math.cos(a) * 0.65 * s, y + 2.2 * s, z + Math.sin(a) * 0.65 * s, 0.28 * s, 0.28 * s, 1.1 * s, bark, 0, a);
  }
  mb.addCylinder(x, y + 1.8 * s, z, 0.56 * s, 0.36 * s, 3.0 * s, 6, bark);
  mb.addPyramid(x, y + 4.0 * s, z, 3.6 * s, 2.4 * s, 8, [0.13, 0.33, 0.19]);
  mb.addPyramid(x + 0.35 * s, y + 5.1 * s, z - 0.25 * s, 2.5 * s, 2.2 * s, 7, [0.18, 0.42, 0.24]);
  mb.addOctahedron(x + 0.9 * s, y + 1.3 * s, z + 0.5 * s, 0.24 * s, 0.24 * s, 0.24 * s, [0.25, 0.94, 0.88], 0.95);
}

// Sculpted multi-tiered pine tree (tapered hexagonal trunk + 3 overlapping conical bough layers!)
function addDetailedPineTree(mb, wx, wy, wz, s, trunkCol, leafCol, snowTop = false) {
  mb.addCylinder(wx, wy - 0.2, wz, 0.40 * s, 0.22 * s, 3.1 * s, 6, trunkCol);
  const darkLeaf = [leafCol[0] * 0.88, leafCol[1] * 0.90, leafCol[2] * 0.88];
  const liteLeaf = [Math.min(1, leafCol[0] * 1.10), Math.min(1, leafCol[1] * 1.09), Math.min(1, leafCol[2] * 1.06)];
  mb.addPyramid(wx, wy + 2.0 * s, wz, 2.65 * s, 2.8 * s, 8, darkLeaf);
  mb.addPyramid(wx, wy + 3.6 * s, wz, 2.05 * s, 2.6 * s, 8, leafCol);
  mb.addPyramid(wx, wy + 5.1 * s, wz, 1.35 * s, 2.3 * s, 7, snowTop ? [0.84, 0.91, 0.97] : liteLeaf);
}

// Sculpted curved desert palm tree with arched 6-frond radial palm crown!
function addDetailedPalmTree(mb, wx, wy, wz, s, seed = 0) {
  const leanA = seed * 6.28;
  const lx = Math.cos(leanA) * 0.45 * s, lz = Math.sin(leanA) * 0.45 * s;
  const trunk1 = [0.50, 0.35, 0.20], trunk2 = [0.44, 0.30, 0.17];
  mb.addCylinder(wx, wy - 0.15, wz, 0.36 * s, 0.28 * s, 2.0 * s, 6, trunk1);
  mb.addCylinder(wx + lx * 0.45, wy + 1.8 * s, wz + lz * 0.45, 0.28 * s, 0.22 * s, 2.0 * s, 6, trunk2);
  mb.addCylinder(wx + lx, wy + 3.7 * s, wz + lz, 0.22 * s, 0.16 * s, 1.8 * s, 6, trunk1);
  const topX = wx + lx * 1.2, topY = wy + 5.45 * s, topZ = wz + lz * 1.2;
  mb.addSphere(topX, topY - 0.15 * s, topZ, 0.36 * s, 0.28 * s, 0.36 * s, [0.34, 0.24, 0.14]); // coconuts
  for (let f = 0; f < 6; f++) {
    const a = leanA + (f / 6) * Math.PI * 2;
    const cf = Math.cos(a), sf = Math.sin(a);
    const frondCol = f % 2 === 0 ? [0.22, 0.52, 0.21] : [0.28, 0.58, 0.24];
    mb.addBox(topX + cf * 1.15 * s, topY + 0.18 * s, topZ + sf * 1.15 * s, 2.1 * s, 0.10 * s, 0.62 * s, frondCol, 0, -a);
    mb.addBox(topX + cf * 2.35 * s, topY - 0.32 * s, topZ + sf * 2.35 * s, 1.45 * s, 0.08 * s, 0.46 * s, [0.19, 0.45, 0.18], 0, -a);
  }
}

function buildWorldMesh() {
  const mb = new MeshBuilder();
  const step = WORLD_SIZE / GRID;
  const heights = Array.from({ length: GRID + 1 }, (_, iz) =>
    Array.from({ length: GRID + 1 }, (_, ix) => getHeight(-HALF + ix * step, -HALF + iz * step))
  );
  const normals = Array.from({ length: GRID + 1 }, (_, iz) =>
    Array.from({ length: GRID + 1 }, (_, ix) => {
      const hl = heights[iz][Math.max(0, ix - 1)], hr = heights[iz][Math.min(GRID, ix + 1)];
      const hd = heights[Math.max(0, iz - 1)][ix], hu = heights[Math.min(GRID, iz + 1)][ix];
      const nx = hl - hr, ny = 2 * step, nz = hd - hu;
      const len = Math.hypot(nx, ny, nz) || 1;
      return [nx / len, ny / len, nz / len];
    })
  );
  // Precompute smooth per-vertex terrain colors & emissive so WebGL interpolates smoothly across every curve!
  const vCols = Array.from({ length: GRID + 1 }, (_, iz) =>
    Array.from({ length: GRID + 1 }, (_, ix) => {
      const wx = -HALF + ix * step, wz = -HALF + iz * step;
      return getTerrainColor(wx, wz, heights[iz][ix], 1 - normals[iz][ix][1]);
    })
  );
  const vEms = Array.from({ length: GRID + 1 }, (_, iz) =>
    Array.from({ length: GRID + 1 }, (_, ix) => {
      const wx = -HALF + ix * step, wz = -HALF + iz * step;
      const dC = Math.hypot(wx * DIORAMA_SCALE, wz * DIORAMA_SCALE);
      return smoothstep(16.5, 5.0, dC) * 0.14;
    })
  );

  for (let iz = 0; iz < GRID; iz++) {
    for (let ix = 0; ix < GRID; ix++) {
      const x0 = -HALF + ix * step, z0 = -HALF + iz * step, x1 = x0 + step, z1 = z0 + step;
      const h00 = heights[iz][ix], h10 = heights[iz][ix + 1], h01 = heights[iz + 1][ix], h11 = heights[iz + 1][ix + 1];
      const p00 = [x0, h00, z0], p10 = [x1, h10, z0], p01 = [x0, h01, z1], p11 = [x1, h11, z1];
      const n00 = normals[iz][ix], n10 = normals[iz][ix + 1], n01 = normals[iz + 1][ix], n11 = normals[iz + 1][ix + 1];
      const c00 = vCols[iz][ix], c10 = vCols[iz][ix + 1], c01 = vCols[iz + 1][ix], c11 = vCols[iz + 1][ix + 1];
      const e00 = vEms[iz][ix], e10 = vEms[iz][ix + 1], e01 = vEms[iz + 1][ix], e11 = vEms[iz + 1][ix + 1];
      // Adaptive diagonal split aligns triangle edges cleanly along curved rims & ridges!
      if (Math.abs(h00 - h11) <= Math.abs(h10 - h01)) {
        mb.pushTriSmooth(p00, p01, p11, n00, n01, n11, c00, c01, c11, e00, e01, e11);
        mb.pushTriSmooth(p00, p11, p10, n00, n11, n10, c00, c11, c10, e00, e11, e10);
      } else {
        mb.pushTriSmooth(p00, p01, p10, n00, n01, n10, c00, c01, c10, e00, e01, e10);
        mb.pushTriSmooth(p10, p01, p11, n10, n01, n11, c10, c01, c11, e10, e01, e11);
      }
    }
  }

  // Decorate ALL 5 Archery Shop Huts with hanging 3D bows, arrow bundles, quiver barrels, lanterns & bullseye targets!
  for (const sh of ARCHERY_SHOPS) {
    const c = Math.cos(sh.yaw), s = Math.sin(sh.yaw);
    const lpt = (lx, ly, lz) => [sh.wx + lx * c + lz * s, sh.wy + ly, sh.wz - lx * s + lz * c];
    const lbox = (lx, ly, lz, sx, sy, sz, col, em = 0, extraRot = 0) => {
      const [ax, ay, az] = lpt(lx, ly, lz);
      mb.addBox(ax, ay, az, sx, sy, sz, col, em, -sh.yaw + extraRot);
    };

    // Helper: draw a hanging curved 3D bow + bowstring at local hut position
    const addHangingBow = (lx, ly, lz, limbCol, trimCol, em = 0, rot = 0) => {
      lbox(lx, ly + 0.34, lz, 0.08, 0.42, 0.08, limbCol, em, rot);
      lbox(lx, ly - 0.34, lz, 0.08, 0.42, 0.08, limbCol, em, rot);
      lbox(lx, ly, lz, 0.11, 0.24, 0.11, trimCol, em);
      lbox(lx, ly + 0.56, lz - 0.14, 0.07, 0.22, 0.22, trimCol, em);
      lbox(lx, ly - 0.56, lz - 0.14, 0.07, 0.22, 0.22, trimCol, em);
      lbox(lx, ly, lz - 0.22, 0.025, 1.18, 0.025, [0.92, 0.88, 0.78], 0.15); // bowstring
    };

    // 5 Bows hanging visibly across the front awning beam and side posts!
    addHangingBow(-1.55, 2.35,  1.25, [0.68, 0.48, 0.24], [0.36, 0.22, 0.12]);        // Ash Bow
    addHangingBow(-0.55, 2.40,  1.32, [0.48, 0.24, 0.12], [0.92, 0.85, 0.68]);        // Recurve Bow
    addHangingBow( 0.55, 2.40,  1.32, [0.24, 0.28, 0.36], [0.92, 0.74, 0.26], 0.12);  // Composite Warbow
    addHangingBow( 1.55, 2.35,  1.25, [0.96, 0.80, 0.28], [0.42, 0.94, 1.00], 0.40);  // Sunfeather Display Bow
    addHangingBow(-2.15, 2.05,  0.10, [0.56, 0.34, 0.16], [0.86, 0.76, 0.54]);        // Side-hung Recurve
    addHangingBow( 2.15, 2.05,  0.10, [0.30, 0.34, 0.42], [0.95, 0.78, 0.28], 0.10);  // Side-hung Warbow

    // Hanging feathered arrows along the upper front beam & side crossbars!
    const fletchPalette = [[0.95, 0.28, 0.24], [0.96, 0.84, 0.24], [0.36, 0.90, 1.0], [0.94, 0.94, 0.94]];
    for (let ai = 0; ai < 10; ai++) {
      const ax = -1.8 + ai * 0.40;
      const fCol = fletchPalette[ai % fletchPalette.length];
      lbox(ax, 2.68, 1.46, 0.045, 0.92, 0.045, [0.80, 0.66, 0.40]);                   // shaft
      lbox(ax, 2.20, 1.46, 0.10, 0.16, 0.08, [0.76, 0.82, 0.90], 0.2);                // iron tip
      lbox(ax, 3.08, 1.46, 0.14, 0.20, 0.10, fCol, 0.35);                             // bright feathers
    }

    // Two overflowing round wooden stave quiver barrels standing beside the front corners!
    for (const bx of [-2.35, 2.35]) {
      const [bwx, bwy, bwz] = lpt(bx, 0, 1.25);
      mb.addCylinder(bwx, bwy, bwz, 0.40, 0.44, 0.60, 10, [0.42, 0.26, 0.14]);
      mb.addCylinder(bwx, bwy + 0.58, bwz, 0.44, 0.40, 0.58, 10, [0.39, 0.24, 0.13]);
      mb.addCylinder(bwx, bwy + 0.26, bwz, 0.44, 0.44, 0.09, 10, [0.30, 0.32, 0.36]);
      mb.addCylinder(bwx, bwy + 0.84, bwz, 0.44, 0.44, 0.09, 10, [0.30, 0.32, 0.36]);
      for (let k = 0; k < 5; k++) {
        const ox = ((k % 3) - 1) * 0.16, oz = (Math.floor(k / 3) - 0.5) * 0.16;
        lbox(bx + ox, 1.44, 1.25 + oz, 0.045, 0.82, 0.045, [0.82, 0.68, 0.42]);
        lbox(bx + ox, 1.82, 1.25 + oz, 0.14, 0.18, 0.12, fletchPalette[k % fletchPalette.length], 0.35);
      }
    }

    // Back-wall wooden bow rack inside the hut + sculpted wrought-iron glowing lanterns!
    lbox(0, 1.95, -0.95, 3.6, 0.14, 0.16, [0.36, 0.22, 0.12]);
    lbox(0, 1.35, -0.95, 3.6, 0.14, 0.16, [0.36, 0.22, 0.12]);
    for (const lx of [-1.65, 1.65]) {
      const [lwx, lwy, lwz] = lpt(lx, 2.52, 1.60);
      mb.addCylinder(lwx, lwy, lwz, 0.15, 0.18, 0.38, 6, [1.0, 0.80, 0.30], 1.45);
      mb.addPyramid(lwx, lwy + 0.38, lwz, 0.24, 0.18, 6, [0.22, 0.20, 0.24]);
      mb.addCylinder(lwx, lwy - 0.06, lwz, 0.19, 0.19, 0.06, 6, [0.22, 0.20, 0.24]);
    }

    // Round Woven-Straw Archery Bullseye Target mounted on a 3-legged wooden easel beside every shop hut!
    const tx = 3.15, tz = 0.65;
    lbox(tx - 0.46, 1.05, tz - 0.06, 0.13, 2.25, 0.13, [0.40, 0.26, 0.14], 0, 0.08);
    lbox(tx + 0.46, 1.05, tz - 0.06, 0.13, 2.25, 0.13, [0.40, 0.26, 0.14], 0, -0.08);
    lbox(tx, 1.02, tz - 0.62, 0.13, 2.10, 0.13, [0.34, 0.22, 0.12]);
    lbox(tx, 1.24, tz + 0.04, 1.25, 0.12, 0.14, [0.42, 0.28, 0.15]);
    const [twx, twy, twz] = lpt(tx, 1.98, tz + 0.18);
    mb.addSphere(twx, twy, twz, 0.84, 0.84, 0.20, [0.88, 0.78, 0.50]);
    const [r1x, r1y, r1z] = lpt(tx, 1.98, tz + 0.29);
    mb.addSphere(r1x, r1y, r1z, 0.64, 0.64, 0.08, [0.95, 0.94, 0.90], 0.10);
    const [r2x, r2y, r2z] = lpt(tx, 1.98, tz + 0.34);
    mb.addSphere(r2x, r2y, r2z, 0.44, 0.44, 0.08, [0.88, 0.20, 0.18], 0.18);
    const [r3x, r3y, r3z] = lpt(tx, 1.98, tz + 0.38);
    mb.addSphere(r3x, r3y, r3z, 0.20, 0.20, 0.08, [1.0, 0.86, 0.24], 0.42);
    lbox(tx + 0.06, 2.00, tz + 0.72, 0.045, 0.045, 0.78, [0.85, 0.72, 0.46]);
    lbox(tx + 0.06, 2.00, tz + 1.08, 0.14, 0.14, 0.14, [0.95, 0.28, 0.24], 0.4);
  }

  // ---- REVAMPED MIREHOLLOW SWAMP PIER & BOARDWALK (Non-Overlapping Planks, Exact Perimeter Rails, Mossy Pilings & Skiff!) ----
  const plankCols = [
    [0.46, 0.33, 0.20], [0.41, 0.29, 0.17], [0.50, 0.36, 0.22], [0.38, 0.27, 0.16],
  ];
  const beamCol = [0.28, 0.19, 0.12];
  const pileCol = [0.29, 0.20, 0.13];
  const mossCol = [0.16, 0.34, 0.22];
  const railCol = [0.42, 0.30, 0.18];
  const ropeCol = [0.64, 0.54, 0.36];
  const dockTopY = MIRE_DOCK_Y;
  const allDockRects = [...MIRE_DOCK_DECKS, ...MIRE_DOCK_RAMPS];

  // Exact 1D interval subtraction so open-water railings stop at EXACT millimeter corner joints (zero overhangs, zero gaps!)
  const subtractIntervals = (start, end, cuts) => {
    let segs = [[start, end]];
    for (const [c0, c1] of cuts) {
      const next = [];
      for (const [s0, s1] of segs) {
        if (c1 <= s0 + 0.05 || c0 >= s1 - 0.05) { next.push([s0, s1]); continue; }
        if (c0 > s0 + 0.05) next.push([s0, Math.min(s1, c0)]);
        if (c1 < s1 - 0.05) next.push([Math.max(s0, c1), s1]);
      }
      segs = next;
    }
    return segs.filter(([a, b]) => b - a > 0.35);
  };

  for (let di = 0; di < MIRE_DOCK_DECKS.length; di++) {
    const d = MIRE_DOCK_DECKS[di];
    const wX = d.x1 - d.x0, wZ = d.z1 - d.z0;
    const cx = (d.x0 + d.x1) * 0.5, cz = (d.z0 + d.z1) * 0.5;
    // Solid dark oak sub-deck & longitudinal stringer beams safely underneath planks
    mb.addBox(cx, dockTopY - 0.22, cz, wX - 0.08, 0.16, wZ - 0.08, [0.20, 0.14, 0.09]);
    for (let sz = d.z0 + 0.65; sz <= d.z1 - 0.4; sz += 3.8) {
      mb.addBox(cx, dockTopY - 0.38, sz, wX - 0.04, 0.28, 0.34, beamCol);
    }
    // Consistent North-South weathered wooden plank boards across ALL 4 non-overlapping zones (zero Z-fighting!)
    const boardPitch = 1.46;
    const nBoards = Math.max(1, Math.round(wX / boardPitch));
    const stepX = wX / nBoards;
    for (let bi = 0; bi < nBoards; bi++) {
      const bx = d.x0 + (bi + 0.5) * stepX;
      const bw = Math.max(0.4, stepX - 0.07);
      const pc = plankCols[(bi + di * 2) % plankCols.length];
      mb.addBox(bx, dockTopY - 0.07, cz, bw, 0.14, wZ, pc);
    }
    // Deep submerged support pilings underneath the deck (stop strictly BELOW the planks!)
    for (let px = d.x0 + 1.4; px <= d.x1 - 1.0; px += 8.2) {
      for (let pz = d.z0 + 1.4; pz <= d.z1 - 1.0; pz += 8.2) {
        mb.addCylinder(px, -3.5, pz, 0.27, 0.23, dockTopY + 3.30, 7, pileCol);
        mb.addCylinder(px, -0.68, pz, 0.30, 0.28, 0.54, 7, mossCol);
      }
    }

    // Exact Perimeter Open-Water Railings (flush along outer rim, evenly spaced posts, crisp 90° corner joints!)
    const buildExactEdgeRails = (axis, edgeCoord, u0, u1, outDir) => {
      const cuts = [];
      for (const other of allDockRects) {
        if (other === d) continue;
        if (axis === "x") {
          const touches = outDir < 0
            ? (Math.abs(other.z1 - edgeCoord) < 0.45)
            : (Math.abs(other.z0 - edgeCoord) < 0.45);
          if (touches && other.x1 > u0 + 0.05 && other.x0 < u1 - 0.05) cuts.push([other.x0, other.x1]);
        } else {
          const touches = outDir < 0
            ? (Math.abs(other.x1 - edgeCoord) < 0.45)
            : (Math.abs(other.x0 - edgeCoord) < 0.45);
          if (touches && other.z1 > u0 + 0.05 && other.z0 < u1 - 0.05) cuts.push([other.z0, other.z1]);
        }
      }
      const openRuns = subtractIntervals(u0, u1, cuts);
      const railCoord = edgeCoord - outDir * 0.12;
      for (const [r0, r1] of openRuns) {
        const runLen = r1 - r0;
        const rMid = (r0 + r1) * 0.5;
        // Continuous outer edge timber trim curb & twin handrails spanning EXACTLY from r0 to r1!
        if (axis === "x") {
          mb.addBox(rMid, dockTopY + 0.08, railCoord, runLen + 0.14, 0.18, 0.24, beamCol);
          mb.addBox(rMid, dockTopY + 0.56, railCoord, runLen + 0.12, 0.10, 0.12, railCol);
          mb.addBox(rMid, dockTopY + 1.04, railCoord, runLen + 0.16, 0.13, 0.18, railCol);
        } else {
          mb.addBox(railCoord, dockTopY + 0.08, rMid, 0.24, 0.18, runLen + 0.14, beamCol);
          mb.addBox(railCoord, dockTopY + 0.56, rMid, 0.12, 0.10, runLen + 0.12, railCol);
          mb.addBox(railCoord, dockTopY + 1.04, rMid, 0.18, 0.13, runLen + 0.16, railCol);
        }
        // Evenly spaced posts including exact start & end corner posts!
        const nSpans = Math.max(1, Math.round(runLen / 5.2));
        for (let k = 0; k <= nSpans; k++) {
          const u = r0 + (k / nSpans) * runLen;
          const pX = axis === "x" ? u : railCoord;
          const pZ = axis === "x" ? railCoord : u;
          const isCorner = k === 0 || k === nSpans;
          mb.addCylinder(pX, -3.4, pZ, isCorner ? 0.26 : 0.22, isCorner ? 0.22 : 0.19, dockTopY + 4.56, 7, pileCol);
          mb.addCylinder(pX, -0.65, pZ, 0.29, 0.27, 0.52, 7, mossCol);
          if (isCorner || k % 2 === 0) mb.addCylinder(pX, dockTopY + 0.70, pZ, 0.24, 0.24, 0.18, 7, ropeCol);
          // Tall hanging bog-lantern post cleanly on interior rail posts every 3rd span
          if (!isCorner && k % 3 === 1) {
            mb.addCylinder(pX, dockTopY + 1.06, pZ, 0.11, 0.09, 2.30, 6, [0.24, 0.18, 0.12]);
            const armX = axis === "x" ? pX : pX - outDir * 0.45;
            const armZ = axis === "x" ? pZ - outDir * 0.45 : pZ;
            mb.addBox((pX + armX) * 0.5, dockTopY + 3.26, (pZ + armZ) * 0.5, axis === "x" ? 0.10 : 0.70, 0.10, axis === "x" ? 0.70 : 0.10, [0.22, 0.20, 0.20]);
            mb.addOctahedron(armX, dockTopY + 2.94, armZ, 0.23, 0.33, 0.23, [1.0, 0.80, 0.32], 1.55);
          }
        }
      }
    };
    buildExactEdgeRails("x", d.z0, d.x0, d.x1, -1);
    buildExactEdgeRails("x", d.z1, d.x0, d.x1, 1);
    buildExactEdgeRails("z", d.x0, d.z0, d.z1, -1);
    buildExactEdgeRails("z", d.x1, d.z0, d.z1, 1);
  }

  // Smooth Continuous Angled Timber Entrance Ramps (West Main Road & South Marsh Trail — Flush Edge Handrails!)
  const pushSlopedQuad = (p00, p10, p11, p01, col) => {
    mb.pushTri(p00, p11, p10, col);
    mb.pushTri(p00, p01, p11, col);
  };
  for (const r of MIRE_DOCK_RAMPS) {
    const boards = 10;
    const wX = r.x1 - r.x0, wZ = r.z1 - r.z0;
    for (let s = 0; s < boards; s++) {
      const t0 = s / boards, t1 = (s + 0.94) / boards;
      const y0 = r.h0 * (1 - t0) + r.h1 * t0;
      const y1 = r.h0 * (1 - t1) + r.h1 * t1;
      const pc = plankCols[s % plankCols.length];
      if (r.axis === "x") {
        const x0 = r.x0 + t0 * wX, x1 = r.x0 + t1 * wX;
        pushSlopedQuad([x0, y0, r.z0], [x1, y1, r.z0], [x1, y1, r.z1], [x0, y0, r.z1], pc);
        pushSlopedQuad([x0, y0 - 0.35, r.z0], [x1, y1 - 0.35, r.z0], [x1, y1, r.z0], [x0, y0, r.z0], beamCol);
        pushSlopedQuad([x1, y1 - 0.35, r.z1], [x0, y0 - 0.35, r.z1], [x0, y0, r.z1], [x1, y1, r.z1], beamCol);
      } else {
        const z0 = r.z0 + t0 * wZ, z1 = r.z0 + t1 * wZ;
        pushSlopedQuad([r.x0, y0, z0], [r.x1, y0, z0], [r.x1, y1, z1], [r.x0, y1, z1], pc);
        pushSlopedQuad([r.x0, y0 - 0.35, z0], [r.x0, y1 - 0.35, z1], [r.x0, y1, z1], [r.x0, y0, z0], beamCol);
        pushSlopedQuad([r.x1, y1 - 0.35, z1], [r.x1, y0 - 0.35, z0], [r.x1, y0, z0], [r.x1, y1, z1], beamCol);
      }
    }
    // Sloped edge handrails matching exact 0.12m deck rim inset so they join the dock rails seamlessly!
    for (const side of [0, 1]) {
      const cA = r.axis === "x" ? (side === 0 ? r.z0 + 0.12 : r.z1 - 0.12) : (side === 0 ? r.x0 + 0.12 : r.x1 - 0.12);
      for (const frac of [0.02, 0.50, 0.98]) {
        const py = r.h0 * (1 - frac) + r.h1 * frac;
        const px = r.axis === "x" ? r.x0 + frac * wX : cA;
        const pz = r.axis === "x" ? cA : r.z0 + frac * wZ;
        mb.addCylinder(px, py - 1.2, pz, 0.19, 0.17, 2.32, 7, pileCol);
      }
      for (const rH of [0.56, 1.04]) {
        if (r.axis === "x") {
          pushSlopedQuad([r.x0, r.h0 + rH, cA - 0.08], [r.x1, r.h1 + rH, cA - 0.08], [r.x1, r.h1 + rH, cA + 0.08], [r.x0, r.h0 + rH, cA + 0.08], railCol);
          pushSlopedQuad([r.x0, r.h0 + rH - 0.12, cA - 0.08], [r.x1, r.h1 + rH - 0.12, cA - 0.08], [r.x1, r.h1 + rH, cA - 0.08], [r.x0, r.h0 + rH, cA - 0.08], railCol);
          pushSlopedQuad([r.x1, r.h1 + rH - 0.12, cA + 0.08], [r.x0, r.h0 + rH - 0.12, cA + 0.08], [r.x0, r.h0 + rH, cA + 0.08], [r.x1, r.h1 + rH, cA + 0.08], railCol);
        } else {
          pushSlopedQuad([cA - 0.08, r.h0 + rH, r.z0], [cA + 0.08, r.h0 + rH, r.z0], [cA + 0.08, r.h1 + rH, r.z1], [cA - 0.08, r.h1 + rH, r.z1], railCol);
          pushSlopedQuad([cA - 0.08, r.h0 + rH - 0.12, r.z0], [cA - 0.08, r.h1 + rH - 0.12, r.z1], [cA - 0.08, r.h1 + rH, r.z1], [cA - 0.08, r.h0 + rH, r.z0], railCol);
          pushSlopedQuad([cA + 0.08, r.h1 + rH - 0.12, r.z1], [cA + 0.08, r.h0 + rH - 0.12, r.z0], [cA + 0.08, r.h0 + rH, r.z0], [cA + 0.08, r.h1 + rH, r.z1], railCol);
        }
      }
    }
  }

  // Ferryman Reed's Moored Wooden Swamp Skiff floating cleanly beside the Central Pier!
  {
    const [bx, bz] = toWorld(92.5, -26.5);
    const by = -0.42;
    const hullCol = [0.38, 0.25, 0.14], trimCol = [0.50, 0.35, 0.20];
    mb.addBox(bx, by + 0.12, bz, 2.2, 0.22, 4.6, hullCol, 0, 0.18);
    mb.addBox(bx - 1.02, by + 0.45, bz, 0.18, 0.62, 4.8, trimCol, 0, 0.18);
    mb.addBox(bx + 1.02, by + 0.45, bz, 0.18, 0.62, 4.8, trimCol, 0, 0.18);
    mb.addPyramid(bx, by + 0.24, bz - 2.45, 1.08, 0.58, 4, hullCol);
    mb.addBox(bx, by + 0.42, bz - 0.8, 2.0, 0.12, 0.45, trimCol, 0, 0.18);
    mb.addBox(bx, by + 0.42, bz + 0.9, 2.0, 0.12, 0.45, trimCol, 0, 0.18);
    // Two wooden oars resting across the skiff benches + lantern on bow
    mb.addBox(bx - 0.4, by + 0.54, bz, 0.10, 0.08, 3.6, [0.58, 0.44, 0.26], 0, 0.26);
    mb.addBox(bx + 0.4, by + 0.54, bz, 0.10, 0.08, 3.6, [0.58, 0.44, 0.26], 0, 0.10);
    mb.addOctahedron(bx, by + 0.98, bz - 2.1, 0.18, 0.26, 0.18, [1.0, 0.82, 0.34], 1.4);
  }

  // ---- 4 GILDED ROADSIDE CASINO SHOW-WAGONS (Spoked Wheels, Striped Carnival Canopy, Velvet Drapes & Felt Counter!) ----
  for (const gm of ROADSIDE_GAMBLERS) {
    const tx = gm.tableX, ty = gm.tableY, tz = gm.tableZ, yaw = gm.yaw;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const pt = (lx, ly, lz) => [tx + lx * c + lz * s, ty + ly, tz - lx * s + lz * c];
    const box = (lx, ly, lz, sx, sy, sz, col, em = 0, extraRot = 0) => {
      const [px, py, pz] = pt(lx, ly, lz);
      mb.addBox(px, py, pz, sx, sy, sz, col, em, -yaw + extraRot);
    };
    const mahog = [0.34, 0.16, 0.10], darkWood = [0.20, 0.10, 0.07];
    const crimson = [0.66, 0.09, 0.14], deepVelvet = [0.46, 0.05, 0.10];
    const cream = [0.95, 0.89, 0.76], navy = [0.09, 0.12, 0.24];
    const gold = [0.97, 0.80, 0.26], brightGold = [1.0, 0.88, 0.38];
    const felt = [0.08, 0.48, 0.24], iron = [0.16, 0.17, 0.20];

    // 1. Raised Mahogany Show-Wagon Deck & Gilded Skirt Chassis (grounded cleanly on slopes)
    box(0, -0.08, -0.58, 4.70, 0.72, 2.75, darkWood);
    box(0, 0.30, -0.58, 4.86, 0.16, 2.90, mahog);
    box(0, 0.39, 0.84, 4.90, 0.08, 0.10, gold, 0.35);   // Gleaming front brass trim rail
    box(0, 0.39, -2.00, 4.90, 0.08, 0.10, gold, 0.25);

    // 2. 4 Ornate Spoked Wooden Wagon Wheels (2 on left flank, 2 on right flank) with Brass Hubcaps!
    for (const side of [-1, 1]) {
      for (const wzOff of [-1.45, 0.35]) {
        const wxL = side * 2.50;
        const rimR = 0.62;
        // 8 octagonal wheel rim segments + 4 radial spokes + iron tire + gleaming brass hubcap
        for (let seg = 0; seg < 8; seg++) {
          const a = (seg / 8) * Math.PI * 2;
          const rz = wzOff + Math.cos(a) * rimR;
          const ry = 0.56 + Math.sin(a) * rimR;
          box(wxL, ry, rz, 0.18, 0.16, 0.46, iron);
          box(wxL - side * 0.02, ry, rz, 0.14, 0.11, 0.38, mahog);
        }
        for (let sp = 0; sp < 4; sp++) {
          const a = (sp / 4) * Math.PI;
          const dz = Math.cos(a) * 0.28, dy = Math.sin(a) * 0.28;
          box(wxL, 0.56 + dy, wzOff + dz, 0.08, 0.09, 0.62, gold, 0.12);
          box(wxL, 0.56 - dy, wzOff - dz, 0.08, 0.09, 0.62, gold, 0.12);
        }
        box(wxL + side * 0.06, 0.56, wzOff, 0.26, 0.24, 0.24, brightGold, 0.45);
      }
    }

    // 3. Royal Crimson Velvet Backstage Backdrop & Draped Theater Side Curtains with Gold Tassels
    box(0, 1.85, -1.94, 4.60, 2.95, 0.14, deepVelvet);
    box(0, 1.85, -1.85, 3.80, 2.25, 0.06, crimson);
    // Large gilded diamond medallion on the velvet back wall behind the dealer
    const [bmx, bmy, bmz] = pt(0, 2.05, -1.78);
    mb.addOctahedron(bmx, bmy, bmz, 0.68, 0.85, 0.14, gold, 0.55, -yaw);
    // Draped crimson side curtains + brass tie-back bands
    for (const sx of [-2.28, 2.28]) {
      box(sx, 1.85, -1.25, 0.16, 2.95, 1.35, deepVelvet);
      box(sx, 2.95, -0.15, 0.18, 0.72, 1.95, crimson);
      box(sx, 2.58, -0.15, 0.20, 0.09, 1.98, gold, 0.35);
    }

    // 4. Grand Emerald-Baize Casino Counter with Velvet Front Skirt, Cards, 3 Dice & Glittering Chip Stacks!
    box(0, 0.74, 0.14, 3.10, 0.86, 1.10, deepVelvet);
    box(0, 0.74, 0.70, 2.96, 0.76, 0.05, crimson);
    // Gold-framed front diamond crest facing the road
    const [fmx, fmy, fmz] = pt(0, 0.76, 0.74);
    mb.addOctahedron(fmx, fmy, fmz, 0.34, 0.28, 0.08, brightGold, 0.65, -yaw);
    box(0, 1.20, 0.14, 3.30, 0.14, 1.32, mahog);
    box(0, 1.28, 0.14, 3.04, 0.05, 1.06, felt);
    box(0, 1.25, 0.80, 3.34, 0.08, 0.08, gold, 0.40);
    // 3 Fanned 3-Card Monte Cards (raised gleaming Golden Sparrow card in center!)
    for (let ci = -1; ci <= 1; ci++) {
      box(ci * 0.40, 1.325 + (ci === 0 ? 0.02 : 0), 0.18, 0.24, 0.03, 0.35, ci === 0 ? brightGold : cream, ci === 0 ? 0.68 : 0.10, ci * 0.12);
    }
    // Subtle brass candle-lamp on the counter edge giving just a soft highlight onto the dealer's face
    box(0, 1.32, 0.54, 0.24, 0.08, 0.14, gold, 0.30);
    box(0, 1.36, 0.46, 0.18, 0.06, 0.05, [1.0, 0.90, 0.62], 0.78);
    // 3 Oversized White Ivory Casino Dice + 3 Tall Glittering Stacks of Gold & Emerald Chips!
    box(0.86, 1.37, 0.04, 0.15, 0.15, 0.15, cream, 0.18, 0.42);
    box(1.06, 1.37, 0.26, 0.15, 0.15, 0.15, cream, 0.18, -0.35);
    box(0.92, 1.37, 0.38, 0.15, 0.15, 0.15, cream, 0.18, 0.18);
    for (const [cxL, czL, hC, colC] of [
      [-0.98, 0.05, 0.28, brightGold], [-1.18, 0.26, 0.20, [0.92, 0.18, 0.22]], [-0.88, 0.32, 0.16, [0.22, 0.88, 0.54]],
    ]) {
      const [px, py, pz] = pt(cxL, 1.30, czL);
      mb.addCylinder(px, py, pz, 0.13, 0.13, hC, 8, colC, 0.45);
    }

    // 5. High-Backed Velvet Gambler Chair Behind Counter + 2 Plush Crimson Player Stools Facing the Road!
    const [gsx, gsy, gsz] = pt(0, 0.34, -1.18);
    mb.addCylinder(gsx, gsy - 0.1, gsz, 0.36, 0.34, 0.66, 8, darkWood);
    mb.addCylinder(gsx, gsy + 0.56, gsz, 0.42, 0.42, 0.12, 8, crimson);
    box(0, 1.48, -1.52, 0.84, 1.05, 0.14, deepVelvet);
    box(0, 2.02, -1.52, 0.90, 0.10, 0.16, gold, 0.35);
    for (const psOff of [-0.90, 0.90]) {
      const [psx, psy, psz] = pt(psOff, 0, 1.48);
      mb.addCylinder(psx, psy - 0.55, psz, 0.28, 0.26, 1.24, 8, darkWood);
      mb.addCylinder(psx, psy + 0.69, psz, 0.38, 0.38, 0.14, 8, crimson);
      mb.addCylinder(psx, psy + 0.65, psz, 0.39, 0.39, 0.05, 8, gold, 0.3);
    }

    // 6. 4 Turned Mahogany Show-Columns with Gleaming Gold Collars & Ornate Midnight-and-Gold Marquee Signboard!
    for (const sx of [-2.28, 2.28]) {
      for (const sz of [-1.92, 0.78]) {
        const [px, py, pz] = pt(sx, 0, sz);
        mb.addCylinder(px, py - 0.65, pz, 0.15, 0.13, 4.05, 8, mahog);
        mb.addCylinder(px, py + 1.55, pz, 0.19, 0.19, 0.16, 8, gold, 0.4);
        mb.addCylinder(px, py + 3.22, pz, 0.21, 0.21, 0.18, 8, gold, 0.45);
      }
    }
    // Grand Front Marquee Fascia Signboard (Midnight Navy + Gold Frame + Scalloped Red Valance)
    box(0, 3.38, 0.88, 5.15, 0.72, 0.18, navy);
    box(0, 3.76, 0.90, 5.25, 0.12, 0.22, brightGold, 0.55);
    box(0, 3.00, 0.90, 5.25, 0.12, 0.22, brightGold, 0.55);
    for (let sc = -4; sc <= 4; sc++) {
      box(sc * 0.54, 2.84, 0.88, 0.42, 0.22, 0.08, sc % 2 === 0 ? crimson : gold, sc % 2 === 0 ? 0.05 : 0.35);
    }

    // 7. Pitched Red-and-Cream Striped Carnival / Casino Tent Roof + Gilded Ridge Beam + Corner Pennants!
    const roofStripes = 9;
    const roofW = 5.16;
    const stripeW = roofW / roofStripes;
    for (let ri = 0; ri < roofStripes; ri++) {
      const lx = -roofW * 0.5 + (ri + 0.5) * stripeW;
      const col = ri % 2 === 0 ? crimson : cream;
      // Stepped pitched roof slope rising cleanly from eaves (y=3.68) to peak ridge (y=4.42)
      box(lx, 3.84, 0.28, stripeW - 0.02, 0.24, 1.38, col);
      box(lx, 3.84, -1.42, stripeW - 0.02, 0.24, 1.38, col);
      box(lx, 4.18, -0.57, stripeW - 0.02, 0.44, 1.80, col);
    }
    box(0, 4.46, -0.57, 5.24, 0.18, 0.28, brightGold, 0.45);
    // Corner gold roof spires + fluttering crimson carnival pennants
    for (const sx of [-2.42, 2.42]) {
      const [px, py, pz] = pt(sx, 3.80, 0.82);
      mb.addCylinder(px, py, pz, 0.06, 0.04, 1.15, 6, brightGold, 0.45);
      mb.addPyramid(px, py + 1.12, pz, 0.16, 0.30, 4, brightGold, 0.65);
      box(sx + (sx > 0 ? 0.28 : -0.28), 4.72, 0.82, 0.52, 0.28, 0.05, crimson, 0.18);
    }
    // Twin curved entrance wrought-iron lamp arms flanking the front marquee
    for (const sx of [-2.44, 2.44]) {
      box(sx + (sx > 0 ? 0.16 : -0.16), 3.18, 1.04, 0.42, 0.09, 0.48, iron);
    }
  }

  // ---- FROSTSPIRE MOUNTAINTOP CITADEL & GRAND KEEP INTERIOR (Walkable Courtyard, Vaulted Great Hall, Hearths & Throne!) ----
  {
    const cy = CASTLE_Y;
    const courtY = CASTLE_COURT_Y;
    const hallY = CASTLE_HALL_Y;
    const daisY = CASTLE_DAIS_Y;
    const stoneDark = [0.27, 0.30, 0.38], stoneMid = [0.37, 0.41, 0.49], stoneLight = [0.47, 0.51, 0.60];
    const stoneTrim = [0.56, 0.60, 0.68], snowCap = [0.87, 0.91, 0.97];
    const roofBlue = [0.15, 0.25, 0.44], roofTrim = [0.24, 0.35, 0.56];
    const oakDark = [0.26, 0.17, 0.10], oakMid = [0.38, 0.25, 0.15], oakWarm = [0.50, 0.34, 0.20];
    const bannerBlue = [0.12, 0.34, 0.72], crimson = [0.66, 0.11, 0.16], gold = [0.96, 0.80, 0.28];
    const iron = [0.18, 0.20, 0.24];

    // 1. Solid Stone Foundation Plinth (top at cy + 0.02 = 29.02m — strictly 12cm BELOW courtY flagstones -> ZERO Z-fighting!)
    mb.addBox(0, cy - 2.03, -278.0, 46.2, 4.10, 46.2, stoneDark);

    // 2. Courtyard Flagstone Paving Tiles (covering full courtyard cleanly at courtY = 29.14m!) + Inlaid Compass Medallion!
    for (let ix = -5; ix <= 4; ix++) {
      for (let iz = 0; iz < 5; iz++) {
        const fx = (ix + 0.5) * 4.1;
        const fz = -258.2 - iz * 3.6;
        const tileCol = (ix + iz) % 2 === 0 ? stoneMid : stoneLight;
        mb.addBox(fx, courtY - 0.05, fz, 3.96, 0.10, 3.46, tileCol);
      }
    }
    mb.addDisc(0, courtY + 0.04, -264.6, 3.8, 3.8, 16, stoneDark);
    mb.addDisc(0, courtY + 0.08, -264.6, 3.1, 3.1, 16, bannerBlue, 0.12);
    mb.addDisc(0, courtY + 0.12, -264.6, 1.4, 1.4, 8, gold, 0.30);
    for (let r = 0; r < 4; r++) {
      mb.addBox(0, courtY + 0.10, -264.6, 6.2, 0.03, 0.28, gold, 0.22, (r * Math.PI) / 4);
    }

    // 3. Outer Fortified Curtain Walls + Crenellated Battlements + Snow-Dusted Parapets
    const wallH = 8.4;
    // South Curtain Wall (flanking the 8.2m-wide open South Gatehouse archway!)
    mb.addBox(-13.1, cy + wallH * 0.5, -256.5, 18.0, wallH, 2.2, stoneMid);
    mb.addBox(13.1, cy + wallH * 0.5, -256.5, 18.0, wallH, 2.2, stoneMid);
    // North, West & East Curtain Walls
    mb.addBox(0, cy + wallH * 0.5, -299.5, 44.2, wallH, 2.2, stoneMid);
    mb.addBox(-21.5, cy + wallH * 0.5, -278.0, 2.2, wallH, 44.2, stoneMid);
    mb.addBox(21.5, cy + wallH * 0.5, -278.0, 2.2, wallH, 44.2, stoneMid);
    // Stone cornice trim & snow-dusted merlons around all 4 curtain walls
    for (let mx = -18.5; mx <= 18.5; mx += 3.2) {
      if (Math.abs(mx) > 4.6) {
        mb.addBox(mx, cy + wallH + 0.55, -255.7, 1.5, 1.1, 0.85, stoneLight);
        mb.addBox(mx, cy + wallH + 1.16, -255.7, 1.55, 0.16, 0.90, snowCap);
      }
      mb.addBox(mx, cy + wallH + 0.55, -300.3, 1.5, 1.1, 0.85, stoneLight);
      mb.addBox(mx, cy + wallH + 1.16, -300.3, 1.55, 0.16, 0.90, snowCap);
    }
    for (let mz = -296.5; mz <= -259.5; mz += 3.2) {
      mb.addBox(-22.3, cy + wallH + 0.55, mz, 0.85, 1.1, 1.5, stoneLight);
      mb.addBox(-22.3, cy + wallH + 1.16, mz, 0.90, 0.16, 1.55, snowCap);
      mb.addBox(22.3, cy + wallH + 0.55, mz, 0.85, 1.1, 1.5, stoneLight);
      mb.addBox(22.3, cy + wallH + 1.16, mz, 0.90, 0.16, 1.55, snowCap);
    }

    // 4. Grand South Gatehouse Archway (Twin Portcullis Turrets, Raised Iron Portcullis, Royal Shield Crest & Banners!)
    for (const side of [-1, 1]) {
      const gx = side * 5.2;
      mb.addBox(gx, cy + 5.8, -256.2, 2.8, 11.6, 3.6, stoneLight);
      mb.addBox(gx, cy + 11.8, -256.2, 3.2, 0.55, 4.0, stoneTrim);
      mb.addPyramid(gx, cy + 12.05, -256.2, 2.35, 3.6, 4, roofBlue);
      mb.addOctahedron(gx, cy + 15.9, -256.2, 0.25, 0.45, 0.25, gold, 0.6);
      // Fluttering Frostspire sapphire-and-gold entrance banners on outside & inside of gatehouse
      mb.addBox(gx, cy + 6.4, -254.3, 1.35, 3.8, 0.12, bannerBlue, 0.12);
      mb.addBox(gx, cy + 6.4, -254.22, 0.42, 3.2, 0.08, gold, 0.35);
      // Twin flaming stone brazier pedestals flanking the gate threshold
      mb.addCylinder(side * 4.5, courtY, -254.2, 0.62, 0.52, 1.35, 8, stoneDark);
      mb.addCylinder(side * 4.5, courtY + 1.35, -254.2, 0.68, 0.48, 0.35, 8, iron);
    }
    // High Gatehouse Arch Lintel (y = cy + 6.2..10.4 -> 6.2m tall walk-under clearance!)
    mb.addBox(0, cy + 8.3, -256.2, 9.2, 4.2, 3.2, stoneLight);
    mb.addBox(0, cy + 10.6, -256.2, 9.8, 0.55, 3.6, stoneTrim);
    mb.addBox(0, cy + 10.95, -256.2, 9.8, 0.18, 3.6, snowCap);
    // Raised iron portcullis teeth visible cleanly overhead!
    mb.addBox(0, cy + 5.9, -256.2, 8.2, 0.22, 0.22, iron);
    for (let px = -3.6; px <= 3.61; px += 0.9) {
      mb.addBox(px, cy + 5.45, -256.2, 0.14, 0.95, 0.14, iron);
    }
    // Gilded Frostspire Coat-of-Arms Emblem above the outer gate arch
    mb.addOctahedron(0, cy + 8.3, -254.4, 1.25, 1.45, 0.22, bannerBlue, 0.20);
    mb.addOctahedron(0, cy + 8.3, -254.25, 0.65, 0.85, 0.18, gold, 0.55);

    // 5. Four Towering Corner Bastion Towers with Alpine Conical Slate Spires!
    for (const tx of [-21.5, 21.5]) {
      for (const tz of [-256.5, -299.5]) {
        mb.addCylinder(tx, cy - 2.0, tz, 3.4, 3.1, 15.2, 8, stoneLight);
        mb.addCylinder(tx, cy + 13.0, tz, 3.55, 3.75, 1.1, 8, stoneTrim);
        mb.addPyramid(tx, cy + 14.1, tz, 4.05, 6.2, 8, roofBlue);
        mb.addPyramid(tx, cy + 16.9, tz, 2.25, 3.4, 8, snowCap);
        mb.addOctahedron(tx, cy + 20.6, tz, 0.34, 0.58, 0.34, gold, 0.75);
      }
    }

    // 6. West Courtyard Wing: Garrison Armory Shelter, Weapon Racks, Shields & 2 Archery Practice Targets!
    mb.addBox(-17.8, courtY + 1.85, -264.8, 0.24, 3.7, 0.24, oakDark);
    mb.addBox(-17.8, courtY + 1.85, -269.6, 0.24, 3.7, 0.24, oakDark);
    mb.addBox(-13.6, courtY + 1.60, -264.8, 0.22, 3.2, 0.22, oakDark);
    mb.addBox(-13.6, courtY + 1.60, -269.6, 0.22, 3.2, 0.22, oakDark);
    mb.addBox(-16.2, courtY + 3.55, -267.2, 6.6, 0.28, 6.2, roofTrim, 0, 0);
    mb.addBox(-16.2, courtY + 3.76, -267.2, 6.6, 0.16, 6.2, snowCap, 0, 0);
    // Weapon & Shield Rack under awning + overflowing arrow barrel + wooden supply crates
    mb.addBox(-19.2, courtY + 1.05, -267.2, 0.55, 2.1, 4.4, oakMid);
    for (let wi = -2; wi <= 2; wi++) {
      mb.addCylinder(-18.7, courtY + 0.1, -267.2 + wi * 0.8, 0.05, 0.04, 2.4, 5, oakWarm);
      mb.addPyramid(-18.7, courtY + 2.5, -267.2 + wi * 0.8, 0.14, 0.45, 4, stoneTrim, 0.2);
    }
    for (const sz of [-265.8, -268.6]) {
      mb.addOctahedron(-18.6, courtY + 1.3, sz, 0.16, 0.62, 0.52, bannerBlue, 0.15);
      mb.addOctahedron(-18.52, courtY + 1.3, sz, 0.10, 0.28, 0.24, gold, 0.40);
    }
    mb.addCylinder(-14.6, courtY, -265.6, 0.46, 0.50, 1.05, 10, oakMid);
    mb.addBox(-15.2, courtY + 0.55, -268.8, 1.15, 1.10, 1.15, oakWarm, 0, 0.18);
    // Two Round Straw Archery Practice Targets standing against the West Courtyard wall!
    for (const tz of [-261.2, -263.4]) {
      mb.addBox(-19.4, courtY + 1.05, tz, 0.20, 2.1, 1.0, oakDark);
      mb.addSphere(-19.1, courtY + 1.75, tz, 0.18, 0.82, 0.82, [0.88, 0.78, 0.50]);
      mb.addSphere(-18.98, courtY + 1.75, tz, 0.09, 0.60, 0.60, [0.95, 0.94, 0.90], 0.08);
      mb.addSphere(-18.92, courtY + 1.75, tz, 0.09, 0.38, 0.38, crimson, 0.18);
      mb.addSphere(-18.87, courtY + 1.75, tz, 0.09, 0.18, 0.18, gold, 0.40);
    }

    // 7. East Courtyard Wing: Stone Courtyard Well, Guard Tactical Map Table & Stacked Hearth Wood!
    mb.addCylinder(14.8, courtY, -263.5, 1.65, 1.55, 1.05, 10, stoneLight);
    mb.addDisc(14.8, courtY + 0.75, -263.5, 1.25, 1.25, 10, [0.16, 0.48, 0.68], 0.15);
    mb.addBox(14.8, courtY + 1.9, -264.9, 0.22, 2.4, 0.22, oakDark);
    mb.addBox(14.8, courtY + 1.9, -262.1, 0.22, 2.4, 0.22, oakDark);
    mb.addPyramid(14.8, courtY + 3.05, -263.5, 2.25, 1.5, 4, roofBlue);
    // Guard War-Table with rolled parchment maps, lantern & benches
    mb.addBox(14.5, courtY + 0.92, -269.2, 3.2, 0.16, 1.7, oakMid);
    for (const lx of [13.2, 15.8]) {
      for (const lz of [-269.8, -268.6]) mb.addBox(lx, courtY + 0.44, lz, 0.18, 0.88, 0.18, oakDark);
    }
    mb.addBox(14.5, courtY + 1.02, -269.2, 2.1, 0.04, 1.15, [0.92, 0.86, 0.70], 0.10);
    mb.addOctahedron(15.6, courtY + 1.25, -268.8, 0.16, 0.24, 0.16, [1.0, 0.82, 0.34], 1.55);
    mb.addBox(14.5, courtY + 0.45, -267.8, 2.8, 0.14, 0.48, oakWarm);
    mb.addBox(14.5, courtY + 0.45, -270.6, 2.8, 0.14, 0.48, oakWarm);

    // 8. Broad Ceremonial Stone Staircase Rising from Courtyard (29.14m) into the Grand Great Hall Keep (30.04m)!
    for (let st = 0; st < 5; st++) {
      const frac = st / 4;
      const sy = courtY + frac * (hallY - courtY);
      const sz = -272.2 - frac * 3.2;
      mb.addBox(0, sy - 0.12, sz, 9.8, 0.28, 0.88, st % 2 === 0 ? stoneLight : stoneTrim);
    }
    for (const side of [-1, 1]) {
      mb.addBox(side * 5.1, courtY + 0.85, -273.8, 0.75, 1.7, 3.8, stoneMid);
      mb.addCylinder(side * 5.1, courtY + 1.7, -272.2, 0.52, 0.45, 0.42, 8, iron);
    }

    // 9. THE GRAND GREAT HALL KEEP — FULL ROOFED MEDIEVAL CASTLE INTERIOR (wx: -15..+15, wz: -275.5..-297.2)!
    const hallWallH = 10.6;
    // Raised Ashlar Stone Floor (sub-slab strictly 10cm below tiles -> ZERO Z-fighting!) & Non-Overlapping Crimson/Gold Carpet!
    mb.addBox(0, hallY - 0.58, -286.4, 30.8, 0.96, 22.2, stoneDark);
    for (let ix = -3; ix <= 3; ix++) {
      for (let iz = 0; iz < 5; iz++) {
        mb.addBox(ix * 4.1, hallY - 0.04, -277.6 - iz * 4.1, 3.96, 0.08, 3.96, (ix + iz) % 2 === 0 ? stoneMid : [0.42, 0.46, 0.54]);
      }
    }
    mb.addBox(0, hallY + 0.04, -283.2, 3.88, 0.06, 15.2, crimson, 0.06);
    mb.addBox(-2.08, hallY + 0.04, -283.2, 0.26, 0.06, 15.2, gold, 0.25);
    mb.addBox(2.08, hallY + 0.04, -283.2, 0.26, 0.06, 15.2, gold, 0.25);

    // Great Hall Thick Stone Walls (Open 7.8m-wide Grand Entry Archway on South facade!)
    mb.addBox(-9.8, hallY + hallWallH * 0.5, -275.6, 11.4, hallWallH, 1.4, stoneLight);
    mb.addBox(9.8, hallY + hallWallH * 0.5, -275.6, 11.4, hallWallH, 1.4, stoneLight);
    mb.addBox(0, hallY + 8.35, -275.6, 8.6, 4.5, 1.5, stoneTrim); // Tall 6.1m-clearance Grand Keep Arch lintel
    mb.addBox(0, hallY + hallWallH * 0.5, -297.1, 31.0, hallWallH, 1.4, stoneMid); // North Wall behind Throne
    mb.addBox(-14.9, hallY + hallWallH * 0.5, -286.4, 1.4, hallWallH, 22.8, stoneMid); // West Hall Wall
    mb.addBox(14.9, hallY + hallWallH * 0.5, -286.4, 1.4, hallWallH, 22.8, stoneMid);  // East Hall Wall
    // North & South Gable Triangles supporting the pitched cathedral roof!
    for (const gz of [-275.6, -297.1]) {
      mb.addBox(0, hallY + hallWallH + 1.4, gz, 21.5, 2.8, 1.2, stoneLight);
      mb.addBox(0, hallY + hallWallH + 3.4, gz, 11.5, 1.8, 1.2, stoneLight);
    }

    // Vaulted Pitched Timber-Truss Cathedral Roof + Snow-Capped Exterior Slate Shingles + Hanging Candelabra!
    const roofSteps = 6;
    for (let rs = 0; rs < roofSteps; rs++) {
      const u = rs / (roofSteps - 1);
      const ry = hallY + hallWallH - 0.1 + u * 4.5;
      const rx = 15.6 - u * 13.8;
      const sw = 3.6;
      for (const side of [-1, 1]) {
        mb.addBox(side * rx, ry, -286.4, sw, 0.55, 24.4, oakDark); // Warm dark oak interior ceiling planks
        mb.addBox(side * rx, ry + 0.42, -286.4, sw + 0.2, 0.35, 24.8, roofBlue);
        mb.addBox(side * rx, ry + 0.68, -286.4, sw + 0.1, 0.18, 24.6, snowCap);
      }
    }
    mb.addBox(0, hallY + hallWallH + 4.55, -286.4, 3.8, 0.65, 25.0, roofTrim);
    mb.addBox(0, hallY + hallWallH + 4.98, -286.4, 3.2, 0.22, 24.6, snowCap);
    // 5 Heavy Exposed Oak Interior Ceiling Cross-Beams + 3 Hanging Wrought-Iron Ring Chandeliers!
    for (let bi = 0; bi < 5; bi++) {
      const bz = -277.8 - bi * 4.3;
      mb.addBox(0, hallY + hallWallH - 0.6, bz, 28.8, 0.62, 0.58, oakDark);
      mb.addBox(0, hallY + hallWallH + 1.9, bz, 15.5, 0.48, 0.48, oakDark);
    }
    // 3 Open-Wheel Hollow Wrought-Iron & Gold Ring Chandeliers suspended cleanly high above the nave!
    for (const cz of [-279.8, -285.2, -290.6]) {
      const chY = hallY + 8.35;
      mb.addCylinder(0, chY, cz, 0.06, 0.06, 3.8, 6, iron);
      mb.addBox(0, chY, cz, 3.6, 0.10, 0.12, iron);
      mb.addBox(0, chY, cz, 0.12, 0.10, 3.6, iron);
      const ringR = 1.85;
      for (let seg = 0; seg < 10; seg++) {
        const a = (seg / 10) * Math.PI * 2;
        mb.addBox(Math.cos(a) * ringR, chY, cz + Math.sin(a) * ringR, 0.16, 0.16, 1.24, iron, 0, -a);
      }
      for (let k = 0; k < 6; k++) {
        const ka = (k / 6) * Math.PI * 2;
        const cx = Math.cos(ka) * ringR, cz2 = cz + Math.sin(ka) * ringR;
        mb.addCylinder(cx, chY + 0.08, cz2, 0.08, 0.08, 0.42, 6, [0.96, 0.92, 0.80], 0.3);
        mb.addOctahedron(cx, chY + 0.62, cz2, 0.15, 0.26, 0.15, [1.0, 0.84, 0.32], 1.85);
      }
    }

    // 6 Tall Fluted Interior Nave Pillars + Heraldic Sapphire/Gold Tapestry Banners + Wall Sconce Bowls!
    for (const side of [-1, 1]) {
      const px = side * 8.2;
      for (const pz of [-279.5, -285.0, -290.5]) {
        mb.addBox(px, hallY + 0.42, pz, 1.85, 0.84, 1.85, stoneDark);
        mb.addCylinder(px, hallY + 0.84, pz, 0.72, 0.64, hallWallH - 1.75, 10, stoneLight);
        mb.addBox(px, hallY + hallWallH - 0.85, pz, 1.95, 0.65, 1.95, stoneTrim);
        // Hanging Cobalt-and-Gold Frostspire Banner high on the pillar (clear of wall sconce below!)
        const bx = px - side * 0.76;
        mb.addBox(bx, hallY + 6.95, pz, 0.10, 3.7, 1.35, bannerBlue, 0.15);
        mb.addBox(bx - side * 0.04, hallY + 6.95, pz, 0.06, 3.1, 0.38, gold, 0.40);
        mb.addBox(bx, hallY + 8.85, pz, 0.16, 0.16, 1.65, gold, 0.35);
        // Iron wall sconce fire bowl mounted mid-pillar
        mb.addBox(px - side * 0.92, hallY + 3.15, pz, 0.48, 0.14, 0.18, iron);
        mb.addCylinder(px - side * 1.12, hallY + 3.12, pz, 0.28, 0.18, 0.28, 8, iron);
      }
    }

    // Luminous Stained-Glass Clerestory Windows along East & West Great Hall Walls!
    for (const side of [-1, 1]) {
      const wx = side * 14.12;
      for (const wz of [-279.5, -289.5]) {
        mb.addBox(wx, hallY + 5.8, wz, 0.28, 4.6, 2.6, stoneDark);
        mb.addBox(wx - side * 0.08, hallY + 5.8, wz, 0.14, 4.0, 2.0, [0.34, 0.76, 1.0], 1.25);
        mb.addBox(wx - side * 0.12, hallY + 6.5, wz, 0.10, 1.4, 0.9, gold, 1.45);
        mb.addBox(wx - side * 0.14, hallY + 5.8, wz, 0.10, 4.1, 0.14, iron);
        mb.addBox(wx - side * 0.14, hallY + 5.8, wz, 0.10, 0.14, 2.1, iron);
      }
    }

    // Twin Massive Carved Stone Hearth Fireplaces (East & West Walls at wz = -284.5 — Interactive Full Heal!)
    for (const side of [-1, 1]) {
      const hx = side * 13.7;
      mb.addBox(hx, hallY + 0.22, -284.5, 2.0, 0.44, 4.8, stoneDark);       // Hearthstone base
      mb.addBox(hx, hallY + 1.85, -286.4, 1.8, 3.2, 1.0, stoneLight);       // North hearth jamb
      mb.addBox(hx, hallY + 1.85, -282.6, 1.8, 3.2, 1.0, stoneLight);       // South hearth jamb
      mb.addBox(hx, hallY + 3.65, -284.5, 2.1, 0.55, 5.2, oakDark);         // Heavy carved oak mantel
      mb.addBox(hx + side * 0.35, hallY + 7.2, -284.5, 1.3, 6.8, 3.6, stoneMid); // Chimney breast
      // Charred hearth logs & glowing ember bed inside firebox
      mb.addBox(hx - side * 0.15, hallY + 0.55, -284.5, 0.75, 0.24, 2.1, [0.95, 0.34, 0.08], 1.35);
      mb.addCylinder(hx - side * 0.10, hallY + 0.62, -285.0, 0.18, 0.16, 1.1, 6, oakDark, 0, 0.5);
      mb.addCylinder(hx - side * 0.10, hallY + 0.62, -284.0, 0.18, 0.16, 1.1, 6, oakDark, 0, -0.4);
      // Crossed heraldic crest & shield above fireplace mantel
      mb.addOctahedron(hx - side * 0.45, hallY + 5.2, -284.5, 0.16, 0.85, 0.72, bannerBlue, 0.20);
      mb.addOctahedron(hx - side * 0.54, hallY + 5.2, -284.5, 0.10, 0.40, 0.34, gold, 0.55);
    }

    // Long Carved Oak Royal Banquet Tables, Benches, Golden Goblets & Candelabra in Both Side Aisles!
    for (const side of [-1, 1]) {
      const tx = side * 11.4;
      for (const tz of [-279.5, -289.5]) {
        mb.addBox(tx, hallY + 0.94, tz, 2.1, 0.16, 4.2, oakMid);
        mb.addBox(tx, hallY + 1.05, tz, 0.82, 0.04, 3.9, crimson);
        mb.addBox(tx, hallY + 0.46, tz - 1.5, 1.6, 0.92, 0.26, oakDark);
        mb.addBox(tx, hallY + 0.46, tz + 1.5, 1.6, 0.92, 0.26, oakDark);
        // Wooden benches flanking each table
        mb.addBox(tx - side * 1.48, hallY + 0.48, tz, 0.48, 0.14, 3.8, oakWarm);
        mb.addBox(tx - side * 1.48, hallY + 0.24, tz - 1.3, 0.42, 0.46, 0.20, oakDark);
        mb.addBox(tx - side * 1.48, hallY + 0.24, tz + 1.3, 0.42, 0.46, 0.20, oakDark);
        // Feast tableware: gleaming golden goblets, silver platters & glowing table candle!
        for (const gz of [-1.2, 0.0, 1.2]) {
          mb.addCylinder(tx - side * 0.45, hallY + 1.04, tz + gz, 0.10, 0.14, 0.28, 7, gold, 0.45);
          mb.addDisc(tx + side * 0.35, hallY + 1.06, tz + gz, 0.26, 0.26, 8, stoneTrim, 0.20);
        }
        mb.addCylinder(tx, hallY + 1.05, tz, 0.07, 0.07, 0.44, 6, [0.98, 0.94, 0.82], 0.35);
        mb.addOctahedron(tx, hallY + 1.58, tz, 0.12, 0.20, 0.12, [1.0, 0.82, 0.30], 1.85);
      }
    }

    // 10. ELEVATED 3-STEP SOVEREIGN'S DAIS, FROSTSPIRE HIGH THRONE, TREASURE CHESTS & ROSE WINDOW!
    for (let st = 0; st < 3; st++) {
      const sy = hallY + (st + 1) * 0.265;
      mb.addBox(0, sy - 0.135, -293.6 + (2 - st) * 0.52, 12.6 - st * 0.4, 0.27, 6.2 - st * 0.55, st % 2 === 0 ? stoneLight : stoneTrim);
    }
    mb.addBox(0, daisY + 0.025, -293.6, 5.4, 0.04, 4.6, gold, 0.28);
    mb.addBox(0, daisY + 0.065, -293.6, 4.9, 0.04, 4.1, crimson, 0.08);
    // Ornate Carved High-Backed Frostspire Sovereign's Throne (exact ergonomic seat depth so King Kael's knees & boots hang cleanly in front!)
    mb.addBox(0, daisY + 0.45, -294.25, 2.3, 0.90, 1.25, stoneDark);
    mb.addBox(0, daisY + 0.96, -294.22, 1.85, 0.24, 1.18, crimson, 0.10);    // Plush velvet seat cushion
    mb.addBox(0, daisY + 2.55, -294.95, 2.2, 3.8, 0.42, stoneDark);         // Tall Gothic stone throne backrest
    mb.addBox(0, daisY + 2.45, -294.68, 1.65, 2.85, 0.16, crimson, 0.12);   // Velvet back cushion
    mb.addBox(0, daisY + 4.60, -294.95, 2.45, 0.26, 0.52, gold, 0.55);      // Gilded crown cornice
    mb.addPyramid(0, daisY + 4.72, -294.95, 0.65, 1.45, 4, gold, 0.65);     // Center throne spire
    for (const side of [-1, 1]) {
      mb.addBox(side * 1.05, daisY + 1.32, -294.25, 0.34, 0.72, 1.32, gold, 0.42); // Gilded armrests
      mb.addPyramid(side * 0.95, daisY + 4.72, -294.95, 0.36, 0.95, 4, gold, 0.55);
      // Flanking Gilded Royal Treasure Chests & Frostspire Standards beside the Throne!
      mb.addBox(side * 3.1, daisY + 0.45, -294.6, 1.35, 0.85, 0.88, oakDark);
      mb.addBox(side * 3.1, daisY + 0.92, -294.6, 1.42, 0.22, 0.94, gold, 0.50);
      mb.addBox(side * 3.1, daisY + 0.52, -294.14, 0.24, 0.32, 0.10, gold, 0.65);
      mb.addCylinder(side * 4.8, daisY, -294.9, 0.08, 0.07, 5.4, 6, gold, 0.35);
      mb.addBox(side * 4.8, daisY + 3.7, -294.75, 1.15, 2.8, 0.10, bannerBlue, 0.18);
      mb.addOctahedron(side * 4.8, daisY + 3.7, -294.66, 0.34, 0.48, 0.08, gold, 0.55);
    }
    // Giant Glowing Stained-Glass Rose Window high on the North Wall behind the Throne!
    mb.addCylinder(0, hallY + 6.9, -296.3, 2.85, 2.85, 0.24, 16, stoneDark, 0, 0);
    mb.addSphere(0, hallY + 7.0, -296.26, 2.65, 2.65, 0.16, [0.24, 0.72, 1.0], 1.35);
    mb.addSphere(0, hallY + 7.0, -296.18, 1.72, 1.72, 0.16, gold, 1.50);
    mb.addSphere(0, hallY + 7.0, -296.10, 0.85, 0.85, 0.16, [0.85, 0.24, 0.38], 1.55);
    for (let k = 0; k < 8; k++) {
      const ka = (k / 8) * Math.PI * 2;
      mb.addBox(Math.cos(ka) * 1.35, hallY + 7.0 + Math.sin(ka) * 1.35, -296.08, 0.12, 2.5, 0.12, iron, 0, 0);
    }
  }

  for (let i = 0; i < 64; i++) {
    const mx = 56 + hash2(i, 71) * 92, mz = -142 + hash2(i, 83) * 168;
    const [wx, wz] = toWorld(mx, mz);
    if (isPointOnMireDock(wx, wz, 5.5)) continue;
    if (Math.hypot(mx - 116, mz + 24) < 14) continue;
    if (mx < 70 && mz < -46) continue;
    addMangroveTree(mb, wx, getHeight(wx, wz) - 0.15, wz, 1.1 + hash2(i, 91) * 0.7);
  }

  // Great Conduit Stonehenge Crater: Carved stepped monoliths, beveled trilithons & inlaid circular ritual dais!
  const craterFloorY = getHeight(0, 0), hengeR = 23;
  // 3-tier octagonal stepped ritual stone floor + 8 glowing radial rune conduits!
  mb.addCylinder(0, craterFloorY - 0.3, 0, 12.2, 11.4, 0.65, 16, [0.22, 0.25, 0.31]);
  mb.addCylinder(0, craterFloorY + 0.35, 0, 8.8, 8.2, 0.45, 16, [0.27, 0.30, 0.37]);
  for (let r = 0; r < 8; r++) {
    const ra = (r / 8) * Math.PI * 2;
    mb.addBox(Math.cos(ra) * 15.2, craterFloorY + 0.14, Math.sin(ra) * 15.2, 11.5, 0.12, 0.38, [0.26, 0.88, 1.0], 0.75, -ra);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, sx = Math.cos(a) * hengeR, sz = Math.sin(a) * hengeR, sy = getHeight(sx, sz);
    const hStone = i === 3 ? 6.6 : 9.0;
    const rot = a + (i === 3 ? 0.18 : 0);
    // Stepped stone plinth + tapered hexagonal carved megalith + overhanging stone cap
    mb.addCylinder(sx, sy - 0.4, sz, 2.5, 2.1, 1.1, 6, [0.22, 0.24, 0.29], 0, rot);
    mb.addCylinder(sx, sy + 0.65, sz, 1.85, 1.38, hStone - 1.1, 6, [0.28, 0.31, 0.37], 0, rot);
    mb.addCylinder(sx, sy + hStone - 0.55, sz, 1.48, 1.72, 0.55, 6, [0.33, 0.36, 0.42], 0, rot);
    // Glowing cyan rune channel carved down the inner face of every monolith!
    mb.addBox(sx * 0.925, sy + hStone * 0.52, sz * 0.925, 0.36, hStone * 0.44, 0.46, [0.28, 0.92, 1.0], 1.05, a);
    mb.addOctahedron(sx * 0.91, sy + hStone * 0.72, sz * 0.91, 0.32, 0.52, 0.32, [0.55, 0.98, 1.0], 1.35, a);
    if (i === 0 || i === 4 || i === 8) {
      const aN = ((i + 1) / 10) * Math.PI * 2;
      const midX = (sx + Math.cos(aN) * hengeR) * 0.5;
      const midZ = (sz + Math.sin(aN) * hengeR) * 0.5;
      const midA = (a + aN) * 0.5;
      mb.addBox(midX, sy + 9.25, midZ, 2.4, 1.35, 15.8, [0.30, 0.33, 0.40], 0, midA);
      mb.addBox(midX, sy + 10.05, midZ, 2.8, 0.42, 16.4, [0.36, 0.39, 0.46], 0, midA);
      mb.addBox(midX * 0.97, sy + 9.25, midZ * 0.97, 0.32, 0.36, 12.2, [0.30, 0.90, 1.0], 0.95, midA);
    }
  }
  // Ornate central Conduit Altar beneath the Portal
  mb.addCylinder(0, craterFloorY + 0.75, 0, 3.2, 2.5, 1.2, 8, [0.26, 0.29, 0.36], 0, 0.3);
  mb.addCylinder(0, craterFloorY + 1.95, 0, 1.6, 1.2, 0.55, 8, [0.36, 0.88, 1.0], 1.05, 0.3);

  // Ancient Verdant Canopy Mother-Tree (fluted root buttresses + layered emerald canopy!)
  const [canX, canZ] = toWorld(118, 108);
  const canY = getHeight(canX, canZ);
  mb.addCylinder(canX, canY - 0.5, canZ, 4.2, 2.6, 14.5, 8, [0.32, 0.19, 0.11]);
  for (let r = 0; r < 6; r++) {
    const a = (r / 6) * Math.PI * 2;
    mb.addCylinder(canX + Math.cos(a) * 3.4, canY - 0.5, canZ + Math.sin(a) * 3.4, 1.4, 0.5, 4.8, 6, [0.28, 0.17, 0.10], 0, a);
  }
  mb.addPyramid(canX, canY + 11.2, canZ, 13.5, 8.2, 9, [0.13, 0.38, 0.19]);
  mb.addPyramid(canX, canY + 15.8, canZ, 9.8, 7.6, 8, [0.17, 0.46, 0.23]);
  mb.addPyramid(canX, canY + 20.2, canZ, 5.8, 6.2, 7, [0.22, 0.54, 0.27]);

  // Groves across all biomes + dense Deep Woods ring around Sparrow's starting glade (58, 100)
  const canopyGroves = [[60, 44], [84, 52], [112, 42], [136, 56], [70, 82], [96, 74], [122, 82], [140, 106], [78, 118], [104, 128], [132, 134], [54, 102]];
  for (let i = 0; i < 700; i++) {
    const g = canopyGroves[i % canopyGroves.length];
    const ang = hash2(i, 19) * Math.PI * 2;
    const rad = Math.pow(hash2(i, 23), 0.72) * 28;
    const dx = g[0] + Math.cos(ang) * rad, dz = g[1] + Math.sin(ang) * rad;
    if (dx < 34 || dz < 18 || Math.hypot(dx - 118, dz - 108) < 12 || Math.hypot(dx - 60, dz - 96) < 8.5 || ringRoadDistD(dx, dz) < 5.0) continue;
    const [wx, wz] = toWorld(dx, dz);
    if (isPointOnMireDock(wx, wz, 1.5) || isPointInFrostCastle(wx, wz, 4.5)) continue;
    if (ROADSIDE_GAMBLERS.some((gm) => Math.hypot(wx - gm.tableX, wz - gm.tableZ) < 4.8)) continue;
    const wy = getHeight(wx, wz);
    const s = 0.60 + Math.pow(hash2(i, 41), 1.35) * 2.0;
    const tint = (hash2(i, 61) - 0.5) * 0.08;
    addDetailedPineTree(mb, wx, wy, wz, s, [0.27 + tint * 0.3, 0.17, 0.10], [0.13 + tint * 0.5, 0.37 + tint, 0.18 + tint * 0.3]);
  }
  // Extra lush forest ring encircling the Deep Woods Boar Glade (58, 100)
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + hash2(i, 311) * 0.18;
    const r = 10.5 + hash2(i, 317) * 14.0;
    const dx = 60 + Math.cos(a) * r, dz = 96 + Math.sin(a) * r;
    const [wx, wz] = toWorld(dx, dz);
    if (isPointOnMireDock(wx, wz, 1.5) || isPointInFrostCastle(wx, wz, 4.5)) continue;
    if (ROADSIDE_GAMBLERS.some((gm) => Math.hypot(wx - gm.tableX, wz - gm.tableZ) < 4.8)) continue;
    const wy = getHeight(wx, wz);
    const s = 1.15 + hash2(i, 331) * 1.35;
    addDetailedPineTree(mb, wx, wy, wz, s, [0.26, 0.16, 0.09], [0.13, 0.36, 0.17]);
  }
  const plainsCopses = [[-16, 62], [22, 68], [-28, 108], [26, 106], [42, 34], [-48, 72], [44, 96], [-18, 42], [-66, 98], [-58, 48], [32, 132], [-24, 134], [48, 12], [-44, 124]];
  for (let i = 0; i < 520; i++) {
    const c = plainsCopses[i % plainsCopses.length];
    const ang = hash2(i, 13) * Math.PI * 2;
    const rad = Math.pow(hash2(i, 37), 0.7) * 26;
    const dx = c[0] + Math.cos(ang) * rad, dz = c[1] + Math.sin(ang) * rad;
    if ((dx > 34 && dz > 16) || (dx > 38 && dz < 32) || dx < -64) continue;
    if (Math.hypot(dx, dz) < 33 || Math.hypot(dx + 38, dz - 92) < 14 || Math.hypot(dx, dz - 108) < 14 || ringRoadDistD(dx, dz) < 5.4) continue;
    const [wx, wz] = toWorld(dx, dz);
    if (isPointOnMireDock(wx, wz, 1.5) || isPointInFrostCastle(wx, wz, 4.5)) continue;
    if (ROADSIDE_GAMBLERS.some((gm) => Math.hypot(wx - gm.tableX, wz - gm.tableZ) < 4.8)) continue;
    const wy = getHeight(wx, wz);
    if (wy > 28) continue;
    const s = 0.55 + Math.pow(hash2(i, 53), 1.3) * 1.75;
    const tint = (hash2(i, 67) - 0.5) * 0.08;
    addDetailedPineTree(mb, wx, wy, wz, s, [0.30, 0.19, 0.11], [0.16 + tint * 0.4, 0.39 + tint, 0.18]);
  }
  for (let i = 0; i < 240; i++) {
    const dx = -52 + hash2(i, 131) * 104, dz = -140 + hash2(i, 137) * 86;
    if (Math.hypot(dx, dz + 118) < 18 || Math.hypot(dx + 32, dz + 106) < 14 || ringRoadDistD(dx, dz) < 5.2) continue;
    const [wx, wz] = toWorld(dx, dz);
    if (isPointOnMireDock(wx, wz, 1.5) || isPointInFrostCastle(wx, wz, 4.5)) continue;
    if (ROADSIDE_GAMBLERS.some((gm) => Math.hypot(wx - gm.tableX, wz - gm.tableZ) < 4.8)) continue;
    const wy = getHeight(wx, wz);
    if (wy < 9 || wy > 38) continue;
    const s = 0.65 + hash2(i, 149) * 1.5;
    addDetailedPineTree(mb, wx, wy, wz, s, [0.24, 0.18, 0.14], [0.14, 0.30, 0.24], true);
  }
  for (let i = 0; i < 80; i++) {
    const a = (i / 80) * Math.PI * 2 + 0.2;
    const r = 13 + (i % 5) * 4.2 + (i > 36 ? 12 : 0);
    const dx = -122 + Math.cos(a) * r, dz = 4 + Math.sin(a) * r;
    if (Math.hypot(dx + 122, dz - 4) < 13 || ringRoadDistD(dx, dz) < 5.0) continue;
    const [wx, wz] = toWorld(dx, dz);
    if (isPointOnMireDock(wx, wz, 1.5) || isPointInFrostCastle(wx, wz, 4.5)) continue;
    if (ROADSIDE_GAMBLERS.some((gm) => Math.hypot(wx - gm.tableX, wz - gm.tableZ) < 4.8)) continue;
    const wy = getHeight(wx, wz);
    if (wy < 0.8 || wy > 24) continue;
    const s = 0.85 + hash2(i, 163) * 1.05;
    addDetailedPalmTree(mb, wx, wy, wz, s, hash2(i, 173));
  }

  // ---- DETAILED DESERT LANDMARKS, MONUMENTS, OASES & SCENIC SANDSTONE FORMATIONS ----
  // 1. Sunken Sun-Spire Ruins (-132, -54): Intricate Stepped Sandstone Temple, Grand Staircase, Fluted Colonnade & Solar Apex!
  {
    const [px, pz] = toWorld(-132, -54);
    const py = getHeight(px, pz);
    const sand1 = [0.78, 0.54, 0.30], sand2 = [0.85, 0.62, 0.36], sand3 = [0.92, 0.72, 0.44], trim = [0.66, 0.42, 0.22];
    // 3 stepped temple tiers with carved overhanging cornice ledges & corner buttresses!
    mb.addBox(px, py + 2.2, pz, 26.5, 4.6, 26.5, sand1);
    mb.addBox(px, py + 4.55, pz, 27.6, 0.55, 27.6, trim);
    mb.addBox(px, py + 6.4, pz, 19.0, 3.6, 19.0, sand2);
    mb.addBox(px, py + 8.30, pz, 20.0, 0.48, 20.0, trim);
    mb.addBox(px, py + 10.0, pz, 12.2, 3.2, 12.2, sand3);
    mb.addBox(px, py + 11.75, pz, 13.0, 0.42, 13.0, trim);
    // 4 Corner Gilded Obelisk Finials on the upper terrace!
    for (const sx of [-5.2, 5.2]) {
      for (const sz of [-5.2, 5.2]) {
        mb.addCylinder(px + sx, py + 11.9, pz + sz, 0.85, 0.45, 3.8, 4, sand2, 0, 0.78);
        mb.addPyramid(px + sx, py + 15.7, pz + sz, 0.62, 1.3, 4, [1.0, 0.84, 0.30], 0.45);
      }
    }
    // Monumental 10-step Grand Eastern Staircase with flanked sandstone balustrades!
    for (let st = 0; st < 10; st++) {
      const frac = st / 9;
      const sx = px + 14.5 - frac * 8.2;
      const sy = py + 0.55 + frac * 10.6;
      mb.addBox(sx, sy, pz, 1.4, 1.1, 6.2, st % 2 === 0 ? sand2 : sand3);
    }
    mb.addBox(px + 10.4, py + 6.2, pz - 3.4, 9.2, 1.4, 0.85, trim, 0, 0);
    mb.addBox(px + 10.4, py + 6.2, pz + 3.4, 9.2, 1.4, 0.85, trim, 0, 0);
    // Sculpted Pyramid Crown + Ornate Floating Faceted Golden Sun-Crystal!
    mb.addPyramid(px, py + 11.9, pz, 7.6, 10.6, 4, [0.92, 0.74, 0.38], 0.16);
    mb.addCylinder(px, py + 22.1, pz, 1.4, 1.1, 1.0, 8, trim);
    mb.addOctahedron(px, py + 25.4, pz, 1.8, 3.2, 1.8, [1.0, 0.89, 0.34], 1.45, 0.4);
    // Fluted Cylindrical Colonnade Pillars with stepped plinths & wide capitals!
    for (let k = 0; k < 6; k++) {
      const side = k % 2 === 0 ? -1 : 1;
      const stepIdx = Math.floor(k / 2);
      const cx = px + 18.2 + stepIdx * 6.8;
      const cz = pz + side * 6.4;
      const cy = getHeight(cx, cz);
      const hCol = k === 3 ? 5.2 : k === 4 ? 7.4 : 9.6;
      mb.addBox(cx, cy + 0.5, cz, 2.6, 1.0, 2.6, trim);
      mb.addCylinder(cx, cy + 0.95, cz, 1.05, 0.86, hCol - 1.2, 10, sand2);
      mb.addCylinder(cx, cy + hCol - 0.3, cz, 0.92, 1.38, 0.75, 10, sand3);
      mb.addBox(cx, cy + hCol + 0.55, cz, 2.6, 0.45, 2.6, trim);
    }
    // Ornate Twin-Lintel Sun Gate with glowing Solar Disc Emblem!
    const ax = px + 18.2, ay = getHeight(ax, pz);
    mb.addBox(ax, ay + 10.4, pz, 2.4, 1.4, 15.6, sand3);
    mb.addBox(ax, ay + 11.5, pz, 2.9, 0.65, 16.4, trim);
    mb.addSphere(ax + 1.1, ay + 10.6, pz, 0.45, 1.25, 1.25, [1.0, 0.86, 0.30], 1.15);
  }

  // 2. Whispering Sandstone Arch (-128, 46): 11-Segment Sculpted Parabolic Natural Arch + Sedimentary Rock Buttresses!
  {
    const [mx, mz] = toWorld(-128, 46);
    const my = getHeight(mx, mz);
    const archCol = [0.72, 0.38, 0.21], archTop = [0.80, 0.46, 0.25], archDark = [0.58, 0.28, 0.16];
    // Tapered layered canyon buttresses on east & west shores
    mb.addCylinder(mx - 15.5, my - 1.0, mz, 4.6, 3.0, 10.2, 7, archDark);
    mb.addCylinder(mx + 15.5, my - 1.0, mz, 4.6, 3.0, 10.2, 7, archDark);
    // 11 smooth overlapping arch stones forming a graceful natural sandstone curve!
    for (let s = 0; s <= 10; s++) {
      const u = (s / 10) * 2 - 1; // -1..+1
      const ax = mx + u * 15.2;
      const ay = my + 8.6 + (1 - u * u) * 9.8;
      const thick = 3.2 + Math.abs(u) * 1.4;
      mb.addCylinder(ax, ay - thick * 0.5, mz, thick * 0.85, thick * 0.78, thick, 7, s % 2 === 0 ? archCol : archTop, 0, u * 0.4);
    }
    // Secondary graceful curved northern arch framing the oasis water
    for (let s = 0; s <= 6; s++) {
      const u = (s / 6) * 2 - 1;
      const ax = mx + u * 6.8;
      const ay = my + 4.8 + (1 - u * u) * 5.8;
      mb.addCylinder(ax, ay - 1.3, mz - 19.0, 2.0, 1.75, 2.8, 7, s % 2 === 0 ? archCol : archTop, 0, u * 0.35);
    }
    mb.addCylinder(mx - 6.8, my - 0.8, mz - 19.0, 2.5, 1.8, 6.0, 7, archDark);
    mb.addCylinder(mx + 6.8, my - 0.8, mz - 19.0, 2.5, 1.8, 6.0, 7, archDark);
  }

  // 3. Desert Palm Groves around Mirage Oasis (-128, 46) and Red-Dune Spring (-114, -94)
  for (const [cxD, czD, count, rMin, rSpan, seed] of [
    [-128, 46, 34, 10.5, 9.5, 731],
    [-114, -94, 24, 7.5, 7.5, 757],
  ]) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + hash2(i, seed) * 0.3;
      const r = rMin + hash2(i, seed + 13) * rSpan;
      const dx = cxD + Math.cos(a) * r, dz = czD + Math.sin(a) * r;
      if (ringRoadDistD(dx, dz) < 4.5) continue;
      const [wx, wz] = toWorld(dx, dz);
      const wy = getHeight(wx, wz);
      const s = 0.85 + hash2(i, seed + 29) * 1.1;
      addDetailedPalmTree(mb, wx, wy, wz, s, hash2(i, seed + 41));
    }
  }

  // 4. Sculpted Multi-Tier Red-Rock Sandstone Hoodoos / Spires & Rounded Saguaro Cacti across NW & SW Desert!
  for (let i = 0; i < 42; i++) {
    const dx = -56 - hash2(i, 811) * 86;
    const dz = -132 + hash2(i, 823) * 252;
    if (ringRoadDistD(dx, dz) < 6.5) continue;
    if (Math.hypot(dx + 112, dz + 14) < 24 || Math.hypot(dx + 102, dz + 86) < 22 || Math.hypot(dx + 98, dz - 74) < 22) continue;
    if (Math.hypot(dx + 132, dz + 54) < 22 || Math.hypot(dx + 128, dz - 46) < 18 || Math.hypot(dx + 74, dz - 108) < 26) continue;
    const [wx, wz] = toWorld(dx, dz);
    if (isPointOnMireDock(wx, wz, 1.5) || isPointInFrostCastle(wx, wz, 4.5)) continue;
    if (ROADSIDE_GAMBLERS.some((gm) => Math.hypot(wx - gm.tableX, wz - gm.tableZ) < 4.8)) continue;
    const wy = getHeight(wx, wz);
    const s = 0.9 + hash2(i, 839) * 1.6;
    const rot = hash2(i, 863) * 3.14;
    const rock = [0.68 + hash2(i, 853) * 0.10, 0.35 + hash2(i, 857) * 0.08, 0.20];
    const cap = [rock[0] + 0.09, rock[1] + 0.07, rock[2] + 0.04];
    mb.addCylinder(wx, wy - 0.4, wz, 2.3 * s, 1.35 * s, 2.4 * s, 7, [rock[0] * 0.88, rock[1] * 0.85, rock[2] * 0.85], 0, rot);
    mb.addCylinder(wx, wy + 1.9 * s, wz, 1.25 * s, 1.65 * s, 2.8 * s, 7, rock, 0, rot + 0.4);
    mb.addCylinder(wx, wy + 4.6 * s, wz, 2.4 * s, 1.8 * s, 1.45 * s, 7, cap, 0, rot + 0.8);
  }
  for (let i = 0; i < 56; i++) {
    const dx = -52 - hash2(i, 907) * 88;
    const dz = -126 + hash2(i, 919) * 246;
    if (ringRoadDistD(dx, dz) < 5.5) continue;
    if (Math.hypot(dx + 112, dz + 14) < 22 || Math.hypot(dx + 102, dz + 86) < 19 || Math.hypot(dx + 98, dz - 74) < 19) continue;
    if (Math.hypot(dx + 74, dz - 108) < 26 || Math.hypot(dx + 128, dz - 46) < 16) continue;
    const [wx, wz] = toWorld(dx, dz);
    if (isPointOnMireDock(wx, wz, 1.5) || isPointInFrostCastle(wx, wz, 4.5)) continue;
    if (ROADSIDE_GAMBLERS.some((gm) => Math.hypot(wx - gm.tableX, wz - gm.tableZ) < 4.8)) continue;
    const wy = getHeight(wx, wz);
    const s = 0.8 + hash2(i, 929) * 0.8;
    const rot = hash2(i, 941) * Math.PI;
    const cac = [0.22, 0.46, 0.22];
    mb.addCylinder(wx, wy - 0.1, wz, 0.34 * s, 0.28 * s, 3.6 * s, 7, cac, 0, rot);
    mb.addSphere(wx, wy + 3.5 * s, wz, 0.28 * s, 0.26 * s, 0.28 * s, cac);
    mb.addCylinder(wx + Math.cos(rot) * 0.65 * s, wy + 1.55 * s, wz + Math.sin(rot) * 0.65 * s, 0.22 * s, 0.19 * s, 1.45 * s, 6, cac);
    mb.addCylinder(wx - Math.cos(rot) * 0.60 * s, wy + 1.25 * s, wz - Math.sin(rot) * 0.60 * s, 0.21 * s, 0.18 * s, 1.25 * s, 6, cac);
  }
  return mb.upload();
}

function buildWaterMesh() {
  const mb = new MeshBuilder();
  const wy = -0.30 * HEIGHT_SCALE;
  const [x0, z0] = toWorld(50, -148), [x1, z1] = toWorld(154, 28);
  const sc = [0.09, 0.38, 0.36];
  mb.pushTri([x0, wy, z0], [x0, wy, z1], [x1, wy, z1], sc, 0.10, [0, 1, 0]);
  mb.pushTri([x0, wy, z0], [x1, wy, z1], [x1, wy, z0], sc, 0.10, [0, 1, 0]);
  const [ox, oz] = toWorld(-122, 4); mb.addDisc(ox, 1.2 * HEIGHT_SCALE, oz, 32, 32, 28, [0.16, 0.68, 0.74], 0.12);
  const [mx, mz] = toWorld(-128, 46); mb.addDisc(mx, 3.1 * HEIGHT_SCALE, mz, 22, 22, 28, [0.14, 0.74, 0.78], 0.14);
  const [nx, nz] = toWorld(-114, -94); mb.addDisc(nx, 6.2 * HEIGHT_SCALE, nz, 15, 15, 24, [0.18, 0.70, 0.76], 0.12);
  const [fx, fz] = toWorld(-32, -106); mb.addDisc(fx, 11.0 * HEIGHT_SCALE, fz, 26, 26, 28, [0.22, 0.60, 0.84], 0.08);
  const [px, pz] = toWorld(-38, 92); mb.addDisc(px, 1.6 * HEIGHT_SCALE, pz, 23, 23, 24, [0.18, 0.54, 0.72], 0.08);
  return mb.upload();
}

function buildStarMesh() {
  const mb = new MeshBuilder();
  const starCols = [[1.0, 0.98, 0.92], [0.82, 0.90, 1.0], [1.0, 0.90, 0.72]];
  for (let i = 0; i < 260; i++) {
    const theta = hash2(i, 101) * Math.PI * 2;
    const phi = 0.14 + hash2(i, 203) * 1.32;
    const r = 320;
    const x = Math.cos(theta) * Math.cos(phi) * r;
    const y = Math.sin(phi) * r;
    const z = Math.sin(theta) * Math.cos(phi) * r;
    const s = 0.55 + hash2(i, 307) * 0.85;
    const col = starCols[i % starCols.length];
    mb.pushTri([x - s, y, z], [x, y + s, z], [x + s, y, z], col, 1.8, [0, 1, 0]);
    mb.pushTri([x - s, y, z], [x + s, y, z], [x, y - s, z], col, 1.8, [0, 1, 0]);
  }
  return mb.upload();
}

// Crisp vibrant cerulean-to-sky-blue daytime gradient dome (zero muddy brown haze!)
function buildDaySkyDomeMesh() {
  const mb = new MeshBuilder();
  const r = 380, segs = 32;
  const bands = [
    { phi: -0.22, col: [0.68, 0.87, 0.99] },
    { phi:  0.00, col: [0.64, 0.85, 0.99] },
    { phi:  0.18, col: [0.44, 0.74, 0.98] },
    { phi:  0.46, col: [0.24, 0.58, 0.95] },
    { phi:  0.90, col: [0.14, 0.44, 0.89] },
    { phi:  1.56, col: [0.10, 0.36, 0.82] },
  ];
  const nUp = [0, 1, 0];
  for (let bi = 0; bi < bands.length - 1; bi++) {
    const b0 = bands[bi], b1 = bands[bi + 1];
    const cp0 = Math.cos(b0.phi), sp0 = Math.sin(b0.phi);
    const cp1 = Math.cos(b1.phi), sp1 = Math.sin(b1.phi);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const v00 = [Math.cos(a0) * cp0 * r, sp0 * r, Math.sin(a0) * cp0 * r];
      const v10 = [Math.cos(a1) * cp0 * r, sp0 * r, Math.sin(a1) * cp0 * r];
      const v01 = [Math.cos(a0) * cp1 * r, sp1 * r, Math.sin(a0) * cp1 * r];
      const v11 = [Math.cos(a1) * cp1 * r, sp1 * r, Math.sin(a1) * cp1 * r];
      mb.pushTriSmooth(v00, v01, v11, nUp, nUp, nUp, b0.col, b1.col, b1.col, 1.0, 1.0, 1.0);
      mb.pushTriSmooth(v00, v11, v10, nUp, nUp, nUp, b0.col, b1.col, b0.col, 1.0, 1.0, 1.0);
    }
  }
  // Radiant golden daytime sun disc high in the blue sky!
  const sx = 0.55 * 340, sy = 0.72 * 340, sz = 0.32 * 340;
  mb.addSphere(sx, sy, sz, 22, 22, 22, [1.0, 0.97, 0.84], 1.6);
  return mb.upload();
}

// Soft sculpted 3D drifting cumulus cloud clusters floating across the blue daytime sky!
function buildCloudMesh() {
  const mb = new MeshBuilder();
  const topCol = [0.99, 0.995, 1.0];
  const midCol = [0.92, 0.96, 1.0];
  const underCol = [0.80, 0.89, 0.98];
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2 + hash2(i, 613) * 0.35;
    const ring = 90 + hash2(i, 617) * 235;
    const cx = Math.cos(a) * ring;
    const cz = Math.sin(a) * ring;
    const cy = 62 + hash2(i, 619) * 86;
    const sc = 0.85 + hash2(i, 631) * 1.45;
    mb.addSphere(cx, cy - 2.2 * sc, cz, 16 * sc, 4.2 * sc, 11 * sc, underCol, 0.88);
    mb.addSphere(cx - 8.5 * sc, cy + 0.4 * sc, cz + 1.8 * sc, 10.5 * sc, 5.8 * sc, 8.2 * sc, midCol, 0.95);
    mb.addSphere(cx + 8.8 * sc, cy + 0.2 * sc, cz - 1.5 * sc, 10.2 * sc, 5.4 * sc, 8.0 * sc, midCol, 0.95);
    mb.addSphere(cx - 1.5 * sc, cy + 3.6 * sc, cz, 11.2 * sc, 7.2 * sc, 9.0 * sc, topCol, 1.02);
    mb.addSphere(cx + 5.2 * sc, cy + 2.5 * sc, cz + 2.6 * sc, 7.8 * sc, 5.5 * sc, 6.8 * sc, topCol, 1.0);
  }
  return mb.upload();
}

function addXCard(mb, x, y, z, w, h, col, em = 0) {
  const hw = w * 0.5;
  for (const ang of [Math.PI * 0.25, -Math.PI * 0.25]) {
    const dx = Math.cos(ang) * hw, dz = Math.sin(ang) * hw;
    mb.pushTri([x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx * 0.65, y + h, z + dz * 0.65], col, em, [0, 1, 0]);
    mb.pushTri([x - dx, y, z - dz], [x + dx * 0.65, y + h, z + dz * 0.65], [x - dx * 0.65, y + h, z - dz * 0.65], col, em, [0, 1, 0]);
    mb.pushTri([x - dx * 0.55, y + h * 0.45, z - dz * 0.55], [x + dx * 0.55, y + h * 0.45, z + dz * 0.55], [x, y + h * 1.25, z], col, em, [0, 1, 0]);
  }
}

function buildFoliageMesh() {
  const mb = new MeshBuilder();
  const VARIETIES = [
    { w: 1.8, h: 1.3, col: [0.22, 0.48, 0.20], em: 0 },
    { w: 1.3, h: 1.0, col: [0.58, 0.52, 0.18], em: 0 },
    { w: 1.2, h: 1.0, col: [0.64, 0.48, 0.12], em: 0 },
    { w: 2.2, h: 2.6, col: [0.16, 0.38, 0.22], em: 0 },
    { w: 2.4, h: 1.7, col: [0.12, 0.34, 0.16], em: 0 },
    { w: 1.7, h: 1.4, col: [0.24, 0.52, 0.28], em: 0 },
    { w: 1.5, h: 2.2, col: [0.20, 0.44, 0.36], em: 0 },
    { w: 1.3, h: 1.1, col: [0.18, 0.78, 0.72], em: 0.45 },
    { w: 1.4, h: 1.1, col: [0.58, 0.48, 0.26], em: 0 },
    { w: 1.0, h: 1.8, col: [0.26, 0.44, 0.20], em: 0 },
    { w: 1.6, h: 1.5, col: [0.24, 0.38, 0.34], em: 0 },
    { w: 1.4, h: 1.2, col: [0.64, 0.74, 0.80], em: 0 },
  ];
  for (let i = 0; i < 8500; i++) {
    const dx = (hash2(i, 401) * 2 - 1) * 145;
    const dz = (hash2(i, 503) * 2 - 1) * 145;
    if (Math.hypot(dx, dz) < 27 || ringRoadDistD(dx, dz) < 4.2 || Math.hypot(dx - 60, dz - 96) < 9.5) continue;
    if (Math.hypot(dx + 122, dz - 4) < 15 || Math.hypot(dx + 128, dz - 46) < 12 || Math.hypot(dx + 114, dz + 94) < 9 || Math.hypot(dx + 132, dz + 54) < 16 || Math.hypot(dx + 32, dz + 106) < 12 || Math.hypot(dx + 38, dz - 92) < 11) continue;
    const [wx, wz] = toWorld(dx, dz);
    if (isPointOnMireDock(wx, wz, 1.5) || isPointInFrostCastle(wx, wz, 4.5)) continue;
    if (ROADSIDE_GAMBLERS.some((gm) => Math.hypot(wx - gm.tableX, wz - gm.tableZ) < 4.8)) continue;
    const wy = getHeight(wx, wz);
    if (wy < -0.2 || wy > 39) continue;
    const { wFrost, wSun, wMire, wCanopy } = getBiomeWeightsD(dx, dz);
    let vIdx = i % 4;
    if (wFrost > 0.35) vIdx = 10 + (i % 2);
    else if (wSun > 0.35) vIdx = 8 + (i % 2);
    else if (wMire > 0.35) vIdx = 6 + (i % 2);
    else if (wCanopy > 0.35) vIdx = 3 + (i % 3);
    const v = VARIETIES[vIdx];
    const scale = 0.45 + Math.pow(hash2(i, 607), 1.2) * 1.55;
    addXCard(mb, wx, wy, wz, v.w * scale, v.h * scale, v.col, v.em);
  }
  return mb.upload();
}

const worldMesh = buildWorldMesh();
const waterMesh = buildWaterMesh();
const starMesh = buildStarMesh();
const daySkyDomeMesh = buildDaySkyDomeMesh();
const cloudMesh = buildCloudMesh();
const foliageMesh = buildFoliageMesh();

// ---------------------------------------------------------------------------
// Procedural Web Audio (Archery Twang, Hit Thud, Crit Chime, Cloak, Melee)
// ---------------------------------------------------------------------------
const SoundFX = (() => {
  let ctx = null, windFilter = null, windGain = null;
  function ensure() {
    if (!settings.audio) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = "lowpass"; windFilter.frequency.value = 320;
      windGain = ctx.createGain();
      windGain.gain.value = 0.0;
      src.connect(windFilter).connect(windGain).connect(ctx.destination);
      src.start();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }
  return {
    wake() { ensure(); },
    footstep(jog, inSwamp = false, onWood = false) {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = onWood ? "sine" : "triangle";
      osc.frequency.setValueAtTime(onWood ? (jog ? 185 : 155) : inSwamp ? 72 : (jog ? 105 : 88), now);
      osc.frequency.exponentialRampToValueAtTime(onWood ? 62 : inSwamp ? 28 : 38, now + (onWood ? 0.065 : 0.09));
      g.gain.setValueAtTime(onWood ? (jog ? 0.065 : 0.048) : (jog ? 0.055 : 0.038), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (onWood ? 0.075 : 0.10));
      osc.connect(g).connect(c.destination);
      osc.start(now); osc.stop(now + 0.11);
    },
    bowDraw() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.linearRampToValueAtTime(175, now + 0.22);
      const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 360;
      g.gain.setValueAtTime(0.024, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(lp).connect(g).connect(c.destination);
      osc.start(now); osc.stop(now + 0.25);
    },
    bowShoot(charge = 1, legendary = false) {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      // Bowstring twang
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = "triangle";
      const base = legendary ? 280 : 140 + charge * 90;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.16);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(g).connect(c.destination);
      osc.start(now); osc.stop(now + 0.18);
      // Arrow whoosh
      const nb = c.createBuffer(1, Math.floor(c.sampleRate * 0.14), c.sampleRate);
      const d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = c.createBufferSource(); src.buffer = nb;
      const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = legendary ? 1800 : 1200; bp.Q.value = 1.4;
      const wg = c.createGain(); wg.gain.setValueAtTime(0.08, now); wg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(bp).connect(wg).connect(c.destination);
      src.start(now);
    },
    hit(crit = false) {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = crit ? "sine" : "triangle";
      osc.frequency.setValueAtTime(crit ? 880 : 210, now);
      osc.frequency.exponentialRampToValueAtTime(crit ? 1320 : 95, now + (crit ? 0.18 : 0.09));
      g.gain.setValueAtTime(crit ? 0.12 : 0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (crit ? 0.20 : 0.10));
      osc.connect(g).connect(c.destination);
      osc.start(now); osc.stop(now + 0.21);
    },
    melee() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.14);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g).connect(c.destination);
      osc.start(now); osc.stop(now + 0.16);
    },
    hurt() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      osc.connect(g).connect(c.destination);
      osc.start(now); osc.stop(now + 0.24);
    },
    cloak() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.45);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(g).connect(c.destination);
      osc.start(now); osc.stop(now + 0.5);
    },
    powerSurge() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      // Resonant 360° shockwave pulse (deep expanding sub-wave + shimmering kinetic harmonic)
      const sub = c.createOscillator(), sg = c.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(240, now);
      sub.frequency.exponentialRampToValueAtTime(42, now + 0.55);
      sg.gain.setValueAtTime(0.24, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      sub.connect(sg).connect(c.destination);
      sub.start(now); sub.stop(now + 0.60);

      const ring = c.createOscillator(), rg = c.createGain();
      ring.type = "triangle";
      ring.frequency.setValueAtTime(780, now);
      ring.frequency.exponentialRampToValueAtTime(190, now + 0.45);
      rg.gain.setValueAtTime(0.10, now);
      rg.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      ring.connect(rg).connect(c.destination);
      ring.start(now); ring.stop(now + 0.50);

      const nb = c.createBuffer(1, Math.floor(c.sampleRate * 0.42), c.sampleRate);
      const d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 1.3);
      const src = c.createBufferSource(); src.buffer = nb;
      const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.setValueAtTime(1400, now); bp.frequency.exponentialRampToValueAtTime(280, now + 0.40); bp.Q.value = 1.1;
      const ng = c.createGain(); ng.gain.setValueAtTime(0.14, now); ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      src.connect(bp).connect(ng).connect(c.destination);
      src.start(now);
    },
    explosion() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      // Heavy fiery detonation thump
      const boom = c.createOscillator(), bg = c.createGain();
      boom.type = "sawtooth";
      boom.frequency.setValueAtTime(118, now);
      boom.frequency.exponentialRampToValueAtTime(26, now + 0.46);
      const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(520, now); lp.frequency.exponentialRampToValueAtTime(90, now + 0.46);
      bg.gain.setValueAtTime(0.28, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.50);
      boom.connect(lp).connect(bg).connect(c.destination);
      boom.start(now); boom.stop(now + 0.52);

      // Roaring fiery blast crackle
      const nb = c.createBuffer(1, Math.floor(c.sampleRate * 0.55), c.sampleRate);
      const d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 0.9);
      const src = c.createBufferSource(); src.buffer = nb;
      const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(2200, now); f.frequency.exponentialRampToValueAtTime(220, now + 0.52);
      const ng = c.createGain(); ng.gain.setValueAtTime(0.24, now); ng.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      src.connect(f).connect(ng).connect(c.destination);
      src.start(now);
    },
    chime(freq = 560, dur = 0.22) {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.35, now + dur);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g).connect(c.destination);
      osc.start(now); osc.stop(now + dur + 0.02);
    },
    tick(freq = 420) {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.035, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(g).connect(c.destination);
      osc.start(now); osc.stop(now + 0.055);
    },
    birdChirp() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      for (let i = 0; i < 3; i++) {
        const st = now + i * 0.14;
        const osc = c.createOscillator(), g = c.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(2400 + i * 320, st);
        osc.frequency.exponentialRampToValueAtTime(3400 + i * 220, st + 0.07);
        g.gain.setValueAtTime(0.022, st);
        g.gain.exponentialRampToValueAtTime(0.0005, st + 0.09);
        osc.connect(g).connect(c.destination);
        osc.start(st); osc.stop(st + 0.10);
      }
    },
    killChord() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      for (const [f, delay] of [[293.66, 0], [440, 0.05], [587.33, 0.10], [880, 0.16]]) {
        const osc = c.createOscillator(), g = c.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, now + delay);
        g.gain.setValueAtTime(0.06, now + delay);
        g.gain.exponentialRampToValueAtTime(0.0008, now + delay + 0.9);
        osc.connect(g).connect(c.destination);
        osc.start(now + delay); osc.stop(now + delay + 0.95);
      }
    },
    titleFanfare() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      // Warm swelling horn/string fifths + shimmering harp arpeggio
      const padNotes = [146.83, 220.0, 293.66, 369.99, 440.0]; // D major heroic open voicing
      for (const f of padNotes) {
        const osc = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(f, now);
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(260, now);
        lp.frequency.exponentialRampToValueAtTime(1100, now + 3.8);
        lp.frequency.exponentialRampToValueAtTime(320, now + 9.2);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.028, now + 2.4);
        g.gain.linearRampToValueAtTime(0.032, now + 6.5);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 10.2);
        osc.connect(lp).connect(g).connect(c.destination);
        osc.start(now); osc.stop(now + 10.4);
      }
      const harp = [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66];
      harp.forEach((f, idx) => {
        const st = now + 2.3 + idx * 0.16;
        const osc = c.createOscillator(), g = c.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.045, st);
        g.gain.exponentialRampToValueAtTime(0.0008, st + 1.8);
        osc.connect(g).connect(c.destination);
        osc.start(st); osc.stop(st + 1.85);
      });
    },
    conduitWarp() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      for (const [type, f0, f1, vol] of [["sine", 68, 260, 0.085], ["triangle", 136, 560, 0.048]]) {
        const osc = c.createOscillator(), g = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f1, now + 2.8);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol, now + 0.65);
        g.gain.linearRampToValueAtTime(vol * 1.15, now + 2.65);
        g.gain.exponentialRampToValueAtTime(0.001, now + 3.15);
        osc.connect(g).connect(c.destination);
        osc.start(now); osc.stop(now + 3.2);
      }
    },
    shrineBless() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      for (const [f, d] of [[523.25, 0], [659.25, 0.07], [783.99, 0.14], [1046.5, 0.22]]) {
        const osc = c.createOscillator(), g = c.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + d);
        g.gain.setValueAtTime(0.06, now + d);
        g.gain.exponentialRampToValueAtTime(0.0008, now + d + 0.55);
        osc.connect(g).connect(c.destination);
        osc.start(now + d); osc.stop(now + d + 0.6);
      }
    },
    trainClack() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      for (const d of [0, 0.085]) {
        const osc = c.createOscillator(), g = c.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(92, now + d);
        osc.frequency.exponentialRampToValueAtTime(42, now + d + 0.05);
        g.gain.setValueAtTime(0.024, now + d);
        g.gain.exponentialRampToValueAtTime(0.0008, now + d + 0.055);
        osc.connect(g).connect(c.destination);
        osc.start(now + d); osc.stop(now + d + 0.06);
      }
    },
    decoyBuzz() {
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.22);
      g.gain.setValueAtTime(0.065, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g).connect(c.destination);
      osc.start(now); osc.stop(now + 0.25);
    },
    animalAttack(kind = "wolf") {
      if (!settings.audio) return;
      // Dedicated single-instance ferocious wolf/dog snarl (ONLY 1 plays at a time even if a whole wolf pack attacks!)
      if (kind === "wolf") {
        if (wolfAttackAudio.paused || wolfAttackAudio.ended) {
          wolfAttackAudio.currentTime = 0;
          wolfAttackAudio.volume = 0.68;
          wolfAttackAudio.play().catch(() => {});
        }
      }
      const c = ensure(); if (!c) return;
      const now = c.currentTime;
      // Heavy visceral impact thud / crunch on every beast strike
      const thud = c.createOscillator(), tg = c.createGain();
      thud.type = "triangle";
      thud.frequency.setValueAtTime(kind === "gator" ? 135 : 115, now);
      thud.frequency.exponentialRampToValueAtTime(32, now + 0.18);
      tg.gain.setValueAtTime(0.22, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
      thud.connect(tg).connect(c.destination);
      thud.start(now); thud.stop(now + 0.21);

      if (kind === "boar") {
        // Scary deep guttural boar gore-snort + aggressive grunt rumble
        const growl = c.createOscillator(), lp = c.createBiquadFilter(), gg = c.createGain();
        growl.type = "sawtooth";
        growl.frequency.setValueAtTime(108, now);
        growl.frequency.exponentialRampToValueAtTime(44, now + 0.36);
        lp.type = "lowpass"; lp.frequency.value = 420;
        gg.gain.setValueAtTime(0.18, now);
        gg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        growl.connect(lp).connect(gg).connect(c.destination);
        growl.start(now); growl.stop(now + 0.40);
        // Raspy tusk-rip noise burst
        const nb = c.createBuffer(1, Math.floor(c.sampleRate * 0.22), c.sampleRate);
        const d = nb.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const src = c.createBufferSource(); src.buffer = nb;
        const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 680; bp.Q.value = 1.2;
        const ng = c.createGain(); ng.gain.setValueAtTime(0.16, now); ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        src.connect(bp).connect(ng).connect(c.destination);
        src.start(now);
      } else if (kind === "gator") {
        // Loud snapping marsh-gator jaw clap + deep hiss
        const snap = c.createOscillator(), sg = c.createGain();
        snap.type = "square";
        snap.frequency.setValueAtTime(320, now);
        snap.frequency.exponentialRampToValueAtTime(48, now + 0.14);
        sg.gain.setValueAtTime(0.20, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        snap.connect(sg).connect(c.destination);
        snap.start(now); snap.stop(now + 0.17);
        const nb = c.createBuffer(1, Math.floor(c.sampleRate * 0.28), c.sampleRate);
        const d = nb.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 0.7);
        const src = c.createBufferSource(); src.buffer = nb;
        const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1150; bp.Q.value = 0.9;
        const ng = c.createGain(); ng.gain.setValueAtTime(0.15, now); ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        src.connect(bp).connect(ng).connect(c.destination);
        src.start(now);
      }
    },
    stopWolfAttack() {
      if (!wolfAttackAudio.paused) {
        wolfAttackAudio.pause();
        wolfAttackAudio.currentTime = 0;
      }
    },
    updateAmbient(active, wFrost, wCanopy) {
      if (!ctx || !windGain || !windFilter) return;
      const t = ctx.currentTime;
      if (!settings.audio || !active) { windGain.gain.setTargetAtTime(0, t, 0.15); return; }
      windGain.gain.setTargetAtTime(0.016 + wFrost * 0.03 + wCanopy * 0.01, t, 0.35);
      windFilter.frequency.setTargetAtTime(280 + wFrost * 420 + wCanopy * 110, t, 0.35);
    },
  };
})();
const wolfAttackAudio = new Audio("assets/audio/wolf_attack.mp3");
wolfAttackAudio.preload = "auto";
wolfAttackAudio.loop = false;
wolfAttackAudio.volume = 0.68;

window.addEventListener("pointerdown", () => { SoundFX.wake(); MusicManager.unlock(); }, { passive: true });
window.addEventListener("keydown", () => { SoundFX.wake(); MusicManager.unlock(); }, { passive: true });

// ---------------------------------------------------------------------------
// Background Music Manager
// - Overworld / Game Start: 1.mp3 -> 2.mp3 -> 1.mp3 (endless loop)
// - Center Conduit Crater Waves: 3.mp3 (loops during waves, smooth crossfade)
// - Mirehollow Monolith Demon Boss: boss_monolith.mp3 (loops during Malvex battle)
// ---------------------------------------------------------------------------
const MusicManager = (() => {
  const OVERWORLD_TRACKS = ["assets/audio/1.mp3", "assets/audio/2.mp3"];
  const CONDUIT_TRACK = "assets/audio/3.mp3?v=2";
  const BOSS_TRACK = "assets/audio/boss_monolith.mp3";
  const MAX_GAIN = 0.65;
  const FADE_SPEED = 0.25;
  const NORMAL_DEFAULT_VOL = 0.14;
  const BOSS_DEFAULT_VOL = 0.35;

  const overworldAudio = new Audio(OVERWORLD_TRACKS[0]);
  overworldAudio.preload = "auto";
  overworldAudio.loop = false;
  overworldAudio.volume = 0;

  const conduitAudio = new Audio(CONDUIT_TRACK);
  conduitAudio.preload = "auto";
  conduitAudio.loop = true;
  conduitAudio.volume = 0;

  const bossAudio = new Audio(BOSS_TRACK);
  bossAudio.preload = "auto";
  bossAudio.loop = true;
  bossAudio.volume = 0;

  let overworldIdx = 0;
  let mode = "overworld"; // "overworld" | "conduit" | "boss"
  let unlocked = false;
  let overworldVol = 0;
  let conduitVol = 0;
  let bossVol = 0;

  function getEffectiveVolume(forMode = mode) {
    const raw = Math.max(0, Math.min(1, Number(settings.musicVolume ?? NORMAL_DEFAULT_VOL)));
    if (raw <= 0.001) return 0;
    // Monolith boss battle boosts default 14% -> 35% (scales proportionally with user slider, capped at 100%)
    // and automatically returns to 14% (normal level) back in the overworld / conduit.
    return forMode === "boss"
      ? Math.min(1, raw * (BOSS_DEFAULT_VOL / NORMAL_DEFAULT_VOL))
      : raw;
  }

  function getTargetGain(duckForFanfare = false, forMode = mode) {
    if (!settings.music) return 0;
    const eff = getEffectiveVolume(forMode);
    if (eff <= 0.001) return 0;
    // Gentle perceptual curve: default 14% -> ~0.041 gain (overworld), 35% -> ~0.150 gain (Monolith boss)
    const base = Math.pow(eff, 1.4) * MAX_GAIN;
    return duckForFanfare ? base * 0.42 : base;
  }

  function safePlay(audioEl) {
    if (!settings.music || getTargetGain() <= 0) return;
    const p = audioEl.play();
    if (p && typeof p.then === "function") {
      p.then(() => { unlocked = true; }).catch(() => {});
    }
  }

  overworldAudio.addEventListener("ended", () => {
    overworldIdx = (overworldIdx + 1) % OVERWORLD_TRACKS.length;
    overworldAudio.src = OVERWORLD_TRACKS[overworldIdx];
    overworldAudio.currentTime = 0;
    if (settings.music && mode === "overworld" && getTargetGain() > 0) {
      overworldAudio.volume = Math.max(0, Math.min(1, overworldVol));
      safePlay(overworldAudio);
    }
  });

  function setMode(nextMode) {
    if (nextMode === mode) return;
    mode = nextMode;
    if (!settings.music || !unlocked || getTargetGain() <= 0) return;
    if (mode === "conduit") {
      conduitAudio.currentTime = 0;
      conduitVol = Math.min(conduitVol, 0.005);
      conduitAudio.volume = conduitVol;
      safePlay(conduitAudio);
    } else if (mode === "boss") {
      bossAudio.currentTime = 0;
      bossVol = Math.min(bossVol, 0.005);
      bossAudio.volume = bossVol;
      safePlay(bossAudio);
    } else {
      if (overworldAudio.paused) {
        overworldAudio.volume = Math.max(0, Math.min(1, overworldVol));
        safePlay(overworldAudio);
      }
    }
  }

  function unlock() {
    if (!settings.music || getTargetGain() <= 0) return;
    unlocked = true;
    const target = getTargetGain();
    const active = mode === "conduit" ? conduitAudio : mode === "boss" ? bossAudio : overworldAudio;
    if (active.paused) {
      if (mode === "conduit") {
        conduitVol = Math.max(Math.min(target, 0.01), conduitVol);
        conduitAudio.volume = conduitVol;
      } else if (mode === "boss") {
        bossVol = Math.max(Math.min(target, 0.01), bossVol);
        bossAudio.volume = bossVol;
      } else {
        overworldVol = Math.max(Math.min(target, 0.01), overworldVol);
        overworldAudio.volume = overworldVol;
      }
      safePlay(active);
    }
  }

  function syncMusicSetting(immediate = false) {
    const target = getTargetGain();
    if (!settings.music || target <= 0) {
      overworldAudio.pause();
      conduitAudio.pause();
      bossAudio.pause();
      overworldVol = 0; conduitVol = 0; bossVol = 0;
      overworldAudio.volume = 0; conduitAudio.volume = 0; bossAudio.volume = 0;
      return;
    }
    if (immediate) {
      overworldVol = mode === "overworld" ? target : 0;
      conduitVol = mode === "conduit" ? target : 0;
      bossVol = mode === "boss" ? target : 0;
      overworldAudio.volume = overworldVol;
      conduitAudio.volume = conduitVol;
      bossAudio.volume = bossVol;
      if (mode !== "overworld" && !overworldAudio.paused) overworldAudio.pause();
      if (mode !== "conduit" && !conduitAudio.paused) conduitAudio.pause();
      if (mode !== "boss" && !bossAudio.paused) bossAudio.pause();
    }
    unlock();
  }

  function update(dt, nextMode = "overworld", duckForFanfare = false) {
    setMode(nextMode);
    const targetVol = getTargetGain(duckForFanfare);
    if (!settings.music || targetVol <= 0) {
      if (!overworldAudio.paused) overworldAudio.pause();
      if (!conduitAudio.paused) conduitAudio.pause();
      if (!bossAudio.paused) bossAudio.pause();
      return;
    }

    const owTarget = mode === "overworld" ? targetVol : 0;
    const cdTarget = mode === "conduit" ? targetVol : 0;
    const bsTarget = mode === "boss" ? targetVol : 0;
    const step = Math.max(0.05, targetVol * 1.4, FADE_SPEED * 0.4) * Math.min(0.1, dt);

    const approach = (cur, tgt) => (cur < tgt ? Math.min(tgt, cur + step) : Math.max(tgt, cur - step));
    overworldVol = approach(overworldVol, owTarget);
    conduitVol = approach(conduitVol, cdTarget);
    bossVol = approach(bossVol, bsTarget);

    overworldAudio.volume = Math.max(0, Math.min(1, overworldVol));
    conduitAudio.volume = Math.max(0, Math.min(1, conduitVol));
    bossAudio.volume = Math.max(0, Math.min(1, bossVol));

    if (unlocked) {
      if (mode === "overworld") {
        if (overworldAudio.paused && overworldVol > 0.001) safePlay(overworldAudio);
        if (conduitVol <= 0.001 && !conduitAudio.paused) conduitAudio.pause();
        if (bossVol <= 0.001 && !bossAudio.paused) bossAudio.pause();
      } else if (mode === "conduit") {
        if (conduitAudio.paused && conduitVol > 0.001) safePlay(conduitAudio);
        if (overworldVol <= 0.001 && !overworldAudio.paused) overworldAudio.pause();
        if (bossVol <= 0.001 && !bossAudio.paused) bossAudio.pause();
      } else {
        if (bossAudio.paused && bossVol > 0.001) safePlay(bossAudio);
        if (overworldVol <= 0.001 && !overworldAudio.paused) overworldAudio.pause();
        if (conduitVol <= 0.001 && !conduitAudio.paused) conduitAudio.pause();
      }
    }
  }

  // Attempt immediate start at page load (browser may defer until first click/key)
  const initVol = getTargetGain();
  if (settings.music && initVol > 0) {
    overworldVol = initVol;
    overworldAudio.volume = initVol;
    safePlay(overworldAudio);
  }

  const api = {
    unlock,
    syncMusicSetting,
    update,
    getStatus() {
      return {
        mode,
        unlocked,
        musicEnabled: settings.music,
        musicVolumeSetting: settings.musicVolume,
        effectiveVolumePercent: Math.round(getEffectiveVolume(mode) * 100),
        targetGain: Number(getTargetGain().toFixed(4)),
        overworldTrack: OVERWORLD_TRACKS[overworldIdx],
        overworldPaused: overworldAudio.paused,
        overworldVolume: Number(overworldAudio.volume.toFixed(4)),
        overworldTime: Number(overworldAudio.currentTime.toFixed(2)),
        conduitTrack: CONDUIT_TRACK,
        conduitPaused: conduitAudio.paused,
        conduitVolume: Number(conduitAudio.volume.toFixed(4)),
        conduitTime: Number(conduitAudio.currentTime.toFixed(2)),
        bossTrack: BOSS_TRACK,
        bossPaused: bossAudio.paused,
        bossVolume: Number(bossAudio.volume.toFixed(4)),
        bossTime: Number(bossAudio.currentTime.toFixed(2)),
      };
    },
  };
  window.__sparrowMusic = api;
  return api;
})();

// ---------------------------------------------------------------------------
// Named NPCs, Background Villagers & Wild Animals
// ---------------------------------------------------------------------------
function normVillage(v) {
  const s = (v || "").toLowerCase();
  if (s.includes("canopy")) return "canopy";
  if (s.includes("frost")) return "frostspire";
  if (s.includes("sun") || s.includes("red-dune") || s.includes("scorpion") || s.includes("mirage")) return "sunreach";
  if (s.includes("mire")) return "mirehollow";
  return "oakhaven";
}

function getWeaponForNamedNpc(n) {
  if (n.isShop || ["hal", "freya", "scout_tor", "nadia", "shade", "sable_bog", "rowan_archer", "gideon_ranger", "lyra_falcon", "kessa_ridge"].includes(n.id)) return "bow";
  if (["kael", "finn", "carter", "corvus", "vex", "malakor", "silus_broker", "orin_watch", "borin_gate", "tariq_outpost"].includes(n.id)) return "sword";
  if (["maren", "vespera", "yara", "zahir", "lina", "tamsin", "hollis_guild", "soraya_ruins", "malik_jackal"].includes(n.id)) return "staff";
  return "fists";
}

function getWeaponForVillager(model, seq) {
  if (["soldier", "swat", "manaos_soldier"].includes(model)) return seq % 2 === 0 ? "sword" : "bow";
  if (["wizard", "pm_wizard", "wizardus_maximus"].includes(model)) return "staff";
  return seq % 3 === 0 ? "sword" : "fists";
}

const WEAPON_ICON = { sword: "🗡", bow: "🏹", staff: "🪄", fists: "✊" };
const hostileVillages = new Map(); // normVillage -> seconds remaining of village alarm

const NPC_WORLD = NPCS.map((n, idx) => {
  let [wx, wz] = toWorld(n.dx, n.dz);
  const villageKey = n.isRural ? null : normVillage(n.village);
  if (villageKey === "mirehollow") [wx, wz] = nearestPointOnMireDock(wx, wz, 2.0);
  const isThroneKing = n.id === "kael";
  if (isThroneKing) { wx = 0; wz = -294.14; }
  const wy = isThroneKing ? (CASTLE_DAIS_Y - 0.18) : getSurfaceHeight(wx, wz);
  const weapon = getWeaponForNamedNpc(n);
  return {
    ...n,
    isRural: Boolean(n.isRural),
    isThroneKing,
    villageKey,
    weapon,
    wx, wy, wz,
    homeX: wx, homeZ: wz,
    wanderR: (n.isShop || isThroneKing) ? 0 : (n.isRural ? 18.0 : 6.0),
    yaw: isThroneKing ? 0.0 : hash2(idx, 5) * Math.PI * 2,
    targetX: wx, targetZ: wz,
    wait: 1.2 + hash2(idx, 7) * 2.5,
    walkPhase: 0,
    speed: 2.1,
    hp: n.alignment === "evil" ? 140 : 220,
    maxHp: n.alignment === "evil" ? 140 : 220,
    attackCooldown: 0.55,
    swingAnim: 0,
    hitFlash: 0,
    provoked: false,
    knockedOutTimer: 0,
    crimeCounted: false,
  };
});

// Background villagers (ALL of them can offer quick side-contracts, AND fight back with weapons!)
const BACKGROUND_NPCS = (() => {
  const list = [];
  let seq = 0;
  const addCluster = (count, cxD, czD, spreadD, villageName) => {
    for (let i = 0; i < count; i++) {
      const a = hash2(seq, 11) * Math.PI * 2;
      const r = (0.25 + hash2(seq, 29) * 0.75) * spreadD;
      let [wx, wz] = toWorld(cxD + Math.cos(a) * r, czD + Math.sin(a) * r);
      const vKey = normVillage(villageName);
      if (vKey === "mirehollow") [wx, wz] = nearestPointOnMireDock(wx, wz, 2.0);
      const model = VILLAGER_MODELS[seq % VILLAGER_MODELS.length];
      list.push({
        id: `villager_${seq}`,
        name: `${villageName} Villager`,
        village: villageName,
        villageKey: vKey,
        alignment: "good",
        weapon: getWeaponForVillager(model, seq),
        model,
        wx, wy: getSurfaceHeight(wx, wz), wz,
        homeX: wx, homeZ: wz,
        wanderR: villageName === "Mirehollow" ? 11 : 18,
        yaw: hash2(seq, 43) * Math.PI * 2,
        targetX: wx, targetZ: wz,
        wait: hash2(seq, 61) * 3.0,
        walkPhase: 0,
        speed: 2.2,
        hp: 170, maxHp: 170,
        attackCooldown: 0.6,
        swingAnim: 0,
        hitFlash: 0,
        provoked: false,
        crimeCounted: false,
        dead: false,
      });
      seq++;
    }
  };
  addCluster(8, 0, 80, 14, "Oakhaven");
  addCluster(6, 0, -112, 12, "Frostspire");
  addCluster(6, -110, -14, 13, "Sunreach");
  addCluster(4, -102, -86, 11, "Red-Dune Outpost");
  addCluster(4, -98, 74, 11, "Scorpion Ridge");
  addCluster(5, 106, -22, 7, "Mirehollow");
  addCluster(6, 110, 100, 13, "Verdant Canopy");
  // Rural Wandering Travelers along the Ring Roads (outside villages — attacking only aggros THAT traveler!)
  const ruralSpots = [
    [-26, 48], [32, 60], [-56, 16], [46, -28], [-18, -56], [56, 48],
  ];
  ruralSpots.forEach(([rdx, rdz], ri) => {
    const [wx, wz] = toWorld(rdx, rdz);
    const model = VILLAGER_MODELS[(seq + ri) % VILLAGER_MODELS.length];
    list.push({
      id: `traveler_${ri}`,
      name: "Wandering Traveler",
      village: "Ring Road",
      villageKey: null,
      isRural: true,
      alignment: "neutral",
      weapon: getWeaponForVillager(model, seq),
      model,
      wx, wy: getHeight(wx, wz), wz,
      homeX: wx, homeZ: wz,
      wanderR: 22,
      yaw: hash2(seq, 43) * Math.PI * 2,
      targetX: wx, targetZ: wz,
      wait: 1.5, walkPhase: 0, speed: 2.4,
      hp: 110, maxHp: 110,
      attackCooldown: 0.85, swingAnim: 0, hitFlash: 0,
      provoked: false, crimeCounted: false, dead: false,
    });
    seq++;
  });
  return list;
})();

// 3 Rural Outlaw Coven Camps (where all 5 Evil Syndicate NPCs operate — safely outside good villages!)
const OUTLAW_COVENS = [
  { id: "coven_hollow", name: "Hollow Pines Outlaw Coven", dx: -37.5, dz: 62 },
  { id: "coven_redrock", name: "Red-Rock Syndicate Coven", dx: -60, dz: -48 },
  { id: "coven_blackwater", name: "Black-Water Bog Coven", dx: 72, dz: 14 },
].map((c) => {
  const [wx, wz] = toWorld(c.dx, c.dz);
  return { ...c, wx, wy: getHeight(wx, wz), wz };
});

// 4 Outer-Map Lost Children (far edges of the map away from villages -> escort home to a DIFFERENT biome!)
const LOST_CHILDREN = [
  { id: "child_pip", name: "Little Pip", model: "adventurer", dx: -104, dz: -112, homeVillageKey: "oakhaven", homeVillage: "Oakhaven", parentName: "Mother Clara", parentModel: "farmer", parentDx: 6, parentDz: 86, reward: 140 },
  { id: "child_maya", name: "Young Maya", model: "mask_woman", dx: -134, dz: 78, homeVillageKey: "canopy", homeVillage: "Verdant Canopy", parentName: "Father Orson", parentModel: "soldier", parentDx: 108, parentDz: 96, reward: 150 },
  { id: "child_tomas", name: "Little Tomas", model: "hooded_adventurer", dx: 128, dz: -114, homeVillageKey: "sunreach", homeVillage: "Sunreach", parentName: "Mother Leila", parentModel: "adventurer", parentDx: -108, parentDz: -16, reward: 155 },
  { id: "child_wren", name: "Young Wren", model: "farmer", dx: 136, dz: 118, homeVillageKey: "frostspire", homeVillage: "Frostspire", parentName: "Father Haldor", parentModel: "viking", parentDx: 4, parentDz: -112, reward: 155 },
].map((c) => {
  const [wx, wz] = toWorld(c.dx, c.dz);
  const [pwx, pwz] = toWorld(c.parentDx, c.parentDz);
  return {
    ...c,
    homeX: wx, homeZ: wz,
    wx, wy: getHeight(wx, wz), wz,
    yaw: 0, walkPhase: 0,
    parentWx: pwx, parentWy: getHeight(pwx, pwz), parentWz: pwz,
  };
});

// 14 Desolate-Area Wild Gold Nuggets (far edges & desert ruins -> exchange at random NPC in closest village!)
const GOLD_NUGGET_VALUE = 65;
const GOLD_NUGGETS = [
  [-132, -88], [-138, 34], [-118, 114], [-58, 134],
  [48, 136], [134, 62], [138, -28], [132, -88],
  [76, -132], [-48, -134], [118, 132], [-128, -52],
  [-130, -45], [-133, 52],
].map(([dx, dz], i) => {
  const [wx, wz] = toWorld(dx, dz);
  return { id: `gold_nugget_${i}`, dx, dz, wx, wy: getHeight(wx, wz), wz, phase: i * 0.9 };
});

const VILLAGES = [
  { id: "oakhaven", name: "Oakhaven Village", dx: 0, dz: 84, safeForEvil: false },
  { id: "frostspire", name: "Frostspire Keep", dx: 0, dz: -116, safeForEvil: false },
  { id: "sunreach", name: "Sunreach Cisterns", dx: -112, dz: -14, safeForEvil: false },
  { id: "mirehollow", name: "Mirehollow Bog", dx: 98, dz: -20, safeForEvil: false },
  { id: "canopy", name: "Verdant Canopy", dx: 114, dz: 102, safeForEvil: false },
  { id: "outlaw_camp", name: "Outlaw Ridge Camp", dx: 46, dz: 36, safeForEvil: true },
].map((v) => { const [wx, wz] = toWorld(v.dx, v.dz); return { ...v, wx, wz }; });

const VILLAGE_DEFENSE_RADIUS = 76; // Within 76m of a village center counts as attacking inside town!
let activeVillageAssault = null;   // Tracks which village militia is currently subduing/exiling Sparrow
const SHRINE_COOLDOWN_SEC = 30.0;  // 30s cooldown on Village Sanctuary Shrine Heal/Shield
const shrineCooldowns = new Map(); // shrineId -> seconds remaining (real-time)
const villageAnimalGrace = new Map();   // vKey -> seconds remaining (1.0s friendly-fire immunity grace after animal dies)
const villageAnimalTargets = new Map(); // vKey -> attacking wild animal entity currently inside that village
const villageAnimalToastAt = new Map(); // vKey -> last alert timestamp ms

function getContainingVillageKey(wx, wz) {
  let bestKey = null, bestD = VILLAGE_DEFENSE_RADIUS;
  for (const v of VILLAGES) {
    if (v.safeForEvil) continue;
    const d = Math.hypot(wx - v.wx, wz - v.wz);
    if (d < bestD) { bestD = d; bestKey = v.id; }
  }
  return bestKey;
}

function isVillageDefendingAnimal(vKey) {
  if (!vKey) return false;
  if (combat.villageSieges.some((s) => s.villageKey === vKey && !s.done)) return true;
  return villageAnimalTargets.has(vKey) || (villageAnimalGrace.get(vKey) || 0) > 0;
}

function assignClosestVillageGoldDealer(wx, wz) {
  let bestV = VILLAGES[0], bestD = Infinity;
  for (const v of VILLAGES) {
    if (v.safeForEvil || isVillageExiled(state, v.id)) continue;
    const d = Math.hypot(wx - v.wx, wz - v.wz);
    if (d < bestD) { bestD = d; bestV = v; }
  }
  const pool = [];
  for (const n of NPC_WORLD) {
    if (!n.isShop && n.alignment !== "evil" && n.villageKey === bestV.id && !state.deadNpcs.includes(n.id)) {
      pool.push({ npcId: n.id, npcName: n.name, village: bestV.name, villageKey: bestV.id, isVillager: false });
    }
  }
  for (const bg of BACKGROUND_NPCS) {
    if (!bg.dead && bg.villageKey === bestV.id) {
      pool.push({ npcId: bg.id, npcName: bg.name, village: bestV.name, villageKey: bestV.id, isVillager: true });
    }
  }
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function getGoldExchangeTargetPos() {
  const gx = state?.goldExchange;
  if (!gx || !(state.player.goldNuggets > 0)) return null;
  if (gx.isVillager) {
    const bg = BACKGROUND_NPCS.find((b) => b.id === gx.npcId && !b.dead);
    return bg ? { wx: bg.wx, wy: bg.wy, wz: bg.wz, name: bg.name, village: gx.village } : null;
  }
  const n = NPC_WORLD.find((x) => x.id === gx.npcId && !state.deadNpcs.includes(x.id));
  return n ? { wx: n.wx, wy: n.wy, wz: n.wz, name: n.name, village: gx.village } : null;
}

function completeGoldExchange(npcName) {
  const count = state.player.goldNuggets || 0;
  if (count <= 0) return;
  const payout = count * GOLD_NUGGET_VALUE;
  state.player.goldNuggets = 0;
  state.goldExchange = null;
  state.player.coins += payout;
  state.stats.coinsEarned += payout;
  SoundFX.chime(760, 0.3);
  autoSave();
  showMissionCompletePopup({
    eyebrow: "✨ WILD GOLD EXCHANGED",
    title: `Sold ${count} Wild Gold Nugget${count > 1 ? "s" : ""}`,
    reward: payout,
    conclusion: `${npcName} weighs your raw wilderness gold on a brass scale and counts out <strong>${payout} Coin</strong> (${GOLD_NUGGET_VALUE} Coin per nugget). Keep exploring the desolate edges of the Ring for more nuggets!`,
    badges: [{ cls: "coin", text: `✨ ${count} Nugget${count > 1 ? "s" : ""} Exchanged` }],
    theme: "mc-complete",
  });
}

function isDuelActive() {
  return combat.duels.some((d) => d.turn !== "done");
}

function getMissingMissionUpgrades(m) {
  if (!m || !Array.isArray(m.requiredUpgrades) || !m.requiredUpgrades.length) return [];
  const owned = new Set(state?.upgrades || []);
  return m.requiredUpgrades.filter((id) => !owned.has(id));
}

function isFriendlyNpcImmuneToPlayer(ent, mode) {
  if (mode !== "named" && mode !== "villager" && mode !== true) return false;
  if (!ent) return false;
  // During a target-shooting duel, ALL NPCs/villagers are 100% immune to stray shots (no damage, no retaliation!)
  if (isDuelActive()) return true;
  if (ent.alignment === "evil") return false;
  const vKey = ent.villageKey || getContainingVillageKey(ent.wx, ent.wz);
  if (!vKey) return false;
  if (ent.provoked || isTownsHostile(state) || hostileVillages.has(vKey) || isVillageHot(state, vKey)) return false;
  return isVillageDefendingAnimal(vKey);
}

const FAST_TRAVEL = [
  { label: "Oakhaven — Village & Archery Shop Hut", villageKey: "oakhaven", dx: 6, dz: 82, yaw: 0 },
  { label: "Frostspire — Keep & Archery Shop Hut", villageKey: "frostspire", dx: 8, dz: -110, yaw: 0 },
  { label: "Sunreach — Oasis & Archery Shop Hut", villageKey: "sunreach", dx: -102, dz: -14, yaw: 1.4 },
  { label: "Red-Dune Outpost — NW Desert Frontier", villageKey: "sunreach", dx: -102, dz: -86, yaw: 0.4 },
  { label: "Sunken Sun-Spire Ruins — Desert Pyramid", villageKey: "sunreach", dx: -124, dz: -48, yaw: 1.5 },
  { label: "Whispering Arch & Mirage Oasis — SW Dunes", villageKey: "sunreach", dx: -124, dz: 46, yaw: 1.5 },
  { label: "Scorpion Ridge — SW Trading Post & Shop", villageKey: "sunreach", dx: -96, dz: 74, yaw: 0.5 },
  { label: "Mirehollow — Boardwalk & Archery Shop Hut", villageKey: "mirehollow", dx: 98, dz: -20, yaw: -1.5 },
  { label: "Verdant Canopy — Grove & Archery Shop Hut", villageKey: "canopy", dx: 102, dz: 98, yaw: -0.9 },
  { label: "Great Conduit — Stonehenge Crater", villageKey: "conduit", dx: 0, dz: 24, yaw: 0 },
];

// Ambient peaceful butterflies, fireflies, sunlit woodland pollen motes & wheeling sparrow birds!
const AMBIENT_CRITTERS = (() => {
  const list = [];
  const bCols = [[0.98, 0.88, 0.24], [0.45, 0.88, 1.0], [1.0, 0.56, 0.24]];
  for (let i = 0; i < 120; i++) {
    const zone = i % 3;
    const cx = zone === 0 ? 0 : zone === 1 ? 95 : -24, cz = zone === 0 ? 82 : zone === 1 ? 95 : 58;
    const [wx, wz] = toWorld(cx + (hash2(i, 701) * 2 - 1) * 44, cz + (hash2(i, 709) * 2 - 1) * 44);
    list.push({ type: "butterfly", wx, wy: getHeight(wx, wz), wz, phase: hash2(i, 719) * 6.28, col: bCols[i % bCols.length] });
  }
  for (let i = 0; i < 50; i++) {
    const c = i % 2 ? [92, -20] : [0, 82];
    const [wx, wz] = toWorld(c[0] + (hash2(i, 761) * 2 - 1) * 44, c[1] + (hash2(i, 769) * 2 - 1) * 44);
    list.push({ type: "firefly", wx, wy: Math.max(0.5, getHeight(wx, wz)), wz, phase: hash2(i, 773) * 6.28, col: [0.72, 1.0, 0.48] });
  }
  // Golden woodland pollen/sun-motes around the Deep Woods starting glade
  for (let i = 0; i < 42; i++) {
    const a = hash2(i, 811) * Math.PI * 2, r = 2 + hash2(i, 823) * 14;
    const [wx, wz] = toWorld(59 + Math.cos(a) * r, 96 + Math.sin(a) * r);
    list.push({ type: "mote", wx, wy: getHeight(wx, wz) + 0.8 + hash2(i, 829) * 5.5, wz, phase: hash2(i, 839) * 6.28, col: [1.0, 0.90, 0.56] });
  }
  // Soaring woodland sparrow birds circling above the pines!
  for (let i = 0; i < 7; i++) {
    const [cx, cz] = toWorld(59, 96);
    list.push({
      type: "bird",
      cx, cz,
      r: 16 + i * 5.5,
      baseY: getHeight(cx, cz) + 14 + (i % 3) * 4.5,
      ang0: (i / 7) * Math.PI * 2,
      speed: 0.38 + (i % 3) * 0.12,
      phase: i * 1.1,
    });
  }
  return list;
})();

function seedWildAnimals() {
  combat.entities = combat.entities.filter((e) => !e.isWild);
  if (isIntroIsolated()) return; // Clean opening intro: ONLY the tutorial boar exists until the title cutscene finishes!
  const wildSpecs = [
    ["boar", "Wild Boar", -26, 98, 42, 7.0, 10, true],
    ["boar", "Wild Boar", 30, 104, 42, 7.0, 10, true],
    ["boar", "Desert Boar", -78, 4, 48, 7.4, 12, true],
    ["boar", "Desert Boar", -86, -28, 48, 7.4, 12, true],
    ["wolf", "Timber Wolf", 36, 76, 46, 8.6, 12, true],
    ["wolf", "Timber Wolf", -42, 54, 46, 8.6, 12, true],
    ["wolf", "Frost Wolf", -18, -76, 56, 9.0, 14, true],
    ["deer", "Forest Stag", 82, 68, 40, 11.0, 0, false],
    ["deer", "Meadow Deer", -18, 44, 36, 10.5, 0, false],
    ["deer", "Canopy Stag", 122, 74, 45, 11.2, 0, false],
    ["gator", "Marsh Gator", 82, -36, 62, 5.2, 15, true],
    ["gator", "Marsh Gator", 108, -46, 62, 5.2, 15, true],
  ];
  wildSpecs.forEach(([kind, name, dx, dz, hp, speed, dmg, aggro], i) => {
    const [wx, wz] = toWorld(dx, dz);
    combat.entities.push(makeEnemyEntity(`wild_${i}`, {
      kind, name, wx, wy: getHeight(wx, wz), wz,
      hp, speed, damage: dmg,
      isAnimal: true, aggroRange: aggro ? 20 : 0, fleeWhenHit: !aggro,
      height: kind === "deer" ? 2.2 : 1.35, hitRadius: 1.25, headY: kind === "deer" ? 1.9 : 0.95, headRadius: 0.52,
      meatDrop: 1, coinDrop: 6,
    }));
  });
}

// ---------------------------------------------------------------------------
// Player & World UI State (Spawns deep in the woods far from any village!)
// ---------------------------------------------------------------------------
const [tutStartX, tutStartZ] = toWorld(58, 100);
const [tutBoarX, tutBoarZ] = toWorld(63, 92);
// Start facing EXACTLY 180 degrees away from the Wild Boar so the player looks around to find it!
const TUT_BOAR_YAW = Math.atan2(-(tutBoarX - tutStartX), -(tutBoarZ - tutStartZ));
const TUT_START_YAW = TUT_BOAR_YAW + Math.PI;
const player = {
  x: tutStartX, z: tutStartZ, y: getHeight(tutStartX, tutStartZ) + 2.4,
  vy: 0, onGround: true, yaw: TUT_START_YAW, pitch: -0.02, bob: 0,
  kbVx: 0, kbVz: 0, camShake: 0, camRecoilPitch: 0,
  moveSpeed: 0,
  fallingOffEdge: false,
  isNight: false, dayLight: 1.0, cycleSec: 90,
  respawnInvuln: 0,
};

function isOffMapEdge(wx, wz) {
  return Math.abs(wx) > HALF || Math.abs(wz) > HALF;
}

function clampActorToMap(actor) {
  const lim = HALF - 8;
  if (actor.wx < -lim) actor.wx = -lim;
  else if (actor.wx > lim) actor.wx = lim;
  if (actor.wz < -lim) actor.wz = -lim;
  else if (actor.wz > lim) actor.wz = lim;
}
let boarSpotTimer = 0;
let missedTutShot = false;
let listenStartedAt = 0;
let introSeq = null; // null | { phase: "kill_cam" | "hal_run_in" | "title_zoom", t, ... }

function setLetterbox(on) {
  if (letterboxTop) letterboxTop.classList.toggle("active", on);
  if (letterboxBottom) letterboxBottom.classList.toggle("active", on);
}

function isOnRailsTutorial() {
  return (state.tutorialStep >= 1 && state.tutorialStep <= 3) || Boolean(introSeq);
}

function isIntroIsolated() {
  return (state && state.tutorialStep < 5) || Boolean(introSeq && !introSeq.isFinaleVictory);
}

let dialogueOpen = false;
let pauseOpen = false;
let betaModalOpen = false;
let missionCardOpen = false;
let missionCardOnClose = null;
let missionCardOpenedAt = 0;
let tutorialOpen = false;
let shopOpen = false;
let gamblingOpen = false;
let gamblingController = null;
let currentShopNpc = null;
let activeDialogNpc = null;
let dlgContinueShownAt = 0;

// Center Conduit Ethereal Realm (30 Waves + 3 Moving Platforms) & Myma Space Portal Warp
let portalWarp = null;       // { t, duration, yaw, pitch, mode, targetWave, opts }
let conduitSession = null;   // active Ethereal Wave session from conduitWaves.js
let demonSession = null;     // active Mirehollow Monolith Floating Demon Spirit Boss session!
let savedOverworldPos = null;
let savedTestUpgrades = null;
let fieldPayoffSeq = null;   // Field completion sprint-in runner who runs up & pays you on-site!

function isUiBlocking() {
  return dialogueOpen || pauseOpen || betaModalOpen || missionCardOpen || tutorialOpen || shopOpen || gamblingOpen || Boolean(introSeq) || Boolean(portalWarp) || Boolean(fieldPayoffSeq) || !startOverlay.classList.contains("hidden");
}

function getVillageKeyFromName(name) {
  const s = (name || "").toLowerCase();
  if (s.includes("frost")) return "frostspire";
  if (s.includes("sun") || s.includes("red-rock") || s.includes("sand-rock") || s.includes("red-dune") || s.includes("scorpion")) return "sunreach";
  if (s.includes("mire") || s.includes("bog") || s.includes("black-water")) return "mirehollow";
  if (s.includes("canopy")) return "canopy";
  return "oakhaven";
}

function getVillageDisplayName(vKey) {
  return {
    oakhaven: "Oakhaven",
    frostspire: "Frostspire Keep",
    sunreach: "Sunreach",
    mirehollow: "Mirehollow",
    canopy: "Verdant Canopy",
  }[vKey] || "Oakhaven";
}

function suggestNextVillageName(currentVillageKey) {
  const all = [
    { key: "frostspire", name: "Frostspire Keep" },
    { key: "sunreach", name: "Sunreach Oasis" },
    { key: "mirehollow", name: "Mirehollow Bog" },
    { key: "canopy", name: "Verdant Canopy" },
    { key: "oakhaven", name: "Oakhaven" },
  ];
  const unlocked = new Set(state.unlockedShrines || []);
  const unvisited = all.filter((v) => v.key !== currentVillageKey && !unlocked.has(`shrine_${v.key}`));
  const pool = unvisited.length ? unvisited : all.filter((v) => v.key !== currentVillageKey);
  return pool[Math.floor(Math.random() * pool.length)]?.name || "Frostspire Keep";
}

function startFieldPayoffRunner(missionObj, isDynamic = false) {
  if (conduitSession || introSeq || fieldPayoffSeq) {
    // Fallback instant payout if busy
    if (isDynamic) finishDynamicMissionPayoff(missionObj);
    else completeMissionTurnIn(missionObj);
    return;
  }
  const isEvil = !isDynamic && missionObj.alignment === "evil";
  const giver = !isDynamic ? NPC_WORLD.find((n) => n.id === missionObj.giver) : null;
  const offAngle = player.yaw + 1.45;
  const rx = Math.max(-HALF + 20, Math.min(HALF - 20, player.x - Math.sin(offAngle) * 24));
  const rz = Math.max(-HALF + 20, Math.min(HALF - 20, player.z - Math.cos(offAngle) * 24));
  const stopX = player.x - Math.sin(player.yaw) * 5.2;
  const stopZ = player.z - Math.cos(player.yaw) * 5.2;

  combat.bow.drawing = false;
  combat.bow.charge = 0;
  railBanner.classList.remove("hidden");
  railStepTag.textContent = isEvil ? "SYNDICATE COURIER APPROACHING" : "CONTRACT COMPLETE — PAYOFF INCOMING";
  railMainText.textContent = isEvil ? "\"Clean kill, Sparrow. Here's your blood coin.\"" : "\"Great shooting, Sparrow! Here's your pay!\"";
  railSubText.textContent = `${isEvil ? "A hooded courier" : (giver ? giver.name : "A local scout")} sprints over to pay you right here (Space/Click to skip)`;

  fieldPayoffSeq = {
    t: 0,
    isDynamic,
    mission: missionObj,
    runner: {
      name: isEvil ? "Syndicate Courier" : (giver ? giver.name : "Village Runner"),
      model: isEvil ? "hooded_adventurer" : (giver?.model || "adventurer"),
      wx: rx, wy: getHeight(rx, rz), wz: rz,
      yaw: Math.atan2(stopX - rx, stopZ - rz),
      walkPhase: 0,
    },
    stopX, stopZ,
    stepAcc: 0,
  };
}

function finishFieldPayoffRunner() {
  if (!fieldPayoffSeq) return;
  const { isDynamic, mission } = fieldPayoffSeq;
  fieldPayoffSeq = null;
  railBanner.classList.add("hidden");
  if (isDynamic) finishDynamicMissionPayoff(mission);
  else completeMissionTurnIn(mission);
  relockPointer();
}

function finishDynamicMissionPayoff(dm) {
  if (!dm) return;
  const vKey = dm.villageKey || getVillageKeyFromName(dm.title);
  if (!state.villageSideJobsDone) state.villageSideJobsDone = {};
  state.villageSideJobsDone[vKey] = (state.villageSideJobsDone[vKey] || 0) + 1;
  state.player.coins += dm.reward;
  state.stats.coinsEarned += dm.reward;
  state.dynamicCompleted += 1;
  state.dynamicMission = null;
  SoundFX.chime(700, 0.28);
  const left = Math.max(0, VILLAGE_SIDE_JOB_CAP - state.villageSideJobsDone[vKey]);
  const nextV = suggestNextVillageName(vKey);
  toast(`✓ Side Contract Complete! (+${dm.reward} Coin)`);
  autoSave();
  showMissionCompletePopup({
    eyebrow: "✦ VILLAGER SIDE CONTRACT COMPLETE",
    title: dm.title,
    reward: dm.reward,
    conclusion: `${dm.giverName || "The villager"} thanks you warmly and hands over your pouch of coin.${left === 0 ? ` Work around this village has dried up for now—travel to <strong>${nextV}</strong> for fresh contracts!` : ""}`,
    badges: left === 0 ? [{ cls: "dir", text: `🧭 Try ${nextV} Next` }] : [],
    theme: "mc-complete",
  });
}

function getUpgradeById(id) {
  return (UPGRADES?.upgrades || []).find((u) => u.id === id) || null;
}

function renderMissingUpgradesHtml(missingIds) {
  if (!missingIds.length) return "";
  return `<div class="conduit-lock-list">${missingIds.map((id) => {
    const u = getUpgradeById(id);
    return `<div class="conduit-lock-item">
      <div>
        <div class="conduit-lock-name">🔒 ${u ? u.name : id}</div>
        <div style="font-size:12px;color:#b8c7dc;">${u ? u.statsText : "Purchase at any Village Archery Shop"}</div>
      </div>
      <div class="conduit-lock-price">🪙 ${u ? u.price : "?"} Coin</div>
    </div>`;
  }).join("")}</div>`;
}

function restoreTestUpgradesIfNeeded() {
  if (savedTestUpgrades !== null) {
    state.upgrades = savedTestUpgrades;
    savedTestUpgrades = null;
  }
}

function exitConduitToOverworld() {
  conduitSession = null;
  portalWarp = null;
  document.body.classList.remove("in-conduit");
  conduitHud.classList.add("hidden");
  restoreTestUpgradesIfNeeded();
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  if (savedOverworldPos) {
    player.x = savedOverworldPos.x;
    player.z = savedOverworldPos.z;
    player.y = getHeight(player.x, player.z) + 2.4;
    player.yaw = savedOverworldPos.yaw;
    player.pitch = 0;
    savedOverworldPos = null;
  } else {
    player.x = 0; player.z = 14;
    player.y = getHeight(0, 14) + 2.4;
    player.yaw = 0; player.pitch = 0;
  }
  player.vy = 0; player.onGround = true;
  // Auto-launch Crossroads or Act IV Finale if player just conquered all 30 Conduit Waves!
  if (hasClearedAllConduitWaves(state) && !state.endingReached) {
    if (checkAutoStartFinale({ fromConduitExit: true })) return;
  }
  relockPointer();
}

function startConduitWaveDirect(waveNum, { testMode = false, autoUpgrades = false } = {}) {
  const def = getWaveDef(waveNum);
  // Apply temporary required upgrades only in Test Mode when requested (restored on exit!)
  restoreTestUpgradesIfNeeded();
  if (testMode && autoUpgrades && def.requiredUpgrades.length > 0) {
    savedTestUpgrades = [...state.upgrades];
    const merged = new Set(state.upgrades);
    for (const id of def.requiredUpgrades) merged.add(id);
    state.upgrades = [...merged];
  }
  conduitSession = createConduitSession(waveNum, { testMode, autoUpgrades });
  player.x = 0;
  player.z = 0;
  player.y = 2.4;
  player.vy = 0;
  player.onGround = true;
  player.yaw = 0;
  player.pitch = 0.08;
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  const ws = computeBowStats(state, UPGRADES);
  combat.focus.max = ws.focusMax;
  combat.focus.energy = ws.focusMax;
  hudEl.classList.remove("hidden");
  document.body.classList.add("in-conduit");
  conduitHud.classList.remove("hidden");
  interactPrompt.classList.add("hidden");
  railBanner.classList.add("hidden");
  SoundFX.chime(def.isMoving ? 540 : 640, 0.25);
  toast(`⚡ Wave ${def.wave}/30 — ${def.title}${def.isMoving ? " ✦" : ""}`);
  relockPointer();
}

function enterConduitFromOverworld(waveNum, opts = {}) {
  if (!savedOverworldPos && !conduitSession) {
    const safeDist = Math.hypot(player.x, player.z);
    savedOverworldPos = {
      x: safeDist < 10 ? 0 : player.x,
      z: safeDist < 10 ? 15 : player.z,
      yaw: player.yaw,
    };
  }
  // If already inside the Ethereal Realm, jump directly with NO portal animation!
  if (conduitSession) {
    startConduitWaveDirect(waveNum, opts);
    return;
  }
  dialogueOpen = false;
  pauseOpen = false;
  betaModalOpen = false;
  pauseOverlay.classList.add("hidden");
  betaModal.classList.add("hidden");
  hudEl.classList.add("hidden");
  conduitHud.classList.add("hidden");
  interactPrompt.classList.add("hidden");
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  SoundFX.stopWolfAttack();
  portalWarp = { t: 0, duration: 3.0, yaw: 0, pitch: 0, targetWave: waveNum, opts };
  SoundFX.conduitWarp();
  relockPointer();
}

function finishPortalWarp() {
  if (!portalWarp) return;
  const { mode, targetWave, opts } = portalWarp;
  portalWarp = null;
  fadeOverlay.classList.add("active");
  setTimeout(() => {
    fadeOverlay.classList.remove("active");
    if (mode === "demon_boss") startDemonBossBattle();
    else startConduitWaveDirect(targetWave, opts);
  }, 180);
}

function exitDemonBossToOverworld() {
  demonSession = null;
  portalWarp = null;
  document.body.classList.remove("in-demon-boss");
  conduitHud.classList.add("hidden");
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  if (savedOverworldPos) {
    player.x = savedOverworldPos.x;
    player.z = savedOverworldPos.z;
    player.y = getHeight(player.x, player.z) + 2.4;
    player.yaw = savedOverworldPos.yaw;
    player.pitch = 0;
    savedOverworldPos = null;
  } else {
    player.x = MIRE_MONOLITH.wx - 8;
    player.z = MIRE_MONOLITH.wz + 8;
    player.y = getHeight(player.x, player.z) + 2.4;
    player.yaw = 0; player.pitch = 0;
  }
  player.vy = 0; player.onGround = true;
  // Auto-launch Crossroads or Act IV Finale if player just conquered all 30 Conduit Waves!
  if (hasClearedAllConduitWaves(state) && !state.endingReached) {
    if (checkAutoStartFinale({ fromConduitExit: true })) return;
  }
  relockPointer();
}

function startDemonBossBattle() {
  demonSession = createDemonBossSession();
  player.x = 0;
  player.z = 3.5;
  player.y = 2.4;
  player.vy = 0;
  player.onGround = true;
  player.yaw = 0;
  player.pitch = 0.16;
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  const dsStats = computeBowStats(state, UPGRADES);
  combat.focus.max = dsStats.focusMax;
  combat.focus.energy = dsStats.focusMax;
  hudEl.classList.remove("hidden");
  document.body.classList.add("in-demon-boss");
  conduitHud.classList.remove("hidden");
  interactPrompt.classList.add("hidden");
  railBanner.classList.add("hidden");
  SoundFX.killChord();
  toast("👹 MALVEX, THE FLOATING DEMON SPIRIT RISES! Aim for its blazing Soul-Core & dodge or shoot its Spirit Orbs!");
  relockPointer();
}

function isMalvexDefeated() {
  return Boolean(state?.flags?.malvexDefeated);
}

function enterDemonBossFromOverworld() {
  if (!savedOverworldPos) {
    savedOverworldPos = {
      x: MIRE_MONOLITH.wx - 8,
      z: MIRE_MONOLITH.wz + 8,
      yaw: Math.atan2(-(MIRE_MONOLITH.wx - (MIRE_MONOLITH.wx - 8)), -(MIRE_MONOLITH.wz - (MIRE_MONOLITH.wz + 8))),
    };
  }
  dialogueOpen = false;
  pauseOpen = false;
  betaModalOpen = false;
  pauseOverlay.classList.add("hidden");
  betaModal.classList.add("hidden");
  hudEl.classList.add("hidden");
  conduitHud.classList.add("hidden");
  interactPrompt.classList.add("hidden");
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  SoundFX.stopWolfAttack();
  portalWarp = { t: 0, duration: 3.0, yaw: 0, pitch: 0, mode: "demon_boss" };
  SoundFX.conduitWarp();
  relockPointer();
}

function openMireMonolithModal() {
  const cleared = isMalvexDefeated();
  // Once Malvex is banished, the boss is NOT repeatable — the Purified Cyan Monolith acts as a Health & Shield Shrine!
  if (cleared) {
    const remCd = shrineCooldowns.get("mire_monolith") || 0;
    if (remCd > 0) {
      SoundFX.tick(260);
      toast(`⏳ Purified Mirehollow Monolith is recharging — Heal & Shield ready in ${Math.ceil(remCd)}s!`);
    } else {
      state.player.hp = state.player.maxHp;
      state.player.shield = state.player.maxShield || 50;
      shrineCooldowns.set("mire_monolith", SHRINE_COOLDOWN_SEC);
      SoundFX.shrineBless();
      if (shieldRow) {
        shieldRow.classList.add("shrine-flash");
        setTimeout(() => shieldRow.classList.remove("shrine-flash"), 900);
      }
      toast(`✦ Purified Mirehollow Monolith — Full Health (${state.player.hp}/${state.player.maxHp}) & +${state.player.shield} Shield! (30s recharge)`);
      autoSave();
    }
    return;
  }
  openBetaModal(
    "👹 MIREHOLLOW CURSED MONOLITH — ETHEREAL BOSS RIFT",
    `<p style="font-size:16px;">An ancient crimson monolith towers over the bog—its surface cracks with dark red lightning. Stepping through tears open an Ethereal Abyss haunted by <strong>Malvex, the Floating Demon Spirit</strong>!</p>
     <div class="beta-note">
       <div><strong>3-Phase Ethereal Boss Fight:</strong> Strafe across the floating obsidian platform to dodge—or shoot incoming fiery <strong>Spirit Orbs</strong> right out of the sky!</div>
       <div><strong>Phase II Twist:</strong> Shatter all 3 orbiting <strong>Cursed Soul-Lanterns</strong> to break Malvex's barrier and stun it!</div>
       <div><strong>Reward:</strong> <strong>🪙 220 Coin + 18 Good Reputation</strong> &amp; purifies the Monolith into a permanent <strong>Health Shrine</strong>!</div>
     </div>`,
    [
      {
        label: "👹 Step Through Monolith Rift → Fight Demon Spirit!",
        className: "start-btn",
        onClick: () => { closeBetaModal(true); enterDemonBossFromOverworld(); },
      },
      { label: "Step Back", className: "hud-btn", onClick: () => closeBetaModal(true) },
    ]
  );
}

function showDemonBossVictory(session) {
  betaModalOpen = true;
  pauseOpen = false;
  pauseOverlay.classList.add("hidden");
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  SoundFX.killChord();

  const MONOLITH_REWARD = 220;
  const firstClear = !isMalvexDefeated();
  if (firstClear) {
    if (!state.flags) state.flags = {};
    state.flags.malvexDefeated = true;
    state.player.coins += MONOLITH_REWARD;
    state.stats.coinsEarned = (state.stats.coinsEarned || 0) + MONOLITH_REWARD;
    state.alignment = Math.min(100, (state.alignment || 0) + 18);
    autoSave();
  }

  openBetaModal(
    "★ DEMON SPIRIT BANISHED — MIREHOLLOW MONOLITH PURIFIED! ★",
    `<p style="font-size:17px;color:#ffe69b;"><strong>You shattered Malvex, the Floating Demon Spirit, and cleansed the Mirehollow Monolith!</strong></p>
     <p>Spirit Orbs Deflected Mid-Air: <strong>${session.orbsShotDown}</strong>${firstClear ? ` &bull; Reward: <strong style="color:#7dffb0;">+🪙 ${MONOLITH_REWARD} Coin &amp; +18 Good!</strong>` : ""}</p>
     <p class="beta-note">The crimson curse is gone forever! The Mirehollow Monolith now glows serene cyan and serves as a permanent <strong>Health &amp; Shield Shrine</strong>.</p>`,
    [
      { label: "✦ Return to Mirehollow Swamp", className: "start-btn", onClick: () => { closeBetaModal(true); exitDemonBossToOverworld(); } },
    ]
  );
}

function showDemonBossDefeat() {
  betaModalOpen = true;
  pauseOpen = false;
  pauseOverlay.classList.add("hidden");
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  state.player.hp = state.player.maxHp;
  SoundFX.hurt();

  openBetaModal(
    "✖ CONSUMED BY THE ETHEREAL ABYSS",
    `<p style="color:#ff9e94;font-size:16px;"><strong>Malvex's spirit fire overwhelmed you!</strong> Your health has been restored.</p>
     <p class="beta-note">Tip: Strafe across the obsidian platform (WASD) or shoot incoming red Spirit Orbs out of the air, press <strong>[H]</strong> to heal with Meat/Tonics, and touch a Village Sanctuary Shrine beforehand for a +50 Shield!</p>`,
    [
      { label: "↻ Retry Malvex (Full HP)", className: "start-btn", onClick: () => { closeBetaModal(true); startDemonBossBattle(); } },
      { label: "✦ Return to Mirehollow Swamp", className: "choice-btn", onClick: () => { closeBetaModal(true); exitDemonBossToOverworld(); } },
    ]
  );
}

function openConduitPortalGate() {
  const highest = state.conduit?.highestWaveCleared || 0;
  const nextWave = Math.min(30, highest + 1);
  const def = getWaveDef(nextWave);
  const realm = ETHEREAL_REALMS[def.realm];
  const missing = getMissingWaveUpgrades(state, def);

  if (missing.length > 0) {
    openBetaModal(
      `⚡ CONDUIT PORTAL — WAVE ${nextWave} LOCKED (${highest}/30 CLEARED)`,
      `<p><strong>Wave ${nextWave}: ${def.title}</strong> (${realm.badge} — ${realm.name}) requires stronger archery gear before the portal will open:</p>
       ${renderMissingUpgradesHtml(missing)}
       <p class="beta-note">Visit any Village Archery Shop Hut to buy these upgrades, or replay an unlocked wave for practice and extra coin!</p>`,
      [
        ...(highest > 0 ? [{ label: `⚡ Replay Wave ${highest} (Enter Portal)`, className: "choice-btn", onClick: () => { closeBetaModal(); enterConduitFromOverworld(highest); } }] : []),
        { label: "⚡ Open All 30 Waves Menu", className: "hud-btn", onClick: () => { closeBetaModal(); openPauseMenu("waves"); } },
        { label: "Back to Crater", className: "hud-btn", onClick: closeBetaModal },
      ]
    );
    return;
  }

  openBetaModal(
    `⚡ GREAT CONDUIT ETHEREAL PORTAL (${highest}/30 WAVES CLEARED)`,
    `<p style="font-size:16px;"><strong>Next Trial — Wave ${nextWave}: ${def.title}</strong> ${def.isMoving ? "✦" : ""}</p>
     <p>${def.desc}</p>
     <div class="beta-note">
       <div><strong>Realm:</strong> ${realm.badge} — ${realm.name} &bull; <strong>Twist:</strong> ${def.twistTag}</div>
       <div><strong>Duration:</strong> ${def.duration}s &bull; <strong>Goal:</strong> ${def.passQuota} / ${def.totalTargets} hits &bull; <strong>First-Clear Reward:</strong> 🪙 ${def.coinReward} Coin</div>
       <div style="margin-top:4px;color:#9cf2ff;">Clear all 30 Conduit Waves to shatter the Conduit Seal and unlock the Act IV Grand Finale!</div>
     </div>`,
    [
      { label: `⚡ Step Through Portal → Wave ${nextWave}${def.isMoving ? " ✦" : ""}`, className: "start-btn", onClick: () => { closeBetaModal(true); enterConduitFromOverworld(nextWave); } },
      { label: "⚡ Choose Any Wave (1–30)", className: "hud-btn", onClick: () => { closeBetaModal(true); openPauseMenu("waves"); } },
      { label: "Not Yet", className: "hud-btn", onClick: () => closeBetaModal(true) },
    ]
  );
}

function showConduitWaveResult(session) {
  // CRITICAL: Set betaModalOpen = true BEFORE unlocking pointer so pointerlockchange NEVER opens Pause Menu over the result!
  betaModalOpen = true;
  pauseOpen = false;
  pauseOverlay.classList.add("hidden");
  combat.bow.drawing = false;
  combat.bow.charge = 0;

  const def = session.def;
  const wasClearedBefore = (state.conduit?.highestWaveCleared || 0) >= def.wave;
  let earnedCoin = 0;

  if (session.passed) {
    SoundFX.killChord();
    if (!session.testMode || !session.autoUpgrades) {
      if (!state.conduit) state.conduit = { highestWaveCleared: 0, bestScores: {}, totalCoinsEarned: 0 };
      if (def.wave > state.conduit.highestWaveCleared) state.conduit.highestWaveCleared = def.wave;
      state.conduit.bestScores[def.wave] = Math.max(state.conduit.bestScores[def.wave] || 0, session.score);
      earnedCoin = wasClearedBefore ? Math.round(def.coinReward * 0.35) : def.coinReward;
      state.player.coins += earnedCoin;
      state.stats.coinsEarned += earnedCoin;
      state.conduit.totalCoinsEarned = (state.conduit.totalCoinsEarned || 0) + earnedCoin;
      autoSave();
    }
  } else {
    SoundFX.decoyBuzz();
  }

  // Wave 30 Grand Victory!
  if (session.passed && def.wave === 30) {
    const finaleHint = state.chosenPath
      ? `Returning to the Overworld will <strong>automatically launch your next Act IV Finale mission</strong>!`
      : `Returning to the Overworld will immediately open the <strong>Good vs. Evil Crossroads</strong> and launch the <strong>Act IV Finale</strong>!`;
    openBetaModal(
      "★ WAVE 30 CLEARED — THE CONDUIT SEAL IS SHATTERED! ★",
      `<p style="font-size:17px;color:#ffe69b;"><strong>You conquered the Singularity Voyage and felled the Colossal Holographic Thunderbird!</strong></p>
       <p>Score: <strong>${session.score} / ${def.passQuota} Goal</strong> &bull; Best Combo: <strong>×${session.bestCombo}</strong>${earnedCoin ? ` &bull; Reward: <strong>+🪙 ${earnedCoin} Coin</strong>` : ""}</p>
       <p class="beta-note">All 30 Ethereal Trials are complete! ${finaleHint}</p>`,
      [
        { label: "★ Return to Overworld & Launch Finale!", className: "start-btn", onClick: () => { closeBetaModal(true); exitConduitToOverworld(); } },
        { label: "↻ Replay Wave 30 ✦", className: "hud-btn", onClick: () => { closeBetaModal(true); startConduitWaveDirect(30, { testMode: session.testMode, autoUpgrades: session.autoUpgrades }); } },
      ]
    );
    return;
  }

  const nextWave = def.wave + 1;
  const nextDef = nextWave <= 30 ? getWaveDef(nextWave) : null;
  const nextMissing = nextDef && !(session.testMode && session.autoUpgrades)
    ? getMissingWaveUpgrades(state, nextDef)
    : [];

  let nextHtml = "";
  const buttons = [];

  if (session.passed && nextDef) {
    if (nextMissing.length === 0) {
      const nextRealm = ETHEREAL_REALMS[nextDef.realm];
      nextHtml = `<div class="beta-note" style="margin-top:10px;">
        <strong>Up Next — Wave ${nextWave}: ${nextDef.title}</strong> ${nextDef.isMoving ? "✦" : ""} (${nextRealm.badge} — ${nextRealm.name})<br>
        ${nextDef.desc}
      </div>`;
      buttons.push({
        label: `▶ Next Wave (${nextWave}: ${nextDef.isMoving ? "✦ Moving Platform!" : nextDef.twistTag})`,
        className: "start-btn",
        onClick: () => {
          closeBetaModal(true);
          startConduitWaveDirect(nextWave, { testMode: session.testMode, autoUpgrades: session.autoUpgrades });
        },
      });
    } else {
      nextHtml = `<div class="beta-note" style="margin-top:10px;border-color:rgba(255,138,112,0.65);">
        <strong style="color:#ffb699;">🔒 WAVE ${nextWave} (${nextDef.title}) REQUIRES SHOP UPGRADES:</strong>
        ${renderMissingUpgradesHtml(nextMissing)}
        Visit any Village Archery Shop Hut to purchase these upgrades, then return to the Center Crater Portal!
      </div>`;
    }
  }

  buttons.push({
    label: `↻ Replay Wave ${def.wave}`,
    className: session.passed ? "hud-btn" : "start-btn",
    onClick: () => {
      closeBetaModal(true);
      startConduitWaveDirect(def.wave, { testMode: session.testMode, autoUpgrades: session.autoUpgrades });
    },
  });
  buttons.push({
    label: "✦ Return to Overworld",
    className: session.passed ? "hud-btn" : "choice-btn",
    onClick: () => { closeBetaModal(true); exitConduitToOverworld(); },
  });
  buttons.push({
    label: "⚡ Choose Wave (1–30)",
    className: "hud-btn",
    onClick: () => { closeBetaModal(true); openPauseMenu("waves"); },
  });

  openBetaModal(
    session.passed ? `✓ WAVE ${def.wave} CLEARED — ${def.title.toUpperCase()}` : `✖ WAVE ${def.wave} FAILED — ${def.title.toUpperCase()}`,
    `<p style="font-size:17px;">Score: <strong style="color:${session.passed ? "#7dffb0" : "#ff8e86"};">${session.score} / ${def.passQuota} Goal</strong> &bull; Best Combo: <strong>×${session.bestCombo}</strong>${session.decoyPenalties ? ` &bull; Red Penalties: <strong style="color:#ff8080;">-${session.decoyPenalties}</strong>` : ""}</p>
     ${earnedCoin ? `<p style="color:#ffe590;"><strong>+🪙 ${earnedCoin} Coin earned!</strong> (${wasClearedBefore ? "Replay Bonus" : "First-Clear Reward"})</p>` : ""}
     ${!session.passed ? `<p class="beta-note">You needed <strong>${def.passQuota} hits</strong>${def.wave === 30 ? " and to fell the Thunderbird" : ""}. Replay the wave to try again, or return to the Overworld!</p>` : ""}
     ${nextHtml}`,
    buttons
  );
}

function relockPointer() {
  if (isUiBlocking()) return;
  if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
    try { Promise.resolve(canvas.requestPointerLock()).catch(() => {}); } catch {}
  }
}

// ---------------------------------------------------------------------------
// Mission Spawning, Tracking, Morality & Act IV Progression
// ---------------------------------------------------------------------------
function getMissionById(id) {
  return MISSIONS.find((m) => m.id === id) || null;
}

function getAvailableMissionsForNpc(npc) {
  const list = [];
  // Primary mission
  if (npc.missionId) {
    const m = getMissionById(npc.missionId);
    if (m && !state.completedMissions.includes(m.id)) list.push(m);
  }
  // Act IV path missions offered by this NPC once Point of No Return is chosen
  if (state.chosenPath) {
    for (const m of MISSIONS) {
      if (m.act4Path === state.chosenPath && m.giver === npc.id && !state.completedMissions.includes(m.id)) {
        if (!list.includes(m)) list.push(m);
      }
    }
  }
  return list;
}

function clearMissionSpawns(missionId) {
  combat.entities = combat.entities.filter((e) => e.missionId !== missionId && e.escortMissionId !== missionId);
  combat.treeTargets = combat.treeTargets.filter((t) => t.missionId !== missionId);
  combat.protectees = combat.protectees.filter((p) => p.missionId !== missionId);
  combat.escorts = combat.escorts.filter((e) => e.missionId !== missionId);
  combat.piTails = combat.piTails.filter((p) => p.missionId !== missionId);
  combat.scoutPoints = combat.scoutPoints.filter((s) => s.missionId !== missionId);
  combat.deliverPoints = combat.deliverPoints.filter((d) => d.missionId !== missionId);
  combat.duels = combat.duels.filter((d) => d.missionId !== missionId);
  combat.covenChoices = combat.covenChoices.filter((c) => c.missionId !== missionId);
  combat.investigations = combat.investigations.filter((inv) => inv.missionId !== missionId);
  combat.ambushes = combat.ambushes.filter((a) => a.missionId !== missionId);
  combat.ropeRescues = combat.ropeRescues.filter((r) => r.missionId !== missionId);
  combat.nightSignals = combat.nightSignals.filter((ns) => ns.missionId !== missionId);
  combat.sabotages = combat.sabotages.filter((sb) => sb.missionId !== missionId);
  combat.birdCouriers = combat.birdCouriers.filter((bc) => bc.missionId !== missionId);
  combat.villageSieges = combat.villageSieges.filter((vs) => vs.missionId !== missionId);
  if (combat.finaleShowdown && combat.finaleShowdown.missionId === missionId) combat.finaleShowdown = null;
}

function hasLiveSpawnsForMission(missionId) {
  return (
    combat.entities.some((e) => e.missionId === missionId && e.state !== "dead") ||
    Boolean(combat.finaleShowdown && combat.finaleShowdown.missionId === missionId) ||
    combat.treeTargets.some((t) => t.missionId === missionId && !t.hit) ||
    combat.escorts.some((e) => e.missionId === missionId) ||
    combat.piTails.some((p) => p.missionId === missionId) ||
    combat.scoutPoints.some((s) => s.missionId === missionId && !s.scanned) ||
    combat.deliverPoints.some((d) => d.missionId === missionId) ||
    combat.duels.some((d) => d.missionId === missionId) ||
    combat.covenChoices.some((c) => c.missionId === missionId) ||
    combat.investigations.some((inv) => inv.missionId === missionId) ||
    combat.ambushes.some((a) => a.missionId === missionId) ||
    combat.ropeRescues.some((r) => r.missionId === missionId) ||
    combat.nightSignals.some((ns) => ns.missionId === missionId) ||
    combat.sabotages.some((sb) => sb.missionId === missionId) ||
    combat.birdCouriers.some((bc) => bc.missionId === missionId) ||
    combat.villageSieges.some((vs) => vs.missionId === missionId)
  );
}

function ensureMissionSpawned(m) {
  if (!m || state.readyMissions.includes(m.id) || state.completedMissions.includes(m.id)) return;
  if (!hasLiveSpawnsForMission(m.id)) {
    spawnMissionWorldObjects(m);
  }
}

function isNearAnyActiveHunt(wx, wz, kind = null) {
  if (!state) return false;
  for (const mid of (state.activeMissions || [])) {
    if (state.readyMissions?.includes(mid) || state.completedMissions?.includes(mid)) continue;
    const m = getMissionById(mid);
    if (!m || m.type !== "hunt") continue;
    const [tx, tz] = toWorld(m.targetDx, m.targetDz);
    const sameSpecies = kind && m.enemyKind && (kind === m.enemyKind);
    const clearR = sameSpecies ? 220 : 155;
    if (Math.hypot(wx - tx, wz - tz) < clearR) return true;
  }
  const dm = state.dynamicMission;
  if (dm && !dm.ready && dm.kind === "hunt") {
    const sameSpecies = kind && dm.enemyKind && (kind === dm.enemyKind);
    const clearR = sameSpecies ? 210 : 145;
    if (Math.hypot(wx - dm.tx, wz - dm.tz) < clearR) return true;
  }
  return false;
}

function suppressWildAnimalsNearActiveHunts() {
  for (const w of combat.entities) {
    if (!w.isWild || !w.isAnimal || w.damage <= 0 || w.state === "dead") continue;
    if (isNearAnyActiveHunt(w.wx, w.wz, w.kind) || isNearAnyActiveHunt(w.homeX, w.homeZ, w.kind)) {
      w.state = "dead";
      w.respawnTimer = 60;
    }
  }
}

function spawnDynamicMissionObjects(dm) {
  if (!dm || dm.ready) return;
  clearMissionSpawns(dm.id);
  if (dm.kind === "tree_shoot") {
    for (let i = 0; i < (dm.count || 2); i++) {
      const px = dm.tx + (i === 0 ? -6 : 6), pz = dm.tz + (i === 0 ? 4 : -4);
      const ground = getHeight(px, pz);
      combat.treeTargets.push({
        id: `${dm.id}_t_${i}`, missionId: dm.id, propKind: "pouch",
        label: "Shoot Stolen Pouch",
        wx: px, groundY: ground, wy: ground + 6.5, wz: pz,
        radius: 1.15, swayAmp: 0.3, swayFreq: 1.1, phase: i, hit: false,
      });
    }
  } else if (dm.kind === "hunt") {
    suppressWildAnimalsNearActiveHunts();
    const dCount = dm.count || 1;
    for (let i = 0; i < dCount; i++) {
      const ang = (i / Math.max(1, dCount)) * Math.PI * 2 + 0.3;
      const spread = dCount === 1 ? 0 : 7;
      const wx = dm.tx + Math.cos(ang) * spread;
      const wz = dm.tz + Math.sin(ang) * spread;
      combat.entities.push(makeEnemyEntity(`${dm.id}_e_${i}`, {
        kind: dm.enemyKind || "wolf", name: "Prowling Wolf", wx, wy: getHeight(wx, wz), wz,
        hp: 46, speed: 8.6, damage: 11, isAnimal: true, aggroRange: 28,
        height: 1.3, hitRadius: 1.25, headY: 1.0, headRadius: 0.5, meatDrop: 1, missionId: dm.id,
      }));
    }
  } else {
    combat.deliverPoints.push({
      missionId: dm.id, kind: "deliver", label: dm.deliverLabel || "Parcel Drop",
      wx: dm.tx, wy: getHeight(dm.tx, dm.tz), wz: dm.tz,
    });
  }
}

function spawnMissionWorldObjects(m) {
  clearMissionSpawns(m.id);
  const [tx, tz] = toWorld(m.targetDx, m.targetDz);

  if (m.type === "boss_finale") {
    // Crater Grand Showdown: Enemies lie in wait OUT OF SIGHT behind the outer crater wall until Sparrow enters the crater!
    combat.finaleShowdown = {
      missionId: m.id,
      enemyKind: m.enemyKind || "boss_warlord",
      title: m.title,
      totalCount: m.count || 6,
      triggered: false,
      spawnedCount: 0,
      timer: 0,
      queue: [],
    };
    return;
  }

  if (m.type === "hunt" || m.type === "protect" || m.type === "assassinate" || m.type === "sniper_targets" || m.type === "moving_hunt") {
    // Clear stray ambient wild animals across a wide exclusion zone so stray wildlife NEVER mixes into animal packs!
    if (m.type === "hunt") suppressWildAnimalsNearActiveHunts();
    // For 'protect' missions, spawn the real innocent NPC being attacked (mission FAILS if they die!)
    if (m.type === "protect") {
      const py = getHeight(tx, tz);
      combat.protectees.push({
        missionId: m.id,
        name: m.protectName || "Innocent Traveler",
        model: m.protectModel || "farmer",
        wx: tx + 3.2, wy: getHeight(tx + 3.2, tz + 2.0), wz: tz + 2.0,
        yaw: 0,
        hp: 150, maxHp: 150,
        hitFlash: 0,
        engaged: false, // Ambushers start damaging once Sparrow closes within 72m!
      });
      void py;
    }

    const count = m.count || 1;
    for (let i = 0; i < count; i++) {
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + 0.4;
      const spread = count === 1 ? 0 : (m.type === "sniper_targets" ? 26 : m.type === "boss_finale" ? 16 : m.type === "protect" ? 15 : 9);
      const wx = tx + Math.cos(ang) * spread;
      const wz = tz + Math.sin(ang) * spread;
      const wy = getHeight(wx, wz);

      let cfg = {
        kind: m.enemyKind || "bandit",
        name: m.targetName || m.title,
        wx, wy, wz, missionId: m.id,
        hp: 55, speed: 6.0, damage: 12, aggroRange: 34,
        model: "soldier", coinDrop: 8, meatDrop: 0,
        protectMissionId: m.type === "protect" ? m.id : null,
      };

      if (m.enemyKind === "boar") {
        const isTut = m.id === "tut_boar";
        cfg = {
          ...cfg,
          name: isTut ? "Wild Forest Boar" : (count > 1 ? "Pack Sand-Boar" : "Wild Boar"),
          isAnimal: true,
          hp: isTut ? 10 : 52,
          speed: isTut ? 0.0 : 7.8,
          damage: isTut ? 0 : 14,
          aggroRange: isTut ? 0 : 28,
          height: 1.35, hitRadius: isTut ? 1.55 : 1.35, headY: 0.95, headRadius: 0.62, meatDrop: 1,
        };
      } else if (m.enemyKind === "wolf") {
        cfg = { ...cfg, name: count > 1 ? "Pack Timber Wolf" : "Timber Wolf", isAnimal: true, hp: 48, speed: 9.2, damage: 13, aggroRange: 34, height: 1.3, hitRadius: 1.25, headY: 1.0, headRadius: 0.5, meatDrop: 1 };
      } else if (m.enemyKind === "stag") {
        cfg = { ...cfg, name: "Frostspire White Stag", isAnimal: true, hp: 72, speed: 15.5, damage: 0, aggroRange: 0, fleeWhenHit: true, height: 2.35, hitRadius: 1.35, headY: 2.0, headRadius: 0.56, meatDrop: 2 };
      } else if (m.enemyKind === "gator") {
        cfg = { ...cfg, name: count > 1 ? "Pack Bog Gator" : "Bog Gator", isAnimal: true, hp: 68, speed: 5.8, damage: 16, aggroRange: 28, height: 0.9, hitRadius: 1.45, headY: 0.55, headRadius: 0.55, meatDrop: 1 };
      } else if (m.enemyKind === "bandit" || m.enemyKind === "bandit_mixed") {
        const archer = m.enemyKind === "bandit_mixed" && i % 2 === 1;
        cfg = { ...cfg, name: archer ? "Bandit Archer" : "Highway Robber", hp: archer ? 60 : 72, speed: archer ? 4.8 : 7.4, damage: archer ? 13 : 14, isArcher: archer, attackRange: archer ? 48 : 2.8, aggroRange: archer ? 54 : 34, model: archer ? "cloaked_assassin" : "manaos_soldier" };
      } else if (m.enemyKind === "innocent_target") {
        cfg = { ...cfg, name: m.targetName || "Innocent Target", hp: 46, speed: 7.2, damage: 6, fleeWhenHit: true, aggroRange: 0, model: "farmer" };
      } else if (m.enemyKind === "guard_target") {
        cfg = { ...cfg, name: m.targetName || "Watch Guard", hp: 92, speed: 7.4, damage: 16, isArcher: i === 1, attackRange: i === 1 ? 45 : 2.8, aggroRange: 38, model: "viking" };
      } else if (m.enemyKind === "elite_archer") {
        cfg = { ...cfg, name: m.act4Path === "evil" ? "Elite Frost Warden" : "Elite Cliff Sniper", hp: 110, speed: 5.4, damage: 18, isArcher: true, attackRange: 85, aggroRange: 90, model: m.act4Path === "evil" ? "vapor_knight" : "swat" };
      } else if (m.enemyKind === "sprinter_raider") {
        const loop = [
          [wx - 42, wz - 18], [wx + 42, wz - 24], [wx + 36, wz + 28], [wx - 34, wz + 22],
        ];
        cfg = { ...cfg, name: m.act4Path === "evil" ? "Valley Envoy (Fast!)" : "Warlord Outrider (Fast!)", hp: 95, speed: 15.2, damage: 12, isSprinter: true, sprintLoop: loop, aggroRange: 60, model: "hooded_adventurer" };
      } else if (m.enemyKind === "boss_warlord" || m.enemyKind === "boss_warden") {
        const isBoss = i === 0;
        const bossName = m.enemyKind === "boss_warlord" ? "WARLORD VANE ★" : "HIGH WARDEN THORNE ★";
        cfg = {
          ...cfg,
          name: isBoss ? bossName : (i % 2 ? "Elite Bowman" : "Elite Vanguard"),
          hp: isBoss ? 360 : 110,
          speed: isBoss ? 8.2 : 6.8,
          damage: isBoss ? 22 : 16,
          isArcher: isBoss || i % 2 === 1,
          attackRange: isBoss ? 68 : (i % 2 === 1 ? 62 : 3.0),
          aggroRange: 75,
          model: isBoss ? (m.enemyKind === "boss_warlord" ? "evil_wizard" : "vapor_knight") : "viking",
          isBoss,
          hitRadius: isBoss ? 1.35 : 1.05,
        };
      }
      combat.entities.push(makeEnemyEntity(`${m.id}_e_${i}`, cfg));
    }
  } else if (m.type === "tree_shoot") {
    const count = m.count || 4;
    const propLabels = {
      pouch: "Shoot Stolen Pouch",
      nest: "Shoot Spore Nest",
      lantern: "Shoot Poacher Lantern",
      moving_beacon: "Shoot Swaying Beacon",
    };
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.3;
      const dist = 10 + (i % 2) * 12;
      const wx = tx + Math.cos(ang) * dist;
      const wz = tz + Math.sin(ang) * dist;
      const ground = getHeight(wx, wz);
      const isMoving = m.propKind === "moving_beacon";
      combat.treeTargets.push({
        id: `${m.id}_t_${i}`,
        missionId: m.id,
        propKind: m.propKind || "pouch",
        label: propLabels[m.propKind || "pouch"] || "Shoot Hanging Target",
        wx, groundY: ground, wy: ground + 6.4 + (i % 3) * 1.6, wz,
        radius: isMoving ? 0.90 : 1.15,
        swayAmp: isMoving ? 2.4 : 0.32,
        swayFreq: isMoving ? 2.2 + i * 0.3 : 1.1,
        phase: i * 1.4,
        hit: false,
      });
    }
    if (m.tier >= 4) {
      for (let g = 0; g < 2; g++) {
        const gx = tx + (g === 0 ? -16 : 16), gz = tz + 12;
        combat.entities.push(makeEnemyEntity(`${m.id}_guard_${g}`, {
          kind: "elite_archer", name: "Watch Archer", wx: gx, wy: getHeight(gx, gz), wz: gz,
          hp: 95, speed: 5.5, damage: 15, isArcher: true, attackRange: 65, aggroRange: 68,
          model: "soldier", missionId: null,
        }));
      }
    }
  } else if (m.type === "escort") {
    const giver = NPC_WORLD.find((n) => n.id === m.giver);
    const sx = giver ? giver.wx + 3 : player.x + 3;
    const sz = giver ? giver.wz + 3 : player.z + 3;
    combat.escorts.push({
      missionId: m.id,
      name: giver ? giver.name : "Traveler",
      model: giver ? giver.model : "adventurer",
      wx: sx, wy: getHeight(sx, sz), wz: sz,
      destX: tx, destZ: tz,
      yaw: 0, walkPhase: 0,
      hp: 120, maxHp: 120,
      wavesSpawned: 0,
      totalWaves: m.escortWaves || 2,
    });
  } else if (m.type === "tail") {
    const [sx, sz] = toWorld(m.startDx, m.startDz);
    combat.piTails.push({
      missionId: m.id,
      name: m.id === "pi_taxman" ? "Corrupt Scribe Hamil" : "Smuggler Suspect",
      model: "hooded_stranger",
      wx: sx, wy: getHeight(sx, sz), wz: sz,
      startX: sx, startZ: sz,
      destX: tx, destZ: tz,
      yaw: 0, walkPhase: 0,
      started: false, // Waits until Sparrow approaches within 44m so he never runs off early!
      suspicion: 0,
    });
  } else if (m.type === "scout") {
    const campOffsets = [[-16, -4], [4, -12], [24, -6]];
    const count = m.count || 3;
    for (let i = 0; i < count; i++) {
      const off = campOffsets[i % campOffsets.length];
      const [bx, bz] = toWorld(m.targetDx + off[0], m.targetDz + off[1]);
      const ground = getHeight(bx, bz);
      combat.scoutPoints.push({
        id: `${m.id}_sc_${i}`,
        missionId: m.id,
        label: `Raider Camp #${i + 1}`,
        wx: bx, groundY: ground, wy: ground + 4.8, wz: bz,
        scanProg: 0,
        scanned: false,
      });
    }
  } else if (m.type === "deliver" || m.type === "find") {
    combat.deliverPoints.push({
      missionId: m.id,
      kind: m.type,
      label: m.deliverLabel || m.findName || "Destination",
      wx: tx, wy: getHeight(tx, tz), wz: tz,
      model: m.type === "find" ? "adventurer" : null,
    });
  } else if (m.type === "duel_shoot") {
    // Dedicated wide-open Rural Archery Meadow (zero trees, zero villagers, unobstructed line of sight!)
    // Distance & target size scale dynamically to Sparrow's equipped bow tier!
    const bowStats = computeBowStats(state, UPGRADES);
    const tierCfg = [
      { dist: 24, radius: 1.35, swayAmp: 0.55, swayFreq: 1.05 }, // Tier 0: Homemade Willow Bow
      { dist: 36, radius: 1.25, swayAmp: 0.85, swayFreq: 1.25 }, // Tier 1: Hunter's Ash Bow
      { dist: 52, radius: 1.15, swayAmp: 1.15, swayFreq: 1.40 }, // Tier 2: Ranger's Recurve Bow
      { dist: 70, radius: 1.05, swayAmp: 1.45, swayFreq: 1.55 }, // Tier 3: Composite Warbow
      { dist: 90, radius: 1.00, swayAmp: 1.75, swayFreq: 1.65 }, // Tier 4: Sunfeather Greatbow ★
    ][Math.min(4, Math.max(0, bowStats.bowTier || 0))];
    const rowan = NPC_WORLD.find((n) => n.id === m.giver);
    const [rangeX, rangeZ] = toWorld(-74, 108); // Open rural southwest meadow (zero trees, far from villages!)
    const dirX = -1, dirZ = 0;                 // Aim straight west across wide open flat meadow!
    const dtx = rangeX + dirX * tierCfg.dist;
    const dtz = rangeZ + dirZ * tierCfg.dist;
    const tgGround = getHeight(dtx, dtz);
    // Clear any stray wild animals near the rural duel meadow
    for (const w of combat.entities) {
      if (w.isWild && w.state !== "dead" && Math.hypot(w.wx - rangeX, w.wz - rangeZ) < 110) {
        w.state = "dead"; w.respawnTimer = 120;
      }
    }
    combat.duels.push({
      missionId: m.id,
      npcId: m.giver,
      npcName: rowan ? rowan.name : "Rowan Quickdraw",
      returnPos: { x: player.x, z: player.z, yaw: player.yaw },
      rowanHome: rowan ? { x: rowan.homeX, z: rowan.homeZ } : null,
      lineX: rangeX, lineZ: rangeZ - 1.6,
      playerSpotX: rangeX, playerSpotZ: rangeZ + 1.6,
      targetX: dtx, groundY: tgGround, targetY: tgGround + 3.8, targetZ: dtz,
      dist: tierCfg.dist,
      radius: tierCfg.radius,
      swayAmp: tierCfg.swayAmp,
      swayFreq: tierCfg.swayFreq,
      phase: 0,
      turn: "approach", // "approach" -> "player" -> "player_flight" -> "npc_draw" -> "npc_flight" -> "done"
      round: 1,
      npcDrawTimer: 0,
      npcArrow: null,
      lastResult: "",
    });
  } else if (m.type === "coven_choice") {
    // Wandering Good NPC asks to wipe out evil coven; approaching coven auto-pops betrayal counter-offer!
    const cnt = m.count || 4;
    for (let i = 0; i < cnt; i++) {
      const ang = (i / cnt) * Math.PI * 2 + 0.35;
      const wx = tx + Math.cos(ang) * 9.5;
      const wz = tz + Math.sin(ang) * 9.5;
      const isSpeaker = i === 0;
      combat.entities.push(makeEnemyEntity(`${m.id}_cov_${i}`, {
        kind: "bandit_mixed",
        name: isSpeaker ? "Mordecai (Coven Speaker)" : (i % 2 ? "Coven Archer" : "Coven Cultist"),
        wx, wy: getHeight(wx, wz), wz,
        missionId: m.id,
        hp: isSpeaker ? 90 : 72,
        speed: i % 2 ? 5.2 : 7.4,
        damage: 14,
        isArcher: i % 2 === 1,
        attackRange: i % 2 === 1 ? 52 : 2.8,
        aggroRange: 44,
        model: isSpeaker ? "evil_wizard" : (i % 2 ? "cloaked_assassin" : "hooded_stranger"),
        covenHoldFire: true,
        coinDrop: 10,
      }));
    }
    combat.covenChoices.push({
      missionId: m.id,
      giverId: m.giver,
      covenX: tx, covenZ: tz,
      stage: "approach_coven", // "approach_coven" -> "kill_coven" | "kill_gideon"
      choice: null,            // null | "good" | "evil"
    });
  } else if (m.type === "investigate" && Array.isArray(m.leads)) {
    // Multi-lead investigation chain: Lead #1 -> Lead #2 -> Target Search Area -> Return to Giver!
    combat.investigations.push({
      missionId: m.id,
      stageIdx: 0,
      leads: m.leads.map((ld, idx) => {
        const [wx, wz] = toWorld(ld.dx, ld.dz);
        return { ...ld, idx, wx, wy: getHeight(wx, wz), wz };
      }),
    });
  } else if (m.type === "ambush_wait") {
    // Patient sniper ambush: reach pass overlook, wait 45-160s, kill neutral target passing through!
    const waitMin = m.waitMin || 45;
    const waitMax = m.waitMax || 160;
    const waitTotal = waitMin + Math.random() * (waitMax - waitMin);
    const startX = tx - 48, startZ = tz - 34;
    const endX = tx + 52, endZ = tz + 38;
    combat.ambushes.push({
      missionId: m.id,
      wx: tx, wy: getHeight(tx, tz), wz: tz,
      radius: 24,
      startX, startZ,
      endX, endZ,
      phase: "travel", // "travel" -> "waiting" -> "active" -> "done"
      waitTotal,
      waited: 0,
      targetId: `${m.id}_amb_target`,
      warnedOut: false,
    });
  } else if (m.type === "rope_cut") {
    // The Rope-Cut Rescue: captive hanging in a bog cage guarded by 4 bandits — 1 precision arrow snaps the rope!
    const gy = getHeight(tx, tz);
    combat.ropeRescues.push({
      missionId: m.id,
      wx: tx, groundY: gy, wz: tz,
      ropeX: tx, ropeY: gy + 5.7, ropeZ: tz,
      ropeRadius: 0.95,
      cut: false,
    });
    for (let i = 0; i < (m.count || 4); i++) {
      const a = (i / (m.count || 4)) * Math.PI * 2 + 0.4;
      const gx = tx + Math.cos(a) * 11, gz = tz + Math.sin(a) * 11;
      combat.entities.push(makeEnemyEntity(`${m.id}_guard_${i}`, {
        kind: "bandit", name: i % 2 ? "Bog Guard Archer" : "Marsh Bandit",
        wx: gx, wy: getHeight(gx, gz), wz: gz,
        missionId: null, // Don't have to kill them — cutting the rope frees the captive instantly!
        ropeMissionId: m.id,
        hp: 68, speed: 6.4, damage: 13, isArcher: i % 2 === 1,
        attackRange: i % 2 === 1 ? 48 : 2.8, aggroRange: 34,
        model: i % 2 ? "cloaked_assassin" : "manaos_soldier",
      }));
    }
  } else if (m.type === "night_signal") {
    // Night-Only Smuggler Signal: 4 blinking blue signal lanterns leading to 2 night smugglers!
    const [ox, oz] = toWorld(-10, 86);
    const lanterns = [];
    for (let i = 0; i < 4; i++) {
      const f = (i + 1) / 4;
      const lx = ox + (tx - ox) * f + Math.sin(i * 1.9) * 12;
      const lz = oz + (tz - oz) * f + Math.cos(i * 1.6) * 8;
      lanterns.push({ wx: lx, wy: getHeight(lx, lz) + 3.4, wz: lz, phase: i * 1.3 });
    }
    combat.nightSignals.push({
      missionId: m.id,
      wx: tx, wy: getHeight(tx, tz), wz: tz,
      lanterns,
      smugglersSpawned: false,
    });
  } else if (m.type === "sabotage") {
    // Silent Sabotage: parked rival supply wagon with 2 glowing targets (Wheel Spoke + Hanging Lantern) & 2 guards (DO NOT HURT!)
    const gy = getHeight(tx, tz);
    combat.sabotages.push({
      missionId: m.id,
      wx: tx, groundY: gy, wz: tz,
      targets: [
        { id: `${m.id}_wheel`, label: "Shoot Wagon Wheel Spoke", wx: tx + 1.9, wy: gy + 1.05, wz: tz + 1.6, radius: 0.92, hit: false },
        { id: `${m.id}_lantern`, label: "Shoot Wagon Oil Lantern", wx: tx - 2.1, wy: gy + 3.35, wz: tz - 0.9, radius: 0.85, hit: false },
      ],
    });
    for (let i = 0; i < 2; i++) {
      const gx = tx + (i === 0 ? -9 : 9), gz = tz + (i === 0 ? 7 : -6);
      combat.entities.push(makeEnemyEntity(`${m.id}_sabguard_${i}`, {
        kind: "guard_target", name: "Wagon Guard (DO NOT HURT!)",
        wx: gx, wy: getHeight(gx, gz), wz: gz,
        missionId: null,
        sabotageMissionId: m.id,
        isSabotageGuard: true,
        hp: 90, speed: 3.5, damage: 10, aggroRange: 0,
        model: "soldier",
      }));
    }
  } else if (m.type === "bird_courier") {
    // Moving Bird-Courier Intercept: fast Golden Message-Hawk soaring ~500m across the valley!
    const [sx, sz] = toWorld(m.startDx, m.startDz);
    combat.birdCouriers.push({
      missionId: m.id,
      name: "Golden Message-Hawk",
      startX: sx, startZ: sz,
      wx: sx, wy: getHeight(sx, sz) + 11.5, wz: sz,
      destX: tx, destZ: tz,
      speed: 11.0,
      radius: 1.95,
      started: false,
      dead: false,
      yaw: Math.atan2(tx - sx, tz - sz),
      wingPhase: 0,
    });
  } else if (m.type === "village_siege") {
    // Defend the Frostspire Gate: 3 escalating waves alongside friendly-fire-immune village militia!
    const vKey = getVillageKeyFromName(m.village);
    const siege = {
      missionId: m.id,
      village: m.village,
      villageKey: vKey,
      wx: tx, wy: getHeight(tx, tz), wz: tz,
      wave: 0,
      maxWaves: 3,
      waveTimer: 0,
      done: false,
    };
    combat.villageSieges.push(siege);
    spawnNextVillageSiegeWave(siege);
  }
}

function spawnNextVillageSiegeWave(siege) {
  if (!siege || siege.done) return;
  siege.wave += 1;
  const counts = [0, 3, 4, 5];
  const cnt = counts[siege.wave] || 4;
  SoundFX.killChord();
  toast(`⚔ SIEGE WAVE ${siege.wave}/${siege.maxWaves}! ${siege.village} defenders rally beside you!`);
  for (let i = 0; i < cnt; i++) {
    const a = ((i - (cnt - 1) * 0.5) * 0.35);
    const rx = siege.wx + Math.sin(a) * 24 + (i % 2 ? -5 : 5);
    const rz = siege.wz + 28 + (i % 3) * 6;
    const isBoss = siege.wave === 3 && i === 0;
    const isArch = !isBoss && i % 2 === 1;
    combat.entities.push(makeEnemyEntity(`${siege.missionId}_w${siege.wave}_${i}`, {
      kind: "bandit_mixed",
      name: isBoss ? "Siege Captain ★" : isArch ? "Siege Raider Archer" : "Mountain Siege Raider",
      wx: rx, wy: getHeight(rx, rz), wz: rz,
      missionId: siege.missionId,
      isSiegeRaider: true,
      siegeVillageKey: siege.villageKey,
      hp: isBoss ? 165 : (isArch ? 68 : 82),
      speed: isBoss ? 7.6 : (isArch ? 5.2 : 7.8),
      damage: isBoss ? 18 : 13,
      isArcher: isArch,
      attackRange: isArch ? 52 : 2.8,
      aggroRange: 95,
      model: isBoss ? "vapor_knight" : isArch ? "cloaked_assassin" : "viking",
      isBoss,
      coinDrop: 8,
    }));
  }
}

function acceptMission(m, { skipPopup = false } = {}) {
  if (state.activeMissions.includes(m.id) || state.completedMissions.includes(m.id)) return;
  // Upgraded Bow Gate for high-speed / precision contracts (e.g. Message-Hawk, White Stag, Rope-Cut)
  const missingGear = getMissingMissionUpgrades(m);
  if (missingGear.length > 0) {
    SoundFX.decoyBuzz();
    openBetaModal(
      `🔒 UPGRADED BOW REQUIRED — ${m.title.toUpperCase()}`,
      `<p style="font-size:18px;">This high-skill contract requires faster, more accurate archery gear before you can take it on:</p>
       ${renderMissingUpgradesHtml(missingGear)}
       <p class="beta-note">Visit any Village Archery Shop Hut to upgrade your bow and arrows, then come back for this contract!</p>`,
      [
        { label: "Understood — I'll Upgrade My Bow", className: "start-btn", onClick: () => closeBetaModal(true) },
      ]
    );
    return;
  }
  // Act IV Grand Finale Gate: Must have beaten all 30 Center Conduit Waves!
  if (m.isGrandFinale && !hasClearedAllConduitWaves(state)) {
    const doneW = state.conduit?.highestWaveCleared || 0;
    SoundFX.decoyBuzz();
    openBetaModal(
      "⚡ CONDUIT SEAL LOCKED — COMPLETE ALL 30 ETHEREAL TRIALS",
      `<p>Before you can launch the Grand Finale (<strong>${m.title}</strong>), you must prove your bow mastery inside the <strong>Great Conduit Portal</strong> at the center of the Ring.</p>
       <p style="font-size:18px;color:#9beeff;"><strong>Conduit Progress: ${doneW} / 30 Waves Cleared</strong></p>
       <p class="beta-note">Travel to the <strong>Center Crater (0, 0)</strong>, step through the Ethereal Portal, and conquer all 30 waves (including the 3 Moving Astral Platforms on Waves 10, 20, and 30). The moment you beat Wave 30 and return to the Overworld, the Grand Finale will <strong>auto-start</strong>!</p>`,
      [
        {
          label: "♠ Set Waypoint to Center Conduit Crater",
          className: "choice-btn",
          onClick: () => {
            state.waypoint = { wx: 0, wz: 0 };
            autoSave();
            closeBetaModal();
            toast("♠ Waypoint set to Great Conduit Portal (Center Crater)!");
          },
        },
        { label: "⚡ View All 30 Waves", className: "hud-btn", onClick: () => { closeBetaModal(); openPauseMenu("waves"); } },
        { label: "Understood", className: "hud-btn", onClick: closeBetaModal },
      ]
    );
    return;
  }
  state.failedMissions = (state.failedMissions || []).filter((id) => id !== m.id);
  state.activeMissions.push(m.id);
  state.trackedMission = m.id;
  spawnMissionWorldObjects(m);
  toast(`Mission Started: ${m.title}`);
  SoundFX.chime(540, 0.2);
  autoSave();
  if (!skipPopup && m.id !== "tut_boar") {
    showMissionStartPopup(m, false);
  }
}

function failMission(missionId, reason) {
  const m = getMissionById(missionId);
  state.activeMissions = state.activeMissions.filter((id) => id !== missionId);
  state.readyMissions = state.readyMissions.filter((id) => id !== missionId);
  if (!state.failedMissions) state.failedMissions = [];
  if (!state.failedMissions.includes(missionId)) state.failedMissions.push(missionId);
  clearMissionSpawns(missionId);
  if (state.trackedMission === missionId) {
    state.trackedMission = state.activeMissions[0] || null;
  }
  SoundFX.hurt();
  toast(`✖ MISSION FAILED: ${m ? m.title : missionId}`);
  autoSave();
  openBetaModal(
    `✖ MISSION FAILED — ${(m ? m.title : "CONTRACT").toUpperCase()}`,
    `<p style="color:#ff9e94;"><strong>${reason}</strong></p>
     <p class="beta-note">Ambushers focus directly on the person you are protecting—use your bow (and Slow-Mo Focus!) to drop attackers fast. You can retry this contract anytime from your Missions menu or the client.</p>`,
    [
      ...(m ? [{ label: "↻ Retry Mission Now", className: "choice-btn", onClick: () => { closeBetaModal(); acceptMission(m); } }] : []),
      { label: "Continue", className: "hud-btn", onClick: closeBetaModal },
    ]
  );
}

function openCovenBetrayalDialogue(cc, m) {
  if (!cc || cc.stage !== "approach_coven") return;
  cc.stage = "dialog_open";
  dialogueOpen = true;
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  SoundFX.chime(340, 0.28);

  dlgNameplate.textContent = "MORDECAI — COVEN SPEAKER";
  dlgText.textContent = `"Hold your bowstring, Sparrow! Wandering Ranger Gideon hired you to slaughter us for a measly ${m.reward} Coin? He's the tyrant shaking down road travelers! Turn around, put an arrow through Gideon out on the Ring Road instead, and our Coven will pay you ${m.evilReward || 265} Coin—nearly DOUBLE!"`;
  dlgChoices.innerHTML = "";
  dlgContinue.classList.add("hidden");

  const stayGoodBtn = document.createElement("button");
  stayGoodBtn.className = "choice-btn";
  stayGoodBtn.innerHTML = `<span class="keycap">1</span> <span class="lever-tag lever-EMPATHETIC">[LOYAL • GOOD]</span> "Not a chance. I'm finishing Gideon's contract!" (${m.reward} Coin, +${m.alignDelta} Good)`;
  stayGoodBtn.addEventListener("click", () => {
    cc.stage = "kill_coven";
    cc.choice = "good";
    for (const e of combat.entities) {
      if (e.missionId === m.id) {
        e.covenHoldFire = false;
        e.state = "chase";
      }
    }
    closeDialogue();
    SoundFX.melee();
    toast("⚔ The Coven attacks! Wipe out all 4 cultists!");
  });

  const betrayBtn = document.createElement("button");
  betrayBtn.className = "choice-btn";
  betrayBtn.innerHTML = `<span class="keycap">2</span> <span class="lever-tag lever-HOSTILE">[BETRAY • EVIL]</span> "Double the coin? Deal—I'll hunt down Ranger Gideon." (${m.evilReward || 265} Coin, ${m.evilAlignDelta || -30} Evil)`;
  betrayBtn.addEventListener("click", () => {
    cc.stage = "kill_gideon";
    cc.choice = "evil";
    // Coven lowers weapons & steps aside peacefully!
    combat.entities = combat.entities.filter((e) => e.missionId !== m.id);
    const gid = NPC_WORLD.find((n) => n.id === cc.giverId);
    const gx = gid ? gid.wx : toWorld(28, 48)[0];
    const gz = gid ? gid.wz : toWorld(28, 48)[1];
    combat.entities.push(makeEnemyEntity(`${m.id}_gideon_target`, {
      kind: "guard_target",
      name: "Ranger Gideon (Betrayed!)",
      wx: gx, wy: getHeight(gx, gz), wz: gz,
      missionId: m.id,
      hp: 135, speed: 7.4, damage: 18,
      isArcher: true, attackRange: 62, aggroRange: 72,
      model: gid ? gid.model : "soldier",
      coinDrop: 15,
    }));
    closeDialogue();
    SoundFX.cloak();
    toast(`☠ BETRAYAL! Compass now tracks Ranger Gideon—eliminate him for ${m.evilReward || 265} Coin!`);
  });

  dlgChoices.appendChild(stayGoodBtn);
  dlgChoices.appendChild(betrayBtn);
  dialogueOverlay.classList.remove("hidden");
}

function finishDuelReturnToTown(duel) {
  if (!duel) return;
  const rowan = NPC_WORLD.find((n) => n.id === duel.npcId);
  if (rowan && duel.rowanHome) {
    rowan.wx = duel.rowanHome.x; rowan.wz = duel.rowanHome.z; rowan.wy = getHeight(rowan.wx, rowan.wz);
  }
  if (duel.returnPos) {
    player.x = duel.returnPos.x;
    player.z = duel.returnPos.z;
    player.y = getHeight(player.x, player.z) + 2.4;
    player.yaw = duel.returnPos.yaw;
    player.pitch = 0;
  }
}

function positionPlayerAtDuelLine(duel) {
  if (!duel || duel.turn !== "approach") return;
  const rowan = NPC_WORLD.find((n) => n.id === duel.npcId);
  if (rowan) {
    rowan.wx = duel.lineX; rowan.wz = duel.lineZ; rowan.wy = getHeight(duel.lineX, duel.lineZ);
    rowan.yaw = Math.atan2(duel.targetX - duel.lineX, duel.targetZ - duel.lineZ);
  }
  player.x = duel.playerSpotX;
  player.z = duel.playerSpotZ;
  player.y = getHeight(player.x, player.z) + 2.4;
  player.vy = 0; player.onGround = true;
  player.yaw = Math.atan2(-(duel.targetX - player.x), -(duel.targetZ - player.z));
  player.pitch = 0.05;
  duel.turn = "player";
  duel.round = 1;
  const bowStats = computeBowStats(state, UPGRADES);
  toast(`🎯 OPEN RURAL RANGE (${duel.dist}m)! Round 1 — YOUR SHOT! (Matched ${bowStats.bowName})`);
  SoundFX.chime(660, 0.22);
}

function markMissionObjectiveReady(missionId) {
  if (!state.activeMissions.includes(missionId) || state.readyMissions.includes(missionId)) return;
  const ccBeforeClear = combat.covenChoices.find((c) => c.missionId === missionId);
  const duelBeforeClear = combat.duels.find((d) => d.missionId === missionId);
  const choseEvilCoven = ccBeforeClear?.choice === "evil";
  state.readyMissions.push(missionId);
  clearMissionSpawns(missionId);
  const m = getMissionById(missionId);
  SoundFX.chime(720, 0.32);

  if (missionId === "tut_boar") {
    // Beat 2: Slow-mo kill-cam impact -> Tanner Hal sprints in from OUT OF FRAME in the pine woods!
    state.tutorialStep = 4;
    railBanner.classList.add("hidden");
    combat.bow.drawing = false;
    combat.bow.charge = 0;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    SoundFX.killChord();
    killFlashOverlay.classList.add("active");
    setLetterbox(true);
    setTimeout(() => killFlashOverlay.classList.remove("active"), 550);

    const hal = NPC_WORLD.find((n) => n.id === "hal");
    if (hal) {
      // Spawn Hal 34m away OFF-SCREEN (95 deg to Sparrow's left behind the pines!) so he NEVER pops in on-screen
      const offAngle = player.yaw + 1.65;
      hal.wx = player.x - Math.sin(offAngle) * 34;
      hal.wz = player.z - Math.cos(offAngle) * 34;
      hal.wy = getHeight(hal.wx, hal.wz);
      const stopX = player.x - Math.sin(player.yaw) * 5.8 - Math.cos(player.yaw) * 1.4;
      const stopZ = player.z - Math.cos(player.yaw) * 5.8 + Math.sin(player.yaw) * 1.4;
      hal.yaw = Math.atan2(stopX - hal.wx, stopZ - hal.wz);
      introSeq = {
        phase: "kill_cam",
        t: 0,
        hal,
        stopX,
        stopZ,
        stepAcc: 0,
      };
    }
    autoSave();
    return;
  }

  if (m?.isGrandFinale) {
    // Complete Grand Finale -> celebratory payout/stats summary -> sweeping spinning map SPARROW victory cutscene -> free-roam!
    const winPath = state.chosenPath || "good";
    state.endingReached = winPath;
    autoSave();
    completeMissionTurnIn(m, { onClose: () => startEndingVictoryCutscene(winPath) });
    return;
  }

  // Coven Betrayal Choice: if player betrayed Gideon, mark Gideon dead & pay out Coven's double Evil bounty!
  if (m?.type === "coven_choice" && choseEvilCoven) {
    if (!state.deadNpcs.includes(m.giver)) state.deadNpcs.push(m.giver);
    const evilOverride = {
      ...m,
      reward: m.evilReward || 265,
      alignDelta: m.evilAlignDelta || -30,
      alignment: "evil",
      completeLine: m.evilCompleteLine || "Ranger Gideon is silenced. Here is your double blood payout!",
    };
    completeMissionTurnIn(evilOverride);
    return;
  }

  // Target-Shooting Duel pays out immediately & returns you back to town cleanly on popup close!
  if (m?.type === "duel_shoot") {
    completeMissionTurnIn(m, {
      onClose: () => {
        finishDuelReturnToTown(duelBeforeClear);
        if (!checkAutoStartFinale()) relockPointer();
      },
    });
    return;
  }

  // ~15% of missions require returning to the original NPC in town for payment!
  if (m && m.returnToGiver) {
    const giver = NPC_WORLD.find((n) => n.id === m.giver);
    toast(`★ Objective Complete! Return to ${giver ? giver.name : "Client"} (${m.village}) for 🪙 ${m.reward} Coin!`);
    autoSave();
    return;
  }

  // One-Way Destination & Exploration Missions pay immediately at the destination — NO backtracking!
  if (m && ["deliver", "escort", "find", "shrines"].includes(m.type)) {
    completeMissionTurnIn(m);
    return;
  }

  // Field-Complete Combat / Hunt / Tree-Shoot / Protect / Assassinate / Scout / Ambush Missions:
  // A local runner/client sprints in from out of frame & pays you right on-site!
  if (m) {
    startFieldPayoffRunner(m, false);
    return;
  }

  const giver = NPC_WORLD.find((n) => n.id === m?.giver);
  toast(`Objective Complete! Return to ${giver ? giver.name : "Client"} for ${m?.reward || 0} Coin.`);
  autoSave();
}

function getNextFinaleMission() {
  if (!state?.chosenPath) return null;
  const order = state.chosenPath === "good"
    ? ["fin_good_1", "fin_good_2", "fin_good_3", "fin_good_4"]
    : ["fin_evil_1", "fin_evil_2", "fin_evil_3", "fin_evil_4"];
  for (const id of order) {
    if (!state.completedMissions.includes(id)) {
      return getMissionById(id);
    }
  }
  return null;
}

function checkAutoStartFinale({ fromConduitExit = false } = {}) {
  if (!state || state.endingReached || state.tutorialStep < 5) return false;
  // Don't interrupt if an Act IV Finale mission is already active!
  if (state.activeMissions.some((id) => id.startsWith("fin_"))) return false;

  const nonAct4Completed = state.completedMissions.filter((id) => !id.startsWith("fin_")).length;
  const allWavesDone = hasClearedAllConduitWaves(state);

  // 1) If player reached 3/4 Point of No Return OR cleared all 30 Conduit Waves without picking a path -> Open Crossroads!
  if (!state.chosenPath && (nonAct4Completed >= POINT_OF_NO_RETURN_COUNT || allWavesDone)) {
    openCrossroadsModal();
    return true;
  }

  // 2) If path is chosen -> Auto-start the next Finale mission in the chain (I -> II -> III -> Grand Showdown)!
  if (state.chosenPath) {
    const nextFin = getNextFinaleMission();
    if (!nextFin) return false;
    if (nextFin.isGrandFinale) {
      if (allWavesDone) {
        acceptMission(nextFin);
        return true;
      }
      if (!fromConduitExit) {
        const doneW = state.conduit?.highestWaveCleared || 0;
        state.waypoint = { wx: 0, wz: 0 };
        autoSave();
        openBetaModal(
          "⚡ ONE FINAL STEP BEFORE THE GRAND FINALE!",
          `<p style="font-size:18px;">You've completed all three Act IV Finale contracts! Only the <strong>Conduit Seal</strong> remains before <strong>${nextFin.title}</strong> begins.</p>
           <p style="font-size:20px;color:#9beeff;"><strong>Conduit Trials Progress: ${doneW} / 30 Waves Cleared</strong></p>
           <p class="beta-note">A <strong>♠ Waypoint</strong> has been set to the <strong>Center Conduit Crater (0, 0)</strong>. Step through the portal and clear all 30 waves—the moment you beat Wave 30 and return to the overworld, <strong>${nextFin.title}</strong> will <strong>auto-start</strong>!</p>`,
          [
            { label: "⚡ View All 30 Waves", className: "choice-btn", onClick: () => { closeBetaModal(true); openPauseMenu("waves"); } },
            { label: "Head to the Center Crater ▸", className: "start-btn", onClick: () => closeBetaModal(true) },
          ]
        );
        return true;
      }
      return false;
    }
    // Auto-start Finale I, II, or III immediately!
    acceptMission(nextFin);
    return true;
  }
  return false;
}

function completeMissionTurnIn(m, { suppressPopup = false, onClose = null } = {}) {
  state.activeMissions = state.activeMissions.filter((id) => id !== m.id);
  state.readyMissions = state.readyMissions.filter((id) => id !== m.id);
  if (!state.completedMissions.includes(m.id)) state.completedMissions.push(m.id);
  clearMissionSpawns(m.id);

  state.player.coins += m.reward;
  state.stats.coinsEarned += m.reward;
  const prevVigilante = isVigilanteHunted(state);
  const vKey = getVillageKeyFromName(m.village);
  const vName = getVillageDisplayName(vKey);

  if (m.alignDelta) {
    state.alignment = Math.max(-100, Math.min(100, state.alignment + m.alignDelta));
  }

  const extraBadges = [];
  const extraNotes = [];

  // Local Rumors (Completing Evil contracts upsets the nearby village so Good jobs dry up there—NEVER makes the village mob-attack you!)
  if (m.alignDelta < 0) {
    if (!state.villageHeat) state.villageHeat = {};
    const prevH = state.villageHeat[vKey] || 0;
    state.villageHeat[vKey] = Math.min(100, prevH + 25);
    if (prevH < VILLAGE_HEAT_HOSTILE && state.villageHeat[vKey] >= VILLAGE_HEAT_HOSTILE) {
      const nextV = suggestNextVillageName(vKey);
      toast(`⚠ Rumors of your dark deeds reached ${vName}! Good contracts there are closed—try ${nextV} farther away.`);
      extraNotes.push(`⚠ <strong>${vName} is upset by rumors of your dark deeds</strong> and will no longer offer Good contracts—travel to <strong>${nextV}</strong> for honest work (villagers will NOT attack you).`);
    }
  }

  // Good Path Redemption (clears Wary village standing!) + Letters of Recommendation
  let civicBonus = 0;
  if (m.alignDelta > 0) {
    if (isVillageWary(state, vKey)) {
      state.villageOffenses[vKey] = 0;
      toast(`✦ REDEEMED! ${vName} forgives your past offense and trusts you once more!`);
      extraBadges.push({ cls: "good", text: `✦ ${vName} Redeemed!` });
    }
    if (!state.villageGoodDone) state.villageGoodDone = {};
    if (!state.recommendedVillages) state.recommendedVillages = [];
    state.villageGoodDone[vKey] = (state.villageGoodDone[vKey] || 0) + 1;
    if (state.villageGoodDone[vKey] >= 2 && !state.recommendedVillages.includes(vKey)) {
      state.recommendedVillages.push(vKey);
      civicBonus = 30;
      state.player.coins += 30;
      state.stats.coinsEarned += 30;
      const nextV = suggestNextVillageName(vKey);
      toast(`✦ LETTER OF RECOMMENDATION earned in ${vName}! (+30 Coin Civic Bonus)`);
      extraBadges.push({ cls: "coin", text: "✦ Letter of Recommendation (+30 Coin)" });
      extraNotes.push(`Word of your good deeds in ${vName} has reached <strong>${nextV}</strong>!`);
    }
  }

  if (state.trackedMission === m.id) {
    state.trackedMission = state.activeMissions[0] || null;
  }

  SoundFX.chime(660, 0.28);
  toast(`✓ Mission Complete: ${m.title} (+${m.reward + civicBonus} Coin)`);
  if (m.alignDelta < 0) extraBadges.push({ cls: "evil", text: `☠ Evil (${m.alignDelta})` });
  if (m.alignDelta > 0) extraBadges.push({ cls: "good", text: `☀ Good (+${m.alignDelta})` });

  if (!prevVigilante && isVigilanteHunted(state)) {
    toast("⚔ NOTORIOUS SHADOW! Good Vigilantes are now hunting you across the Ring!");
    extraNotes.push("⚔ <strong>GOOD VIGILANTES ARE HUNTING YOU!</strong> Watch the roads for armored bounty hunters (towns remain safe unless you attack villagers).");
  }

  autoSave();

  const afterComplete = () => {
    if (typeof onClose === "function") {
      onClose();
      return;
    }
    // Automatically check 3/4 Crossroads & Act IV Finale chaining (I -> II -> III -> Grand Showdown)!
    if (m.id !== "tut_boar") {
      if (checkAutoStartFinale()) return;
    }
    relockPointer();
  };

  if (suppressPopup || m.id === "tut_boar") {
    if (m.id !== "tut_boar") setTimeout(afterComplete, 250);
    return;
  }

  const conclusionHtml = [
    `<p>${m.completeLine || "Contract fulfilled—well done, Sparrow!"}</p>`,
    ...extraNotes.map((n) => `<p style="font-size:19px;color:#ffdca0;">${n}</p>`),
  ].join("");

  showMissionCompletePopup({
    eyebrow: m.act4Path ? "★ ACT IV FINALE CONTRACT COMPLETE" : "★ CONTRACT COMPLETE",
    title: m.title,
    reward: m.reward + civicBonus,
    conclusion: conclusionHtml,
    badges: extraBadges,
    theme: m.act4Path ? "mc-finale" : (m.alignment === "evil" ? "mc-evil" : "mc-complete"),
  }, afterComplete);
}

function openCrossroadsModal() {
  const canGoGood = state.alignment > -45;
  const alignInfo = getAlignmentInfo(state.alignment);
  openBetaModal(
    "⚖ POINT OF NO RETURN — THE 3/4 CROSSROADS",
    `<p>Word of your deeds with a bow has reached every hearth across the Shattered Ring. You stand at the <strong>Point of No Return</strong>—the final quarter of your journey begins now, demanding peak archery skill across the hardest contracts in the realm.</p>
     <p style="margin-top:10px;">Current Standing: <strong style="color:${alignInfo.color}">${alignInfo.label} (${state.alignment >= 0 ? "+" : ""}${state.alignment})</strong></p>
     <div class="tut-grid">
       <div class="tut-box" style="border-color:#ffe07d;">
         <strong style="color:#ffe07d;">☀ GOOD PATH — PROTECTOR OF THE RING</strong>
         Unlocks the legendary <strong>Sunfeather Greatbow ★</strong> (most powerful bow in the game—blazing speed, laser-flat range, devastating power) and the 4 Heroic Climax Missions.${!canGoGood ? "<br><em style='color:#ff8080;'>Locked: Your reputation is too Evil for the villages to trust you.</em>" : ""}
       </div>
       <div class="tut-box" style="border-color:#c79cff;">
         <strong style="color:#c79cff;">☠ EVIL PATH — SHADOW OF THE RING</strong>
         Unlocks the <strong>Shadow Cloak [Q]</strong> (turn completely unseen for 10 full seconds—even while firing arrows!) and the 4 Syndicate Climax Missions. Villages shut out honest work and roving <strong>Good Vigilantes</strong> will hunt you on the roads!
       </div>
     </div>`,
    [
      ...(canGoGood ? [{
        label: "☀ Pledge to the GOOD PATH (Unlock Sunfeather Greatbow ★)",
        className: "choice-btn",
        onClick: () => {
          state.chosenPath = "good";
          state.hasSunfeatherBow = true;
          state.alignment = Math.max(state.alignment, 45);
          closeBetaModal(true);
          SoundFX.chime(880, 0.45);
          toast("★ SUNFEATHER GREATBOW UNLOCKED! Act IV Finale begins!");
          const first = getMissionById("fin_good_1");
          if (first) acceptMission(first);
          autoSave();
        },
      }] : []),
      {
        label: "☠ Pledge to the EVIL PATH (Unlock 10s Shadow Cloak [Q])",
        className: "choice-btn",
        onClick: () => {
          state.chosenPath = "evil";
          state.hasCloak = true;
          state.alignment = Math.min(state.alignment, -68);
          closeBetaModal(true);
          SoundFX.cloak();
          toast("👁 SHADOW CLOAK [Q] UNLOCKED! Act IV Shadow Finale begins!");
          const first = getMissionById("fin_evil_1");
          if (first) acceptMission(first);
          autoSave();
        },
      },
    ]
  );
}

function showEndingEpilogue(path) {
  state.endingReached = path;
  autoSave();
  const acc = state.stats.shotsFired > 0 ? Math.round((state.stats.shotsHit / state.stats.shotsFired) * 100) : 0;
  const isGood = path === "good";
  openBetaModal(
    isGood ? "☀ VICTORY — LEGEND OF SPARROW (GOOD ENDING)" : "☠ VICTORY — SHADOW OVER THE RING (EVIL ENDING)",
    `<p>${isGood
      ? "With the <strong>Sunfeather Greatbow</strong> blazing in your hands, Warlord Vane's army shattered inside the Great Conduit Crater. Every village from Oakhaven to Frostspire rings its bells for <strong>Sparrow</strong>—once a boy with a crooked willow bow, now the greatest archer in the realm."
      : "Cloaked in shadow and silent as an owl, you struck down High Warden Thorne at the heart of the Great Conduit. The five villages bow in hushed terror whenever an arrow whistles through the dark. The Ring belongs to <strong>Sparrow</strong>."
    }</p>
    <div class="beta-note">
      <div><strong>Missions Completed:</strong> ${state.completedMissions.length} (+${state.dynamicCompleted} Villager Contracts)</div>
      <div><strong>Total Coin Earned:</strong> ${state.stats.coinsEarned} Coin</div>
      <div><strong>Archery Accuracy:</strong> ${acc}% (${state.stats.shotsHit}/${state.stats.shotsFired} hits • ${state.stats.headshots} Headshots)</div>
      <div><strong>Final Bow:</strong> ${computeBowStats(state, UPGRADES).bowName}</div>
    </div>`,
    [
      { label: "Keep Exploring & Free-Roaming", className: "choice-btn", onClick: closeBetaModal },
      { label: "Return to Title Screen", className: "hud-btn", onClick: () => { closeBetaModal(); renderTitleSlots(); startOverlay.classList.remove("hidden"); } },
    ]
  );
}

// ---------------------------------------------------------------------------
// Opening Boar Hunt Tutorial Popups & Tanner Hal "Nice Shot!" Sequence
// ---------------------------------------------------------------------------
function openTutorialPopup(eyebrow, title, bodyHtml, btnLabel, onNext) {
  tutorialOpen = true;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  tutEyebrow.textContent = eyebrow;
  tutTitle.textContent = title;
  tutBody.innerHTML = bodyHtml;
  tutActions.innerHTML = "";
  const btn = document.createElement("button");
  btn.className = "start-btn";
  btn.textContent = btnLabel;
  btn.addEventListener("click", () => {
    tutorialOpen = false;
    tutorialModal.classList.add("hidden");
    onNext();
  });
  tutActions.appendChild(btn);
  tutorialModal.classList.remove("hidden");
}

function startTitleRevealCutscene() {
  dialogueOpen = false;
  dialogueOverlay.classList.add("hidden");
  railBanner.classList.add("hidden");
  hudEl.classList.add("hidden");
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  setLetterbox(true);
  titleRevealOverlay.classList.remove("hidden", "visible");
  SoundFX.titleFanfare();

  introSeq = {
    phase: "title_zoom",
    t: 0,
    duration: 11.5,
    startX: player.x,
    startY: player.y,
    startZ: player.z,
    startYaw: player.yaw,
    startPitch: player.pitch,
    orbitStart: Math.atan2(player.x, player.z),
  };
}

function startEndingVictoryCutscene(path) {
  state.endingReached = path || state.chosenPath || "good";
  autoSave();
  dialogueOpen = false;
  dialogueOverlay.classList.add("hidden");
  betaModalOpen = false;
  betaModal.classList.add("hidden");
  missionCardOpen = false;
  missionCardModal.classList.add("hidden");
  railBanner.classList.add("hidden");
  hudEl.classList.add("hidden");
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  setLetterbox(true);
  titleRevealOverlay.classList.remove("hidden", "visible");
  SoundFX.titleFanfare();

  introSeq = {
    phase: "title_zoom",
    isFinaleVictory: true,
    victoryPath: state.endingReached,
    t: 0,
    duration: 13.5,
    startX: player.x,
    startY: player.y,
    startZ: player.z,
    startYaw: player.yaw,
    startPitch: player.pitch,
    orbitStart: Math.atan2(player.x || 1, player.z || 1),
  };
}

function finishTitleRevealCutscene() {
  if (!introSeq || introSeq.phase !== "title_zoom") return;
  const wasFinale = Boolean(introSeq.isFinaleVictory);
  const vPath = introSeq.victoryPath || state.chosenPath || "good";
  introSeq = null;
  titleRevealOverlay.classList.remove("visible");
  titleRevealOverlay.classList.add("hidden");
  setLetterbox(false);
  hudEl.classList.remove("hidden");
  if (wasFinale) {
    const acc = state.stats.shotsFired > 0 ? Math.round((state.stats.shotsHit / state.stats.shotsFired) * 100) : 0;
    toast(vPath === "evil"
      ? `☠ SHADOW OVER THE RING — Victory! (${acc}% Accuracy) Keep exploring freely!`
      : `☀ LEGEND OF SPARROW — Victory! (${acc}% Accuracy) Keep exploring freely!`);
    autoSave();
    relockPointer();
    return;
  }
  state.tutorialStep = 5; // Title cutscene complete -> spawn wild animals & open world NPCs normally!
  seedWildAnimals();
  autoSave();
  toast("Your journey begins! Follow ♠ on your Compass out of the woods to Oakhaven's Archery Shop Hut!");
  relockPointer();
}

function runBoarHuntTutorial() {
  const mBoar = getMissionById("tut_boar");
  if (mBoar && !state.activeMissions.includes("tut_boar") && !state.completedMissions.includes("tut_boar")) {
    state.activeMissions.push("tut_boar");
    state.trackedMission = "tut_boar";
    spawnMissionWorldObjects(mBoar);
  }
  boarSpotTimer = 0;
  missedTutShot = false;
  introSeq = null;
  state.tutorialStep = 0;
  // Aim Sparrow 180 degrees AWAY from the Wild Boar so the player looks around to find it!
  player.x = tutStartX;
  player.z = tutStartZ;
  player.y = getSurfaceHeight(tutStartX, tutStartZ) + 2.4;
  player.yaw = TUT_START_YAW;
  player.pitch = -0.02;
  railBanner.classList.add("hidden");
  // Golden-hour sunrise lighting for an unforgettable first impression!
  player.cycleSec = 865;
  player.dayLight = 0.62;
  player.isNight = false;
  setLetterbox(true);
  SoundFX.birdChirp();

  openTutorialPopup(
    "SPARROW • OPENING HUNT",
    "THE BOAR HUNT",
    `<p>You are <strong>Sparrow</strong>, a young archer in the deep woods.</p>
     <div class="tut-box">
       <strong>STEP 1 — LOOK AROUND</strong>
       Move your <strong>Mouse</strong> to turn around and spot the <strong>Wild Boar</strong>!
     </div>`,
    "START HUNT ▸",
    () => {
      state.tutorialStep = 1; // On-rails Step A: Turn around 180 deg to spot boar
      setLetterbox(false);
      SoundFX.birdChirp();
      autoSave();
      relockPointer();
    }
  );
}

function advanceTutorialToChargeStep() {
  state.tutorialStep = 2;
  SoundFX.chime(760, 0.30);
  const bowKey = formatKey(settings.keys.bow);
  openTutorialPopup(
    "BOAR SPOTTED!",
    "SHOOT THE BOAR",
    `<div class="tut-box" style="margin-bottom:14px;">
       <strong>1. HOLD ${bowKey.toUpperCase()}</strong>
       Pull back your bowstring until the bar fills up.
     </div>
     <div class="tut-box">
       <strong>2. RELEASE ${bowKey.toUpperCase()}</strong>
       Shoot the boar! <em>(Aim slightly high.)</em>
     </div>`,
    "TAKE AIM ▸",
    () => {
      autoSave();
      relockPointer();
    }
  );
}

function openHalTutorialRewardDialogue(halNpc) {
  dialogueOpen = true;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  activeDialogNpc = halNpc;
  dlgNameplate.textContent = "TANNER HAL — WOODLAND HUNTER";
  dlgText.textContent = "Nice shot! One clean arrow right through the woods—and with a homemade bow! Tell you what: I'll buy that boar meat off you right now for 45 Coin.";
  dlgChoices.innerHTML = "";
  dlgContinue.classList.add("hidden");

  // Requirement 10: ONLY option is to take the money!
  const takeBtn = document.createElement("button");
  takeBtn.className = "choice-btn";
  takeBtn.innerHTML = `<span class="keycap">1</span> <span class="lever-tag lever-PRAGMATIC">[TAKE 45 COIN]</span> "Deal! Here's the boar meat."`;
  takeBtn.addEventListener("click", () => {
    const m = getMissionById("tut_boar");
    if (m) completeMissionTurnIn(m);
    state.tutorialStep = 4; // Keep intro isolated until main SPARROW title cutscene finishes!
    const oakShop = ARCHERY_SHOPS[0];
    if (oakShop) state.waypoint = { wx: oakShop.wx, wz: oakShop.wz };
    autoSave();

    dlgText.textContent = `Good doing business with you, Sparrow! Follow the compass northwest out of these woods to Oakhaven—look for the Archery Shop Hut covered in hanging bows and arrows! Just click the hut (or press E) to buy stronger bows, faster arrows, and slow-mo focus. Walk with W A S D, swing your bow in melee with ${formatKey(settings.keys.melee)}, and talk to folks everywhere for paid work!`;
    dlgChoices.innerHTML = "";
    const goBtn = document.createElement("button");
    goBtn.className = "choice-btn";
    goBtn.innerHTML = `<span class="keycap">1</span> "Thanks, Hal—I'm heading to the Archery Shop!"`;
    goBtn.addEventListener("click", () => {
      activeDialogNpc = null;
      startTitleRevealCutscene();
    });
    dlgChoices.appendChild(goBtn);
  });
  dlgChoices.appendChild(takeBtn);
  dialogueOverlay.classList.remove("hidden");
}

// ---------------------------------------------------------------------------
// Visual Archery Shop Open / Close
// ---------------------------------------------------------------------------
function openGamblingModal(target) {
  if (gamblingOpen) return;
  const gambler = ROADSIDE_GAMBLERS.find((g) => g.id === target.id) || target;
  gamblingOpen = true;
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  gamblingModal.classList.remove("hidden");
  gamblingController = renderGamblingModal(gamblingContainer, gambler, state, {
    SoundFX,
    onCoinChange: () => {
      coinReadout.textContent = `🪙 ${state.player.coins} Coin`;
      autoSave();
    },
    onClose: () => {
      gamblingOpen = false;
      gamblingController = null;
      gamblingModal.classList.add("hidden");
      relockPointer();
    },
  });
}

function closeGamblingModal() {
  if (gamblingController) gamblingController.close();
  else {
    gamblingOpen = false;
    gamblingModal.classList.add("hidden");
  }
}

function openArcheryShop(npc) {
  shopOpen = true;
  currentShopNpc = npc;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  const refresh = () => {
    renderArcheryShopModal({
      npc,
      state,
      upgradesData: UPGRADES,
      container: shopContainer,
      onBuyUpgrade: (u) => {
        if (state.upgrades.includes(u.id) || isUpgradeLocked(state, u, UPGRADES) || state.player.coins < u.price) return;
        state.player.coins -= u.price;
        state.upgrades.push(u.id);
        SoundFX.chime(740, 0.28);
        toast(`Upgraded: ${u.name}!`);
        if (state.waypoint && npc.id === "shop_oakhaven") state.waypoint = null;
        autoSave();
        refresh();
      },
      onBuyTonic: (tonic) => {
        if (state.player.coins < tonic.price) return;
        state.player.coins -= tonic.price;
        state.player.tonics += 1;
        SoundFX.tick(620);
        toast(`Bought ${tonic.name}! Press [H] to heal.`);
        autoSave();
        refresh();
      },
      onSellMeat: () => {
        if (state.player.meat <= 0) return;
        const earned = state.player.meat * 18;
        state.player.meat = 0;
        state.player.coins += earned;
        state.stats.coinsEarned += earned;
        SoundFX.chime(600, 0.2);
        toast(`Sold wild game meat for +${earned} Coin!`);
        autoSave();
        refresh();
      },
      onClose: closeArcheryShop,
    });
  };
  refresh();
  shopModal.classList.remove("hidden");
}

function closeArcheryShop() {
  shopOpen = false;
  currentShopNpc = null;
  shopModal.classList.add("hidden");
  relockPointer();
}

// ---------------------------------------------------------------------------
// NPC Dialogue, Villager Dynamic Contracts, Campfire Healing & Modals
// ---------------------------------------------------------------------------
function openBetaModal(title, htmlBody, buttons) {
  betaModalOpen = true;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  betaTitle.textContent = title;
  betaBody.innerHTML = htmlBody;
  betaActions.innerHTML = "";
  for (const b of buttons) {
    const btn = document.createElement("button");
    btn.className = b.className || "choice-btn";
    btn.innerHTML = b.label;
    btn.addEventListener("click", b.onClick);
    betaActions.appendChild(btn);
  }
  betaModal.classList.remove("hidden");
}
function closeBetaModal(skipConduitExit = false) {
  betaModalOpen = false;
  betaModal.classList.add("hidden");
  // Never strand the player inside a finished Ethereal Wave or Demon Boss if they click × Close or press Esc!
  if (!skipConduitExit && conduitSession && conduitSession.finished) {
    exitConduitToOverworld();
    return;
  }
  if (!skipConduitExit && demonSession && demonSession.finished) {
    exitDemonBossToOverworld();
    return;
  }
  relockPointer();
}
betaCloseBtn.addEventListener("click", () => closeBetaModal(false));

// ---------------------------------------------------------------------------
// Large Click-Anywhere Mission Briefing (Start) & Mission Complete (Payout) Popups
// ---------------------------------------------------------------------------
function openMissionCardPopup({ theme = "mc-start", eyebrow, title, badgesHtml = "", bodyHtml = "", stepsHtml = "", footerText = "Click anywhere or press Space to continue", onClose = null }) {
  missionCardOpen = true;
  missionCardOnClose = onClose;
  missionCardOpenedAt = performance.now();
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  missionCardBox.className = `mission-popup-card ${theme}`;
  mcEyebrow.textContent = eyebrow;
  mcTitle.textContent = title;
  mcBadgeRow.innerHTML = badgesHtml;
  mcBody.innerHTML = bodyHtml;
  if (stepsHtml) {
    mcStepsBox.innerHTML = stepsHtml;
    mcStepsBox.classList.remove("hidden");
  } else {
    mcStepsBox.innerHTML = "";
    mcStepsBox.classList.add("hidden");
  }
  mcFooterHint.textContent = footerText;
  missionCardModal.classList.remove("hidden");
}

function closeMissionCardPopup() {
  if (!missionCardOpen) return;
  missionCardOpen = false;
  missionCardModal.classList.add("hidden");
  const cb = missionCardOnClose;
  missionCardOnClose = null;
  if (typeof cb === "function") cb();
  else relockPointer();
}

missionCardModal.addEventListener("mousedown", (e) => {
  if (!missionCardOpen) return;
  if (performance.now() - missionCardOpenedAt < 160) return;
  e.preventDefault();
  e.stopPropagation();
  closeMissionCardPopup();
});

function getBearingLabel(wx, wz) {
  const dist = Math.round(Math.hypot(wx - player.x, wz - player.z));
  const deg = ((Math.atan2(wx - player.x, -(wz - player.z)) * 180) / Math.PI + 360) % 360;
  const dir = ["North", "NE", "East", "SE", "South", "SW", "West", "NW"][Math.round(deg / 45) % 8];
  return { dist, dir };
}

function showMissionStartPopup(m, isDynamic = false) {
  const bowKey = formatKey(settings.keys.bow);
  const intKey = formatKey(settings.keys.interact);
  const zoomKey = formatKey(settings.keys.zoom);
  const cloakKey = formatKey(settings.keys.cloak);
  const healKey = formatKey(settings.keys.heal);

  let tx, tz;
  if (isDynamic) {
    tx = m.tx; tz = m.tz;
  } else if (m.type === "shrines") {
    const unatt = VILLAGE_SHRINES.filter((sr) => !(state.unlockedShrines || []).includes(sr.id));
    const nearSr = unatt.length ? nearestOf(unatt) : VILLAGE_SHRINES[0];
    tx = nearSr.wx; tz = nearSr.wz;
  } else if (m.type === "investigate" && Array.isArray(m.leads) && m.leads.length > 0) {
    [tx, tz] = toWorld(m.leads[0].dx, m.leads[0].dz);
  } else if (m.type === "tail" || m.type === "bird_courier") {
    [tx, tz] = toWorld(m.startDx, m.startDz);
  } else {
    [tx, tz] = toWorld(m.targetDx, m.targetDz);
  }
  const { dist, dir } = getBearingLabel(tx, tz);
  const mType = isDynamic ? m.kind : m.type;
  const cnt = m.count || 1;
  const giverObj = !isDynamic ? NPC_WORLD.find((n) => n.id === m.giver) : null;
  const returnStep = (!isDynamic && m.returnToGiver)
    ? `Return to <strong>${giverObj ? giverObj.name : "the client"}</strong> in <strong>${m.village}</strong> to collect <strong>🪙 ${m.reward} Coin</strong>!`
    : `Once complete, you'll be paid <strong>🪙 ${m.reward} Coin</strong> right on-site!`;
  const steps = [];

  if (mType === "duel_shoot") {
    const bowStats = computeBowStats(state, UPGRADES);
    const duelObj = combat.duels.find((d) => d.missionId === m.id);
    const dDist = duelObj ? duelObj.dist : 32;
    steps.push(`You and <strong>Rowan Quickdraw</strong> head out to the wide-open <strong>Rural Firing Meadow</strong> (clear line of sight, zero villagers in the way!).`);
    steps.push(`Target range is scaled to <strong>${dDist}m</strong> for your <strong>${bowStats.bowName}</strong>—both archers use the exact same bow &amp; trade <strong>1 arrow each</strong> (<strong>Hold ${bowKey}</strong> to full draw &amp; release).`);
    steps.push(`Be the <strong>first archer to hit the bullseye</strong> to win <strong>🪙 ${m.reward} Coin</strong>! (Stray shots never harm or anger NPCs during the duel.)`);
  } else if (mType === "coven_choice") {
    steps.push(`Follow the <strong>★ Gold Star</strong> (<strong>${dist}m ${dir}</strong>) to the evil Coven camp northwest of Oakhaven.`);
    steps.push(`When you approach the camp, listen closely—the Coven Speaker may step out with a lucrative <strong>betrayal counter-offer</strong>!`);
    steps.push(`Decide your path: wipe out the 4 Coven cultists for <strong>🪙 ${m.reward} Coin (+Good)</strong>, OR betray Ranger Gideon for <strong>🪙 ${m.evilReward || 265} Coin (-Evil)</strong>!`);
  } else if (mType === "investigate") {
    const lead1 = m.leads?.[0]?.name || "your first lead";
    steps.push(`Follow the <strong>★ Gold Star</strong> (<strong>${dist}m ${dir}</strong>) and press <strong>[${intKey}]</strong> to question <strong>${lead1}</strong>.`);
    steps.push(`Each witness gives you a new clue—follow the trail from Lead #1 → Lead #2 → the final search area to locate <strong>${m.findName || "the missing person"}</strong>.`);
    steps.push(returnStep);
  } else if (mType === "ambush_wait") {
    steps.push(`Follow the <strong>★ Gold Star</strong> (<strong>${dist}m ${dir}</strong>) to the marked rocky pass overlook and enter the glowing ambush ring.`);
    steps.push(`<strong>Hold position and wait patiently (45–160 seconds)</strong>—a neutral Rival Mercenary will walk right through the pass.`);
    steps.push(`Drop them with your bow before they slip out the far end of the pass to earn <strong>🪙 ${m.reward} Coin</strong> (neutral job—zero morality shift!).`);
  } else if (mType === "rope_cut") {
    steps.push(`Follow the <strong>★ Gold Star</strong> (<strong>${dist}m ${dir}</strong>) to the bandit hanging-cage over the marsh.`);
    steps.push(`You don't have to fight all 4 guards—aim high above the cage and snipe the <strong>single glowing taut rope</strong> (<strong>Hold ${bowKey}</strong> to full draw &amp; release)!`);
    steps.push(`Snapping the rope drops the hostage free immediately and awards <strong>🪙 ${m.reward} Coin</strong>!`);
  } else if (mType === "night_signal") {
    steps.push(`This contract only activates at <strong>NIGHT</strong>—press <strong>[${formatKey(settings.keys.time)}]</strong> or wait for dusk until the western pines grow dark.`);
    steps.push(`Follow the trail of <strong>4 blinking electric-blue signal lanterns</strong> through the dark woods to the smuggler drop.`);
    steps.push(`Eliminate both Night Smugglers before dawn to collect <strong>🪙 ${m.reward} Coin</strong>!`);
  } else if (mType === "sabotage") {
    steps.push(`Follow the <strong>★ Gold Star</strong> (<strong>${dist}m ${dir}</strong>) to the parked rival supply wagon.`);
    steps.push(`Shoot BOTH glowing sabotage points (<strong>Wheel Spoke</strong> &amp; <strong>Oil Lantern</strong>) from cover.`);
    steps.push(`<strong>ZERO BLOODSHED:</strong> Do NOT shoot or hurt either patrolling Wagon Guard! Sabotage both parts cleanly for <strong>🪙 ${m.reward} Coin</strong>.`);
  } else if (mType === "bird_courier") {
    steps.push(`Follow the <strong>★ Gold Star</strong> (<strong>${dist}m ${dir}</strong>) toward the Verdant Canopy ridge—the <strong>Golden Message-Hawk</strong> launches once you approach!`);
    steps.push(`It flies a long <strong>~500m route across the valley to Sunreach Gate</strong>—sprint ahead, look up, and use Slow-Mo Focus (<strong>Hold ${bowKey}</strong>) to lead your arrow.`);
    steps.push(`Shoot the Message-Hawk down mid-flight before it reaches Sunreach Gate to win <strong>🪙 ${m.reward} Coin</strong>!`);
  } else if (mType === "village_siege") {
    steps.push(`Stand at the <strong>Frostspire Gate</strong> alongside Frostspire's armed village militia (<strong>🛡</strong>).`);
    steps.push(`Repel <strong>3 escalating waves</strong> of mountain raiders—allied villagers are <strong>immune to your arrows</strong> during the siege!`);
    steps.push(`Defeat the Wave 3 Siege Captain to save the town and earn <strong>🪙 ${m.reward} Coin</strong>!`);
  } else if (mType === "protect") {
    steps.push(`Follow the <strong>★ Gold Star</strong> on your compass (<strong>${dist}m ${dir}</strong>) to find the ambush.`);
    steps.push(`Defeat all <strong>${cnt} ambushers</strong> with your bow (<strong>Hold ${bowKey}</strong> to full draw, release to fire) <strong>before they kill the person you're protecting</strong>!`);
    steps.push(`Keep an eye on their green health bar—once every attacker falls, you'll be paid <strong>🪙 ${m.reward} Coin</strong> right on-site!`);
  } else if (mType === "tree_shoot") {
    steps.push(`Follow the <strong>★ Gold Star</strong> (<strong>${dist}m ${dir}</strong>) to the marked trees or ridge.`);
    steps.push(`<strong>LOOK UP</strong> high in the branches/sky and shoot down all <strong>${cnt} glowing hanging targets</strong> (<strong>Hold ${bowKey}</strong> to full draw &amp; release).`);
    steps.push(returnStep);
  } else if (mType === "escort") {
    steps.push(`Walk with your escorted ally (stay within <strong>20m</strong> so they keep moving toward the glowing <strong>cyan Destination Pillar</strong>).`);
    steps.push(`Ambushers will attack your ally along the road—use your bow (<strong>${bowKey}</strong>) to drop them fast before they hurt your charge!`);
    steps.push(`Reach the Destination Pillar alive to collect <strong>🪙 ${m.reward} Coin</strong> immediately!`);
  } else if (mType === "tail") {
    steps.push(`Follow the <strong>★ Gold Star</strong> (<strong>${dist}m ${dir}</strong>) and get within <strong>44m</strong> of the suspect to begin tailing.`);
    steps.push(`Stay discreetly <strong>12m – 48m behind</strong> them as they walk—getting too close or falling too far back raises suspicion!`);
    steps.push(returnStep);
  } else if (mType === "scout") {
    steps.push(`Head toward the <strong>★ Gold Star</strong> (<strong>${dist}m ${dir}</strong>) to get a clear view of the raider camps.`);
    steps.push(`Hold <strong>[${zoomKey}] Telescope Scope</strong> and aim directly at each <strong>glowing red camp banner</strong> until it scans to 100%.`);
    steps.push(returnStep);
  } else if (mType === "deliver") {
    steps.push(`Follow the <strong>★ Gold Star</strong> on your compass (<strong>${dist}m ${dir}</strong>) to <strong>${m.deliverLabel || "the drop-off point"}</strong>.`);
    steps.push(`Look for the glowing cyan delivery beacon and press <strong>[${intKey}]</strong> when you arrive.`);
    steps.push(`You'll be paid <strong>🪙 ${m.reward} Coin</strong> immediately at the destination—no need to walk back!`);
  } else if (mType === "find") {
    steps.push(`Follow the <strong>★ Gold Star</strong> (<strong>${dist}m ${dir}</strong>) to locate <strong>${m.findName || "the missing person"}</strong>.`);
    steps.push(`Look for their warm signal campfire and glowing beacon, then press <strong>[${intKey}]</strong> to speak with them.`);
    steps.push(returnStep);
  } else if (mType === "shrines") {
    const doneS = (state.unlockedShrines || []).length;
    steps.push(`Follow the <strong>★ Gold Star</strong> to each of the <strong>5 glowing cyan Village Sanctuary Shrines</strong> (${doneS}/5 attuned so far).`);
    steps.push(`Click or press <strong>[${intKey}]</strong> on each shrine to restore full Health, gain a +50 Shield, and attune that village's Hearth!`);
    steps.push(`Attune all 5 shrines across the Ring to earn <strong>🪙 ${m.reward} Coin</strong>!`);
  } else if (mType === "boss_finale") {
    steps.push(`Travel to the <strong>Great Conduit Stonehenge Crater (0, 0)</strong> (<strong>${dist}m ${dir}</strong>).`);
    steps.push(`Defeat the final boss and their elite guard using your ${state.chosenPath === "evil" ? `<strong>Shadow Cloak [${cloakKey}]</strong>` : `<strong>Sunfeather Greatbow ★</strong>`}, Focus slow-mo, and Healing (<strong>[${healKey}]</strong>).`);
    steps.push(`Win the Grand Showdown to earn <strong>🪙 ${m.reward} Coin</strong> and seal your legend across the Ring!`);
  } else {
    steps.push(`Follow the <strong>★ Gold Star</strong> on your bottom compass (<strong>${dist}m ${dir}</strong>) to find your target${cnt > 1 ? "s" : ""}.`);
    steps.push(`Defeat all <strong>${cnt} target${cnt > 1 ? "s" : ""}</strong> (<strong>Hold ${bowKey}</strong> to full draw &amp; release to fire—headshots deal huge critical damage!).`);
    steps.push(returnStep);
  }

  const badges = [
    `<span class="mc-badge coin">🪙 Reward: ${m.reward} Coin</span>`,
    `<span class="mc-badge dir">🧭 ${dist}m ${dir}</span>`,
  ];
  if (!isDynamic && m.alignDelta > 0) badges.push(`<span class="mc-badge good">☀ Good (+${m.alignDelta})</span>`);
  if (!isDynamic && m.alignDelta < 0) badges.push(`<span class="mc-badge evil">☠ Evil (${m.alignDelta})</span>`);
  if (!isDynamic && m.returnToGiver) badges.push(`<span class="mc-badge">↩ Return to ${giverObj ? giverObj.name : "Client"}</span>`);

  const theme = !isDynamic && m.act4Path ? "mc-finale" : (!isDynamic && m.alignment === "evil" ? "mc-evil" : "mc-start");
  const eyebrow = isDynamic
    ? "📜 VILLAGER SIDE CONTRACT ACCEPTED"
    : m.act4Path ? "★ ACT IV FINALE MISSION STARTED"
    : m.alignment === "evil" ? "☠ EVIL SYNDICATE CONTRACT ACCEPTED"
    : "🏹 NEW CONTRACT ACCEPTED";

  openMissionCardPopup({
    theme,
    eyebrow,
    title: m.title,
    badgesHtml: badges.join(""),
    bodyHtml: `<p>${m.desc}</p>`,
    stepsHtml: `<div class="mc-steps-hdr">WHAT TO DO</div><ol class="mc-step-list">${steps.map((s, idx) => `<li class="mc-step-item"><span class="mc-step-num">${idx + 1}</span><span>${s}</span></li>`).join("")}</ol>`,
    footerText: "Click anywhere or press Space to begin!",
    onClose: mType === "duel_shoot" ? () => {
      const duel = combat.duels.find((d) => d.missionId === m.id);
      if (duel) positionPlayerAtDuelLine(duel);
      relockPointer();
    } : null,
  });
}

function showMissionCompletePopup({ eyebrow = "★ CONTRACT COMPLETE", title, reward, conclusion, badges = [], theme = "mc-complete" }, onClose = null) {
  const badgesHtml = badges.map((b) => `<span class="mc-badge ${b.cls || ""}">${b.text}</span>`).join("");
  const payoutHtml = `
    <div class="mc-payout-banner">
      <div class="mc-payout-amount">+🪙 ${reward} COIN</div>
      <div class="mc-payout-purse">Total Purse: 🪙 ${state.player.coins} Coin</div>
    </div>
    ${conclusion.startsWith("<") ? conclusion : `<p>${conclusion}</p>`}
  `;
  openMissionCardPopup({
    theme,
    eyebrow,
    title,
    badgesHtml,
    bodyHtml: payoutHtml,
    stepsHtml: "",
    footerText: "Click anywhere or press Space to continue",
    onClose,
  });
}

function getCurrentActiveMissionTitle() {
  if (state.trackedMission && state.activeMissions.includes(state.trackedMission)) {
    const m = getMissionById(state.trackedMission);
    if (m) return m.title;
  }
  if (state.activeMissions.length > 0) {
    const m = getMissionById(state.activeMissions[0]);
    if (m) return m.title;
  }
  if (state.dynamicMission) return state.dynamicMission.title;
  return null;
}

function confirmMissionAccept(newTitle, onConfirm) {
  const curTitle = getCurrentActiveMissionTitle();
  if (!curTitle) {
    onConfirm();
    return;
  }
  openBetaModal(
    "SWITCH ACTIVE MISSION?",
    `<p style="font-size:16px;">You are currently working on: <strong style="color:#ffe49c;">${curTitle}</strong>.</p>
     <p>Would you like to continue your current mission, or take on <strong style="color:#8cf4ff;">${newTitle}</strong> instead?</p>
     <p class="beta-note">Taking on the new mission switches your active compass focus to it right away.</p>`,
    [
      {
        label: `▶ Take On "${newTitle}"`,
        className: "start-btn",
        onClick: () => { closeBetaModal(true); onConfirm(); },
      },
      {
        label: `Keep Current Mission ("${curTitle}")`,
        className: "hud-btn",
        onClick: () => closeBetaModal(true),
      },
    ]
  );
}

function closeDialogue() {
  dialogueOpen = false;
  activeDialogNpc = null;
  dialogueOverlay.classList.add("hidden");
  autoSave();
  relockPointer();
}
dlgContinue.addEventListener("click", (e) => { e.stopPropagation(); closeDialogue(); });

function startDynamicVillagerMission(bgNpc) {
  const templates = [
    { kind: "tree_shoot", title: `${bgNpc.village}: Cut Down Bandit Pouches`, desc: "Look up & shoot down 2 stolen pouches hung in nearby trees.", reward: 40, propKind: "pouch", count: 2 },
    { kind: "hunt", title: `${bgNpc.village}: Clear Wild Beast`, desc: "Hunt a prowling timber wolf outside town.", reward: 50, enemyKind: "wolf", count: 1 },
    { kind: "deliver", title: `${bgNpc.village}: Errand Delivery`, desc: "Deliver a sealed parcel to the village campfire.", reward: 30 },
  ];
  const tpl = templates[Math.floor(Math.random() * templates.length)];
  let tx, tz, deliverLabel = `${bgNpc.village} Parcel Drop`;
  if (tpl.kind === "deliver") {
    // Pick a farther campfire in another village or border camp so travel matches reward!
    const farFires = CAMPFIRES.filter((c) => Math.hypot(c.wx - bgNpc.wx, c.wz - bgNpc.wz) > 85);
    const cf = farFires.length ? farFires[Math.floor(Math.random() * farFires.length)] : CAMPFIRES[0];
    tx = cf.wx + 3.0;
    tz = cf.wz + 2.5;
    deliverLabel = `${cf.village} Campfire Drop`;
  } else {
    const offAng = Math.random() * Math.PI * 2;
    const distR = 80 + Math.random() * 55;
    tx = Math.max(-HALF + 32, Math.min(HALF - 32, bgNpc.wx + Math.cos(offAng) * distR));
    tz = Math.max(-HALF + 32, Math.min(HALF - 32, bgNpc.wz + Math.sin(offAng) * distR));
  }
  const travelDist = Math.round(Math.hypot(tx - bgNpc.wx, tz - bgNpc.wz));
  const scaledReward = Math.max(30, Math.round((28 + travelDist * 0.52) / 5) * 5); // -15% rebalanced pay
  const dm = {
    id: `dyn_${Date.now()}`,
    giverId: bgNpc.id,
    giverName: bgNpc.name,
    villageKey: bgNpc.villageKey || getVillageKeyFromName(bgNpc.village),
    giverWx: bgNpc.wx,
    giverWz: bgNpc.wz,
    title: tpl.title,
    desc: `${tpl.desc} (~${travelDist}m away — paid on completion!)`,
    kind: tpl.kind,
    count: tpl.count || 1,
    deliverLabel,
    reward: scaledReward,
    tx, tz,
    ready: false,
  };
  state.dynamicMission = dm;
  spawnDynamicMissionObjects(dm);
  if (!state.trackedMission) state.trackedMission = null;
  toast(`Side Contract Accepted: ${dm.title} (+${dm.reward} Coin)`);
  SoundFX.chime(520, 0.18);
  autoSave();
  showMissionStartPopup(dm, true);
}

function openNpcDialogue(target) {
  SoundFX.chime(500, 0.15);

  // Archery Shop Hut Building (Always open — even if Evil!)
  if (target.kind === "shop_hut") {
    openArcheryShop(target);
    return;
  }

  // Roadside Gambler Table (3-Card Monte, Crown & Anchor, High-Low Draw!)
  if (target.kind === "roadside_gambler") {
    openGamblingModal(target);
    return;
  }

  // Center Crater Ethereal Conduit Portal (30 Waves + 3 Moving Platforms!)
  if (target.kind === "conduit_portal") {
    openConduitPortalGate();
    return;
  }

  // Mirehollow Cursed Monolith -> Ethereal Floating Demon Spirit Boss!
  if (target.kind === "mire_monolith") {
    openMireMonolithModal();
    return;
  }

  // Village Sanctuary Shrine (30s Cooldown for HP/Shield + Advances 5-Shrines Quest — no Fast Travel!)
  if (target.kind === "sanctuary_shrine") {
    if (!state.unlockedShrines) state.unlockedShrines = [];
    const isNew = !state.unlockedShrines.includes(target.id);
    if (isNew) {
      state.unlockedShrines.push(target.id);
      if (target.villageKey && !state.discoveredVillages.includes(target.villageKey)) {
        state.discoveredVillages.push(target.villageKey);
      }
    }
    const count = state.unlockedShrines.length;
    const remCd = shrineCooldowns.get(target.id) || 0;
    if (remCd > 0) {
      SoundFX.tick(260);
      toast(
        isNew
          ? `✦ ${target.name} ATTUNED! (${count}/5 Shrines) • Heal/Shield recharging (${Math.ceil(remCd)}s)`
          : `⏳ ${target.name} is recharging — Heal & Shield ready in ${Math.ceil(remCd)}s!`
      );
    } else {
      state.player.hp = state.player.maxHp;
      state.player.shield = state.player.maxShield || 50;
      shrineCooldowns.set(target.id, SHRINE_COOLDOWN_SEC);
      if (isNew) SoundFX.killChord();
      else SoundFX.shrineBless();
      if (shieldRow) {
        shieldRow.classList.add("shrine-flash");
        setTimeout(() => shieldRow.classList.remove("shrine-flash"), 900);
      }
      toast(
        isNew
          ? `✦ ${target.name} ATTUNED! (${count}/5 Shrines) • Full HP & +${state.player.shield} Shield! (30s recharge)`
          : `✦ ${target.name} — Full Health (${state.player.hp}/${state.player.maxHp}) & +${state.player.shield} Shield! (30s recharge)`
      );
    }
    // Auto-complete "Shrines of the Five Hearths" when all 5 Village Shrines are attuned!
    if (count >= 5 && !state.completedMissions.includes("shrines_five_hearths")) {
      const sm = getMissionById("shrines_five_hearths");
      if (sm) {
        if (!state.activeMissions.includes(sm.id)) state.activeMissions.push(sm.id);
        completeMissionTurnIn(sm);
      }
    }
    autoSave();
    return;
  }

  // Campfire resting
  if (target.kind === "campfire") {
    state.player.hp = state.player.maxHp;
    SoundFX.chime(660, 0.25);
    toast(`Rested at ${target.village} Campfire — Health fully restored (${state.player.hp}/${state.player.maxHp})!`);
    autoSave();
    return;
  }

  // Outer-Map Lost Child pickup / escort accept
  if (target.kind === "lost_child") {
    const ch = LOST_CHILDREN.find((c) => c.id === target.childId);
    if (!ch || (state.rescuedChildren || []).includes(ch.id)) return;
    dialogueOpen = true;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    dlgNameplate.textContent = `${ch.name.toUpperCase()} — LOST CHILD`;
    dlgChoices.innerHTML = "";
    dlgContinue.classList.add("hidden");
    if (state.activeLostChild === ch.id) {
      dlgText.textContent = `"I'm right behind you, Sparrow! Lead the way to ${ch.parentName} in ${ch.homeVillage}!"`;
      const ok = document.createElement("button");
      ok.className = "choice-btn";
      ok.innerHTML = `<span class="keycap">1</span> Stay close—we're almost home!`;
      ok.addEventListener("click", closeDialogue);
      dlgChoices.appendChild(ok);
    } else {
      dlgText.textContent = `"Are you an archer?! I wandered way too far from home and got completely lost out here! My parent ${ch.parentName} lives in ${ch.homeVillage}—please, will you lead me home? I'll keep up right behind you!"`;
      const acc = document.createElement("button");
      acc.className = "choice-btn";
      acc.innerHTML = `<span class="keycap">1</span> <span class="lever-tag lever-EMPATHETIC">[ESCORT HOME]</span> Follow me, ${ch.name}—I'll bring you safely to ${ch.homeVillage}! (${ch.reward} Coin)`;
      acc.addEventListener("click", () => {
        closeDialogue();
        state.activeLostChild = ch.id;
        SoundFX.chime(660, 0.25);
        autoSave();
        openMissionCardPopup({
          theme: "mc-start",
          eyebrow: "💛 LOST CHILD RESCUE STARTED",
          title: `Escort ${ch.name} Home to ${ch.homeVillage}`,
          badgesHtml: `<span class="mc-badge coin">🪙 Reward: ${ch.reward} Coin</span><span class="mc-badge good">☀ Good (+15)</span>`,
          bodyHtml: `<p>${ch.name} is following right behind you at your exact pace—walk or sprint and they'll match your speed!</p>`,
          stepsHtml: `<div class="mc-steps-hdr">WHAT TO DO</div><ol class="mc-step-list">
            <li class="mc-step-item"><span class="mc-step-num">1</span><span>Follow the <strong>★ Gold Star</strong> across the biomes to <strong>${ch.homeVillage}</strong>.</span></li>
            <li class="mc-step-item"><span class="mc-step-num">2</span><span>Bring ${ch.name} directly to <strong>${ch.parentName}</strong> waiting in town to collect your <strong>🪙 ${ch.reward} Coin</strong> reward!</span></li>
          </ol>`,
          footerText: "Click anywhere or press Space to lead the way!",
        });
      });
      const later = document.createElement("button");
      later.className = "choice-btn";
      later.innerHTML = `<span class="keycap">2</span> Wait by your fire—I'll be right back.`;
      later.addEventListener("click", closeDialogue);
      dlgChoices.appendChild(acc);
      dlgChoices.appendChild(later);
    }
    dialogueOverlay.classList.remove("hidden");
    return;
  }

  // Reunite Lost Child with Waiting Parent!
  if (target.kind === "lost_parent") {
    const ch = LOST_CHILDREN.find((c) => c.id === target.childId);
    if (!ch || state.activeLostChild !== ch.id) return;
    if (!state.rescuedChildren) state.rescuedChildren = [];
    if (!state.rescuedChildren.includes(ch.id)) state.rescuedChildren.push(ch.id);
    state.activeLostChild = null;
    state.player.coins += ch.reward;
    state.stats.coinsEarned += ch.reward;
    state.alignment = Math.min(100, state.alignment + 15);
    SoundFX.killChord();
    autoSave();
    showMissionCompletePopup({
      eyebrow: "💛 FAMILY REUNITED!",
      title: `Brought ${ch.name} Home to ${ch.homeVillage}`,
      reward: ch.reward,
      conclusion: `<strong>${ch.parentName}</strong> sweeps ${ch.name} into a tearful hug: <em>"Thank the heavens—you brought my child all the way back across the Ring! Please take every coin we saved—you're a true hero, Sparrow!"</em>`,
      badges: [{ cls: "good", text: "☀ Good (+15)" }, { cls: "coin", text: `💛 ${state.rescuedChildren.length}/${LOST_CHILDREN.length} Children Rescued` }],
      theme: "mc-complete",
    });
    return;
  }

  // Pick up Desolate-Area Wild Gold Nugget!
  if (target.kind === "gold_nugget") {
    const nug = GOLD_NUGGETS.find((g) => g.id === target.nuggetId);
    if (!nug) return;
    if (!state.collectedNuggets) state.collectedNuggets = [];
    if (!state.collectedNuggets.includes(nug.id)) state.collectedNuggets.push(nug.id);
    state.player.goldNuggets = (state.player.goldNuggets || 0) + 1;
    if (!state.goldExchange || !getGoldExchangeTargetPos()) {
      state.goldExchange = assignClosestVillageGoldDealer(nug.wx, nug.wz);
    }
    SoundFX.chime(840, 0.3);
    const gx = state.goldExchange;
    const val = state.player.goldNuggets * GOLD_NUGGET_VALUE;
    toast(
      gx
        ? `✨ Found Wild Gold Nugget (${state.player.goldNuggets}x)! Bring to ${gx.npcName} in ${gx.village} for 🪙 ${val} Coin!`
        : `✨ Found Wild Gold Nugget (${state.player.goldNuggets}x • worth 🪙 ${val} Coin)!`
    );
    autoSave();
    return;
  }

  // Deliver / Find objective interaction (Paid IMMEDIATELY at destination — zero backtracking!)
  if (target.kind === "deliver_obj") {
    const mid = target.missionId;
    combat.deliverPoints = combat.deliverPoints.filter((d) => d.missionId !== mid);
    if (state.dynamicMission?.id === mid) {
      finishDynamicMissionPayoff(state.dynamicMission);
    } else {
      markMissionObjectiveReady(mid);
    }
    return;
  }

  // Multi-Lead Investigation NPC interaction (Lead #1 -> Lead #2 -> Missing Person -> Return to Client!)
  if (target.kind === "investigate_lead") {
    const inv = combat.investigations.find((x) => x.missionId === target.missionId);
    if (!inv) return;
    const ld = inv.leads[inv.stageIdx];
    if (!ld) return;
    dialogueOpen = true;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    dlgNameplate.textContent = `${ld.name.toUpperCase()} — ${ld.role.toUpperCase()}`;
    dlgText.textContent = ld.line;
    dlgChoices.innerHTML = "";
    dlgContinue.classList.add("hidden");
    const nextBtn = document.createElement("button");
    nextBtn.className = "choice-btn";
    const hasNext = inv.stageIdx + 1 < inv.leads.length;
    nextBtn.innerHTML = hasNext
      ? `<span class="keycap">1</span> <span class="lever-tag lever-PRAGMATIC">[FOLLOW CLUE]</span> Thanks—I'll head to ${inv.leads[inv.stageIdx + 1].name}!`
      : `<span class="keycap">1</span> <span class="lever-tag lever-EMPATHETIC">[REPORT BACK]</span> Hang tight—I'll tell Scholar Darius right away!`;
    nextBtn.addEventListener("click", () => {
      closeDialogue();
      SoundFX.chime(660, 0.25);
      if (hasNext) {
        inv.stageIdx += 1;
        const nextLd = inv.leads[inv.stageIdx];
        toast(`🔎 New Lead! Follow ★ on your compass to ${nextLd.name}!`);
      } else {
        markMissionObjectiveReady(inv.missionId);
      }
    });
    dlgChoices.appendChild(nextBtn);
    dialogueOverlay.classList.remove("hidden");
    return;
  }

  // Background Villager -> Dynamic Side-Contract (Capped at 2 per village so money dries up & pushes exploration!)
  if (target.kind === "villager") {
    if (isTownsHostile(state) || hostileVillages.has(target.villageKey) || isVillageHot(state, target.villageKey) || target.provoked) {
      toast("The townsfolk are attacking you—fight back or lay low in another biome!");
      return;
    }
    dialogueOpen = true;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    dlgNameplate.textContent = `${target.name.toUpperCase()} — ${target.village.toUpperCase()}`;
    dlgChoices.innerHTML = "";
    dlgContinue.classList.add("hidden");

    const vKey = target.villageKey || getVillageKeyFromName(target.village);
    const doneHere = state.villageSideJobsDone?.[vKey] || 0;

    // Wild Gold Nugget Exchange if this villager was chosen as the closest village gold buyer!
    if (state.goldExchange?.isVillager && state.goldExchange.npcId === target.id && (state.player.goldNuggets || 0) > 0) {
      const nCount = state.player.goldNuggets;
      const nPay = nCount * GOLD_NUGGET_VALUE;
      dlgText.textContent = `"Whoa—is that raw wilderness gold from the outer crags?! I'll trade you ${nPay} Coin right now for ${nCount === 1 ? "that nugget" : `all ${nCount} nuggets`}!"`;
      const exBtn = document.createElement("button");
      exBtn.className = "choice-btn";
      exBtn.innerHTML = `<span class="keycap">1</span> <span class="lever-tag lever-LEVERAGE">[EXCHANGE GOLD → +${nPay} COIN]</span> Deal! Here's the raw gold.`;
      exBtn.addEventListener("click", () => {
        closeDialogue();
        completeGoldExchange(target.name);
      });
      const skipEx = document.createElement("button");
      skipEx.className = "choice-btn";
      skipEx.innerHTML = `<span class="keycap">2</span> Keep holding onto my gold for now.`;
      skipEx.addEventListener("click", closeDialogue);
      dlgChoices.appendChild(exBtn);
      dlgChoices.appendChild(skipEx);
      dialogueOverlay.classList.remove("hidden");
      return;
    }

    if (state.dynamicMission && state.dynamicMission.giverId === target.id && state.dynamicMission.ready) {
      const reward = state.dynamicMission.reward;
      dlgText.textContent = `Fine work, Sparrow! Here's your ${reward} Coin as promised.`;
      const btn = document.createElement("button");
      btn.className = "choice-btn";
      btn.innerHTML = `<span class="keycap">1</span> Collect ${reward} Coin`;
      btn.addEventListener("click", () => {
        const dmDone = state.dynamicMission;
        closeDialogue();
        finishDynamicMissionPayoff(dmDone);
      });
      dlgChoices.appendChild(btn);
    } else if (isVillageWary(state, vKey)) {
      dlgText.textContent = `"Easy with that bow, Sparrow... folks in ${target.village} haven't forgotten what you pulled here. Speak to the village leaders if you're looking to redeem yourself."`;
      const ok = document.createElement("button");
      ok.className = "choice-btn";
      ok.innerHTML = `<span class="keycap">1</span> Understood—I'll earn back your trust.`;
      ok.addEventListener("click", closeDialogue);
      dlgChoices.appendChild(ok);
    } else if (isVillageRumored(state, vKey) || state.chosenPath === "evil" || state.alignment <= -50) {
      const nextV = suggestNextVillageName(vKey);
      dlgText.textContent = `"Rumors of your dark deeds reached ${target.village}, Sparrow. Folks here are too upset to hire you—try another village farther away like ${nextV}."`;
      const ok = document.createElement("button");
      ok.className = "choice-btn";
      ok.innerHTML = `<span class="keycap">1</span> Move on.`;
      ok.addEventListener("click", closeDialogue);
      dlgChoices.appendChild(ok);
    } else if (doneHere >= VILLAGE_SIDE_JOB_CAP) {
      const nextV = suggestNextVillageName(vKey);
      dlgText.textContent = `"Things are quiet around ${target.village} now, Sparrow—everyone's sorted out! Word is ${nextV} is desperate for a sharp bow."`;
      const ok = document.createElement("button");
      ok.className = "choice-btn";
      ok.innerHTML = `<span class="keycap">1</span> Head out toward ${nextV}.`;
      ok.addEventListener("click", closeDialogue);
      dlgChoices.appendChild(ok);
    } else {
      dlgText.textContent = "Hey, you're Sparrow the archer for hire! I've got a quick job nearby if you want some extra coin for bow upgrades.";
      const acc = document.createElement("button");
      acc.className = "choice-btn";
      acc.innerHTML = `<span class="keycap">1</span> <span class="lever-tag lever-PRAGMATIC">[ACCEPT JOB]</span> Sure, tell me what needs doing.`;
      acc.addEventListener("click", () => {
        closeDialogue();
        confirmMissionAccept(`${target.name}'s Side Job`, () => {
          if (state.dynamicMission) {
            clearMissionSpawns(state.dynamicMission.id);
            state.dynamicMission = null;
          }
          startDynamicVillagerMission(target);
        });
      });
      const dec = document.createElement("button");
      dec.className = "choice-btn";
      dec.innerHTML = `<span class="keycap">2</span> Maybe later.`;
      dec.addEventListener("click", closeDialogue);
      dlgChoices.appendChild(acc);
      dlgChoices.appendChild(dec);
    }
    dialogueOverlay.classList.remove("hidden");
    return;
  }

  // Named NPC
  const npc = target;
  if (npc.provoked || (!npc.isShop && npc.alignment !== "evil" && (hostileVillages.has(npc.villageKey) || isVillageHot(state, npc.villageKey)))) {
    toast(`${npc.name} is fighting you! Lay low in another biome.`);
    return;
  }
  if (!state.metNpcs.includes(npc.id)) state.metNpcs.push(npc.id);

  // Archery Shopkeepers (Always friendly even if Evil!)
  if (npc.isShop) {
    openArcheryShop(npc);
    return;
  }

  // Tutorial Hal completion
  if (npc.id === "hal" && state.readyMissions.includes("tut_boar")) {
    openHalTutorialRewardDialogue(npc);
    return;
  }

  // Good NPC refusal when local village rumors or deep Evil reputation shut down honest work!
  if (isGoodNpcRefusing(state, npc)) {
    dialogueOpen = true;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    const localOnly = npc.villageKey && isVillageRumored(state, npc.villageKey) && state.chosenPath !== "evil" && state.alignment > -50;
    const farVillage = suggestNextVillageName(npc.villageKey || "oakhaven");
    dlgNameplate.textContent = `${npc.name.toUpperCase()} — ${npc.village.toUpperCase()}`;
    dlgText.textContent = localOnly
      ? `"Rumors of your ruthless deeds reached ${npc.village}, Sparrow. We're too upset to trust you with honest work here—try your luck in a distant village like ${farVillage} where folks haven't heard yet."`
      : `"Stay back, Sparrow. Everyone across the Ring has heard about the blood you've spilled for coin. Honest folk won't hire a shadow like you!"`;
    dlgChoices.innerHTML = "";
    const b = document.createElement("button");
    b.className = "choice-btn";
    b.innerHTML = `<span class="keycap">1</span> Leave.`;
    b.addEventListener("click", closeDialogue);
    dlgChoices.appendChild(b);
    dialogueOverlay.classList.remove("hidden");
    return;
  }

  // Named NPC Mission Dialogue
  dialogueOpen = true;
  activeDialogNpc = npc;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  dlgNameplate.textContent = `${npc.name.toUpperCase()} — ${npc.role.toUpperCase()}`;
  dlgChoices.innerHTML = "";
  dlgContinue.classList.add("hidden");

  // Wild Gold Nugget Exchange if this Named NPC was chosen as the closest village gold buyer!
  if (state.goldExchange && !state.goldExchange.isVillager && state.goldExchange.npcId === npc.id && (state.player.goldNuggets || 0) > 0) {
    const nCount = state.player.goldNuggets;
    const nPay = nCount * GOLD_NUGGET_VALUE;
    dlgText.textContent = `"Raw gold nuggets from the desolate wilds! You've got sharp eyes, Sparrow—I'll exchange ${nCount === 1 ? "it" : `all ${nCount}`} right now for ${nPay} Coin."`;
    const exBtn = document.createElement("button");
    exBtn.className = "choice-btn";
    exBtn.innerHTML = `<span class="keycap">1</span> <span class="lever-tag lever-LEVERAGE">[EXCHANGE GOLD → +${nPay} COIN]</span> Here you go—pleasure doing business!`;
    exBtn.addEventListener("click", () => {
      closeDialogue();
      completeGoldExchange(npc.name);
    });
    const skipEx = document.createElement("button");
    skipEx.className = "choice-btn";
    skipEx.innerHTML = `<span class="keycap">2</span> Talk about contracts instead.`;
    skipEx.addEventListener("click", () => {
      const savedGx = state.goldExchange;
      state.goldExchange = null;
      closeDialogue();
      openNpcDialogue(npc);
      state.goldExchange = savedGx;
    });
    dlgChoices.appendChild(exBtn);
    dlgChoices.appendChild(skipEx);
    dialogueOverlay.classList.remove("hidden");
    return;
  }

  // Early Forced-First Mission Offer: First named Oakhaven NPC you speak with introduces "Shrines of the Five Hearths"!
  const shrineM = getMissionById("shrines_five_hearths");
  const shouldOfferShrines =
    shrineM &&
    state.tutorialStep >= 4 &&
    npc.villageKey === "oakhaven" &&
    npc.id !== "hal" &&
    !state.flags.shrinesOffered &&
    !state.activeMissions.includes(shrineM.id) &&
    !state.completedMissions.includes(shrineM.id);

  if (shouldOfferShrines) {
    state.flags.shrinesOffered = true;
    dlgText.textContent = `"${shrineM.pitch}"`;
    const accS = document.createElement("button");
    accS.className = "choice-btn";
    accS.innerHTML = `<span class="keycap">1</span> <span class="lever-tag lever-LEVERAGE">[EXPLORATION QUEST]</span> Accept "${shrineM.title}" — ${shrineM.reward} Coin`;
    accS.addEventListener("click", () => {
      closeDialogue();
      acceptMission(shrineM);
    });
    const laterS = document.createElement("button");
    laterS.className = "choice-btn";
    laterS.innerHTML = `<span class="keycap">2</span> Show me your local contract instead.`;
    laterS.addEventListener("click", () => {
      closeDialogue();
      openNpcDialogue(npc);
    });
    dlgChoices.appendChild(accS);
    dlgChoices.appendChild(laterS);
    dialogueOverlay.classList.remove("hidden");
    return;
  }

  const available = getAvailableMissionsForNpc(npc);
  const readyM = available.find((m) => state.readyMissions.includes(m.id));
  const activeM = available.find((m) => state.activeMissions.includes(m.id));
  const offerM = available.find((m) => !state.activeMissions.includes(m.id));

  if (readyM) {
    dlgText.textContent = readyM.completeLine;
    const btn = document.createElement("button");
    btn.className = "choice-btn";
    btn.innerHTML = `<span class="keycap">1</span> <span class="lever-tag lever-LEVERAGE">[COLLECT ${readyM.reward} COIN]</span> Pleased to help.`;
    btn.addEventListener("click", () => {
      closeDialogue();
      completeMissionTurnIn(readyM);
    });
    dlgChoices.appendChild(btn);
  } else if (activeM) {
    dlgText.textContent = `"Still working on '${activeM.title}'? ${activeM.desc} Check your compass—${activeM.reward} Coin waiting when it's done."`;
    const trackBtn = document.createElement("button");
    trackBtn.className = "choice-btn";
    trackBtn.innerHTML = `<span class="keycap">1</span> Track "${activeM.title}" on Compass`;
    trackBtn.addEventListener("click", () => {
      state.trackedMission = activeM.id;
      ensureMissionSpawned(activeM);
      toast(`Tracking: ${activeM.title}`);
      closeDialogue();
    });
    dlgChoices.appendChild(trackBtn);
  } else if (offerM) {
    const missingGear = getMissingMissionUpgrades(offerM);
    if (missingGear.length > 0) {
      const names = missingGear.map((id) => getUpgradeById(id)?.name || id).join(" + ");
      dlgText.textContent = `"I've got a tough contract—'${offerM.title}'—but your current bow isn't fast or sharp enough for it yet! Upgrade at an Archery Shop to ${names}, then come back and it's yours for ${offerM.reward} Coin."`;
      const ok = document.createElement("button");
      ok.className = "choice-btn";
      ok.innerHTML = `<span class="keycap">1</span> Got it—I'll upgrade my bow first.`;
      ok.addEventListener("click", closeDialogue);
      dlgChoices.appendChild(ok);
      dialogueOverlay.classList.remove("hidden");
      return;
    }
    const waryHere = isVillageWary(state, npc.villageKey);
    const FORGIVING_NPCS = new Set(["maren", "finn", "kael", "nadia", "vespera", "yara"]);
    if (waryHere && npc.alignment === "good" && !FORGIVING_NPCS.has(npc.id)) {
      dlgText.textContent = `"I don't trust you after you attacked our town, Sparrow. Talk to our village elders if you want a chance to redeem yourself—and don't try anything funny."`;
      const ok = document.createElement("button");
      ok.className = "choice-btn";
      ok.innerHTML = `<span class="keycap">1</span> I'll prove myself first.`;
      ok.addEventListener("click", closeDialogue);
      dlgChoices.appendChild(ok);
      dialogueOverlay.classList.remove("hidden");
      return;
    }
    const waryPrefix = waryHere && npc.alignment === "good"
      ? `Half of ${npc.village} wants you run out for attacking us, Sparrow—but I'm willing to give you ONE chance to redeem yourself. `
      : "";
    const recNote = !waryHere && (state.recommendedVillages || []).length > 0 && npc.alignment === "good"
      ? ` (Word of your Recommendation reached us—glad to hire you!)`
      : "";
    dlgText.textContent = `"${waryPrefix}${offerM.pitch}"${recNote}`;
    const tagCls = offerM.alignment === "evil" ? "lever-HOSTILE" : offerM.alignment === "good" ? "lever-EMPATHETIC" : "lever-PRAGMATIC";
    const tagLbl = offerM.alignment === "evil" ? "[EVIL CONTRACT]" : offerM.alignment === "good" ? "[GOOD CONTRACT]" : "[CONTRACT]";
    const accBtn = document.createElement("button");
    accBtn.className = "choice-btn";
    accBtn.innerHTML = `<span class="keycap">1</span> <span class="lever-tag ${tagCls}">${tagLbl}</span> Accept "${offerM.title}" — ${offerM.reward} Coin`;
    accBtn.addEventListener("click", () => {
      closeDialogue();
      confirmMissionAccept(offerM.title, () => acceptMission(offerM));
    });
    const decBtn = document.createElement("button");
    decBtn.className = "choice-btn";
    decBtn.innerHTML = `<span class="keycap">2</span> Not right now.`;
    decBtn.addEventListener("click", closeDialogue);
    dlgChoices.appendChild(accBtn);
    dlgChoices.appendChild(decBtn);
  } else {
    const nextV = suggestNextVillageName(npc.villageKey);
    const quietLines = [
      `"Things are quiet around ${npc.village} now, Sparrow—heard ${nextV} needs a sharp bow!"`,
      `"No more contracts left from me, archer. Folks over in ${nextV} still have plenty of coin to spend."`,
      `"You've already handled my trouble! Try trekking out to ${nextV} for fresh work."`,
    ];
    dlgText.textContent = quietLines[npc.name.length % quietLines.length];
    const ok = document.createElement("button");
    ok.className = "choice-btn";
    ok.innerHTML = `<span class="keycap">1</span> Safe travels.`;
    ok.addEventListener("click", closeDialogue);
    dlgChoices.appendChild(ok);
  }

  dialogueOverlay.classList.remove("hidden");
}

// ---------------------------------------------------------------------------
// Player Healing, Damage, Death Respawn, Cloak & Bow Firing
// ---------------------------------------------------------------------------
function useHealItem() {
  if (state.player.hp >= state.player.maxHp) {
    toast("Already at full health!");
    return;
  }
  if (state.player.meat > 0) {
    state.player.meat -= 1;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 35);
    SoundFX.chime(580, 0.22);
    toast(`Ate Hunted Meat (+35 HP → ${state.player.hp}/${state.player.maxHp})`);
    autoSave();
  } else if (state.player.tonics > 0) {
    state.player.tonics -= 1;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 65);
    SoundFX.chime(680, 0.25);
    toast(`Drank Healing Tonic (+65 HP → ${state.player.hp}/${state.player.maxHp})`);
    autoSave();
  } else {
    toast("No Meat or Tonics! Hunt animals, buy Tonics at an Archery Shop, or rest at a Campfire.");
  }
}
healBtn.addEventListener("click", useHealItem);

function activateShadowCloak() {
  if (!state.hasCloak) return;
  if (combat.cloak.activeTimer > 0) return;
  if (combat.cloak.cooldownTimer > 0) {
    toast(`Shadow Cloak recharging (${Math.ceil(combat.cloak.cooldownTimer)}s)`);
    return;
  }
  combat.cloak.activeTimer = 10.0; // Full 10 seconds unseen — stays active even while firing!
  combat.cloak.cooldownTimer = 20.0;
  SoundFX.cloak();
  toast("👁 SHADOW CLOAK ACTIVE (10s) — Completely unseen, even while firing!");
}

function activatePowerSurge() {
  const bowStats = computeBowStats(state, UPGRADES);
  if (!bowStats.hasPowerSurge) return;
  if (isUiBlocking() || isOnRailsTutorial() || conduitSession) return;
  if (combat.surge.cooldownTimer > 0) {
    toast(`⚡ Power Surge recharging (${Math.ceil(combat.surge.cooldownTimer)}s)`);
    return;
  }
  combat.surge.cooldownTimer = 30.0; // 30-second recharge for repeat use!
  SoundFX.powerSurge();
  player.camShake = Math.max(player.camShake, 0.24);

  if (demonSession) {
    const cleared = powerSurgeDemonSession(demonSession);
    toast(cleared > 0
      ? `⚡ POWER SURGE! Shattered ${cleared} incoming Spirit Orb${cleared > 1 ? "s" : ""}! (30s recharge)`
      : "⚡ POWER SURGE unleashed across the Abyss! (30s recharge)");
    return;
  }

  const SURGE_RADIUS = 7.5; // 15m diameter shockwave zone around Sparrow!
  combat.surgeRings.push({
    x: player.x,
    y: Math.max(getSurfaceHeight(player.x, player.z) + 0.6, player.y - 1.35),
    z: player.z,
    radius: 1.0,
    maxRadius: 9.0,
    life: 0.62,
    maxLife: 0.62,
  });

  // Launch EVERY animal, enemy, and NPC inside the 15m diameter HIGH into the air (randomized 50m–75m throw, 0 DAMAGE & 0 RETALIATION)!
  let pushedCount = 0;
  let popupsShown = 0;
  const SURGE_GRAV = 22.0;
  const pushActor = (actor, mult = 1.0) => {
    if (!actor) return;
    const dx = actor.wx - player.x, dz = actor.wz - player.z;
    const d = Math.hypot(dx, dz);
    if (d > SURGE_RADIUS) return;
    const nx = d > 0.05 ? dx / d : -Math.sin(player.yaw);
    const nz = d > 0.05 ? dz / d : -Math.cos(player.yaw);
    // Randomized 50m–75m airborne throw with a towering parabolic arc (peaks 14m–25m high in the sky!)
    const targetDist = (50 + Math.random() * 25) * mult;
    const launchVy = (25.0 + Math.random() * 8.0) * Math.min(1.0, mult + 0.05);
    const flightTime = (2 * launchVy) / SURGE_GRAV;
    const horizSpeed = Math.max(15.0, (targetDist - 2.0) / flightTime);
    actor.wx = Math.max(-HALF + 14, Math.min(HALF - 14, actor.wx));
    actor.wz = Math.max(-HALF + 14, Math.min(HALF - 14, actor.wz));
    actor.wy = getSurfaceHeight(actor.wx, actor.wz) + 0.55;
    actor.kbVx = nx * horizSpeed;
    actor.kbVz = nz * horizSpeed;
    actor.kbVy = launchVy;
    actor.kbAirborne = true;
    actor.kbSpin = 0;
    actor.kbSpinDir = Math.random() < 0.5 ? 1 : -1;
    actor.wait = 0;
    pushedCount += 1;
    if (popupsShown < 6) {
      popupsShown += 1;
      spawnWorldPopup(actor.wx, actor.wy + (actor.height || 2.2) + 0.5, actor.wz, "⚡ LAUNCHED!", true);
    }
  };

  for (const e of combat.entities) {
    if (e.state === "dead" || e.missionId === "tut_boar") continue;
    pushActor(e, e.isBoss ? 0.90 : 1.0);
  }
  for (const npc of NPC_WORLD) {
    if (state.deadNpcs.includes(npc.id) || npc.knockedOutTimer > 0 || npc.isThroneKing) continue;
    if (npc.id === "hal" && state.tutorialStep < 4) continue;
    pushActor(npc, 1.0);
  }
  for (const bg of BACKGROUND_NPCS) {
    if (bg.dead) continue;
    pushActor(bg, 1.0);
  }
  // Deflect any incoming enemy arrows nearby!
  combat.enemyArrows = combat.enemyArrows.filter((ea) => Math.hypot(ea.x - player.x, ea.z - player.z) > 12.0);

  toast(pushedCount > 0
    ? `⚡ POWER SURGE! Launched ${pushedCount} target${pushedCount > 1 ? "s" : ""} sky-high (50–75m • 0 dmg • 30s recharge)`
    : "⚡ POWER SURGE! 15m shockwave unleashed (0 damage • 30s recharge)");
}
if (surgePill) surgePill.addEventListener("click", activatePowerSurge);

function triggerArrowExplosion(ex, ey, ez, directTarget = null) {
  SoundFX.explosion();
  const BLAST_RADIUS = 11.5;
  combat.explosions.push({
    x: ex, y: ey, z: ez,
    life: 0.68, maxLife: 0.68,
    maxRadius: 6.4,
    seed: Math.random() * 100,
  });
  const distPlayer = Math.hypot(ex - player.x, ez - player.z);
  if (distPlayer < 32) {
    player.camShake = Math.max(player.camShake, 0.36 * (1 - distPlayer / 36));
  }

  // Shatter any hanging tree targets caught in the blast!
  for (const t of combat.treeTargets) {
    if (t.hit) continue;
    if (Math.hypot(t.wx - ex, t.wy - ey, t.wz - ez) <= 5.2) {
      t.hit = true;
      state.stats.shotsHit += 1;
      spawnWorldPopup(t.wx, t.wy + 0.8, t.wz, "💥 BLAST!", true);
      const left = combat.treeTargets.filter((x) => x.missionId === t.missionId && !x.hit).length;
      if (left === 0) {
        if (state.dynamicMission?.id === t.missionId) startFieldPayoffRunner(state.dynamicMission, true);
        else markMissionObjectiveReady(t.missionId);
      }
    }
  }

  // Major AoE blast damage to hostile combat entities & wild animals (NEVER hurts friendly villagers, protectees, escorts, or sabotage guards!)
  for (const e of combat.entities) {
    if (e.state === "dead" || e.isSabotageGuard) continue;
    const d = Math.hypot(e.wx - ex, (e.wy + (e.height || 1.8) * 0.5) - ey, e.wz - ez);
    if (d <= BLAST_RADIUS) {
      const falloff = 1.0 - (d / BLAST_RADIUS) * 0.42;
      const blastDmg = Math.round((e === directTarget ? 95 : 105) * falloff);
      applyDamageToEntity(e, blastDmg, e === directTarget, false);
      // Add fiery blast knockback!
      const dx = e.wx - ex, dz = e.wz - ez;
      const hd = Math.hypot(dx, dz) || 1;
      const kb = (e.isBoss ? 7.5 : 14.5) * falloff;
      e.kbVx = (e.kbVx || 0) + (dx / hd) * kb;
      e.kbVz = (e.kbVz || 0) + (dz / hd) * kb;
    }
  }
}

let animalSwipeFlip = false;
let animalOverlayTimer = null;
function triggerAnimalHitOverlay(kind = "wolf") {
  if (!animalHitOverlay) return;
  animalSwipeFlip = !animalSwipeFlip;
  let svg = "";
  if (kind === "gator") {
    // Terrifying upper & lower snapping fang-jaw silhouette closing from top and bottom of screen!
    svg = `<svg viewBox="0 0 1000 600" preserveAspectRatio="none">
      <defs>
        <filter id="bloodGlow"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <g class="jaw-top" filter="url(#bloodGlow)">
        <path d="M0,0 L1000,0 L1000,115 L920,210 L850,120 L770,245 L685,125 L595,260 L500,130 L405,260 L315,125 L230,245 L150,120 L80,210 L0,115 Z"
              fill="rgba(165,14,22,0.82)" stroke="#ffd6c8" stroke-width="5"/>
      </g>
      <g class="jaw-bot" filter="url(#bloodGlow)">
        <path d="M0,600 L1000,600 L1000,485 L920,390 L850,480 L770,355 L685,475 L595,340 L500,470 L405,340 L315,475 L230,355 L150,480 L80,390 L0,485 Z"
              fill="rgba(165,14,22,0.82)" stroke="#ffd6c8" stroke-width="5"/>
      </g>
    </svg>`;
  } else if (kind === "boar") {
    // Twin curved upward ivory-and-crimson tusk gore slashes!
    svg = `<svg viewBox="0 0 1000 600" preserveAspectRatio="none">
      <defs>
        <filter id="bloodGlow"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <g filter="url(#bloodGlow)">
        <path class="claw-slash-path" d="M240,560 Q285,320 430,85" stroke="#c8101c" stroke-width="34"/>
        <path class="claw-slash-path" d="M240,560 Q285,320 430,85" stroke="#fff2d6" stroke-width="11"/>
        <path class="claw-slash-path delay-1" d="M760,560 Q715,320 570,85" stroke="#c8101c" stroke-width="34"/>
        <path class="claw-slash-path delay-1" d="M760,560 Q715,320 570,85" stroke="#fff2d6" stroke-width="11"/>
      </g>
    </svg>`;
  } else {
    // Fierce 3-claw diagonal wolf slash + bite fang accents ripping across the screen!
    const flipTf = animalSwipeFlip ? ` transform="translate(1000,0) scale(-1,1)"` : "";
    svg = `<svg viewBox="0 0 1000 600" preserveAspectRatio="none">
      <defs>
        <filter id="bloodGlow"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <g${flipTf} filter="url(#bloodGlow)">
        <path class="claw-slash-path" d="M135,70 Q440,210 820,455" stroke="#b80d18" stroke-width="32"/>
        <path class="claw-slash-path" d="M135,70 Q440,210 820,455" stroke="#ffdede" stroke-width="9"/>
        <path class="claw-slash-path delay-1" d="M90,170 Q420,310 785,540" stroke="#d41422" stroke-width="36"/>
        <path class="claw-slash-path delay-1" d="M90,170 Q420,310 785,540" stroke="#fff2f2" stroke-width="11"/>
        <path class="claw-slash-path delay-2" d="M225,40 Q525,180 895,395" stroke="#a60c16" stroke-width="26"/>
        <path class="claw-slash-path delay-2" d="M225,40 Q525,180 895,395" stroke="#ffd4d4" stroke-width="7"/>
      </g>
    </svg>`;
  }
  animalHitOverlay.classList.remove("active");
  animalHitOverlay.innerHTML = svg;
  void animalHitOverlay.offsetWidth; // restart CSS animation cleanly
  animalHitOverlay.classList.add("active");
  if (animalOverlayTimer) clearTimeout(animalOverlayTimer);
  animalOverlayTimer = setTimeout(() => {
    animalHitOverlay.classList.remove("active");
  }, 660);
}

function damagePlayer(amount, sourceName = "Attacker", opts = null) {
  if (player.respawnInvuln > 0 || isUiBlocking() || conduitSession) return;
  const { shieldAbsorbed, hpLost } = applyPlayerDamageWithShield(state, amount);
  combat.damageFlash = hpLost > 0 ? 1.0 : 0.45;
  if (opts?.isAnimal) {
    // Physical knockback hurling Sparrow back + visceral camera impact shake & claw/bite screen slash!
    const dx = player.x - (opts.attackerX ?? player.x);
    const dz = player.z - (opts.attackerZ ?? player.z);
    const dist = Math.hypot(dx, dz);
    const kx = dist > 0.05 ? dx / dist : Math.sin(player.yaw);
    const kz = dist > 0.05 ? dz / dist : Math.cos(player.yaw);
    const kbForce = opts.kind === "boar" ? 24.0 : opts.kind === "gator" ? 19.5 : 21.5;
    player.kbVx = kx * kbForce;
    player.kbVz = kz * kbForce;
    player.vy = Math.max(player.vy, 5.4);
    player.onGround = false;
    player.camShake = 0.46;
    player.camRecoilPitch = 0.095;
    triggerAnimalHitOverlay(opts.kind || "wolf");
  }
  if (shieldAbsorbed > 0 && hpLost === 0) {
    SoundFX.chime(720, 0.12);
    if (shieldRow) {
      shieldRow.classList.add("shrine-flash");
      setTimeout(() => shieldRow.classList.remove("shrine-flash"), 320);
    }
  } else if (!opts?.isAnimal) {
    SoundFX.hurt();
  }
  if (state.player.hp <= 0) {
    handlePlayerDeath(sourceName);
  }
}

let isPlayerDying = false;
function handlePlayerDeath(sourceName) {
  if (isPlayerDying) return;
  isPlayerDying = true;
  player.respawnInvuln = 4.0; // Block any simultaneous militia hits during the 420ms fade!
  state.stats.deaths += 1;
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  combat.enemyArrows = [];
  SoundFX.stopWolfAttack();

  // 2-Strike Village Defense Escalation:
  // Strike 1 -> Respawn at that village, now WARY / SKEPTICAL (calmed down, redeemable!)
  // Strike 2 -> EXILED from that village and respawned in a DIFFERENT village!
  const assaultedVKey = activeVillageAssault;
  activeVillageAssault = null;
  let strikeOutcome = null; // null | "wary" | "exiled"
  let assaultedVObj = assaultedVKey ? VILLAGES.find((v) => v.id === assaultedVKey) : null;

  if (assaultedVKey && assaultedVObj) {
    if (!state.villageOffenses) state.villageOffenses = {};
    const prev = state.villageOffenses[assaultedVKey] || 0;
    if (prev === 0) {
      state.villageOffenses[assaultedVKey] = 1;
      strikeOutcome = "wary";
    } else {
      state.villageOffenses[assaultedVKey] = 2;
      strikeOutcome = "exiled";
    }
  }

  let bestV = null;
  if (strikeOutcome === "wary" && assaultedVObj) {
    // 1st offense: Respawn right at the closest village (now wary & skeptical, NOT attacking!)
    bestV = assaultedVObj;
  } else {
    // Normal death OR 2nd offense Exile (MUST respawn at nearest FRIENDLY non-exiled, non-hostile village!)
    let candidates = isTownsHostile(state)
      ? VILLAGES.filter((v) => v.safeForEvil)
      : VILLAGES.filter((v) => !v.safeForEvil && !isVillageExiled(state, v.id) && !isVillageHot(state, v.id) && v.id !== assaultedVKey);
    if (!candidates.length) {
      candidates = VILLAGES.filter((v) => !v.safeForEvil && !isVillageExiled(state, v.id) && v.id !== assaultedVKey);
    }
    if (!candidates.length) candidates = VILLAGES.filter((v) => v.safeForEvil);
    let bestD = Infinity;
    for (const v of candidates) {
      const d = Math.hypot(player.x - v.wx, player.z - v.wz);
      if (d < bestD) { bestD = d; bestV = v; }
    }
  }

  fadeOverlay.classList.add("active");
  setTimeout(() => {
    // Calm temporary alarms & revive any village defenders from the brawl so town isn't wiped out!
    hostileVillages.clear();
    if (assaultedVKey) {
      state.deadNpcs = state.deadNpcs.filter((id) => {
        const ref = NPC_WORLD.find((n) => n.id === id);
        return !(ref && ref.villageKey === assaultedVKey && ref.alignment !== "evil");
      });
    }
    for (const n of NPC_WORLD) { n.provoked = false; n.hp = n.maxHp; n.crimeCounted = false; }
    for (const bg of BACKGROUND_NPCS) {
      if (assaultedVKey && bg.villageKey === assaultedVKey) bg.dead = false;
      bg.provoked = false; bg.hp = bg.maxHp; bg.crimeCounted = false;
    }
    // Clear any active roving vigilantes on respawn so player recovers cleanly
    combat.entities = combat.entities.filter((e) => !e.isVigilante);
    vigilanteCooldown = 36;
    player.x = bestV.wx + 5;
    player.z = bestV.wz + 5;
    player.y = getHeight(player.x, player.z) + 2.4;
    player.vy = 0;
    player.onGround = true;
    player.fallingOffEdge = false;
    player.respawnInvuln = 3.0;
    isPlayerDying = false;
    state.player.hp = state.player.maxHp;
    autoSave();
    fadeOverlay.classList.remove("active");

    if (strikeOutcome === "exiled" && assaultedVObj) {
      openBetaModal(
        `☠ EXILED FROM ${assaultedVObj.name.toUpperCase()}!`,
        `<p style="color:#ff8f86;font-size:16px;"><strong>You attacked ${assaultedVObj.name} a second time!</strong> The village defenders cut you down and cast you out permanently.</p>
         <p>You were dumped far away outside <strong>${bestV.name}</strong>. ${assaultedVObj.name} will attack you on sight if you ever return.</p>
         <p class="beta-note">All your missions, coin, and bow upgrades remain intact—but your name is tarnished across the Ring.</p>`,
        [{ label: `Rise in ${bestV.name}`, className: "choice-btn", onClick: () => closeBetaModal(true) }]
      );
    } else if (strikeOutcome === "wary" && assaultedVObj) {
      openBetaModal(
        `⚠ SUBDUED BY ${assaultedVObj.name.toUpperCase()} — VILLAGE IS NOW WARY`,
        `<p><strong>${assaultedVObj.name}'s militia overwhelmed you</strong> (${sourceName}) and dragged you back to the edge of town.</p>
         <p>The townsfolk have stood down and will not attack on sight, but they are deeply <strong>skeptical and wary</strong> of you. A few forgiving village elders will still give you <strong>one chance to redeem yourself</strong> through an honest contract.</p>
         <p class="beta-note" style="color:#ffb699;"><strong>Warning:</strong> Attack ${assaultedVObj.name} a 2nd time and the militia will kill you and <strong>EXILE</strong> you to a different village!</p>`,
        [{ label: "Stand Up Carefully", className: "choice-btn", onClick: () => closeBetaModal(true) }]
      );
    } else {
      const fellOff = sourceName === "abyss_fall";
      openBetaModal(
        fellOff ? "YOU FELL OFF THE EDGE OF THE WORLD" : "YOU FELL IN BATTLE",
        `<p>${fellOff
          ? `You plunged off the edge of the Shattered Ring into the abyss! You recovered safely at <strong>${bestV.name}</strong> with full health.`
          : `Struck down by <strong>${sourceName}</strong>. You recovered at <strong>${bestV.name}</strong> with full health.`
        }</p>
         <p class="beta-note">All of your active missions, coin, and bow upgrades remain intact. Rest at campfires, touch a Sanctuary Shrine for +50 Shield, or press [H] to heal!</p>`,
        [{ label: fellOff ? `Rise in ${bestV.name}` : "Get Back in the Fight", className: "choice-btn", onClick: () => closeBetaModal(true) }]
      );
    }
  }, 420);
}

function spawnWorldPopup(wx, wy, wz, text, crit = false) {
  const el = document.createElement("div");
  el.className = "dmg-popup" + (crit ? " crit" : "");
  el.textContent = text;
  worldPopupLayer.appendChild(el);
  combat.popups.push({ wx, wy, wz, vy: 1.6, life: 0.85, el });
}

function syncWolfAttackAudio() {
  if (wolfAttackAudio.paused) return;
  const anyAttackingWolf = combat.entities.some(
    (e) => e.state !== "dead" && e.isAnimal && e.kind === "wolf" && e.state === "chase"
  );
  if (!anyAttackingWolf) SoundFX.stopWolfAttack();
}

function firePlayerArrow() {
  const bowStats = computeBowStats(state, UPGRADES);
  const rawCharge = Math.max(0.0, Math.min(1.0, combat.bow.charge));
  // Arrow velocity & attack power scale directly with draw amount:
  // Quick mash drops close to your feet with low power; half draw = half speed & half power; full draw = 100%!
  const drawPower = Math.max(0.11, rawCharge);
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  combat.bow.recoil = 0.35 + 0.65 * drawPower;

  const camX = player.x;
  const camY = player.y + (settings.headBob && player.onGround ? Math.sin(player.bob) * 0.11 : 0);
  const camZ = player.z;
  const fx = -Math.sin(player.yaw) * Math.cos(player.pitch);
  const fy = Math.sin(player.pitch);
  const fz = -Math.cos(player.yaw) * Math.cos(player.pitch);
  // Camera-right vector for tightly paired Double Arrows
  const rx = Math.cos(player.yaw);
  const rz = -Math.sin(player.yaw);

  const speed = bowStats.speed * drawPower;
  const dmg = Math.max(3, Math.round(bowStats.damage * drawPower));

  const isTutActive = state.tutorialStep === 2 || state.tutorialStep === 3;
  const useDouble = Boolean(bowStats.doubleArrows && !isTutActive);
  const isExplosive = Boolean(bowStats.explosiveArrows && !isTutActive);
  // Pinpoint aim (0 random spread/sway — player only leads & adjusts trajectory gravity arc based on speed!)
  const shotPairs = useDouble
    ? [{ lat: -0.14, yawOff: -0.0042 }, { lat: 0.14, yawOff: 0.0042 }]
    : [{ lat: 0, yawOff: 0 }];

  const getDir = (yawOff) => {
    const sy = Math.sin(player.yaw + yawOff), cy = Math.cos(player.yaw + yawOff);
    const sp = Math.sin(player.pitch), cp = Math.cos(player.pitch);
    return [-sy * cp, sp, -cy * cp];
  };

  if (demonSession) {
    if (demonSession.disintegrating || demonSession.finished) return;
    for (const sp of shotPairs) {
      const [dx, dy, dz] = getDir(sp.yawOff);
      demonSession.arrows.push({
        x: camX + fx * 1.45 + rx * sp.lat,
        y: camY + fy * 1.45 - 0.14,
        z: camZ + fz * 1.45 + rz * sp.lat,
        vx: dx * speed,
        vy: dy * speed,
        vz: dz * speed,
        gravity: bowStats.gravity,
        damage: dmg,
        explosive: isExplosive,
        age: 0,
      });
    }
    state.stats.shotsFired += 1;
    SoundFX.bowShoot(drawPower, bowStats.bowTier === 4);
    return;
  }

  if (conduitSession) {
    for (const sp of shotPairs) {
      const [dx, dy, dz] = getDir(sp.yawOff);
      conduitSession.arrows.push({
        x: camX + fx * 0.9 + rx * sp.lat,
        y: camY + fy * 0.9 - 0.08,
        z: camZ + fz * 0.9 + rz * sp.lat,
        vx: dx * speed,
        vy: dy * speed,
        vz: dz * speed,
        gravity: bowStats.gravity,
        explosive: isExplosive,
        age: 0,
      });
    }
    state.stats.shotsFired += 1;
    SoundFX.bowShoot(drawPower, bowStats.bowTier === 4);
    return;
  }

  const activeDuel = combat.duels.find((d) => d.turn === "player" && Math.hypot(player.x - d.lineX, player.z - d.lineZ) < 18);
  if (activeDuel) {
    activeDuel.turn = "player_flight";
  }

  for (const sp of shotPairs) {
    const [dx, dy, dz] = getDir(sp.yawOff);
    combat.arrows.push({
      x: camX + fx * 0.9 + rx * sp.lat,
      y: camY + fy * 0.9 - 0.08,
      z: camZ + fz * 0.9 + rz * sp.lat,
      vx: (isTutActive ? fx : dx) * speed,
      vy: (isTutActive ? fy : dy) * speed,
      vz: (isTutActive ? fz : dz) * speed,
      gravity: isTutActive ? Math.min(bowStats.gravity, 9.5) : bowStats.gravity,
      damage: isTutActive ? 99 : dmg, // One-shot kill on the initial tutorial boar!
      critMult: bowStats.critMult,
      legendary: bowStats.bowTier === 4,
      explosive: isExplosive,
      life: 6.0,
      isTutShot: isTutActive,
      duelMissionId: activeDuel ? activeDuel.missionId : null,
    });
  }

  state.stats.shotsFired += 1;
  SoundFX.bowShoot(drawPower, bowStats.bowTier === 4);
}

function performMeleeSwing() {
  if (combat.bow.meleeTimer > 0) return;
  const bowStats = computeBowStats(state, UPGRADES);
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  combat.bow.meleeTimer = 0.34;
  combat.bow.meleeHitDone = false;
  SoundFX.melee();

  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  let hitAny = false;

  const checkHitTarget = (ent, isNpc = false) => {
    const dx = ent.wx - player.x, dz = ent.wz - player.z;
    const d = Math.hypot(dx, dz);
    if (d > 4.4) return;
    const dot = d < 0.2 ? 1 : (dx * fx + dz * fz) / d;
    if (dot < 0.25) return;
    if (isFriendlyNpcImmuneToPlayer(ent, isNpc)) {
      spawnWorldPopup(ent.wx, ent.wy + 2.4, ent.wz, "ALLY SAFE", false);
      return;
    }
    hitAny = true;
    applyDamageToEntity(ent, bowStats.meleeDamage, false, isNpc);
    // Knockback away from Sparrow
    if (d > 0.1) {
      ent.wx += (dx / d) * 2.4;
      ent.wz += (dz / d) * 2.4;
      ent.wy = getHeight(ent.wx, ent.wz);
    }
  };

  for (const e of combat.entities) {
    if (e.state !== "dead") checkHitTarget(e, false);
  }
  if (!isIntroIsolated()) {
    for (const npc of NPC_WORLD) {
      if (state.deadNpcs.includes(npc.id) || npc.knockedOutTimer > 0) continue;
      if (npc.id === "hal" && state.tutorialStep < 4) continue;
      checkHitTarget(npc, "named");
    }
    for (const bg of BACKGROUND_NPCS) {
      if (!bg.dead) checkHitTarget(bg, "villager");
    }
  }
  if (hitAny) {
    combat.hitMarker = { timer: 0.22, crit: false, label: "BASH!" };
    SoundFX.hit(false);
  }
}

function triggerNpcFactionAggro(target, isNamed) {
  const wasTownHostile = isTownsHostile(state);

  if (target.alignment === "evil") {
    // Attacking an Evil coven NPC rallies nearby Evil allies ONLY — Good villagers are concerned but NEVER attack you!
    target.provoked = true;
    let rallied = 0;
    for (const other of NPC_WORLD) {
      if (other.alignment !== "evil" || state.deadNpcs.includes(other.id)) continue;
      if (Math.hypot(other.wx - target.wx, other.wz - target.wz) <= 130) {
        if (!other.provoked) rallied += 1;
        other.provoked = true;
      }
    }
    for (const e of combat.entities) {
      if (e.state !== "dead" && !e.isAnimal && Math.hypot(e.wx - target.wx, e.wz - target.wz) <= 95) {
        e.state = "chase";
      }
    }
    if (getContainingVillageKey(target.wx, target.wz)) {
      toast("Nearby villagers look on nervously at the Syndicate clash, but do not attack you.");
    } else if (rallied > 0) {
      toast(`⚔ ${target.name} and nearby Coven outlaws are attacking you!`);
    }
    return;
  }

  // Check if target is OUTSIDE all villages (wandering/rural NPC — ONLY that single NPC attacks!)
  const inVillageKey = getContainingVillageKey(target.wx, target.wz);
  if (!inVillageKey || target.isRural) {
    target.provoked = true;
    if (!target.crimeCounted) {
      target.crimeCounted = true;
      state.alignment = Math.max(-100, state.alignment - 4);
      toast(`⚔ ${target.name} turns to fight you! (Outside village bounds — nearby towns are unaware)`);
      autoSave();
    }
    return;
  }

  // Attacking a Good or Neutral NPC INSIDE a village!
  if (!target.crimeCounted) {
    target.crimeCounted = true;
    const drop = target.alignment === "good" ? 10 : 6;
    state.alignment = Math.max(-100, state.alignment - drop);
    toast(`⚠ Attacked ${target.name} in ${target.village}! Reputation dropped (-${drop} Evil)`);
    if (!wasTownHostile && isTownsHostile(state)) {
      toast("☠ NOTORIOUS VILLAIN! All villages will now attack you on sight!");
    }
    autoSave();
  }

  // Entire village militia rises up & converges fast!
  const vKey = inVillageKey;
  const alreadyAlarmed = hostileVillages.has(vKey);
  activeVillageAssault = vKey;
  hostileVillages.set(vKey, 95);
  target.provoked = true;

  for (const n of NPC_WORLD) {
    if (state.deadNpcs.includes(n.id) || n.knockedOutTimer > 0) continue;
    if (n.alignment !== "evil" && n.villageKey === vKey) {
      if (!n.isShop || n.id === target.id) n.provoked = true;
    }
  }
  for (const bg of BACKGROUND_NPCS) {
    if (!bg.dead && bg.villageKey === vKey) bg.provoked = true;
  }
  if (!alreadyAlarmed) {
    const strikes = state.villageOffenses?.[vKey] || 0;
    toast(
      strikes >= 1
        ? `☠ SECOND OFFENSE! ${target.village}'s defenders converge to EXILE you!`
        : `⚔ ALARM! ${target.village}'s armed defenders are converging on you!`
    );
  }
  void isNamed;
}

function applyDamageToEntity(ent, dmg, isCrit, mode = false, byAlly = false) {
  // Villagers are completely immune to accidental player attacks while defending against an animal in town (+1s grace)!
  if (!byAlly && isFriendlyNpcImmuneToPlayer(ent, mode)) {
    spawnWorldPopup(ent.wx, ent.wy + (ent.height || 2.2) + 0.4, ent.wz, "ALLY SAFE", false);
    return;
  }
  ent.hp -= dmg;
  ent.hitFlash = 0.18;
  spawnWorldPopup(ent.wx, ent.wy + (ent.height || 2.2) + 0.4, ent.wz, isCrit ? `CRIT ${dmg}!` : `${dmg}`, isCrit);

  // Hit a Named NPC!
  if (mode === "named") {
    triggerNpcFactionAggro(ent, true);
    if (ent.hp <= 0) {
      if (ent.isShop) {
        ent.knockedOutTimer = 45;
        ent.hp = ent.maxHp;
        ent.provoked = false;
        state.player.coins += 25;
        state.stats.coinsEarned += 25;
        toast(`${ent.name} fled inside their shop! (+25 Coin — returns in 45s)`);
      } else if (!state.deadNpcs.includes(ent.id)) {
        state.deadNpcs.push(ent.id);
        ent.provoked = false;
        const loot = ent.alignment === "evil" ? 35 : 22;
        state.player.coins += loot;
        state.stats.coinsEarned += loot;
        state.stats.kills += 1;
        if (ent.alignment !== "evil") {
          const prevH = isTownsHostile(state);
          const killDrop = ent.alignment === "good" ? 12 : 8;
          state.alignment = Math.max(-100, state.alignment - killDrop);
          toast(`Killed ${ent.name}! (+${loot} Coin, -${killDrop} Evil)`);
          if (!prevH && isTownsHostile(state)) toast("☠ NOTORIOUS VILLAIN! All villages now attack on sight!");
        } else {
          toast(`Defeated ${ent.name}! (+${loot} Coin)`);
        }
      }
      autoSave();
    }
    return;
  }

  // Hit a Background Villager!
  if (mode === "villager" || mode === true) {
    triggerNpcFactionAggro(ent, false);
    if (ent.hp <= 0 && !ent.dead) {
      ent.dead = true;
      ent.provoked = false;
      state.player.coins += 12;
      state.stats.coinsEarned += 12;
      state.stats.kills += 1;
      const prevH = isTownsHostile(state);
      state.alignment = Math.max(-100, state.alignment - 10);
      toast(`Killed ${ent.name}! (+12 Coin, -10 Evil)`);
      if (!prevH && isTownsHostile(state)) toast("☠ NOTORIOUS VILLAIN! All villages now attack on sight!");
      autoSave();
    }
    return;
  }

  // Silent Sabotage: hurting a patrolling Wagon Guard immediately fails the bloodless sabotage contract!
  if (!byAlly && ent.isSabotageGuard && ent.sabotageMissionId) {
    failMission(ent.sabotageMissionId, "You injured a Wagon Guard! Guildmaster Hollis demanded zero bloodshed.");
    return;
  }

  if (ent.fleeWhenHit) {
    spookNonHostileAnimal(ent, player.x, player.z, "hit");
  } else if (ent.state === "idle") {
    ent.state = "chase";
  }
  // When one hostile pack animal is hit, alert its surviving packmates so the whole pack engages cleanly!
  if (ent.missionId && ent.isAnimal && ent.damage > 0) {
    for (const mate of combat.entities) {
      if (mate !== ent && mate.missionId === ent.missionId && mate.state !== "dead" && mate.state !== "chase") {
        if (Math.hypot(mate.wx - ent.wx, mate.wz - ent.wz) <= 42) mate.state = "chase";
      }
    }
  }
  // If player attacks a holding-fire Coven cultist early, immediately lock into the Good wipe-out fight!
  if (ent.covenHoldFire && ent.missionId) {
    const cc = combat.covenChoices.find((c) => c.missionId === ent.missionId);
    if (cc && cc.stage === "approach_coven") {
      cc.stage = "kill_coven";
      cc.choice = "good";
    }
    for (const other of combat.entities) {
      if (other.missionId === ent.missionId) { other.covenHoldFire = false; other.state = "chase"; }
    }
  }

  if (ent.hp <= 0 && ent.state !== "dead") {
    const wasAttackingInVillage = ent.isAnimal && (ent.damage > 0 || ent.state === "chase");
    const vKeyDeath = wasAttackingInVillage ? (getContainingVillageKey(ent.wx, ent.wz) || getContainingVillageKey(player.x, player.z)) : null;
    if (vKeyDeath) villageAnimalGrace.set(vKeyDeath, Math.max(villageAnimalGrace.get(vKeyDeath) || 0, 1.0));
    ent.state = "dead";
    ent.respawnTimer = ent.isWild ? 45 : 999999;
    syncWolfAttackAudio();
    if (!byAlly) {
      state.stats.kills += 1;
      if (ent.meatDrop > 0) {
        state.player.meat += ent.meatDrop;
        toast(`Hunted ${ent.name}! +${ent.meatDrop} Meat (Eat [H] or sell at Shop)`);
      }
      if (ent.coinDrop > 0) {
        state.player.coins += ent.coinDrop;
        state.stats.coinsEarned += ent.coinDrop;
      }
    } else if (vKeyDeath) {
      const vObj = VILLAGES.find((v) => v.id === vKeyDeath);
      toast(`🛡 ${vObj ? vObj.name : "Village"} defenders slew the ${ent.name}!`);
    }
    if (ent.missionId) checkMissionCompletionAfterKill(ent.missionId);
    autoSave();
  }
}

function checkMissionCompletionAfterKill(missionId) {
  if (state.readyMissions.includes(missionId) || state.completedMissions.includes(missionId)) return;
  const allForMission = combat.entities.filter((e) => e.missionId === missionId);
  const remaining = allForMission.filter((e) => e.state !== "dead").length;
  const deadCount = allForMission.filter((e) => e.state === "dead" && e.hp <= 0).length;

  const m = getMissionById(missionId);
  const dm = state.dynamicMission?.id === missionId ? state.dynamicMission : null;
  const expected = m?.type === "hunt" ? (m.count || 1) : (dm?.kind === "hunt" ? (dm.count || 1) : 0);

  if (remaining > 0) {
    if (expected > 1) toast(`✓ Pack target downed! (${deadCount}/${expected} slain • ${remaining} left)`);
    else toast(`✓ Target downed! (${remaining} remaining)`);
    return;
  }

  // Defend the Village Gate 3-Wave Siege progression!
  const siege = combat.villageSieges.find((s) => s.missionId === missionId && !s.done);
  if (siege) {
    if (siege.wave < siege.maxWaves) {
      siege.waveTimer = 2.6;
      toast(`✓ Wave ${siege.wave}/${siege.maxWaves} repelled! Next raider wave incoming...`);
      return;
    }
    siege.done = true;
  }

  // Wait until ALL Crater Grand Finale enemies have poured over the crater rim before completing!
  if (combat.finaleShowdown && combat.finaleShowdown.missionId === missionId) {
    if (!combat.finaleShowdown.triggered || combat.finaleShowdown.spawnedCount < combat.finaleShowdown.totalCount) return;
  }

  // Strict pack-hunt verification: NEVER complete unless ALL expected animals spawned AND died!
  if (expected > 0) {
    if (allForMission.length < expected || deadCount < expected) return;
  }

  if (dm) {
    // Brief 450ms beat so the final animal visibly drops before the runner sprints in!
    setTimeout(() => {
      if (state.dynamicMission?.id === missionId) startFieldPayoffRunner(state.dynamicMission, true);
    }, 450);
    return;
  }
  if (m?.type === "hunt" && m.id !== "tut_boar") {
    setTimeout(() => markMissionObjectiveReady(missionId), 450);
    return;
  }
  markMissionObjectiveReady(missionId);
}

// ---------------------------------------------------------------------------
// Aiming & Nearby Interaction Target
// ---------------------------------------------------------------------------
const AIM_COS = Math.cos((12 * Math.PI) / 180);
function isAimedAt(tx, tz, maxDist) {
  const dx = tx - player.x, dz = tz - player.z;
  const d = Math.hypot(dx, dz);
  if (d > maxDist) return false;
  if (d < 0.2) return true;
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  return (dx * fx + dz * fz) / d >= AIM_COS;
}

function getNearbyTarget() {
  if (conduitSession || demonSession) return null;
  let best = null, bestD = 12.5;
  // Mirehollow Swamp Cursed Monolith (Clicking opens Floating Demon Spirit Boss!)
  const dMon = Math.hypot(MIRE_MONOLITH.wx - player.x, MIRE_MONOLITH.wz - player.z);
  if (dMon <= 15.5) {
    const monCos = Math.cos((26 * Math.PI) / 180);
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const dot = dMon < 0.2 ? 1 : ((MIRE_MONOLITH.wx - player.x) * fx + (MIRE_MONOLITH.wz - player.z) * fz) / dMon;
    if (dot >= monCos) {
      const done = isMalvexDefeated();
      const monCd = Math.ceil(shrineCooldowns.get("mire_monolith") || 0);
      return {
        ...MIRE_MONOLITH,
        name: done
          ? (monCd > 0 ? `Purified Monolith Shrine (Recharging ${monCd}s)` : "Purified Monolith Shrine (Heal + Shield)")
          : "Enter Cursed Monolith Rift (Demon Spirit Boss!)",
      };
    }
  }
  // Center Crater Ethereal Conduit Portal (unless Act IV final boss is actively occupying the crater!)
  const bossActiveInCrater = state.activeMissions.some((id) => id === "fin_good_4" || id === "fin_evil_4");
  if (!bossActiveInCrater) {
    const dPortal = Math.hypot(CONDUIT_PORTAL.wx - player.x, CONDUIT_PORTAL.wz - player.z);
    if (dPortal <= 14.5 && isAimedAt(CONDUIT_PORTAL.wx, CONDUIT_PORTAL.wz, 14.5)) {
      const doneW = state.conduit?.highestWaveCleared || 0;
      return { ...CONDUIT_PORTAL, name: `Enter Great Conduit Portal (Waves ${doneW}/30)` };
    }
  }
  // Check 5 Village Sanctuary Shrines (Heal + Shield Buff, 30s Cooldown)
  const wideCos = Math.cos((24 * Math.PI) / 180);
  for (const sr of VILLAGE_SHRINES) {
    const dx = sr.wx - player.x, dz = sr.wz - player.z;
    const d = Math.hypot(dx, dz);
    if (d > 10.5) continue;
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const dot = d < 0.2 ? 1 : (dx * fx + dz * fz) / d;
    if (dot >= wideCos && d < bestD) {
      const remCd = Math.ceil(shrineCooldowns.get(sr.id) || 0);
      bestD = d;
      best = { ...sr, name: remCd > 0 ? `${sr.name} (Recharging ${remCd}s)` : `${sr.name} (Heal + Shield)` };
    }
  }
  if (best) return best;

  // Check 5 Archery Shop Huts (wider 22-deg cone so clicking anywhere on the hut opens the shop!)
  const shopCos = Math.cos((22 * Math.PI) / 180);
  for (const sh of ARCHERY_SHOPS) {
    const dx = sh.wx - player.x, dz = sh.wz - player.z;
    const d = Math.hypot(dx, dz);
    if (d > 12.5) continue;
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const dot = d < 0.2 ? 1 : (dx * fx + dz * fz) / d;
    if (dot >= shopCos && d < bestD) { bestD = d; best = sh; }
  }
  if (best) return best;

  // Check 4 Roadside Gamblers (3-Card Monte, Crown & Anchor & High-Low!)
  if (!isIntroIsolated()) {
    const gmCos = Math.cos((26 * Math.PI) / 180);
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    for (const gm of ROADSIDE_GAMBLERS) {
      const mx = (gm.wx + gm.tableX) * 0.5, mz = (gm.wz + gm.tableZ) * 0.5;
      const dx = mx - player.x, dz = mz - player.z;
      const d = Math.hypot(dx, dz);
      if (d > 9.5) continue;
      const dot = d < 0.2 ? 1 : (dx * fx + dz * fz) / d;
      if (dot >= gmCos && d < bestD) {
        bestD = d;
        best = { ...gm, name: `Play Blackjack & Dice with ${gm.name}` };
      }
    }
    if (best) return best;
  }

  bestD = 9.5;
  for (const dp of combat.deliverPoints) {
    if (isAimedAt(dp.wx, dp.wz, 10.5)) {
      const d = Math.hypot(player.x - dp.wx, player.z - dp.wz);
      if (d < bestD) {
        bestD = d;
        best = {
          kind: "deliver_obj",
          name: dp.kind === "find" ? `Speak to ${dp.label}` : `Deliver to ${dp.label}`,
          missionId: dp.missionId,
        };
      }
    }
  }
  // Check Outer-Map Wild Gold Nuggets & Lost Children / Waiting Parents!
  if (!isIntroIsolated()) {
    for (const nug of GOLD_NUGGETS) {
      if ((state.collectedNuggets || []).includes(nug.id)) continue;
      const d = Math.hypot(player.x - nug.wx, player.z - nug.wz);
      if (d <= 8.5 && isAimedAt(nug.wx, nug.wz, 8.5) && d < bestD) {
        bestD = d;
        best = { kind: "gold_nugget", nuggetId: nug.id, name: "Pick Up Wild Gold Nugget (✨ 65 Coin Value)" };
      }
    }
    for (const ch of LOST_CHILDREN) {
      if ((state.rescuedChildren || []).includes(ch.id)) continue;
      if (state.activeLostChild === ch.id) {
        const dp = Math.hypot(player.x - ch.parentWx, player.z - ch.parentWz);
        if (dp <= 11.5 && isAimedAt(ch.parentWx, ch.parentWz, 11.5) && dp < bestD) {
          bestD = dp;
          best = { kind: "lost_parent", childId: ch.id, name: `Reunite ${ch.name} with ${ch.parentName}!` };
        }
      } else {
        const dc = Math.hypot(player.x - ch.wx, player.z - ch.wz);
        if (dc <= 9.5 && isAimedAt(ch.wx, ch.wz, 9.5) && dc < bestD) {
          bestD = dc;
          best = { kind: "lost_child", childId: ch.id, name: `Help Lost Child: ${ch.name} (Escort to ${ch.homeVillage})` };
        }
      }
    }
  }
  for (const inv of combat.investigations) {
    const ld = inv.leads[inv.stageIdx];
    if (!ld) continue;
    if (isAimedAt(ld.wx, ld.wz, 10.5)) {
      const d = Math.hypot(player.x - ld.wx, player.z - ld.wz);
      if (d < bestD) {
        bestD = d;
        best = {
          kind: "investigate_lead",
          name: ld.isFinal ? `Speak to ${ld.name} (Found!)` : `Question ${ld.name} (Lead #${inv.stageIdx + 1})`,
          missionId: inv.missionId,
        };
      }
    }
  }
  for (const npc of NPC_WORLD) {
    if (isIntroIsolated() && npc.id !== "hal") continue;
    if (npc.id === "hal" && state.tutorialStep < 4) continue;
    if (combat.covenChoices.some((c) => c.stage === "kill_gideon" && c.giverId === npc.id)) continue;
    if (state.deadNpcs.includes(npc.id)) continue;
    if (!isAimedAt(npc.wx, npc.wz, bestD)) continue;
    const d = Math.hypot(player.x - npc.wx, player.z - npc.wz);
    if (d < bestD) { bestD = d; best = npc; }
  }
  for (const cf of CAMPFIRES) {
    if (!isAimedAt(cf.wx, cf.wz, 7.0)) continue;
    const d = Math.hypot(player.x - cf.wx, player.z - cf.wz);
    if (d < bestD) { bestD = d; best = { kind: "campfire", name: `Rest at ${cf.village} Campfire (Full HP)`, village: cf.village }; }
  }
  if (!best && !isTownsHostile(state) && !isIntroIsolated()) {
    let bgD = 9.5;
    const bgCos = Math.cos((22 * Math.PI) / 180);
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    for (const bg of BACKGROUND_NPCS) {
      if (bg.dead) continue;
      const dx = bg.wx - player.x, dz = bg.wz - player.z;
      const d = Math.hypot(dx, dz);
      if (d > bgD) continue;
      const dot = d < 0.2 ? 1 : (dx * fx + dz * fz) / d;
      if (dot >= bgCos) { bgD = d; best = { ...bg, kind: "villager" }; }
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Navigation, Compass Bar & 3D Diorama Map Sync
// ---------------------------------------------------------------------------
function nearestOf(list) {
  let best = null, bestD = Infinity;
  for (const item of list) {
    const d = Math.hypot(player.x - item.wx, player.z - item.wz);
    if (d < bestD) { bestD = d; best = item; }
  }
  return best;
}

function getActiveObjectiveForNav() {
  // Active Lost Child Escort takes top compass priority until reunited with their parent!
  if (state.activeLostChild) {
    const ch = LOST_CHILDREN.find((c) => c.id === state.activeLostChild);
    if (ch) return { label: `Escort ${ch.name} to ${ch.parentName} (${ch.homeVillage})`, wx: ch.parentWx, wz: ch.parentWz };
  }

  if (state.trackedMission && state.activeMissions.includes(state.trackedMission)) {
    const m = getMissionById(state.trackedMission);
    if (m) {
      if (m.type === "shrines") {
        const unattuned = VILLAGE_SHRINES.filter((sr) => !(state.unlockedShrines || []).includes(sr.id));
        if (unattuned.length > 0) {
          const nearSr = nearestOf(unattuned);
          return { label: `Attune ${nearSr.name} (${5 - unattuned.length}/5 Shrines)`, wx: nearSr.wx, wz: nearSr.wz };
        }
      }
      if (state.readyMissions.includes(m.id)) {
        const g = NPC_WORLD.find((n) => n.id === m.giver);
        if (g) return { label: `Turn in to ${g.name}: ${m.title}`, wx: g.wx, wz: g.wz };
      }
      ensureMissionSpawned(m);

      // 0A. Target-Shooting Duel: Guide to Firing Line, then to Distant Swaying Bullseye!
      const duel = combat.duels.find((d) => d.missionId === m.id);
      if (duel) {
        if (duel.turn === "approach") return { label: `Meet ${duel.npcName} at Firing Line`, wx: duel.playerSpotX, wz: duel.playerSpotZ };
        return { label: `Duel Target (Round ${duel.round} • ${duel.turn === "player" ? "YOUR SHOT!" : `${duel.npcName}'s Turn`})`, wx: duel.targetX, wz: duel.targetZ };
      }

      // 0B. Multi-Lead Investigation: Guide to Current Witness Lead or Final Search Area!
      const inv = combat.investigations.find((x) => x.missionId === m.id);
      if (inv) {
        const ld = inv.leads[inv.stageIdx];
        if (ld) {
          return {
            label: ld.isFinal ? `Search Canyon Shelf: Find ${ld.name} [E]` : `Lead #${inv.stageIdx + 1}: Question ${ld.name} [E]`,
            wx: ld.wx, wz: ld.wz,
          };
        }
      }

      // 0C. Patient Sniper Ambush Wait: Guide to Ambush Overlook, then Live Target Passing Through!
      const amb = combat.ambushes.find((a) => a.missionId === m.id);
      if (amb) {
        if (amb.phase === "active") {
          const tgt = combat.entities.find((e) => e.id === amb.targetId && e.state !== "dead");
          if (tgt) return { label: `AMBUSH! Drop ${tgt.name} Before Escape!`, wx: tgt.wx, wz: tgt.wz };
        }
        return {
          label: amb.phase === "waiting" ? `Hold Ambush Position (Waiting ${Math.floor(amb.waited)}s...)` : `Go to Ambush Overlook Pass`,
          wx: amb.wx, wz: amb.wz,
        };
      }

      // 0D. Rope-Cut Rescue: Guide to Hanging Rope Target!
      const rope = combat.ropeRescues.find((r) => r.missionId === m.id && !r.cut);
      if (rope) return { label: "LOOK UP & Snipe the Hanging Cage Rope!", wx: rope.ropeX, wz: rope.ropeZ };

      // 0E. Night-Signal Smugglers: Guide to Night Lantern Chain / Smugglers!
      const ns = combat.nightSignals.find((x) => x.missionId === m.id);
      if (ns) {
        if (!player.isNight) return { label: "Press [T] for NIGHT to light blue smuggler signals!", wx: ns.wx, wz: ns.wz };
        const liveSmug = combat.entities.filter((e) => e.missionId === m.id && e.state !== "dead");
        if (liveSmug.length > 0) { const s = nearestOf(liveSmug); return { label: `Night Smuggler (${liveSmug.length} left)`, wx: s.wx, wz: s.wz }; }
        return { label: "Follow Blinking Blue Lanterns to Smuggler Drop", wx: ns.wx, wz: ns.wz };
      }

      // 0F. Silent Sabotage: Guide to Wagon Targets (Wheel & Lantern)!
      const sab = combat.sabotages.find((s) => s.missionId === m.id);
      if (sab) {
        const left = sab.targets.filter((t) => !t.hit);
        if (left.length > 0) return { label: `Bloodless Sabotage: ${left[0].label} (${left.length} left)`, wx: left[0].wx, wz: left[0].wz };
      }

      // 0G. Moving Bird-Courier Intercept: Guide to Live Soaring Message-Hawk!
      const bc = combat.birdCouriers.find((b) => b.missionId === m.id && !b.dead);
      if (bc) return { label: bc.started ? "LOOK UP! Shoot Down Golden Message-Hawk!" : "Approach Ridge to Launch Message-Hawk!", wx: bc.wx, wz: bc.wz };

      // 0H. Village Gate Siege: Guide to Live Siege Raiders or Gate!
      const vs = combat.villageSieges.find((s) => s.missionId === m.id && !s.done);
      if (vs) {
        const liveR = combat.entities.filter((e) => e.missionId === m.id && e.state !== "dead");
        if (liveR.length > 0) { const r = nearestOf(liveR); return { label: `Siege Wave ${vs.wave}/${vs.maxWaves}: ${r.name} (${liveR.length} left)`, wx: r.wx, wz: r.wz }; }
        return { label: `Hold ${vs.village} Gate — Next Wave Incoming!`, wx: vs.wx, wz: vs.wz };
      }

      // 1. Escort: Guide to Ally if >18m away, else to Destination Pillar
      const esc = combat.escorts.find((e) => e.missionId === m.id);
      if (esc) {
        const dEsc = Math.hypot(player.x - esc.wx, player.z - esc.wz);
        if (dEsc > 18) return { label: `Meet ${esc.name} to Escort`, wx: esc.wx, wz: esc.wz };
        return { label: `Lead ${esc.name} to Destination`, wx: esc.destX, wz: esc.destZ };
      }

      // 2. PI Tailing: Guide directly to live Suspect
      const pi = combat.piTails.find((p) => p.missionId === m.id);
      if (pi) {
        return {
          label: pi.started ? `Tail ${pi.name} (Stay 12–48m)` : `Locate ${pi.name} to Start Tail`,
          wx: pi.wx, wz: pi.wz,
        };
      }

      // 3. Telescope Scouting: Guide directly to nearest unscanned Raider Camp!
      const unscanned = combat.scoutPoints.filter((s) => s.missionId === m.id && !s.scanned);
      if (unscanned.length > 0) {
        const sp = nearestOf(unscanned);
        return { label: `Scout [${formatKey(settings.keys.zoom)}] Scope: ${sp.label}`, wx: sp.wx, wz: sp.wz };
      }

      // 4. Deliver / Find: Guide directly to live glowing crate / missing person!
      const dp = combat.deliverPoints.find((d) => d.missionId === m.id);
      if (dp) {
        return {
          label: dp.kind === "find" ? `Find ${dp.label} [E]` : `Deliver to ${dp.label} [E]`,
          wx: dp.wx, wz: dp.wz,
        };
      }

      // 5. Shootable Tree Targets: Guide to nearest hanging target with clear LOOK UP hint!
      const liveTrees = combat.treeTargets.filter((t) => t.missionId === m.id && !t.hit);
      if (liveTrees.length > 0) {
        const t = nearestOf(liveTrees);
        return { label: `LOOK UP & ${t.label} (${liveTrees.length} left)`, wx: t.wx, wz: t.wz };
      }

      // 6. Combat / Hunt: Guide directly to nearest living enemy/animal!
      const liveEnts = combat.entities.filter((e) => e.missionId === m.id && e.state !== "dead");
      if (liveEnts.length > 0) {
        const e = nearestOf(liveEnts);
        return { label: `${m.title}: ${e.name} (${liveEnts.length} left)`, wx: e.wx, wz: e.wz };
      }

      const [wx, wz] = toWorld(m.targetDx, m.targetDz);
      return { label: m.title, wx, wz };
    }
  }

  // Dynamic Villager Side-Contract (tracks the LIVE wandering villager position!)
  if (state.dynamicMission) {
    const dm = state.dynamicMission;
    if (dm.ready) {
      const liveBg = BACKGROUND_NPCS.find((b) => b.id === dm.giverId);
      return {
        label: `Return to ${dm.giverName}`,
        wx: liveBg ? liveBg.wx : dm.giverWx,
        wz: liveBg ? liveBg.wz : dm.giverWz,
      };
    }
    if (!hasLiveSpawnsForMission(dm.id)) spawnDynamicMissionObjects(dm);
    const dp = combat.deliverPoints.find((d) => d.missionId === dm.id);
    if (dp) return { label: `Deliver: ${dp.label} [E]`, wx: dp.wx, wz: dp.wz };
    const lt = combat.treeTargets.filter((t) => t.missionId === dm.id && !t.hit);
    if (lt.length > 0) { const t = nearestOf(lt); return { label: `LOOK UP & ${t.label}`, wx: t.wx, wz: t.wz }; }
    const le = combat.entities.filter((e) => e.missionId === dm.id && e.state !== "dead");
    if (le.length > 0) { const e = nearestOf(le); return { label: `${dm.title}: ${e.name}`, wx: e.wx, wz: e.wz }; }
    return { label: dm.title, wx: dm.tx, wz: dm.tz };
  }
  // Wild Gold Nugget Exchange fallback compass star when no other mission is active!
  const gxPos = getGoldExchangeTargetPos();
  if (gxPos) {
    return { label: `Exchange ${state.player.goldNuggets}x Gold Nugget with ${gxPos.name} (${gxPos.village})`, wx: gxPos.wx, wz: gxPos.wz };
  }
  // Never hijack custom ♠ waypoint as a ★ mission star!
  return null;
}

function formatDist(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(2)}km` : `${Math.round(m)}m`;
}

function updateCompasses(playerDeg, objNav) {
  for (const v of VILLAGES) {
    if (!state.discoveredVillages.includes(v.id) && Math.hypot(player.x - v.wx, player.z - v.wz) < 55) {
      state.discoveredVillages.push(v.id);
    }
  }
  const relAngle = (tx, tz) => {
    const tDeg = ((Math.atan2(tx - player.x, -(tz - player.z)) * 180) / Math.PI + 360) % 360;
    return ((tDeg - playerDeg + 540) % 360) - 180;
  };

  if (pirateDial) pirateDial.setAttribute("transform", `rotate(${-playerDeg.toFixed(1)} 50 50)`);
  if (pirateMissionNeedle) {
    if (objNav) {
      pirateMissionNeedle.classList.remove("hidden");
      pirateMissionNeedle.setAttribute("transform", `rotate(${relAngle(objNav.wx, objNav.wz).toFixed(1)} 50 50)`);
    } else pirateMissionNeedle.classList.add("hidden");
  }
  if (pirateWaypointNeedle) {
    if (state.waypoint) {
      pirateWaypointNeedle.classList.remove("hidden");
      pirateWaypointNeedle.setAttribute("transform", `rotate(${relAngle(state.waypoint.wx, state.waypoint.wz).toFixed(1)} 50 50)`);
    } else pirateWaypointNeedle.classList.add("hidden");
  }

  if (!compassTrack) return;
  let html = "";
  const halfSpan = 90;
  const CARDINALS = [["N", 0, true], ["NE", 45, false], ["E", 90, true], ["SE", 135, false], ["S", 180, true], ["SW", 225, false], ["W", 270, true], ["NW", 315, false]];
  for (const [lbl, deg, major] of CARDINALS) {
    const diff = ((deg - playerDeg + 540) % 360) - 180;
    if (Math.abs(diff) <= halfSpan) {
      const pct = 50 + (diff / halfSpan) * 48;
      html += `<span class="compass-cardinal${major ? " major" : ""}" style="left:${pct.toFixed(1)}%">${lbl}</span>`;
    }
  }

  const markers = [];
  if (objNav) markers.push({ glyph: "★", label: objNav.label, wx: objNav.wx, wz: objNav.wz, cls: "solid mission", clamp: true });
  if (state.waypoint) markers.push({ glyph: "♠", label: "Custom Waypoint", wx: state.waypoint.wx, wz: state.waypoint.wz, cls: "solid waypoint", clamp: true });

  // Wild Gold Exchange Compass Marker (bright custom gleaming Gold Nugget SVG — never a silver coin!)
  const gxCompass = getGoldExchangeTargetPos();
  if (gxCompass) {
    const goldNuggetSvg = `<svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true"><defs><linearGradient id="gnG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff4a8"/><stop offset="45%" stop-color="#ffd23f"/><stop offset="100%" stop-color="#c97b10"/></linearGradient></defs><polygon points="7,6 19,4 25,11 23,21 12,24 4,19 3,11" fill="url(#gnG)" stroke="#5c3305" stroke-width="2" stroke-linejoin="round"/><polygon points="8,8 17,7 20,12 13,15 7,13" fill="#fff9cc" opacity="0.65"/><circle cx="21" cy="7" r="2.2" fill="#ffffff"/></svg>`;
    markers.push({ glyph: goldNuggetSvg, label: `Gold Nugget Exchange: ${gxCompass.name} (+${state.player.goldNuggets * GOLD_NUGGET_VALUE} Coin)`, wx: gxCompass.wx, wz: gxCompass.wz, cls: "solid gold", clamp: true });
  }

  // Nearby Archery Shop Huts, Shrines, Monolith & NPCs (hidden during opening intro so only the tutorial boar shows!)
  if (!isIntroIsolated()) {
    for (const sh of ARCHERY_SHOPS) {
      const d = Math.hypot(player.x - sh.wx, player.z - sh.wz);
      if (d < 210) {
        markers.push({ glyph: "🏹", label: sh.name, wx: sh.wx, wz: sh.wz, cls: "solid shop", clamp: false });
      }
    }
    const dMonC = Math.hypot(player.x - MIRE_MONOLITH.wx, player.z - MIRE_MONOLITH.wz);
    if (dMonC < 150) {
      const monPurified = isMalvexDefeated();
      markers.push(
        monPurified
          ? { glyph: "✦", label: "Purified Monolith (Health Shrine)", wx: MIRE_MONOLITH.wx, wz: MIRE_MONOLITH.wz, cls: "solid waypoint", clamp: false }
          : { glyph: "👹", label: "Mirehollow Cursed Monolith (Demon Spirit)", wx: MIRE_MONOLITH.wx, wz: MIRE_MONOLITH.wz, cls: "solid evil", clamp: false }
      );
    }
    for (const sr of VILLAGE_SHRINES) {
      const d = Math.hypot(player.x - sr.wx, player.z - sr.wz);
      if (d < 140) {
        markers.push({ glyph: "✦", label: `${sr.name} (Heal+Shield)`, wx: sr.wx, wz: sr.wz, cls: "solid waypoint", clamp: false });
      }
    }
    for (const gm of ROADSIDE_GAMBLERS) {
      const d = Math.hypot(player.x - gm.tableX, player.z - gm.tableZ);
      if (d < 150) {
        markers.push({ glyph: "🃏", label: `${gm.name} (Roadside Games)`, wx: gm.tableX, wz: gm.tableZ, cls: "solid shop", clamp: false });
      }
    }
    for (const npc of NPC_WORLD) {
      const d = Math.hypot(player.x - npc.wx, player.z - npc.wz);
      if (d < 120 && !state.deadNpcs.includes(npc.id) && !isGoodNpcRefusing(state, npc)) {
        const av = getAvailableMissionsForNpc(npc).filter((m) => getMissingMissionUpgrades(m).length === 0 || state.activeMissions.includes(m.id));
        if (av.length > 0) {
          const cls = npc.alignment === "evil" ? "solid evil" : npc.alignment === "good" ? "solid good" : "solid npc";
          markers.push({ glyph: "!", label: `${npc.name} (${av[0].title})`, wx: npc.wx, wz: npc.wz, cls, clamp: false });
        }
      }
    }
  }

  let focusBest = null, focusAbs = 14;
  for (const m of markers) {
    const diff = relAngle(m.wx, m.wz);
    const dist = Math.hypot(player.x - m.wx, player.z - m.wz);
    if (!m.clamp && Math.abs(diff) > halfSpan) continue;
    const clampedDiff = Math.max(-halfSpan, Math.min(halfSpan, diff));
    const norm = clampedDiff / halfSpan;
    const pct = 50 + norm * 48;
    const scale = 1.22 - 0.40 * Math.min(1, Math.abs(norm));
    if (Math.abs(diff) < focusAbs) {
      focusAbs = Math.abs(diff);
      focusBest = `${m.label} • ${formatDist(dist)}`;
    }
    html += `<div class="compass-icon ${m.cls}" style="left:${pct.toFixed(1)}%;transform:translate(-50%,-50%) scale(${scale.toFixed(2)})">` +
      `<span class="compass-glyph">${m.glyph}</span><span class="compass-dist">${formatDist(dist)}</span></div>`;
  }
  compassTrack.innerHTML = html;
  if (compassFocusLabel) compassFocusLabel.textContent = focusBest || "";
}

function getMissionDestinationForId(mid) {
  const m = getMissionById(mid);
  if (!m) return null;
  if (m.type === "shrines") {
    const unattuned = VILLAGE_SHRINES.filter((sr) => !(state.unlockedShrines || []).includes(sr.id));
    if (unattuned.length > 0) {
      const nearSr = nearestOf(unattuned);
      return { label: `${m.title}: ${nearSr.name}`, wx: nearSr.wx, wz: nearSr.wz };
    }
  }
  if (state.readyMissions.includes(m.id)) {
    const g = NPC_WORLD.find((n) => n.id === m.giver);
    if (g) return { label: `Turn in: ${g.name} (${m.title})`, wx: g.wx, wz: g.wz };
  }
  const duel = combat.duels.find((d) => d.missionId === m.id);
  if (duel) return { label: m.title, wx: duel.turn === "approach" ? duel.playerSpotX : duel.targetX, wz: duel.turn === "approach" ? duel.playerSpotZ : duel.targetZ };
  const inv = combat.investigations.find((x) => x.missionId === m.id);
  if (inv && inv.leads[inv.stageIdx]) return { label: `${m.title}: ${inv.leads[inv.stageIdx].name}`, wx: inv.leads[inv.stageIdx].wx, wz: inv.leads[inv.stageIdx].wz };
  const amb = combat.ambushes.find((a) => a.missionId === m.id);
  if (amb) return { label: m.title, wx: amb.wx, wz: amb.wz };
  const rope = combat.ropeRescues.find((r) => r.missionId === m.id && !r.cut);
  if (rope) return { label: m.title, wx: rope.ropeX, wz: rope.ropeZ };
  const ns = combat.nightSignals.find((x) => x.missionId === m.id);
  if (ns) return { label: m.title, wx: ns.wx, wz: ns.wz };
  const sab = combat.sabotages.find((s) => s.missionId === m.id);
  if (sab) return { label: m.title, wx: sab.wx, wz: sab.wz };
  const bc = combat.birdCouriers.find((b) => b.missionId === m.id && !b.dead);
  if (bc) return { label: m.title, wx: bc.wx, wz: bc.wz };
  const esc = combat.escorts.find((e) => e.missionId === m.id);
  if (esc) return { label: m.title, wx: esc.destX, wz: esc.destZ };
  const pi = combat.piTails.find((p) => p.missionId === m.id);
  if (pi) return { label: m.title, wx: pi.wx, wz: pi.wz };
  const unscanned = combat.scoutPoints.filter((s) => s.missionId === m.id && !s.scanned);
  if (unscanned.length > 0) { const sp = nearestOf(unscanned); return { label: `${m.title}: ${sp.label}`, wx: sp.wx, wz: sp.wz }; }
  const dp = combat.deliverPoints.find((d) => d.missionId === m.id);
  if (dp) return { label: `${m.title}: ${dp.label}`, wx: dp.wx, wz: dp.wz };
  const liveTrees = combat.treeTargets.filter((t) => t.missionId === m.id && !t.hit);
  if (liveTrees.length > 0) { const t = nearestOf(liveTrees); return { label: m.title, wx: t.wx, wz: t.wz }; }
  const liveEnts = combat.entities.filter((e) => e.missionId === m.id && e.state !== "dead");
  if (liveEnts.length > 0) { const e = nearestOf(liveEnts); return { label: m.title, wx: e.wx, wz: e.wz }; }
  if (m.targetDx !== undefined && m.targetDz !== undefined) {
    const [wx, wz] = toWorld(m.targetDx, m.targetDz);
    return { label: m.title, wx, wz };
  }
  if (m.startDx !== undefined && m.startDz !== undefined) {
    const [wx, wz] = toWorld(m.startDx, m.startDz);
    return { label: m.title, wx, wz };
  }
  return null;
}

function getAllActiveMissionMapPins() {
  const pins = [];
  const seen = new Set();
  const pushPin = (id, wx, wz, label, tracked = false, kind = "mission", glyph = "★") => {
    if (seen.has(id)) return;
    seen.add(id);
    pins.push({ dx: wx * DIORAMA_SCALE, dz: wz * DIORAMA_SCALE, label, tracked, kind, glyph });
  };

  // 1. Tracked / Top Active Mission (live accurate destination)
  const objNav = getActiveObjectiveForNav();
  if (objNav && state.trackedMission && state.activeMissions.includes(state.trackedMission)) {
    pushPin(state.trackedMission, objNav.wx, objNav.wz, objNav.label, true, "mission", "★");
  }

  // 2. ALL other Active Missions in the player's journal!
  for (const mid of (state.activeMissions || [])) {
    if (seen.has(mid)) continue;
    const dest = getMissionDestinationForId(mid);
    if (dest) pushPin(mid, dest.wx, dest.wz, dest.label, mid === state.trackedMission, "mission", "★");
  }

  // 3. Active Villager Side-Contract
  if (state.dynamicMission) {
    const dm = state.dynamicMission;
    if (dm.ready) {
      const liveBg = BACKGROUND_NPCS.find((b) => b.id === dm.giverId);
      pushPin("dynamic_mission", liveBg ? liveBg.wx : dm.giverWx, liveBg ? liveBg.wz : dm.giverWz, `Turn in: ${dm.giverName}`, !state.trackedMission, "mission", "★");
    } else {
      pushPin("dynamic_mission", dm.tx, dm.tz, dm.title, !state.trackedMission, "mission", "★");
    }
  }

  // 4. Active Lost Child Escort
  if (state.activeLostChild) {
    const ch = LOST_CHILDREN.find((c) => c.id === state.activeLostChild);
    if (ch) pushPin("lost_child", ch.parentWx, ch.parentWz, `Escort ${ch.name} → ${ch.homeVillage}`, true, "mission", "💛");
  }

  // 5. Wild Gold Nugget Exchange Destination
  const gxPos = getGoldExchangeTargetPos();
  if (gxPos) {
    pushPin("gold_exchange", gxPos.wx, gxPos.wz, `Gold Exchange (${gxPos.name})`, pins.length === 0, "gold", "◆");
  }

  return pins;
}

function renderMiniMap() {
  if (!dioramaMapFrame || !dioramaMapFrame.contentWindow) return;
  const objectives = getAllActiveMissionMapPins();
  dioramaMapFrame.contentWindow.postMessage({
    type: "MYMA_MAP_UPDATE",
    player: { dx: player.x * DIORAMA_SCALE, dz: player.z * DIORAMA_SCALE },
    objectives,
    objective: objectives[0] || null,
    waypoint: state.waypoint ? { dx: state.waypoint.wx * DIORAMA_SCALE, dz: state.waypoint.wz * DIORAMA_SCALE } : null,
  }, "*");
}
if (dioramaMapFrame) dioramaMapFrame.addEventListener("load", renderMiniMap);
if (clearWaypointBtn) clearWaypointBtn.addEventListener("click", () => { state.waypoint = null; autoSave(); renderMiniMap(); toast("♠ Waypoint cleared."); });
window.addEventListener("message", (ev) => {
  if (!ev.data || ev.data.type !== "MYMA_WAYPOINT_SET") return;
  const [wx, wz] = toWorld(ev.data.dx, ev.data.dz);
  state.waypoint = { wx, wz };
  autoSave();
  renderMiniMap();
  toast("♠ Waypoint set on 3D map!");
});

// ---------------------------------------------------------------------------
// Title Screen, Save Slots, Pause Menu & Test Bench
// ---------------------------------------------------------------------------
function renderTitleSlots() {
  saveSlotsContainer.innerHTML = "";
  for (let slot = 1; slot <= 3; slot++) {
    const data = loadSlot(slot);
    const card = document.createElement("div");
    card.className = "slot-card" + (data ? " occupied" : "");
    if (!data) {
      card.innerHTML = `
        <div>
          <div class="slot-title">Save Slot ${slot} &mdash; [Empty]</div>
          <div class="slot-sub">Begin the Boar Hunt with your Homemade Willow Bow</div>
        </div>
        <div class="slot-actions">
          <button class="start-btn start-slot-btn" style="padding:8px 16px;font-size:13px;">Start New Game &#9656;</button>
        </div>
      `;
      card.querySelector(".start-slot-btn").addEventListener("click", () => {
        if (isTestChordActive()) startTestModeSession(slot, null);
        else startNewSlot(slot);
      });
    } else {
      const doneCount = (data.completedMissions || []).length;
      const alignInfo = getAlignmentInfo(data.alignment || 0);
      card.innerHTML = `
        <div>
          <div class="slot-title">Save Slot ${slot} &mdash; ${doneCount} Missions &bull; ${alignInfo.label}</div>
          <div class="slot-sub">🪙 ${data.player?.coins || 0} Coin &bull; ${(data.upgrades || []).length}/${UPGRADES.upgrades.length} Upgrades &bull; HP ${data.player?.hp || 100}/100</div>
        </div>
        <div class="slot-actions">
          <button class="hud-btn cont-slot-btn">Continue &#9656;</button>
          <button class="hud-btn erase-slot-btn">Erase</button>
        </div>
      `;
      card.querySelector(".cont-slot-btn").addEventListener("click", () => {
        if (isTestChordActive()) startTestModeSession(slot, data);
        else continueSavedSlot(slot, data);
      });
      card.querySelector(".erase-slot-btn").addEventListener("click", () => {
        if (confirm(`Erase Save Slot ${slot}?`)) { eraseSlot(slot); renderTitleSlots(); }
      });
    }
    saveSlotsContainer.appendChild(card);
  }
}

function resetWorldForState() {
  combat.arrows = [];
  combat.enemyArrows = [];
  combat.stuckArrows = [];
  combat.entities = [];
  combat.treeTargets = [];
  combat.protectees = [];
  combat.escorts = [];
  combat.piTails = [];
  combat.scoutPoints = [];
  combat.deliverPoints = [];
  combat.duels = [];
  combat.covenChoices = [];
  combat.investigations = [];
  combat.ambushes = [];
  combat.ropeRescues = [];
  combat.nightSignals = [];
  combat.sabotages = [];
  combat.birdCouriers = [];
  combat.villageSieges = [];
  combat.finaleShowdown = null;
  combat.surge.cooldownTimer = 0;
  combat.explosions = [];
  combat.surgeRings = [];
  SoundFX.stopWolfAttack();
  for (const ch of LOST_CHILDREN) {
    ch.wx = ch.homeX; ch.wz = ch.homeZ; ch.wy = getHeight(ch.wx, ch.wz);
  }
  hostileVillages.clear();
  shrineCooldowns.clear();
  villageAnimalGrace.clear();
  villageAnimalTargets.clear();
  villageAnimalToastAt.clear();
  activeVillageAssault = null;
  for (const n of NPC_WORLD) {
    n.hp = n.maxHp; n.provoked = false; n.defendingAnimal = false; n.knockedOutTimer = 0; n.crimeCounted = false; n.swingAnim = 0;
    n.kbVx = 0; n.kbVz = 0; n.kbVy = 0; n.kbAirborne = false;
  }
  for (const bg of BACKGROUND_NPCS) {
    bg.hp = bg.maxHp; bg.dead = false; bg.provoked = false; bg.defendingAnimal = false; bg.crimeCounted = false; bg.swingAnim = 0;
    bg.kbVx = 0; bg.kbVz = 0; bg.kbVy = 0; bg.kbAirborne = false;
  }
  seedWildAnimals();
  for (const mid of state.activeMissions) {
    if (!state.readyMissions.includes(mid)) {
      const m = getMissionById(mid);
      if (m) spawnMissionWorldObjects(m);
    }
  }
  if (state.dynamicMission && !state.dynamicMission.ready) {
    spawnDynamicMissionObjects(state.dynamicMission);
  }
  suppressWildAnimalsNearActiveHunts();
}

function syncTestModeUI() {
  if (testHudBtn) testHudBtn.classList.toggle("hidden", !isTestBenchMode);
  if (pauseTestTabBtn) pauseTestTabBtn.classList.toggle("hidden", !isTestBenchMode);
}
if (testHudBtn) testHudBtn.addEventListener("click", () => openPauseMenu("test"));

function startNewSlot(slot) {
  isTestBenchMode = false;
  syncTestModeUI();
  state = createDefaultState(slot);
  player.x = tutStartX;
  player.z = tutStartZ;
  player.y = getHeight(player.x, player.z) + 2.4;
  player.yaw = TUT_START_YAW;
  player.pitch = -0.02;
  player.isNight = false;
  player.dayLight = 1.0;
  player.cycleSec = 90;
  resetWorldForState();
  startOverlay.classList.add("hidden");
  hudEl.classList.remove("hidden");
  autoSave();
  runBoarHuntTutorial();
}

function startTestModeSession(slot, existingData = null) {
  isTestBenchMode = true;
  keys["t"] = false;
  keys["e"] = false;
  codeKeys["KeyT"] = false;
  codeKeys["KeyE"] = false;
  lastTestKeyAt.t = 0;
  lastTestKeyAt.e = 0;
  syncTestModeArmedPill();
  syncTestModeUI();
  if (existingData) {
    state = migrateSave(existingData, slot);
    state.tutorialStep = Math.max(5, state.tutorialStep || 5);
    player.x = typeof state.player.x === "number" && Math.abs(state.player.x) > 1 ? state.player.x : ARCHERY_SHOPS[0].wx - 8;
    player.z = typeof state.player.z === "number" && Math.abs(state.player.z) > 1 ? state.player.z : ARCHERY_SHOPS[0].wz + 8;
    player.yaw = state.player.yaw || 0.35;
  } else {
    state = createDefaultState(slot);
    state.tutorialStep = 5;
    state.player.coins = 500;
    state.player.shield = 50;
    state.player.tonics = 5;
    state.player.meat = 5;
    const shop = ARCHERY_SHOPS[0];
    player.x = shop.wx - 8;
    player.z = shop.wz + 8;
    player.yaw = Math.atan2(-(shop.wx - player.x), -(shop.wz - player.z));
  }
  player.y = getSurfaceHeight(player.x, player.z) + 2.4;
  player.pitch = 0.0;
  player.isNight = false;
  player.dayLight = 1.0;
  player.cycleSec = 120;
  resetWorldForState();
  startOverlay.classList.add("hidden");
  hudEl.classList.remove("hidden");
  SoundFX.chime(740, 0.25);
  toast("🛠 TEST MODE ACTIVE (Save slots protected) — Test all missions, weapons & add +5,000 Coin!");
  openPauseMenu("test");
}

function continueSavedSlot(slot, data) {
  isTestBenchMode = false;
  syncTestModeUI();
  state = migrateSave(data, slot);
  // If the player saved right after Hal's meat sale / mid-title-cutscene, promote to open-world step 5 cleanly
  if (state.tutorialStep === 4 && state.completedMissions.includes("tut_boar")) {
    state.tutorialStep = 5;
  }
  player.x = typeof state.player.x === "number" && Math.abs(state.player.x) > 1 ? state.player.x : tutStartX;
  player.z = typeof state.player.z === "number" && Math.abs(state.player.z) > 1 ? state.player.z : tutStartZ;
  player.y = getHeight(player.x, player.z) + 2.4;
  player.yaw = state.player.yaw || 0.35;
  player.isNight = (state.timeOfDay?.phase || "DAY") === "NIGHT";
  player.dayLight = player.isNight ? 0.0 : 1.0;
  player.cycleSec = state.timeOfDay?.cycleSec || 90;
  resetWorldForState();
  startOverlay.classList.add("hidden");
  hudEl.classList.remove("hidden");
  if (state.tutorialStep < 4) runBoarHuntTutorial();
  else {
    toast(`Resumed Slot ${slot} (${state.completedMissions.length} Missions • ${state.player.coins} Coin)`);
    if (!checkAutoStartFinale()) relockPointer();
  }
}

renderTitleSlots();
titleSettingsBtn.addEventListener("click", () => openPauseMenu("settings"));

function buildTestBench(targetEl = testBenchGrid, closeModalOnRun = true) {
  if (!targetEl) return;
  targetEl.innerHTML = "";
  const addCard = (title, sub, fn) => {
    const btn = document.createElement("button");
    btn.className = "test-item";
    btn.innerHTML = `<div class="test-item-title">${title}</div><div class="test-item-sub">${sub}</div>`;
    btn.addEventListener("click", () => {
      isTestBenchMode = true;
      syncTestModeUI();
      if (closeModalOnRun) testBenchModal.classList.add("hidden");
      if (pauseOpen) {
        pauseOpen = false;
        pauseOverlay.classList.add("hidden");
      }
      startOverlay.classList.add("hidden");
      hudEl.classList.remove("hidden");
      fn();
    });
    targetEl.appendChild(btn);
  };

  addCard("1. Opening Boar Hunt Tutorial", "Deep Woods + 180° Look-Around Boar Hunt + Tanner Hal", () => {
    state = createDefaultState(1);
    player.x = tutStartX; player.z = tutStartZ; player.y = getHeight(player.x, player.z) + 2.4; player.yaw = TUT_START_YAW; player.pitch = -0.02;
    resetWorldForState();
    runBoarHuntTutorial();
  });

  addCard("2. Oakhaven Archery Shop Hut (600 Coin)", "Inspect the bow-covered shop hut & buy upgrades", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.player.coins = 600;
    state.player.meat = 3;
    const shop = ARCHERY_SHOPS[0];
    player.x = shop.wx - 7; player.z = shop.wz + 7; player.y = getHeight(player.x, player.z) + 2.4;
    player.yaw = Math.atan2(-(shop.wx - player.x), -(shop.wz - player.z));
    resetWorldForState();
    openArcheryShop(shop);
  });

  addCard("3. Protect Merchant Eli Ambush Test", "Recurve Bow + Slow-Mo I — Stop robbers attacking Eli!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.upgrades = ["bow_ash", "bow_recurve", "flight_goose", "flight_bodkin", "focus_breath", "pow_iron"];
    state.player.coins = 200;
    const [wx, wz] = toWorld(-60, 46);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4;
    const [tx, tz] = toWorld(-74, 38);
    player.yaw = Math.atan2(-(tx - wx), -(tz - wz));
    resetWorldForState();
    acceptMission(getMissionById("oak_robbers"));
    relockPointer();
  });

  addCard("4. PI Tail & Telescope Scout Test", "Follow suspect discreetly + Frostspire scouting", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    const [wx, wz] = toWorld(14, 75);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4; player.yaw = 0;
    resetWorldForState();
    acceptMission(getMissionById("pi_smuggler"));
    relockPointer();
  });

  addCard("5. 3/4 Point of No Return Crossroads", "Choose Good (Sunfeather Bow) or Evil (Shadow Cloak)", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.player.coins = 500;
    state.upgrades = ["bow_recurve", "flight_bodkin", "focus_hawkeye", "pow_steel"];
    const [wx, wz] = toWorld(0, 88);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4;
    resetWorldForState();
    openCrossroadsModal();
  });

  addCard("6. GOOD GRAND FINALE (Sunfeather Bow ★)", "Step into the Crater for Over-the-Wall Ambush, Fast Boss Warband, Boss Music & Victory Cutscene!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.chosenPath = "good";
    state.hasSunfeatherBow = true;
    state.alignment = 80;
    state.conduit.highestWaveCleared = 30;
    state.upgrades = [...ALL_15_UPGRADES];
    state.player.tonics = 4;
    state.player.shield = 50;
    const [wx, wz] = toWorld(0, 21);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4; player.yaw = 0;
    resetWorldForState();
    acceptMission(getMissionById("fin_good_4"));
    relockPointer();
  });

  addCard("7. EVIL PATH + Shadow Cloak [Q] + Good Vigilantes", "10s Shadow Cloak, Notorious Shadow (-80), Roving Good Vigilantes (town stays calm!)", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.chosenPath = "evil";
    state.hasCloak = true;
    state.alignment = -80;
    state.villageHeat = { oakhaven: 25 };
    state.conduit.highestWaveCleared = 30;
    state.upgrades = [...ALL_15_UPGRADES];
    state.player.tonics = 4;
    const [wx, wz] = toWorld(0, 92);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4; player.yaw = 0;
    resetWorldForState();
    acceptMission(getMissionById("fin_evil_4"));
    spawnGoodVigilanteSquad(true);
    toast("Oakhaven is upset by rumors (won't mob you), while Good Vigilantes hunt you! Press [Q] for 10s Shadow Cloak!");
    relockPointer();
  });

  addCard("8. ★ Full-Map 'SPARROW' Title Cutscene", "Watch the sweeping Shattered Ring zoom-out title reveal", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    player.x = tutStartX; player.z = tutStartZ; player.y = getHeight(player.x, player.z) + 2.4;
    player.yaw = 0.25; player.pitch = -0.02;
    player.cycleSec = 875; player.dayLight = 0.72;
    resetWorldForState();
    startTitleRevealCutscene();
  });

  addCard("9. ⚡ Conduit Portal → Wave 1 (Awakening)", "Space Warp Portal into simple pop-up Wave 1 (Starter Willow Bow)", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    player.x = 0; player.z = 16; player.y = getHeight(0, 16) + 2.4; player.yaw = 0;
    resetWorldForState();
    enterConduitFromOverworld(1, { testMode: true, autoUpgrades: true });
  });

  addCard("10. ✦ Conduit Wave 10 — Moving Platform I (Aurora)", "First gliding Astral Platform + Tier 1 Upgrades & Slow-Mo I", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    player.x = 0; player.z = 16; player.y = getHeight(0, 16) + 2.4; player.yaw = 0;
    resetWorldForState();
    startConduitWaveDirect(10, { testMode: true, autoUpgrades: true });
  });

  addCard("11. ✦ Conduit Wave 20 — Moving Platform II (Nebula)", "High-speed gliding Astral Platform + Giant Golden Eagles", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    player.x = 0; player.z = 16; player.y = getHeight(0, 16) + 2.4; player.yaw = 0;
    resetWorldForState();
    startConduitWaveDirect(20, { testMode: true, autoUpgrades: true });
  });

  addCard("12. ✦ Conduit Wave 30 — Singularity Voyage BOSS", "All 12 Core Upgrades + Gliding Platform + 6-Part Thunderbird Boss!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    player.x = 0; player.z = 16; player.y = getHeight(0, 16) + 2.4; player.yaw = 0;
    resetWorldForState();
    startConduitWaveDirect(30, { testMode: true, autoUpgrades: true });
  });

  addCard("13. ✦ Oakhaven Sanctuary Shrine (Myma Waystone)", "Test Myma-style Sanctuary Obelisk (Heal + 50 Shield Buff)", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.player.hp = 45;
    state.player.shield = 0;
    const sr = VILLAGE_SHRINES[0];
    player.x = sr.wx - 7; player.z = sr.wz + 7; player.y = getHeight(player.x, player.z) + 2.4;
    player.yaw = Math.atan2(-(sr.wx - player.x), -(sr.wz - player.z));
    resetWorldForState();
    toast("Click or press [E] on the glowing Sanctuary Shrine Obelisk for Full HP + 50 Shield!");
    relockPointer();
  });

  addCard("14. 👹 Mirehollow Monolith — Floating Demon Spirit Boss!", "Click the glowing Mirehollow Monolith to fight Malvex in the Ethereal Abyss", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.upgrades = ["bow_ash", "bow_recurve", "flight_goose", "flight_bodkin", "focus_breath", "pow_iron", "pow_steel"];
    state.player.shield = 50;
    state.player.tonics = 3;
    player.x = MIRE_MONOLITH.wx - 9; player.z = MIRE_MONOLITH.wz + 9;
    player.y = getHeight(player.x, player.z) + 2.4;
    player.yaw = Math.atan2(-(MIRE_MONOLITH.wx - player.x), -(MIRE_MONOLITH.wz - player.z));
    resetWorldForState();
    toast("Click or press [E] on the glowing Mirehollow Monolith to enter the Demon Spirit Rift!");
    relockPointer();
  });

  addCard("15. 🎯 Target-Shooting Duel vs Rowan Quickdraw", "Open rural meadow range scaled to your bow (zero trees/villagers)!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.upgrades = []; // Test directly with Homemade Willow Bow -> scales smoothly to 24m open range!
    const rowan = NPC_WORLD.find((n) => n.id === "rowan_archer");
    player.x = (rowan ? rowan.homeX : 72) + 3; player.z = (rowan ? rowan.homeZ : 234) + 3;
    player.y = getHeight(player.x, player.z) + 2.4;
    resetWorldForState();
    acceptMission(getMissionById("duel_longshot"));
  });

  addCard("16. ⚖ Wandering Ranger vs Evil Coven Betrayal", "Walk up to Hollow Pines Coven for the auto-popup betrayal counter-offer!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.upgrades = ["bow_ash", "bow_recurve", "flight_goose", "pow_iron"];
    const [wx, wz] = toWorld(-22, 68);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4;
    const [tx, tz] = toWorld(-38, 60);
    player.yaw = Math.atan2(-(tx - wx), -(tz - wz));
    resetWorldForState();
    acceptMission(getMissionById("coven_dilemma"));
  });

  addCard("17. 🔎 Multi-Lead Investigation (Lost Cartographer)", "Trace Lead #1 (Joren) → Lead #2 (Bram) → Elena → Return to Darius", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    const [wx, wz] = toWorld(-82, -8);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4;
    const [tx, tz] = toWorld(-78, -6);
    player.yaw = Math.atan2(-(tx - wx), -(tz - wz));
    resetWorldForState();
    acceptMission(getMissionById("find_explorer"));
  });

  addCard("18. ⏳ Sniper Ambush Wait (The Long Wait)", "Sit in ambush at the rocky pass (45–160s wait) for neutral target!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.upgrades = ["bow_ash", "bow_recurve", "flight_bodkin", "focus_breath"];
    const [wx, wz] = toWorld(-24, -36);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4;
    player.yaw = 0.6;
    resetWorldForState();
    acceptMission(getMissionById("ambush_courier"));
  });

  addCard("19. ✂ The Rope-Cut Rescue (Trick Shot)", "Snipe 1 glowing rope above the bog cage to free the captive instantly!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.upgrades = ["bow_ash", "bow_recurve", "flight_bodkin", "focus_breath"];
    const [wx, wz] = toWorld(72, 22);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4;
    const [tx, tz] = toWorld(82, 12);
    player.yaw = Math.atan2(-(tx - wx), -(tz - wz));
    resetWorldForState();
    acceptMission(getMissionById("rope_rescue"));
  });

  addCard("20. 🌙 Night-Signal Smugglers (Night Only)", "Follow blinking blue lanterns through the dark pines to the smugglers!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.upgrades = ["bow_ash", "flight_goose"];
    player.isNight = true; player.dayLight = 0.0; player.cycleSec = 700;
    const [wx, wz] = toWorld(-18, 86);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4;
    const [tx, tz] = toWorld(-48, 82);
    player.yaw = Math.atan2(-(tx - wx), -(tz - wz));
    resetWorldForState();
    acceptMission(getMissionById("night_smugglers"));
  });

  addCard("21. 🔧 Silent Sabotage (Zero Bloodshed)", "Snipe wagon Wheel Spoke & Oil Lantern without hurting patrolling guards!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.upgrades = ["bow_ash", "bow_recurve", "flight_bodkin"];
    const [wx, wz] = toWorld(-94, 14);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4;
    const [tx, tz] = toWorld(-84, 18);
    player.yaw = Math.atan2(-(tx - wx), -(tz - wz));
    resetWorldForState();
    acceptMission(getMissionById("sabotage_wheel"));
  });

  addCard("22. 🦅 Intercept the Message-Hawk (Sky Target)", "Long ~500m valley flight with Recurve Bow + Bodkin Arrows!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.upgrades = ["bow_ash", "bow_recurve", "flight_goose", "flight_bodkin", "focus_breath", "focus_hawkeye"];
    const [wx, wz] = toWorld(82, 72);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4;
    const [tx, tz] = toWorld(96, 76);
    player.yaw = Math.atan2(-(tx - wx), -(tz - wz));
    player.pitch = 0.22;
    resetWorldForState();
    acceptMission(getMissionById("hawk_intercept"));
  });

  addCard("23. 🛡 Defend Frostspire Gate (3-Wave Siege)", "Fight alongside friendly-fire-immune village militia against 3 raider waves!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.upgrades = ["bow_ash", "bow_recurve", "flight_bodkin", "pow_iron", "pow_steel", "focus_breath"];
    state.player.shield = 50;
    const [wx, wz] = toWorld(2, -104);
    player.x = wx; player.z = wz; player.y = getHeight(wx, wz) + 2.4;
    player.yaw = Math.PI;
    resetWorldForState();
    acceptMission(getMissionById("village_siege"));
  });

  addCard("24. 💛 Outer-Map Lost Child & Wild Gold Nugget", "Spawn at the far desolate edge right beside Little Pip & a Wild Gold Nugget!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    const ch = LOST_CHILDREN[0];
    const nug = GOLD_NUGGETS[0];
    // Place player right beside Little Pip & nudge nugget nearby for effortless testing
    player.x = ch.wx + 5; player.z = ch.wz + 5; player.y = getHeight(player.x, player.z) + 2.4;
    player.yaw = Math.atan2(-(ch.wx - player.x), -(ch.wz - player.z));
    nug.wx = ch.wx + 9; nug.wz = ch.wz + 2; nug.wy = getHeight(nug.wx, nug.wz);
    resetWorldForState();
    toast("Press [E] on Little Pip to escort him to Oakhaven, or grab the gleaming Wild Gold Nugget beside him!");
    relockPointer();
  });

  addCard("25. 🏜 Expanded Desert: Sun-Spire, Red-Dune & Scorpion Ridge", "Inspect smooth desert trails, Sun-Spire Pyramid, Mirage Arch & new settlements!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.upgrades = ["bow_ash", "bow_recurve", "flight_bodkin", "focus_breath"];
    const [wx, wz] = toWorld(-116, -46);
    player.x = wx; player.z = wz; player.y = getSurfaceHeight(wx, wz) + 2.4;
    const [tx, tz] = toWorld(-132, -54);
    player.yaw = Math.atan2(-(tx - wx), -(tz - wz));
    resetWorldForState();
    toast("🏜 Sunken Sun-Spire Ruins straight ahead! Red-Dune Outpost to the North, Mirage Oasis & Scorpion Ridge to the South!");
    relockPointer();
  });

  addCard("26. 🌊 Revamped Mirehollow Swamp Dock (Walkable Pier)", "Walk across the new plank boardwalk, ramps, town pier plaza & moored swamp skiff!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    const [wx, wz] = toWorld(64, -21);
    player.x = wx; player.z = wz; player.y = getSurfaceHeight(wx, wz) + 2.4;
    const [tx, tz] = toWorld(108, -21);
    player.yaw = Math.atan2(-(tx - wx), -(tz - wz));
    player.pitch = -0.05;
    resetWorldForState();
    toast("🌊 Welcome to the revamped Mirehollow Pier! Walk straight onto the town plaza, Archery Shop & Sanctuary Shrine!");
    relockPointer();
  });

  addCard("27. 🃏 Roadside Casino (Blackjack, Dice & High-Low)", "Spawn beside Slick Barnaby's gilded casino show-wagon with 250 Coin ready to wager!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.player.coins = 250;
    const gm = ROADSIDE_GAMBLERS[0];
    const fx = Math.sin(gm.yaw), fz = Math.cos(gm.yaw);
    player.x = gm.tableX + fx * 6.8;
    player.z = gm.tableZ + fz * 6.8;
    player.y = getSurfaceHeight(player.x, player.z) + 2.4;
    player.yaw = Math.atan2(-(gm.tableX - player.x), -(gm.tableZ - player.z));
    player.pitch = 0.02;
    resetWorldForState();
    toast("🃏 Step up to Slick Barnaby's gilded casino show-wagon and press [E] or Click to play Blackjack, Crown & Anchor, or High-Low!");
    relockPointer();
  });

  addCard("28. 🏰 Frostspire Mountaintop Citadel & Great Hall Interior", "Walk through the South Gatehouse into the fortified Courtyard, Armory, Vaulted Great Hall, Hearths & Royal Throne!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    player.x = 0; player.z = -248.5;
    player.y = getSurfaceHeight(player.x, player.z) + 2.4;
    player.yaw = 0;
    player.pitch = 0.04;
    resetWorldForState();
    toast("🏰 Walk North through the South Gatehouse into Frostspire Citadel's Courtyard and Vaulted Great Hall!");
    relockPointer();
  });

  addCard("29. ⚡ Special Powerups Showcase (6,500 Coin)", "Open the ⚡ SPECIAL shop tab to buy Double Arrows ($1000), Power Surge [F] ($2000) & Explosive Arrows ($3000)!", () => {
    state = createDefaultState(1);
    state.tutorialStep = 5;
    state.player.coins = 6500;
    state.upgrades = ["bow_ash", "bow_recurve", "flight_goose", "flight_bodkin", "focus_breath", "pow_iron"];
    const shop = ARCHERY_SHOPS[0];
    player.x = shop.wx - 8; player.z = shop.wz + 8; player.y = getSurfaceHeight(player.x, player.z) + 2.4;
    player.yaw = Math.atan2(-(shop.wx - player.x), -(shop.wz - player.z));
    resetWorldForState();
    openArcheryShop(shop);
    toast("⚡ Click the ⚡ SPECIAL tab to buy Double Arrows, Power Surge [F], and Explosive Arrows!");
  });
}
openTestBenchBtn.addEventListener("click", () => { buildTestBench(); testBenchModal.classList.remove("hidden"); });
closeTestBenchBtn.addEventListener("click", () => testBenchModal.classList.add("hidden"));

// Compass Waypoint landmark buttons (Walking-only Ring — clicking sets a ♠ Compass Waypoint, no Fast Travel!)
function renderFastTravelList() {
  if (!fastTravelList) return;
  fastTravelList.innerHTML = "";
  FAST_TRAVEL.forEach((ft, idx) => {
    const exiled = isVillageExiled(state, ft.villageKey);
    const btn = document.createElement("button");
    btn.className = "ft-btn" + (exiled ? " locked" : "");
    btn.textContent = exiled
      ? `☠ [${idx + 1}] ${ft.label} (EXILED)`
      : `♠ [${idx + 1}] ${ft.label}`;
    btn.addEventListener("click", () => {
      const [wx, wz] = toWorld(ft.dx, ft.dz);
      state.waypoint = { wx, wz };
      autoSave();
      renderMiniMap();
      toast(`♠ Compass Waypoint set: ${ft.label}`);
    });
    fastTravelList.appendChild(btn);
  });
}
renderFastTravelList();

function renderMissionsTab() {
  const coreDone = state.completedMissions.filter((id) => !id.startsWith("fin_")).length;
  const wavesDone = state.conduit?.highestWaveCleared || 0;
  missionsSummary.innerHTML = `Completed: <strong>${state.completedMissions.length}</strong> &bull; Point of No Return: <strong>${state.chosenPath ? `${state.chosenPath.toUpperCase()} LOCKED` : `${coreDone}/${POINT_OF_NO_RETURN_COUNT} contracts`}</strong> &bull; Conduit: <strong>${wavesDone}/30 Waves</strong> &bull; Side Jobs: <strong>${state.dynamicCompleted}</strong>`;
  missionsList.innerHTML = "";

  // Clear Act IV Finale Status & Auto-Launch Banner
  if (!state.endingReached) {
    const nextFin = getNextFinaleMission();
    const hasActiveFin = state.activeMissions.some((id) => id.startsWith("fin_"));
    const readyForCrossroads = !state.chosenPath && (coreDone >= POINT_OF_NO_RETURN_COUNT || wavesDone >= 30);
    const readyForNextFin = Boolean(state.chosenPath && nextFin && !hasActiveFin && (!nextFin.isGrandFinale || wavesDone >= 30));
    const banner = document.createElement("div");
    banner.className = "finale-status-banner";
    let fTitle = "⚔ ACT IV FINALE PROGRESS";
    let fSub = "";
    let fBtnLabel = null;
    let fBtnAction = null;

    if (readyForCrossroads) {
      fTitle = "⚖ READY FOR THE ACT IV CROSSROADS & FINALE!";
      fSub = wavesDone >= 30
        ? "You cleared all 30 Conduit Waves! Choose your Good or Evil path now to begin the Act IV Finale."
        : "You reached the 3/4 Point of No Return! Choose your Good or Evil path now to begin the Act IV Finale.";
      fBtnLabel = "⚖ Choose Path & Launch Finale!";
      fBtnAction = () => { closePauseMenu(); openCrossroadsModal(); };
    } else if (readyForNextFin) {
      fTitle = `★ NEXT FINALE READY: ${nextFin.title.toUpperCase()}`;
      fSub = nextFin.desc;
      fBtnLabel = "▶ Launch Finale Now";
      fBtnAction = () => { closePauseMenu(); acceptMission(nextFin); };
    } else if (state.chosenPath && nextFin?.isGrandFinale && wavesDone < 30) {
      fTitle = `⚡ GRAND FINALE SEALED (${wavesDone}/30 CONDUIT WAVES)`;
      fSub = `Clear all 30 Ethereal Trials at the Center Conduit Crater (0, 0) — ${nextFin.title} will auto-start the moment Wave 30 is beaten!`;
      fBtnLabel = "⚡ Open 30 Waves Menu";
      fBtnAction = () => switchPauseTab("waves");
    } else if (!state.chosenPath) {
      fSub = `Complete ${Math.max(0, POINT_OF_NO_RETURN_COUNT - coreDone)} more contracts (or clear all 30 Center Conduit Waves) to automatically trigger the Good vs. Evil Crossroads & Act IV Finale!`;
    } else if (hasActiveFin) {
      const actId = state.activeMissions.find((id) => id.startsWith("fin_"));
      const actM = getMissionById(actId);
      fTitle = `★ ACTIVE FINALE: ${(actM?.title || "ACT IV").toUpperCase()}`;
      fSub = `${actM?.desc || ""} (Conduit Seal: ${wavesDone}/30 Waves)`;
    }
    banner.innerHTML = `<div><div class="finale-status-title">${fTitle}</div><div class="finale-status-sub">${fSub}</div></div>`;
    if (fBtnLabel && fBtnAction) {
      const fb = document.createElement("button");
      fb.className = "start-btn";
      fb.style.padding = "9px 16px";
      fb.style.fontSize = "14px";
      fb.textContent = fBtnLabel;
      fb.addEventListener("click", fBtnAction);
      banner.appendChild(fb);
    }
    missionsList.appendChild(banner);
  }

  // Show active dynamic side-job if any
  if (state.dynamicMission) {
    const dm = state.dynamicMission;
    const row = document.createElement("div");
    row.className = "mission-row tracked";
    row.innerHTML = `<div><div class="contact-name"><span class="mission-tag neutral">SIDE JOB</span> ${dm.title} (${dm.reward} Coin)</div><div class="contact-bio">${dm.ready ? `Return to ${dm.giverName}` : dm.desc}</div></div>`;
    missionsList.appendChild(row);
  }

  for (const m of MISSIONS) {
    if (m.act4Path && state.chosenPath !== m.act4Path) continue;
    const done = state.completedMissions.includes(m.id);
    const active = state.activeMissions.includes(m.id);
    const ready = state.readyMissions.includes(m.id);
    const tracked = state.trackedMission === m.id;
    const giver = NPC_WORLD.find((n) => n.id === m.giver);
    const refused = !done && !active && giver && isGoodNpcRefusing(state, giver);

    const failed = (state.failedMissions || []).includes(m.id);
    const missingGear = !done && !active ? getMissingMissionUpgrades(m) : [];
    const status = done ? "✓ COMPLETED" : ready ? "★ READY TO TURN IN" : active ? "ACTIVE" : failed ? "✖ FAILED (RETRY)" : refused ? "LOCKED (REPUTATION TOO EVIL)" : missingGear.length > 0 ? "🔒 NEEDS BOW UPGRADE" : "AVAILABLE";
    const row = document.createElement("div");
    row.className = "mission-row" + (tracked ? " tracked" : "");
    row.innerHTML = `<div>
      <div class="contact-name">
        <span class="mission-tag ${m.alignment}">${m.alignment.toUpperCase()}</span>
        ${m.title} — 🪙 ${m.reward} Coin <span style="color:#9eb4ca;font-size:11px;">(${m.village} • ${status})</span>
      </div>
      <div class="contact-bio">${m.desc}</div>
    </div>`;

    if (active) {
      const btn = document.createElement("button");
      btn.className = "hud-btn";
      btn.textContent = tracked ? "★ Tracked" : "Track";
      btn.addEventListener("click", () => {
        state.trackedMission = m.id;
        ensureMissionSpawned(m);
        renderMissionsTab();
        toast(`Tracking: ${m.title}`);
      });
      row.appendChild(btn);
    } else if (!done && !refused && m.id !== "tut_boar") {
      const btn = document.createElement("button");
      btn.className = "hud-btn";
      btn.textContent = missingGear.length > 0 ? "🔒 Bow Upgrade Needed" : failed ? "↻ Retry Mission" : "Start Mission";
      btn.addEventListener("click", () => { closePauseMenu(); acceptMission(m); });
      row.appendChild(btn);
    }
    missionsList.appendChild(row);
  }
}

function renderContactsTab() {
  const alignInfo = getAlignmentInfo(state.alignment);
  const pct = ((state.alignment + 100) / 200) * 100;
  const regionChips = [
    ["oakhaven", "Oakhaven"], ["canopy", "Canopy"], ["sunreach", "Sunreach"], ["mirehollow", "Mirehollow"], ["frostspire", "Frostspire"],
  ].map(([k, lbl]) => {
    const attuned = (state.unlockedShrines || []).includes(`shrine_${k}`);
    const exiled = isVillageExiled(state, k);
    const wary = isVillageWary(state, k);
    const rumored = isVillageRumored(state, k);
    const rec = (state.recommendedVillages || []).includes(k);
    const jobsLeft = Math.max(0, VILLAGE_SIDE_JOB_CAP - (state.villageSideJobsDone?.[k] || 0));
    const status = exiled
      ? `<span style="color:#ff5e5e;">☠ EXILED</span>`
      : wary ? `<span style="color:#ffca6b;">⚠ WARY (Redeemable)</span>`
      : rumored ? `<span style="color:#ffb26b;">⚠ UPSET (Good Jobs Closed)</span>`
      : rec ? `<span style="color:#7dffb0;">★ RECOMMENDED</span>`
      : `${jobsLeft} side-jobs left`;
    return `<div style="background:rgba(16,24,42,0.85);border:1px solid ${exiled ? "#ff6868" : (wary || rumored) ? "#ffca6b" : rec ? "#58f2b0" : "rgba(180,200,230,0.28)"};border-radius:6px;padding:6px 9px;font-size:12px;">
      <strong style="color:#ffe49c;">${exiled ? "☠" : attuned ? "✦" : "◈"} ${lbl}</strong><br>${status}
    </div>`;
  }).join("");
  factionsPanel.innerHTML = `
    <div class="align-meter-box">
      <div class="faction-top">
        <strong style="color:${alignInfo.color};font-size:15px;">MORALITY &amp; REPUTATION: ${alignInfo.label.toUpperCase()} (${state.alignment >= 0 ? "+" : ""}${state.alignment})</strong>
        <span style="color:#b8c7dc;font-size:13px;">${state.chosenPath ? `Committed Path: ${state.chosenPath.toUpperCase()}` : `Point of No Return at ${POINT_OF_NO_RETURN_COUNT} contracts`}</span>
      </div>
      <div class="align-bar-track">
        <div class="align-marker" style="left:${pct.toFixed(1)}%;"></div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#9eb0c7;margin-bottom:8px;">
        <span style="color:#ff7878;">-100 Notorious Villain (Good Vigilantes Hunt You!)</span>
        <span>0 Freelance</span>
        <span style="color:#7dffb0;">+100 Folk Hero</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;">${regionChips}</div>
    </div>`;

  contactsGrid.innerHTML = "";
  for (const npc of NPC_WORLD) {
    const met = state.metNpcs.includes(npc.id);
    const refused = isGoodNpcRefusing(state, npc);
    const m = npc.missionId ? getMissionById(npc.missionId) : null;
    const card = document.createElement("div");
    card.className = "contact-card" + (met ? " met" : "");
    card.innerHTML = `
      <div class="contact-name">${npc.name} (${npc.village})</div>
      <div class="contact-role">${npc.isShop ? "🏹 Archery Shopkeeper" : npc.role} &bull; ${refused ? "Refuses Evil" : met ? "Met" : "Unmet"}</div>
      <div class="contact-bio">${npc.bio}${m ? `<br><strong style="color:#f7dc94;">Contract:</strong> ${m.title} (${m.reward} Coin)` : ""}</div>`;
    contactsGrid.appendChild(card);
  }
}

function renderPackTab() {
  const stats = computeBowStats(state, UPGRADES);
  const acc = state.stats.shotsFired > 0 ? Math.round((state.stats.shotsHit / state.stats.shotsFired) * 100) : 0;
  packSummary.innerHTML = `<strong>${stats.bowName}</strong> &bull; 🪙 ${state.player.coins} Coin &bull; HP ${state.player.hp}/${state.player.maxHp} &bull; Meat: ${state.player.meat} &bull; Tonics: ${state.player.tonics} &bull; Accuracy: ${acc}% (${state.stats.headshots} Headshots)`;
  packList.innerHTML = `
    <div class="contact-card met">
      <div class="contact-name">🏹 Current Bow Performance</div>
      <div class="contact-bio">
        Attack Power: <strong>${stats.damage} dmg</strong> (Crit ${stats.critMult.toFixed(1)}×)<br>
        Melee Bash: <strong>${stats.meleeDamage} dmg</strong><br>
        Arrow Speed: <strong>${stats.speed} m/s</strong> &bull; Gravity Drop: <strong>${stats.gravity.toFixed(1)}</strong><br>
        Aim Precision: <strong>Pinpoint (Arc by Speed)</strong><br>
        Draw Slow-Mo: <strong>${Math.round(stats.slowMo * 100)}% speed (${stats.drawZoom.toFixed(2)}× zoom &bull; ${stats.focusMax}s Focus Meter)</strong>
      </div>
    </div>
    <div class="contact-card met">
      <div class="contact-name">⚡ Special Powerups &amp; Path Unlocks</div>
      <div class="contact-bio">
        Double Arrows: <strong>${stats.doubleArrows ? "OWNED (2× Paired Shot)" : "Available at Shop (1000 Coin)"}</strong><br>
        Power Surge [${formatKey(settings.keys.surge)}]: <strong>${stats.hasPowerSurge ? "OWNED (360° Knockback • 30s)" : "Available at Shop (2000 Coin)"}</strong><br>
        Explosive Arrows: <strong>${stats.explosiveArrows ? "OWNED (Fiery Blast AoE)" : "Available at Shop (3000 Coin)"}</strong><br>
        Sunfeather Greatbow ★ (Good Path): <strong>${state.hasSunfeatherBow ? "UNLOCKED" : "Locked"}</strong><br>
        Shadow Cloak [${formatKey(settings.keys.cloak)}] (Evil Path): <strong>${state.hasCloak ? "UNLOCKED (10s unseen)" : "Locked"}</strong><br>
        Upgrades Owned: <strong>${state.upgrades.length} / ${UPGRADES.upgrades.length}</strong>
      </div>
    </div>
  `;
  for (const uId of state.upgrades) {
    const u = UPGRADES.upgrades.find((x) => x.id === uId);
    if (!u) continue;
    const card = document.createElement("div");
    card.className = "contact-card met";
    card.innerHTML = `<div class="contact-name">✓ ${u.name}</div><div class="contact-bio">${u.statsText}</div>`;
    packList.appendChild(card);
  }
}

const KEY_LABELS = [
  ["bow", "Bow (Hold Draw & Release)"], ["melee", "Melee Bow Swing"],
  ["forward", "Move Forward"], ["back", "Move Backward"], ["left", "Strafe Left"], ["right", "Strafe Right"],
  ["jog", "Sprint"], ["jump", "Jump"], ["interact", "Interact / Shop / Campfire"], ["heal", "Heal (Meat / Tonic)"],
  ["cloak", "Shadow Cloak (Evil)"], ["surge", "Power Surge Shockwave"], ["cancel", "Cancel Bow Draw"], ["zoom", "Telescope Zoom"],
  ["lantern", "Toggle Lantern"], ["time", "Toggle Day / Night"], ["menu", "Pause / Map / Missions"],
];
let listeningAction = null;
function formatKey(k) {
  if (k === "mouse0") return "Left-Click";
  if (k === "mouse1") return "Middle-Click";
  if (k === "mouse2") return "Right-Click";
  if (k === " ") return "Space";
  if (k === "escape") return "Esc";
  if (k === "shift") return "Shift";
  return k.toUpperCase();
}

function syncSettingsUI() {
  invertYBtn.textContent = settings.invertY ? "ON" : "OFF";
  invertYBtn.classList.toggle("active", settings.invertY);
  headBobBtn.textContent = settings.headBob ? "ON" : "OFF";
  headBobBtn.classList.toggle("active", settings.headBob);
  audioBtn.textContent = settings.audio ? "ON" : "OFF";
  audioBtn.classList.toggle("active", settings.audio);
  if (musicBtn) {
    musicBtn.textContent = settings.music ? "ON" : "OFF";
    musicBtn.classList.toggle("active", settings.music);
  }
  if (musicVolSlider && musicVolVal) {
    const mv = Math.max(0, Math.min(1, Number(settings.musicVolume ?? 0.14)));
    musicVolSlider.value = mv;
    musicVolSlider.disabled = !settings.music;
    musicVolVal.textContent = settings.music ? `${Math.round(mv * 100)}%` : "MUTED";
  }
  sensSlider.value = settings.sensitivity; sensVal.textContent = `${settings.sensitivity.toFixed(1)}×`;
  fovSlider.value = settings.fov; fovVal.textContent = `${settings.fov}°`;
  hudKeyLantern.textContent = formatKey(settings.keys.lantern);
  hudKeyTime.textContent = formatKey(settings.keys.time);
  hudKeyMenu.textContent = formatKey(settings.keys.menu);
  controlsLegend.innerHTML = `
    <span><span class="keycap">Hold ${formatKey(settings.keys.bow)}</span> Bow</span>
    <span><span class="keycap">${formatKey(settings.keys.melee)}</span> Melee</span>
    <span><span class="keycap">${formatKey(settings.keys.interact)}</span> Talk/Shop</span>
    <span><span class="keycap">${formatKey(settings.keys.heal)}</span> Heal</span>
    <span><span class="keycap">${formatKey(settings.keys.zoom)}</span> Scope</span>`;
  keybindList.innerHTML = "";
  for (const [act, label] of KEY_LABELS) {
    const row = document.createElement("div"); row.className = "keybind-row";
    const btn = document.createElement("button");
    btn.className = "keybind-btn" + (listeningAction === act ? " listening" : "");
    btn.textContent = listeningAction === act ? "Press Key / Click..." : formatKey(settings.keys[act]);
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      listeningAction = act;
      listenStartedAt = performance.now();
      syncSettingsUI();
    });
    row.innerHTML = `<span>${label}</span>`; row.appendChild(btn); keybindList.appendChild(row);
  }
}

invertYBtn.addEventListener("click", () => { settings.invertY = !settings.invertY; saveSettings(); syncSettingsUI(); });
headBobBtn.addEventListener("click", () => { settings.headBob = !settings.headBob; saveSettings(); syncSettingsUI(); });
audioBtn.addEventListener("click", () => { settings.audio = !settings.audio; if (!settings.audio && !wolfAttackAudio.paused) wolfAttackAudio.pause(); saveSettings(); syncSettingsUI(); SoundFX.tick(520); });
if (musicBtn) {
  musicBtn.addEventListener("click", () => {
    settings.music = !settings.music;
    saveSettings();
    syncSettingsUI();
    MusicManager.syncMusicSetting(true);
    SoundFX.tick(520);
  });
}
if (musicVolSlider) {
  musicVolSlider.addEventListener("input", () => {
    settings.musicVolume = parseFloat(musicVolSlider.value);
    saveSettings();
    syncSettingsUI();
    MusicManager.syncMusicSetting(true);
  });
}
sensSlider.addEventListener("input", () => { settings.sensitivity = parseFloat(sensSlider.value); saveSettings(); syncSettingsUI(); });
fovSlider.addEventListener("input", () => { settings.fov = parseInt(fovSlider.value, 10); saveSettings(); syncSettingsUI(); });
resetKeysBtn.addEventListener("click", () => { settings = structuredClone(DEFAULT_SETTINGS); saveSettings(); syncSettingsUI(); MusicManager.syncMusicSetting(true); });

function openPauseMenu(tab = "map") {
  pauseOpen = true;
  combat.bow.drawing = false;
  combat.bow.charge = 0;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  pauseOverlay.classList.remove("hidden");
  switchPauseTab(tab);
}
function closePauseMenu() {
  pauseOpen = false;
  listeningAction = null;
  pauseOverlay.classList.add("hidden");
  if (!startOverlay.classList.contains("hidden")) renderTitleSlots();
  else relockPointer();
}
let testMissionFilter = "all";

function launchTestMission(m) {
  if (!m) return;
  closePauseMenu();
  if (conduitSession) exitConduitToOverworld();
  if (demonSession) exitDemonBossToOverworld();

  if (m.id === "tut_boar") {
    state.tutorialStep = 0;
    state.completedMissions = state.completedMissions.filter((id) => id !== "tut_boar");
    state.activeMissions = state.activeMissions.filter((id) => id !== "tut_boar");
    state.readyMissions = state.readyMissions.filter((id) => id !== "tut_boar");
    player.x = tutStartX; player.z = tutStartZ;
    player.y = getSurfaceHeight(player.x, player.z) + 2.4;
    player.yaw = TUT_START_YAW; player.pitch = -0.02;
    resetWorldForState();
    runBoarHuntTutorial();
    return;
  }

  // Ensure mission isn't blocked by prior completion, missing upgrades, or path locks
  state.tutorialStep = 5;
  state.endingReached = null;
  state.completedMissions = state.completedMissions.filter((id) => id !== m.id);
  state.activeMissions = state.activeMissions.filter((id) => id !== m.id);
  state.readyMissions = state.readyMissions.filter((id) => id !== m.id);
  state.failedMissions = (state.failedMissions || []).filter((id) => id !== m.id);
  clearMissionSpawns(m.id);

  if (m.act4Path === "good") {
    state.chosenPath = "good";
    state.hasSunfeatherBow = true;
    state.alignment = Math.max(state.alignment, 65);
  } else if (m.act4Path === "evil") {
    state.chosenPath = "evil";
    state.hasCloak = true;
    state.alignment = Math.min(state.alignment, -72);
  }
  if (m.isGrandFinale) {
    if (!state.conduit) state.conduit = { highestWaveCleared: 30, bestScores: {}, totalCoinsEarned: 0 };
    state.conduit.highestWaveCleared = 30;
  }
  if (Array.isArray(m.requiredUpgrades)) {
    for (const reqId of m.requiredUpgrades) {
      if (!state.upgrades.includes(reqId)) state.upgrades.push(reqId);
    }
  }
  if (m.type === "night_signal") {
    player.isNight = true; player.dayLight = 0.0; player.cycleSec = 700;
  }

  // Compute smart starting vantage position near the mission's action point
  let focusX = 0, focusZ = 0, spawnX = player.x, spawnZ = player.z;
  const giver = NPC_WORLD.find((n) => n.id === m.giver);

  if (m.type === "boss_finale") {
    const [cx, cz] = toWorld(0, 21);
    spawnX = cx; spawnZ = cz;
    focusX = 0; focusZ = 0;
  } else if (m.type === "escort" && giver) {
    spawnX = giver.wx + 5; spawnZ = giver.wz + 5;
    focusX = giver.wx; focusZ = giver.wz;
  } else if (m.type === "duel_shoot" && giver) {
    spawnX = giver.homeX + 3; spawnZ = giver.homeZ + 3;
    focusX = giver.homeX; focusZ = giver.homeZ;
  } else if (m.type === "shrines") {
    const sr = VILLAGE_SHRINES[0];
    spawnX = sr.wx - 8; spawnZ = sr.wz + 8;
    focusX = sr.wx; focusZ = sr.wz;
  } else if (m.type === "investigate" && Array.isArray(m.leads) && m.leads[0]) {
    const [lx, lz] = toWorld(m.leads[0].dx, m.leads[0].dz);
    spawnX = lx - 8; spawnZ = lz + 8;
    focusX = lx; focusZ = lz;
  } else if ((m.type === "tail" || m.type === "bird_courier") && m.startDx !== undefined) {
    const [sx, sz] = toWorld(m.startDx, m.startDz);
    spawnX = sx - 14; spawnZ = sz + 14;
    focusX = sx; focusZ = sz;
  } else if (m.targetDx !== undefined && m.targetDz !== undefined) {
    const [tx, tz] = toWorld(m.targetDx, m.targetDz);
    const offset = m.type === "ambush_wait" ? 8 : (m.type === "deliver" || m.type === "find") ? 14 : 32;
    spawnX = Math.max(-HALF + 26, Math.min(HALF - 26, tx - offset * 0.72));
    spawnZ = Math.max(-HALF + 26, Math.min(HALF - 26, tz + offset * 0.72));
    focusX = tx; focusZ = tz;
  } else if (giver) {
    spawnX = giver.wx + 5; spawnZ = giver.wz + 5;
    focusX = giver.wx; focusZ = giver.wz;
  }

  player.x = spawnX;
  player.z = spawnZ;
  player.y = getSurfaceHeight(spawnX, spawnZ) + 2.4;
  player.vy = 0;
  player.onGround = true;
  player.yaw = Math.atan2(-(focusX - spawnX), -(focusZ - spawnZ));
  player.pitch = m.type === "bird_courier" || m.type === "tree_shoot" ? 0.14 : 0.0;

  acceptMission(m);
}

function renderTestSuiteTab() {
  if (!testSuiteContainer || !isTestBenchMode) return;
  const stats = computeBowStats(state, UPGRADES);
  const ownedSet = new Set(state.upgrades || []);
  const wavesDone = state.conduit?.highestWaveCleared || 0;

  testSuiteContainer.innerHTML = "";

  // 1) Top Hero Bar: Live Coin & Quick Actions (+5,000 Coin!)
  const hero = document.createElement("div");
  hero.className = "ts-hero-bar";
  hero.innerHTML = `
    <div>
      <div class="ts-hero-title">🛠 SPARROW DEVELOPER TEST SUITE (T + E MODE &bull; SAVES PROTECTED)</div>
      <div class="ts-hero-sub">
        🪙 <strong>${state.player.coins.toLocaleString()} Coin</strong> &bull;
        🏹 <strong>${stats.bowName}</strong> (${stats.damage} dmg, ${stats.speed} m/s) &bull;
        ⚡ Conduit: <strong>${wavesDone}/30</strong>
      </div>
    </div>
    <div class="ts-quick-actions">
      <button id="tsAdd5kBtn" class="ts-coin-btn">+🪙 5,000 Coin</button>
      <button id="tsZeroCoinBtn" class="hud-btn ts-zero-btn">🪙 Drop to $0</button>
      <button id="tsFullHealBtn" class="hud-btn">❤ Full HP + 50 Shield</button>
      <button id="tsUnlockWavesBtn" class="hud-btn">⚡ Unlock 30 Waves</button>
      <button id="tsCalmTownsBtn" class="hud-btn">🕊 Calm Villages</button>
      <button id="tsOpenShopBtn" class="hud-btn">🏹 Open Shop</button>
      <button id="tsCrossroadsBtn" class="hud-btn">⚖ Crossroads</button>
      <button id="tsWavesTabBtn" class="hud-btn">⚡ Test Waves 1–30</button>
    </div>
  `;
  testSuiteContainer.appendChild(hero);

  hero.querySelector("#tsAdd5kBtn").addEventListener("click", () => {
    state.player.coins += 5000;
    state.stats.coinsEarned += 5000;
    SoundFX.chime(840, 0.25);
    toast(`+🪙 5,000 Coin added! Purse: ${state.player.coins.toLocaleString()} Coin`);
    renderTestSuiteTab();
  });
  hero.querySelector("#tsZeroCoinBtn").addEventListener("click", () => {
    state.player.coins = 0;
    SoundFX.tick(280);
    toast("🪙 Purse dropped to $0 (0 Coin).");
    renderTestSuiteTab();
  });
  hero.querySelector("#tsFullHealBtn").addEventListener("click", () => {
    state.player.hp = state.player.maxHp;
    state.player.shield = state.player.maxShield || 50;
    state.player.tonics = Math.max(state.player.tonics, 5);
    state.player.meat = Math.max(state.player.meat, 5);
    SoundFX.shrineBless();
    toast("❤ Restored Full HP + 50 Shield + 5 Tonics & 5 Meat!");
    renderTestSuiteTab();
  });
  hero.querySelector("#tsUnlockWavesBtn").addEventListener("click", () => {
    if (!state.conduit) state.conduit = { highestWaveCleared: 30, bestScores: {}, totalCoinsEarned: 0 };
    state.conduit.highestWaveCleared = 30;
    SoundFX.killChord();
    toast("⚡ All 30 Conduit Waves unlocked!");
    renderTestSuiteTab();
  });
  hero.querySelector("#tsCalmTownsBtn").addEventListener("click", () => {
    hostileVillages.clear();
    state.villageHeat = {};
    state.villageOffenses = {};
    for (const n of NPC_WORLD) { n.provoked = false; n.crimeCounted = false; n.hp = n.maxHp; }
    for (const bg of BACKGROUND_NPCS) { bg.provoked = false; bg.crimeCounted = false; bg.hp = bg.maxHp; bg.dead = false; }
    SoundFX.chime(600, 0.2);
    toast("🕊 All villages calmed & hostility reset!");
  });
  hero.querySelector("#tsOpenShopBtn").addEventListener("click", () => {
    closePauseMenu();
    openArcheryShop(ARCHERY_SHOPS[0]);
  });
  hero.querySelector("#tsCrossroadsBtn").addEventListener("click", () => {
    closePauseMenu();
    openCrossroadsModal();
  });
  hero.querySelector("#tsWavesTabBtn").addEventListener("click", () => switchPauseTab("waves"));

  // 2) Weapons, Upgrades & Special Powers Lab
  const gearSec = document.createElement("div");
  gearSec.className = "ts-section";
  gearSec.innerHTML = `
    <div class="ts-sec-head">
      <span class="ts-sec-title">🏹 TEST ALL WEAPONS, UPGRADES &amp; SPECIAL POWERS</span>
      <div class="ts-quick-actions">
        <button id="tsEquipAllBtn" class="hud-btn" style="border-color:#ffe27a;color:#ffe89c;">★ Equip ALL Weapons &amp; Powers</button>
        <button id="tsResetGearBtn" class="hud-btn">↺ Reset to Starter Bow</button>
      </div>
    </div>
    <div id="tsBowFramesRow" class="ts-chip-row"><div class="ts-chip-lbl">BOW FRAMES (CLICK TO EQUIP)</div></div>
    <div id="tsSpecialRow" class="ts-chip-row"><div class="ts-chip-lbl">SPECIAL POWERUPS &amp; PATH ABILITIES (CLICK TO TOGGLE)</div></div>
    <div id="tsCoreUpRow" class="ts-chip-row"><div class="ts-chip-lbl">ARROW FLIGHT, FOCUS SLOW-MO &amp; ATTACK POWER (CLICK TO TOGGLE)</div></div>
  `;
  testSuiteContainer.appendChild(gearSec);

  gearSec.querySelector("#tsEquipAllBtn").addEventListener("click", () => {
    state.upgrades = UPGRADES.upgrades.map((u) => u.id);
    state.hasSunfeatherBow = true;
    state.hasCloak = true;
    SoundFX.killChord();
    toast("★ Equipped EVERY bow, upgrade, Sunfeather Greatbow, Shadow Cloak [Q] & all 3 Special Powerups!");
    renderTestSuiteTab();
  });
  gearSec.querySelector("#tsResetGearBtn").addEventListener("click", () => {
    state.upgrades = [];
    state.hasSunfeatherBow = false;
    state.hasCloak = false;
    SoundFX.tick(340);
    toast("↺ Reset to Homemade Willow Bow (Starter Gear).");
    renderTestSuiteTab();
  });

  const bowRow = gearSec.querySelector("#tsBowFramesRow");
  const bowTiers = [
    { label: "0. Homemade Willow (Starter)", tier: 0, ids: [], sun: false },
    { label: "1. Hunter's Ash Bow", tier: 1, ids: ["bow_ash"], sun: false },
    { label: "2. Ranger's Recurve Bow", tier: 2, ids: ["bow_ash", "bow_recurve"], sun: false },
    { label: "3. Composite Warbow", tier: 3, ids: ["bow_ash", "bow_recurve", "bow_composite"], sun: false },
    { label: "★ Sunfeather Greatbow (Good)", tier: 4, ids: ["bow_ash", "bow_recurve", "bow_composite"], sun: true, legend: true },
  ];
  for (const bt of bowTiers) {
    const b = document.createElement("button");
    b.className = "ts-gear-btn" + (bt.legend ? " legend" : "") + (stats.bowTier === bt.tier ? " on" : "");
    b.textContent = (stats.bowTier === bt.tier ? "✓ " : "") + bt.label;
    b.addEventListener("click", () => {
      state.upgrades = state.upgrades.filter((id) => !id.startsWith("bow_"));
      for (const id of bt.ids) state.upgrades.push(id);
      state.hasSunfeatherBow = bt.sun;
      SoundFX.tick(580);
      toast(`🏹 Equipped: ${computeBowStats(state, UPGRADES).bowName}`);
      renderTestSuiteTab();
    });
    bowRow.appendChild(b);
  }

  const spRow = gearSec.querySelector("#tsSpecialRow");
  const toggleUpgrade = (id, label) => {
    if (state.upgrades.includes(id)) {
      state.upgrades = state.upgrades.filter((x) => x !== id);
      toast(`Removed: ${label}`);
    } else {
      state.upgrades.push(id);
      SoundFX.chime(660, 0.16);
      toast(`Equipped: ${label}`);
    }
    renderTestSuiteTab();
  };
  for (const u of UPGRADES.upgrades.filter((x) => x.category === "special")) {
    const isOn = ownedSet.has(u.id);
    const b = document.createElement("button");
    b.className = "ts-gear-btn special" + (isOn ? " on" : "");
    b.textContent = `${isOn ? "✓ " : ""}⚡ ${u.name} (${u.price}c)`;
    b.addEventListener("click", () => toggleUpgrade(u.id, u.name));
    spRow.appendChild(b);
  }
  const cloakBtn = document.createElement("button");
  cloakBtn.className = "ts-gear-btn special" + (state.hasCloak ? " on" : "");
  cloakBtn.textContent = `${state.hasCloak ? "✓ " : ""}👁 Shadow Cloak [Q] (Evil)`;
  cloakBtn.addEventListener("click", () => {
    state.hasCloak = !state.hasCloak;
    SoundFX.cloak();
    toast(state.hasCloak ? "👁 Shadow Cloak [Q] enabled!" : "Shadow Cloak disabled.");
    renderTestSuiteTab();
  });
  spRow.appendChild(cloakBtn);

  const coreRow = gearSec.querySelector("#tsCoreUpRow");
  for (const u of UPGRADES.upgrades.filter((x) => x.category !== "bow" && x.category !== "special")) {
    const isOn = ownedSet.has(u.id);
    const b = document.createElement("button");
    b.className = "ts-gear-btn" + (isOn ? " on" : "");
    b.textContent = `${isOn ? "✓ " : ""}${u.name}`;
    b.addEventListener("click", () => toggleUpgrade(u.id, u.name));
    coreRow.appendChild(b);
  }

  // 3) Test ALL Missions (All 39 Handcrafted Missions with Filter & 1-Click Warp + Launch!)
  const missSec = document.createElement("div");
  missSec.className = "ts-section";
  const filters = [
    ["all", `All (${MISSIONS.length})`],
    ["good", "Good"],
    ["neutral", "Neutral"],
    ["evil", "Evil"],
    ["act4", "Act IV Finales"],
    ["specialty", "Specialty / Tricks"],
  ];
  const specTypes = new Set(["duel_shoot", "coven_choice", "investigate", "ambush_wait", "rope_cut", "night_signal", "sabotage", "bird_courier", "village_siege", "shrines", "tail", "scout", "escort", "tree_shoot"]);
  const filtered = MISSIONS.filter((m) => {
    if (testMissionFilter === "all") return true;
    if (testMissionFilter === "good") return m.alignment === "good" && !m.act4Path;
    if (testMissionFilter === "neutral") return m.alignment === "neutral" && !m.act4Path;
    if (testMissionFilter === "evil") return m.alignment === "evil" && !m.act4Path;
    if (testMissionFilter === "act4") return Boolean(m.act4Path);
    if (testMissionFilter === "specialty") return specTypes.has(m.type);
    return true;
  });

  missSec.innerHTML = `
    <div class="ts-sec-head">
      <span class="ts-sec-title">📜 TEST ALL MISSIONS (${filtered.length} SHOWN) — 1-CLICK WARP &amp; LAUNCH</span>
      <div id="tsFilterBar" class="ts-filter-bar"></div>
    </div>
    <div id="tsMissionGrid" class="ts-mission-grid"></div>
  `;
  testSuiteContainer.appendChild(missSec);

  const fBar = missSec.querySelector("#tsFilterBar");
  for (const [fKey, fLbl] of filters) {
    const fb = document.createElement("button");
    fb.className = "ts-filter-btn" + (testMissionFilter === fKey ? " active" : "");
    fb.textContent = fLbl;
    fb.addEventListener("click", () => { testMissionFilter = fKey; renderTestSuiteTab(); });
    fBar.appendChild(fb);
  }
  const mGrid = missSec.querySelector("#tsMissionGrid");
  for (const m of filtered) {
    const card = document.createElement("div");
    card.className = "ts-mission-card";
    card.innerHTML = `
      <div class="ts-m-info">
        <div class="ts-m-title"><span class="mission-tag ${m.alignment}">${m.act4Path ? `ACT IV ${m.act4Path.toUpperCase()}` : m.alignment.toUpperCase()}</span>${m.title}</div>
        <div class="ts-m-meta">${m.village} &bull; ${m.type} &bull; 🪙 ${m.reward}c</div>
      </div>
      <button class="ts-go-btn">▶ Warp &amp; Start</button>
    `;
    card.querySelector(".ts-go-btn").addEventListener("click", () => launchTestMission(m));
    mGrid.appendChild(card);
  }

  // 4) All 29 Curated Test Bench Scenarios (Waves, Bosses, Cutscenes, Interior, Gambling, etc.)
  const scenSec = document.createElement("div");
  scenSec.className = "ts-section";
  scenSec.innerHTML = `
    <div class="ts-sec-head">
      <span class="ts-sec-title">🧪 CURATED WORLD, BOSS, CUTSCENE &amp; CONDUIT SCENARIOS (29 PRESETS)</span>
    </div>
    <div id="tsScenarioGrid" class="ts-scenario-grid"></div>
  `;
  testSuiteContainer.appendChild(scenSec);
  buildTestBench(scenSec.querySelector("#tsScenarioGrid"), false);
}

function renderWavesTab() {
  if (!wavesTestGrid) return;
  const highest = state.conduit?.highestWaveCleared || 0;
  if (waveAutoEquipWrap) waveAutoEquipWrap.classList.toggle("hidden", !isTestBenchMode);
  if (wavesToolbarNote) {
    wavesToolbarNote.textContent = isTestBenchMode
      ? "TEST MODE: Click any of the 30 Ethereal Range waves & 3 Moving Astral Platforms (Waves 10, 20, 30) to jump straight in!"
      : "Visit the Great Conduit Portal at the Center Crater (0, 0) to challenge unlocked waves and shatter the Conduit Seal!";
  }
  wavesSummaryTitle.innerHTML = `CONDUIT SEAL PROGRESS: <span style="color:#9beeff;">${highest} / 30 WAVES CLEARED</span>${highest >= 30 ? ' &bull; <span style="color:#7dffb0;">★ SEAL SHATTERED!</span>' : ""}${conduitSession ? ' &bull; <button id="exitConduitNowBtn" class="hud-btn" style="padding:3px 10px;font-size:12px;margin-left:8px;">✦ Exit Ethereal Realm to Overworld</button>' : ""}`;
  const exitBtn = document.getElementById("exitConduitNowBtn");
  if (exitBtn) {
    exitBtn.addEventListener("click", () => { closePauseMenu(); exitConduitToOverworld(); });
  }

  wavesTestGrid.innerHTML = "";
  for (let rId = 1; rId <= 6; rId++) {
    const realm = ETHEREAL_REALMS[rId];
    const bandWaves = CONDUIT_WAVES.filter((w) => w.realm === rId);
    const band = document.createElement("div");
    band.innerHTML = `<div class="realm-band-hdr" style="color:${realm.accent};">${realm.badge} — ${realm.name.toUpperCase()}</div>`;
    const row = document.createElement("div");
    row.className = "realm-waves-row";

    for (const wDef of bandWaves) {
      const cleared = highest >= wDef.wave;
      const unlocked = wDef.wave <= highest + 1;
      const missing = getMissingWaveUpgrades(state, wDef);
      const tile = document.createElement("button");
      tile.className = "wave-tile" + (wDef.isMoving ? " train" : "") + (cleared ? " cleared" : "");
      tile.innerHTML = `
        <div class="wave-tile-top">
          <span>${wDef.isMoving ? "✦ " : ""}W${wDef.wave}</span>
          <span>${cleared ? "✓" : `${wDef.duration}s`}</span>
        </div>
        <div class="wave-tile-name">${wDef.title.replace(/^ASTRAL DRIFT [IV]+:\s*/i, "")}</div>
        <div class="wave-tile-meta">${wDef.twistTag} &bull; Goal ${wDef.passQuota}/${wDef.totalTargets}</div>
        <div class="wave-tile-req">${wDef.requiredUpgrades.length === 0 ? "Starter Bow OK" : missing.length === 0 ? "✓ Upgrades Ready" : `Needs ${wDef.requiredUpgrades.length} upgrades`}</div>
      `;
      tile.addEventListener("click", () => {
        if (isTestBenchMode) {
          const autoUp = Boolean(waveAutoEquipChk?.checked);
          closePauseMenu();
          if (conduitSession) startConduitWaveDirect(wDef.wave, { testMode: true, autoUpgrades: autoUp });
          else enterConduitFromOverworld(wDef.wave, { testMode: true, autoUpgrades: autoUp });
          return;
        }
        // Public mode: no teleport/auto-equip cheat — allow launching unlocked waves only when already inside the Conduit!
        if (!conduitSession) {
          state.waypoint = { wx: 0, wz: 0 };
          autoSave();
          toast("⚡ Travel to the Great Conduit Portal at Center Crater (0, 0) to enter the Ethereal Trials! (♠ Waypoint set)");
          return;
        }
        if (!unlocked) {
          SoundFX.decoyBuzz();
          toast(`🔒 Clear Wave ${highest + 1} first to unlock Wave ${wDef.wave}!`);
          return;
        }
        if (missing.length > 0) {
          SoundFX.decoyBuzz();
          toast(`🔒 Wave ${wDef.wave} requires ${missing.length} more Archery Shop upgrade${missing.length > 1 ? "s" : ""}!`);
          return;
        }
        closePauseMenu();
        startConduitWaveDirect(wDef.wave, { testMode: false, autoUpgrades: false });
      });
      row.appendChild(tile);
    }
    band.appendChild(row);
    wavesTestGrid.appendChild(band);
  }
}

function switchPauseTab(tab) {
  const onTitle = !startOverlay.classList.contains("hidden");
  if (tab === "test" && !isTestBenchMode) tab = "map";
  pauseTabBtns.forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
    if (onTitle) b.classList.toggle("hidden", b.dataset.tab !== "settings");
    else if (b.dataset.tab === "test") b.classList.toggle("hidden", !isTestBenchMode);
    else b.classList.remove("hidden");
  });
  for (const t of ["map", "missions", "contacts", "pack", "waves", "settings", "test"]) {
    const el = document.getElementById(`pane-${t}`);
    if (el) el.classList.toggle("hidden", t !== tab);
  }
  if (tab === "map") { renderMiniMap(); renderFastTravelList(); }
  if (tab === "missions") renderMissionsTab();
  if (tab === "contacts") renderContactsTab();
  if (tab === "pack") renderPackTab();
  if (tab === "waves") renderWavesTab();
  if (tab === "settings") syncSettingsUI();
  if (tab === "test") renderTestSuiteTab();
}
pauseTabBtns.forEach((b) => b.addEventListener("click", () => switchPauseTab(b.dataset.tab)));
pauseCloseBtn.addEventListener("click", closePauseMenu);
menuBtn.addEventListener("click", () => (pauseOpen ? closePauseMenu() : openPauseMenu("map")));

// ---------------------------------------------------------------------------
// Input: Mouse Look, Bow Draw/Fire, Right-Click Melee, Keyboard
// ---------------------------------------------------------------------------
const keys = {};
const codeKeys = {};
const lastTestKeyAt = { t: 0, e: 0 };
let lastMouseX = null, lastMouseY = null;
let wasPointerLocked = false;

function isTestChordActive() {
  const nowMs = performance.now();
  const hasT = Boolean(keys["t"] || codeKeys["KeyT"] || (nowMs - lastTestKeyAt.t) < 2500);
  const hasE = Boolean(keys["e"] || codeKeys["KeyE"] || (nowMs - lastTestKeyAt.e) < 2500);
  return hasT && hasE;
}
function syncTestModeArmedPill() {
  if (!testModeArmedPill) return;
  const onTitle = !startOverlay.classList.contains("hidden");
  testModeArmedPill.classList.toggle("hidden", !(onTitle && isTestChordActive()));
}
// Ensure keyboard events reach Sparrow immediately (including when embedded in an iframe on arcadegrenade.com!)
try { window.focus(); } catch {}
if (startOverlay) {
  startOverlay.addEventListener("pointerenter", () => { try { window.focus(); } catch {} });
  startOverlay.addEventListener("pointerdown", () => { try { window.focus(); } catch {} });
}

document.addEventListener("pointerlockchange", () => {
  const locked = document.pointerLockElement === canvas;
  if (locked && isUiBlocking()) {
    document.exitPointerLock();
    wasPointerLocked = false;
    return;
  }
  if (wasPointerLocked && !locked && !isUiBlocking() && !(conduitSession && conduitSession.finished) && !(demonSession && demonSession.finished)) {
    openPauseMenu("map");
  }
  wasPointerLocked = locked;
});

function beginBowDrawInput() {
  if (state.tutorialStep === 1) return; // On-rails Step 1: spot boar first!
  const waitDuel = combat.duels.find((d) => d.turn !== "approach" && d.turn !== "player" && d.turn !== "done" && Math.hypot(player.x - d.lineX, player.z - d.lineZ) < 18);
  if (waitDuel) {
    toast(`Hold fire! Wait for ${waitDuel.npcName}'s shot to finish...`);
    return;
  }
  if (combat.bow.meleeTimer <= 0 && !combat.bow.drawing) {
    combat.bow.drawing = true;
    SoundFX.bowDraw();
  }
}

function releaseBowDrawInput() {
  if (!combat.bow.drawing) return;
  if (isUiBlocking()) {
    combat.bow.drawing = false;
    combat.bow.charge = 0;
    return;
  }
  // During the opening on-rails tutorial, nudge for a full draw so players learn full bow power;
  // everywhere else, you can release at ANY draw amount (velocity & attack power scale directly with draw!)
  if (state.tutorialStep === 2 && combat.bow.charge < 0.85) {
    combat.bow.drawing = false;
    combat.bow.charge = 0;
    SoundFX.tick(240);
    toast("Hold to draw your bow all the way back before releasing!");
    return;
  }
  firePlayerArrow();
}

function triggerMeleeInput() {
  if (isOnRailsTutorial()) return; // Focused on-rails bow tutorial!
  performMeleeSwing();
}

// Allow rebinding mouse buttons (Left-Click / Right-Click / Middle-Click) in Settings!
window.addEventListener("contextmenu", (e) => { if (listeningAction) e.preventDefault(); });
window.addEventListener("mousedown", (e) => {
  if (listeningAction && performance.now() - listenStartedAt > 120) {
    e.preventDefault();
    e.stopPropagation();
    settings.keys[listeningAction] = `mouse${e.button}`;
    listeningAction = null;
    saveSettings();
    syncSettingsUI();
    return;
  }
}, true);

canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("mousedown", (e) => {
  if (introSeq?.phase === "title_zoom" && introSeq.t > 1.2) {
    finishTitleRevealCutscene();
    return;
  }
  if (portalWarp && portalWarp.t > 0.6) {
    finishPortalWarp();
    return;
  }
  if (fieldPayoffSeq && fieldPayoffSeq.t > 0.35) {
    finishFieldPayoffRunner();
    return;
  }
  if (isUiBlocking()) return;
  // Clicking an Archery Shop Hut, Roadside Gambler, Village Sanctuary Shrine, Center Conduit Portal, or Mirehollow Monolith interacts right away!
  if (e.button === 0 && !isOnRailsTutorial() && !conduitSession && !demonSession) {
    const near = getNearbyTarget();
    if (near && (near.kind === "shop_hut" || near.kind === "roadside_gambler" || near.kind === "sanctuary_shrine" || near.kind === "conduit_portal" || near.kind === "mire_monolith")) {
      openNpcDialogue(near);
      return;
    }
  }
  if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
    try { canvas.focus(); Promise.resolve(canvas.requestPointerLock()).catch(() => {}); } catch {}
  }
  const mKey = `mouse${e.button}`;
  if (settings.keys.bow === mKey) {
    beginBowDrawInput();
  } else if (settings.keys.melee === mKey) {
    triggerMeleeInput();
  }
  lastMouseX = e.clientX; lastMouseY = e.clientY;
});

window.addEventListener("mouseup", (e) => {
  const mKey = `mouse${e.button}`;
  if (settings.keys.bow === mKey) {
    releaseBowDrawInput();
  }
});

window.addEventListener("blur", () => {
  lastMouseX = null; lastMouseY = null; combat.bow.drawing = false; combat.bow.charge = 0;
  for (const k in keys) keys[k] = false;
  for (const c in codeKeys) codeKeys[c] = false;
  syncTestModeArmedPill();
});
document.addEventListener("mouseleave", () => { lastMouseX = null; lastMouseY = null; });

window.addEventListener("mousemove", (e) => {
  if (portalWarp) {
    const ySign = settings.invertY ? -1 : 1, sens = settings.sensitivity;
    const locked = document.pointerLockElement === canvas || document.pointerLockElement === document.body;
    if (locked) {
      portalWarp.yaw -= e.movementX * 0.0024 * sens;
      portalWarp.pitch = Math.max(-1.1, Math.min(1.1, portalWarp.pitch - e.movementY * 0.0022 * sens * ySign));
    }
    return;
  }
  if (isUiBlocking()) { lastMouseX = null; lastMouseY = null; return; }
  const ySign = settings.invertY ? -1 : 1, sens = settings.sensitivity;
  const bowStats = computeBowStats(state, UPGRADES);
  const zoomSens = combat.bow.drawing && combat.focus.energy > 0.01 && bowStats.drawZoom > 1 ? 1 / Math.sqrt(bowStats.drawZoom) : 1;
  const locked = document.pointerLockElement === canvas || document.pointerLockElement === document.body;
  if (locked) {
    player.yaw -= e.movementX * 0.0024 * sens * zoomSens;
    player.pitch = Math.max(-1.15, Math.min(1.15, player.pitch - e.movementY * 0.0022 * sens * zoomSens * ySign));
  } else {
    if (lastMouseX !== null) {
      const dx = e.clientX - lastMouseX, dy = e.clientY - lastMouseY;
      if (Math.abs(dx) < 120 && Math.abs(dy) < 120) {
        player.yaw -= dx * 0.0036 * sens * zoomSens;
        player.pitch = Math.max(-1.15, Math.min(1.15, player.pitch - dy * 0.0032 * sens * zoomSens * ySign));
      }
    }
    lastMouseX = e.clientX; lastMouseY = e.clientY;
  }
});

function toggleLantern() { state.lanternLit = !state.lanternLit; lanternStateEl.textContent = state.lanternLit ? "ON" : "OFF"; SoundFX.tick(state.lanternLit ? 620 : 340); }
function toggleDayNight() {
  const toNight = player.dayLight >= 0.5;
  player.isNight = toNight;
  player.dayLight = toNight ? 0.0 : 1.0;
  player.cycleSec = toNight ? 700 : 120;
  timeStateEl.textContent = toNight ? "NIGHT" : "DAY";
  timePhasePill.textContent = toNight ? "🌙 NIGHT" : "☀️ DAY";
}
lanternBtn.addEventListener("click", toggleLantern);
timeBtn.addEventListener("click", toggleDayNight);

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  const code = e.code || "";
  if (code) codeKeys[code] = true;
  if (code === "KeyT" || k === "t") lastTestKeyAt.t = performance.now();
  if (code === "KeyE" || k === "e") lastTestKeyAt.e = performance.now();
  // Prevent macOS accent character picker when holding E / T on the Title Screen!
  if (!startOverlay.classList.contains("hidden") && (code === "KeyT" || code === "KeyE" || k === "t" || k === "e")) {
    e.preventDefault();
    keys[k] = true;
    syncTestModeArmedPill();
  }
  if (missionCardOpen) {
    if ((k === " " || k === "enter" || k === "escape") && performance.now() - missionCardOpenedAt > 160) {
      closeMissionCardPopup();
    }
    return;
  }
  if (k === "escape") {
    if (shopOpen) { closeArcheryShop(); return; }
    if (betaModalOpen) { closeBetaModal(); return; }
    if (!testBenchModal.classList.contains("hidden")) { testBenchModal.classList.add("hidden"); return; }
  }
  if (document.activeElement && ["TEXTAREA", "INPUT"].includes(document.activeElement.tagName)) return;
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  if (listeningAction) { settings.keys[listeningAction] = k; listeningAction = null; saveSettings(); syncSettingsUI(); return; }
  keys[k] = true;

  if (introSeq?.phase === "title_zoom") {
    if ((k === " " || k === "enter" || k === "escape") && introSeq.t > 1.0) finishTitleRevealCutscene();
    return;
  }
  if (portalWarp) {
    if ((k === " " || k === "enter" || k === "escape") && portalWarp.t > 0.4) finishPortalWarp();
    return;
  }
  if (fieldPayoffSeq) {
    if (k === " " || k === "enter" || k === "escape") finishFieldPayoffRunner();
    return;
  }
  if (gamblingOpen) {
    if (k === "escape") closeGamblingModal();
    return;
  }
  if (tutorialOpen || shopOpen || betaModalOpen || introSeq) return;
  if (dialogueOpen) {
    if (k === "escape") { closeDialogue(); return; }
    if (/^[1-5]$/.test(k)) { const b = dlgChoices.querySelectorAll(".choice-btn")[parseInt(k, 10) - 1]; if (b) b.click(); }
    return;
  }
  if (pauseOpen && !document.getElementById("pane-map").classList.contains("hidden") && /^[1-7]$/.test(k)) {
    const ft = FAST_TRAVEL[parseInt(k, 10) - 1];
    if (ft) {
      const [wx, wz] = toWorld(ft.dx, ft.dz);
      state.waypoint = { wx, wz };
      autoSave();
      renderMiniMap();
      toast(`♠ Waypoint set: ${ft.label}`);
    }
    return;
  }
  if (!startOverlay.classList.contains("hidden")) {
    if (k === "escape" && pauseOpen) closePauseMenu();
    return;
  }
  if (k === settings.keys.menu || k === "escape") { pauseOpen ? closePauseMenu() : openPauseMenu("map"); return; }
  if (k === "m" && !pauseOpen) { openPauseMenu("map"); return; }
  if (k === "j" && !pauseOpen) { openPauseMenu("missions"); return; }
  if (k === "i" && !pauseOpen) { openPauseMenu("pack"); return; }
  if (pauseOpen) return;

  if (k === settings.keys.bow && !e.repeat) beginBowDrawInput();
  if (k === settings.keys.melee && !e.repeat) triggerMeleeInput();
  if (k === settings.keys.lantern) toggleLantern();
  if (k === settings.keys.time) toggleDayNight();
  if (k === settings.keys.heal) useHealItem();
  if (k === settings.keys.cloak) activateShadowCloak();
  if (k === settings.keys.surge) activatePowerSurge();
  if (k === settings.keys.cancel && combat.bow.drawing) {
    combat.bow.drawing = false; combat.bow.charge = 0; SoundFX.tick(260);
  }
  if (k === settings.keys.jump && player.onGround && !isOnRailsTutorial()) {
    player.vy = 11.5; player.onGround = false; SoundFX.tick(240);
  }
  if (k === settings.keys.interact) {
    const near = getNearbyTarget();
    if (near) openNpcDialogue(near);
  }
});
window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  const code = e.code || "";
  keys[k] = false;
  if (code) codeKeys[code] = false;
  if (k === settings.keys.bow) releaseBowDrawInput();
  if (!startOverlay.classList.contains("hidden")) {
    setTimeout(syncTestModeArmedPill, 2550);
  }
});

let telescopeFov = 24;
let currentFov = settings.fov;
window.addEventListener("wheel", (e) => {
  if (isUiBlocking()) return;
  if (keys[settings.keys.zoom]) {
    telescopeFov = Math.max(10, Math.min(48, telescopeFov + (e.deltaY > 0 ? 3 : -3)));
  }
}, { passive: true });
syncSettingsUI();

function pickCharacterFrame(mesh, actor, nowSec, { isMoving = false, isRunning = false, swingAnim = 0, swingDur = 0.30, isAimingBow = false, isSeated = false } = {}) {
  if (!mesh || !mesh.clips) return mesh;
  const c = mesh.clips;
  if (isSeated && c.sit?.length) {
    return c.sit[0];
  }
  if (swingAnim > 0 && c.attack?.length) {
    const u = Math.max(0, Math.min(0.999, 1 - swingAnim / swingDur));
    return c.attack[Math.floor(u * c.attack.length)];
  }
  if (isAimingBow && c.aim?.length) {
    return c.aim[0];
  }
  if (isMoving) {
    const clip = (isRunning && c.run?.length) ? c.run : c.walk;
    if (clip && clip.length) {
      const ph = ((actor?.walkPhase || 0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      return clip[Math.floor((ph / (Math.PI * 2)) * clip.length) % clip.length];
    }
  }
  if (c.idle?.length) {
    const off = ((actor?.homeX || actor?.wx || 0) * 0.13);
    const idx = Math.floor(((nowSec * 1.8 + off) % c.idle.length + c.idle.length) % c.idle.length);
    return c.idle[idx];
  }
  return mesh;
}

// ---------------------------------------------------------------------------
// Wanderer & AI Update Functions
// ---------------------------------------------------------------------------
function updateWanderer(p, dt, isFrozen) {
  if (p.isThroneKing) { p.isMoving = false; p.isRunning = false; return; }
  // Pause normal walking while mid-air or skidding from a Power Surge / Blast launch!
  if (p.kbAirborne || Math.hypot(p.kbVx || 0, p.kbVz || 0) > 0.6) {
    p.isMoving = false; p.isRunning = false; return;
  }

  // If blasted far outside their village / default home spot (even stationary NPCs!), actively walk/jog straight back home!
  const homeDx = p.homeX - p.wx, homeDz = p.homeZ - p.wz;
  const homeDist = Math.hypot(homeDx, homeDz);
  const returnThreshold = p.wanderR <= 0 ? 1.2 : Math.max(8.0, p.wanderR + 5.0);
  if (homeDist > returnThreshold) {
    const returnSpd = Math.max(5.8, (p.speed || 2.2) * 2.6);
    const step = Math.min(homeDist, returnSpd * dt);
    p.wx += (homeDx / homeDist) * step;
    p.wz += (homeDz / homeDist) * step;
    clampActorToMap(p);
    p.wy = getSurfaceHeight(p.wx, p.wz);
    p.yaw = Math.atan2(homeDx, homeDz);
    p.walkPhase += dt * (homeDist > 10 ? 10.5 : 6.4);
    p.isMoving = true;
    p.isRunning = homeDist > 10;
    p.targetX = p.homeX;
    p.targetZ = p.homeZ;
    p.wait = 0;
    return;
  }

  if (p.wanderR <= 0) {
    if (homeDist > 0.15) {
      p.wx = p.homeX; p.wz = p.homeZ; p.wy = getSurfaceHeight(p.wx, p.wz);
    }
    p.isMoving = false; p.isRunning = false; return;
  }
  // If any Mirehollow NPC ever ended up off the wooden dock in the swamp water, actively gravitate them right back onto the dock!
  if (p.villageKey === "mirehollow" && getMireDockHeight(p.wx, p.wz) < -10) {
    const [dxDock, dzDock] = nearestPointOnMireDock(p.wx, p.wz, 2.0);
    const rx = dxDock - p.wx, rz = dzDock - p.wz;
    const rd = Math.hypot(rx, rz);
    if (rd > 0.35) {
      const step = Math.min(rd, Math.max(4.8, p.speed * 2.1) * dt);
      p.wx += (rx / rd) * step;
      p.wz += (rz / rd) * step;
      p.wy = getSurfaceHeight(p.wx, p.wz);
      p.yaw = Math.atan2(rx, rz);
      p.walkPhase += dt * 7.5;
      p.isMoving = true;
      p.isRunning = rd > 4.0;
    } else {
      p.wx = dxDock; p.wz = dzDock; p.wy = getSurfaceHeight(dxDock, dzDock);
      p.targetX = dxDock; p.targetZ = dzDock;
      p.isMoving = false; p.isRunning = false;
    }
    return;
  }
  if (isFrozen) {
    p.isMoving = false; p.isRunning = false;
    const dx = player.x - p.wx, dz = player.z - p.wz;
    if (dx * dx + dz * dz > 0.01) p.yaw = Math.atan2(dx, dz);
    return;
  }
  if (p.wait > 0) { p.wait -= dt; p.isMoving = false; p.isRunning = false; return; }
  const dx = p.targetX - p.wx, dz = p.targetZ - p.wz;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.8) {
    p.isMoving = false; p.isRunning = false;
    p.wait = 1.6 + Math.random() * 3.5;
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * p.wanderR;
    let tx = Math.max(-HALF + 22, Math.min(HALF - 22, p.homeX + Math.cos(a) * r));
    let tz = Math.max(-HALF + 22, Math.min(HALF - 22, p.homeZ + Math.sin(a) * r));
    if (p.villageKey === "mirehollow") [tx, tz] = nearestPointOnMireDock(tx, tz, 1.8);
    p.targetX = tx;
    p.targetZ = tz;
    return;
  }
  const step = Math.min(dist, p.speed * dt);
  const nx = p.wx + (dx / dist) * step, nz = p.wz + (dz / dist) * step;
  if (p.villageKey === "mirehollow" && getMireDockHeight(nx, nz) < -10) {
    const [sx, sz] = nearestPointOnMireDock(p.homeX, p.homeZ, 1.8);
    p.targetX = sx; p.targetZ = sz; p.wait = 0.5; p.isMoving = false; p.isRunning = false; return;
  }
  const nextH = getSurfaceHeight(nx, nz);
  if (Math.abs(nextH - p.wy) > 2.4) { p.targetX = p.wx; p.targetZ = p.wz; p.wait = 0.8; p.isMoving = false; p.isRunning = false; return; }
  p.wx = nx; p.wz = nz; p.wy = nextH;
  p.yaw = Math.atan2(dx, dz);
  p.walkPhase += dt * 5.6;
  p.isMoving = true;
  p.isRunning = false;
}

// Roving Good Vigilante Bounty Hunters (only spawn when Sparrow has progressed deep into the Evil path!)
let vigilanteCooldown = 34;
function spawnGoodVigilanteSquad(forceNear = false) {
  combat.entities = combat.entities.filter((e) => !e.isVigilante);
  const aheadDist = forceNear ? 34 : (52 + Math.random() * 14);
  const baseAng = player.yaw + (Math.random() - 0.5) * 0.55;
  const specs = [
    { name: "Oathsworn Vigilante", model: "tariq_templar", isArcher: false, hp: 108, speed: 6.9, damage: 15, attackRange: 3.4, off: -4.5 },
    { name: "Ring Vigilante Ranger", model: "soldier", isArcher: true, hp: 92, speed: 6.4, damage: 14, attackRange: 48, off: 4.5 },
  ];
  const nowId = Date.now();
  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    const sideX = Math.cos(baseAng) * sp.off, sideZ = -Math.sin(baseAng) * sp.off;
    const vx = Math.max(-HALF + 20, Math.min(HALF - 20, player.x - Math.sin(baseAng) * aheadDist + sideX));
    const vz = Math.max(-HALF + 20, Math.min(HALF - 20, player.z - Math.cos(baseAng) * aheadDist + sideZ));
    combat.entities.push(makeEnemyEntity(`vigilante_${nowId}_${i}`, {
      kind: "bandit",
      name: sp.name,
      wx: vx, wy: getHeight(vx, vz), wz: vz,
      hp: sp.hp, speed: sp.speed, damage: sp.damage,
      isArcher: sp.isArcher, attackRange: sp.attackRange, aggroRange: 95,
      model: sp.model, coinDrop: 30,
      isVigilante: true,
    }));
  }
  vigilanteCooldown = 58 + Math.random() * 22;
  SoundFX.melee();
  toast("⚔ GOOD VIGILANTES! Two bounty hunters tracked your dark trail—fight them or vanish with Shadow Cloak [Q]!");
}

// Spook any non-hostile wildlife (deer, stags) when Sparrow gets too close OR misses an arrow nearby!
function spookNonHostileAnimal(e, threatX, threatZ, reason = "near") {
  if (!e || e.state === "dead" || !e.fleeWhenHit || e.missionId === "tut_boar") return;
  const wasIdle = e.state !== "flee";
  let fx = e.wx - threatX, fz = e.wz - threatZ;
  let fl = Math.hypot(fx, fz);
  if (fl < 0.05) { fx = Math.cos(e.yaw); fz = Math.sin(e.yaw); fl = 1; }
  fx /= fl; fz /= fl;
  // Gently steer away from outer map cliffs so spooked deer bound through the woods instead of stalling at the edge
  if (Math.abs(e.wx) > HALF - 50) fx = e.wx > 0 ? -Math.abs(fx) - 0.5 : Math.abs(fx) + 0.5;
  if (Math.abs(e.wz) > HALF - 50) fz = e.wz > 0 ? -Math.abs(fz) - 0.5 : Math.abs(fz) + 0.5;
  const nl = Math.hypot(fx, fz) || 1;
  e.fleeDirX = fx / nl;
  e.fleeDirZ = fz / nl;
  e.state = "flee";
  e.fleeTimer = Math.max(e.fleeTimer || 0, reason === "arrow" ? 7.0 : 6.0);
  if (wasIdle && e.isAnimal) {
    spawnWorldPopup(e.wx, e.wy + (e.height || 2.0) + 0.5, e.wz, reason === "arrow" ? "! ARROW SPOOKED" : "! SPOOKED", false);
    SoundFX.footstep(true, false, false);
  }
}

function updateCombatSimulation(rawDt, worldDt, nowSec) {
  const bowStats = computeBowStats(state, UPGRADES);
  const cloaked = combat.cloak.activeTimer > 0;

  // Roving Good Vigilante spawns when fully progressed on the Evil Path (fair 2-man hunting squad, NEVER a whole village!)
  if (isVigilanteHunted(state) && !isIntroIsolated() && !conduitSession && !demonSession && !isDuelActive() && !isUiBlocking()) {
    // Despawn vigilantes left far behind
    combat.entities = combat.entities.filter((e) => !e.isVigilante || (e.state !== "dead" && Math.hypot(player.x - e.wx, player.z - e.wz) < 185));
    const activeVigs = combat.entities.filter((e) => e.isVigilante && e.state !== "dead").length;
    if (activeVigs === 0) {
      vigilanteCooldown -= worldDt;
      // Only ambush outside village sanctuaries & away from spawn so player always has fair room to fight or cloak!
      if (vigilanteCooldown <= 0 && !getContainingVillageKey(player.x, player.z)) {
        spawnGoodVigilanteSquad(false);
      }
    }
  }

  if (player.respawnInvuln > 0) player.respawnInvuln = Math.max(0, player.respawnInvuln - rawDt);
  if (combat.damageFlash > 0) combat.damageFlash = Math.max(0, combat.damageFlash - rawDt * 2.4);
  if (combat.hitMarker.timer > 0) combat.hitMarker.timer = Math.max(0, combat.hitMarker.timer - rawDt);

  // Cloak & Power Surge timers (real-time)
  if (combat.cloak.activeTimer > 0) {
    combat.cloak.activeTimer = Math.max(0, combat.cloak.activeTimer - rawDt);
    if (combat.cloak.activeTimer === 0) toast("Shadow Cloak faded.");
  } else if (combat.cloak.cooldownTimer > 0) {
    combat.cloak.cooldownTimer = Math.max(0, combat.cloak.cooldownTimer - rawDt);
  }
  if (combat.surge.cooldownTimer > 0) {
    combat.surge.cooldownTimer = Math.max(0, combat.surge.cooldownTimer - rawDt);
  }

  // Ballistic airborne knockback & ground-settle physics for enemies, animals & NPCs blasted by Power Surge / Explosive Arrows!
  const MAP_SAFE_LIM = HALF - 14;
  const stepActorKnockback = (actor) => {
    if (!actor || (!actor.kbAirborne && !actor.kbVx && !actor.kbVz && !actor.kbVy)) return;
    let nx = actor.wx + (actor.kbVx || 0) * rawDt;
    let nz = actor.wz + (actor.kbVz || 0) * rawDt;
    // Strict map boundary containment — NEVER allow any animal or NPC to be blasted off the map!
    if (nx < -MAP_SAFE_LIM) { nx = -MAP_SAFE_LIM; actor.kbVx = 0; }
    else if (nx > MAP_SAFE_LIM) { nx = MAP_SAFE_LIM; actor.kbVx = 0; }
    if (nz < -MAP_SAFE_LIM) { nz = -MAP_SAFE_LIM; actor.kbVz = 0; }
    else if (nz > MAP_SAFE_LIM) { nz = MAP_SAFE_LIM; actor.kbVz = 0; }
    actor.wx = nx;
    actor.wz = nz;

    const groundY = getSurfaceHeight(actor.wx, actor.wz);
    if (actor.kbAirborne || (actor.kbVy || 0) > 0) {
      actor.kbAirborne = true;
      actor.kbVy = (actor.kbVy || 0) - 22.0 * rawDt;
      actor.wy += actor.kbVy * rawDt;
      actor.kbSpin = (actor.kbSpin || 0) + rawDt * 7.2 * (actor.kbSpinDir || 1);
      if (actor.isAnimal) actor.yaw += rawDt * 8.5 * (actor.kbSpinDir || 1);
      // Never prematurely cancel an upward launch on rising hills; only land on descent!
      if (actor.kbVy >= 0) {
        if (actor.wy < groundY + 0.35) actor.wy = groundY + 0.35;
      } else if (actor.wy <= groundY) {
        actor.wy = groundY;
        actor.kbVy = 0;
        actor.kbAirborne = false;
        actor.kbSpin = 0;
        // Crisp landing thud rather than long ground slide
        actor.kbVx = (actor.kbVx || 0) * 0.28;
        actor.kbVz = (actor.kbVz || 0) * 0.28;
      }
    } else {
      actor.wy = groundY;
      actor.kbSpin = 0;
      const gndDamp = Math.exp(-7.5 * rawDt);
      actor.kbVx = (actor.kbVx || 0) * gndDamp;
      actor.kbVz = (actor.kbVz || 0) * gndDamp;
      if (Math.hypot(actor.kbVx, actor.kbVz) < 0.25) {
        actor.kbVx = 0;
        actor.kbVz = 0;
      }
    }
  };
  for (const e of combat.entities) if (e.state !== "dead") stepActorKnockback(e);
  for (const n of NPC_WORLD) if (!n.isThroneKing && !state.deadNpcs.includes(n.id) && n.knockedOutTimer <= 0) stepActorKnockback(n);
  for (const bg of BACKGROUND_NPCS) if (!bg.dead) stepActorKnockback(bg);

  // Tick 3D Explosion fireballs & Power Surge shockwave rings
  for (let i = combat.explosions.length - 1; i >= 0; i--) {
    combat.explosions[i].life -= rawDt;
    if (combat.explosions[i].life <= 0) combat.explosions.splice(i, 1);
  }
  for (let i = combat.surgeRings.length - 1; i >= 0; i--) {
    const sr = combat.surgeRings[i];
    sr.life -= rawDt;
    const p = 1 - Math.max(0, sr.life / sr.maxLife);
    sr.radius = 1.4 + (sr.maxRadius - 1.4) * (1 - Math.pow(1 - p, 2.2));
    if (sr.life <= 0) combat.surgeRings.splice(i, 1);
  }

  // Bow Charge, Sway & Recoil (always responsive in real-time!)
  if (combat.bow.drawing) {
    combat.bow.charge = Math.min(1, combat.bow.charge + rawDt / bowStats.drawTime);
  }
  if (combat.bow.recoil > 0) combat.bow.recoil = Math.max(0, combat.bow.recoil - rawDt * 4.5);
  if (combat.bow.meleeTimer > 0) combat.bow.meleeTimer = Math.max(0, combat.bow.meleeTimer - rawDt);

  combat.bow.swayPhase += rawDt * (combat.bow.drawing ? 2.6 : 1.5);
  const swayScale = bowStats.swayAmp * (combat.bow.drawing ? 1.15 : 0.4);
  combat.bow.swayX = Math.sin(combat.bow.swayPhase * 1.1) * swayScale;
  combat.bow.swayY = Math.cos(combat.bow.swayPhase * 1.7) * swayScale * 0.7;

  // Player Arrows (step in real-time / slightly blended so your arrows slice through slow-mo!)
  const arrowDt = rawDt * (combat.bow.drawing && bowStats.slowMo < 1 ? 0.85 : 1.0);
  for (let i = combat.arrows.length - 1; i >= 0; i--) {
    const a = combat.arrows[i];
    const px = a.x, py = a.y, pz = a.z;
    a.vy -= a.gravity * arrowDt;
    a.x += a.vx * arrowDt;
    a.y += a.vy * arrowDt;
    a.z += a.vz * arrowDt;
    a.life -= arrowDt;

    let hitSomething = false;

    // 1. Check Shootable Tree / Swaying Targets
    for (const t of combat.treeTargets) {
      if (t.hit) continue;
      const sway = t.swayAmp ? Math.sin(nowSec * t.swayFreq + t.phase) * t.swayAmp : 0;
      if (segmentHitsSphere(px, py, pz, a.x, a.y, a.z, t.wx + sway, t.wy, t.wz, t.radius + 0.35)) {
        t.hit = true;
        hitSomething = true;
        state.stats.shotsHit += 1;
        combat.hitMarker = { timer: 0.28, crit: true, label: "TARGET HIT!" };
        SoundFX.hit(true);
        spawnWorldPopup(t.wx + sway, t.wy + 0.6, t.wz, "BULLSEYE!", true);
        if (a.explosive) triggerArrowExplosion(t.wx + sway, t.wy, t.wz);
        const left = combat.treeTargets.filter((x) => x.missionId === t.missionId && !x.hit).length;
        if (left === 0) {
          if (state.dynamicMission?.id === t.missionId) {
            startFieldPayoffRunner(state.dynamicMission, true);
          } else markMissionObjectiveReady(t.missionId);
        } else {
          toast(`Nice shot! ${left} target${left > 1 ? "s" : ""} remaining.`);
        }
        break;
      }
    }

    // 1B. Check Target-Shooting Duel Bullseye!
    if (!hitSomething) {
      for (const duel of combat.duels) {
        if (duel.turn === "done") continue;
        const sway = Math.sin(nowSec * duel.swayFreq + duel.phase) * duel.swayAmp;
        const dtz = duel.targetZ + sway;
        if (segmentHitsSphere(px, py, pz, a.x, a.y, a.z, duel.targetX, duel.targetY, dtz, duel.radius + 0.25)) {
          hitSomething = true;
          duel.turn = "done";
          state.stats.shotsHit += 1;
          combat.hitMarker = { timer: 0.35, crit: true, label: "BULLSEYE! YOU WIN!" };
          SoundFX.killChord();
          spawnWorldPopup(duel.targetX, duel.targetY + 0.9, dtz, "★ WINNER!", true);
          markMissionObjectiveReady(duel.missionId);
          break;
        }
      }
    }

    // 1C. Check Rope-Cut Rescue Taut Rope Target!
    if (!hitSomething) {
      for (const rope of combat.ropeRescues) {
        if (rope.cut) continue;
        if (segmentHitsSphere(px, py, pz, a.x, a.y, a.z, rope.ropeX, rope.ropeY, rope.ropeZ, rope.ropeRadius + 0.3)) {
          rope.cut = true;
          hitSomething = true;
          state.stats.shotsHit += 1;
          combat.hitMarker = { timer: 0.35, crit: true, label: "✂ ROPE SNAPPED!" };
          SoundFX.killChord();
          spawnWorldPopup(rope.ropeX, rope.ropeY + 0.8, rope.ropeZ, "✂ CAPTIVE FREED!", true);
          // Clear guards tied to this rope rescue so they scatter cleanly
          combat.entities = combat.entities.filter((e) => e.ropeMissionId !== rope.missionId);
          markMissionObjectiveReady(rope.missionId);
          break;
        }
      }
    }

    // 1D. Check Silent Sabotage Wagon Targets (Wheel Spoke & Hanging Lantern)!
    if (!hitSomething) {
      for (const sab of combat.sabotages) {
        for (const st of sab.targets) {
          if (st.hit) continue;
          if (segmentHitsSphere(px, py, pz, a.x, a.y, a.z, st.wx, st.wy, st.wz, st.radius + 0.3)) {
            st.hit = true;
            hitSomething = true;
            state.stats.shotsHit += 1;
            combat.hitMarker = { timer: 0.30, crit: true, label: "SABOTAGED!" };
            SoundFX.hit(true);
            spawnWorldPopup(st.wx, st.wy + 0.8, st.wz, "CRACK!", true);
            const left = sab.targets.filter((x) => !x.hit).length;
            if (left === 0) {
              combat.entities = combat.entities.filter((e) => e.sabotageMissionId !== sab.missionId);
              markMissionObjectiveReady(sab.missionId);
            } else {
              toast(`Clean hit! ${left} wagon sabotage target left (don't hurt the guards!).`);
            }
            break;
          }
        }
        if (hitSomething) break;
      }
    }

    // 1E. Check Fast-Flying Golden Message-Hawk!
    if (!hitSomething) {
      for (const bc of combat.birdCouriers) {
        if (bc.dead) continue;
        if (segmentHitsSphere(px, py, pz, a.x, a.y, a.z, bc.wx, bc.wy, bc.wz, bc.radius + 0.45)) {
          bc.dead = true;
          hitSomething = true;
          state.stats.shotsHit += 1;
          combat.hitMarker = { timer: 0.35, crit: true, label: "🦅 HAWK INTERCEPTED!" };
          SoundFX.killChord();
          spawnWorldPopup(bc.wx, bc.wy + 0.9, bc.wz, "★ INTERCEPTED!", true);
          markMissionObjectiveReady(bc.missionId);
          break;
        }
      }
    }

    // 2. Check Combat Entities & Wildlife (Headshot Crit + Body Capsule)
    if (!hitSomething) {
      for (const e of combat.entities) {
        if (e.state === "dead") continue;
        const headHit = segmentHitsSphere(px, py, pz, a.x, a.y, a.z, e.wx, e.wy + e.headY, e.wz, e.headRadius + 0.22);
        const bodyHit = !headHit && segmentHitsSphere(px, py, pz, a.x, a.y, a.z, e.wx, e.wy + e.height * 0.48, e.wz, e.hitRadius + 0.25);
        if (headHit || bodyHit) {
          hitSomething = true;
          state.stats.shotsHit += 1;
          if (headHit) state.stats.headshots += 1;
          const dmg = Math.round(a.damage * (headHit ? a.critMult : 1.0));
          combat.hitMarker = { timer: 0.28, crit: headHit, label: a.explosive ? "💥 BLAST HIT!" : (headHit ? "HEADSHOT!" : "") };
          SoundFX.hit(headHit);
          applyDamageToEntity(e, dmg, headHit, false);
          if (a.explosive) triggerArrowExplosion(a.x, a.y, a.z, e);
          break;
        }
        // Close arrow fly-by spooks skittish non-hostile wildlife (deer/stags) even before it hits the ground!
        if (e.isAnimal && e.fleeWhenHit && e.missionId !== "tut_boar") {
          const flyDist = Math.hypot(a.x - e.wx, a.z - e.wz);
          if (flyDist <= 5.2 && Math.abs(a.y - (e.wy + e.height * 0.5)) <= 3.6) {
            spookNonHostileAnimal(e, a.x, a.z, "arrow");
          }
        }
      }
    }

    // 3. Check ALL Living Named NPCs & Background Villagers (shootable anytime outside intro; friendly defenders immune during animal attack +1s grace!)
    if (!hitSomething && !isIntroIsolated()) {
      for (const npc of NPC_WORLD) {
        if (state.deadNpcs.includes(npc.id) || npc.knockedOutTimer > 0) continue;
        if (npc.id === "hal" && state.tutorialStep < 4) continue;
        const headHit = segmentHitsSphere(px, py, pz, a.x, a.y, a.z, npc.wx, npc.wy + 2.25, npc.wz, 0.58);
        const bodyHit = !headHit && segmentHitsSphere(px, py, pz, a.x, a.y, a.z, npc.wx, npc.wy + 1.25, npc.wz, 1.0);
        if (headHit || bodyHit) {
          if (isFriendlyNpcImmuneToPlayer(npc, "named")) {
            spawnWorldPopup(npc.wx, npc.wy + 2.5, npc.wz, "ALLY SAFE", false);
            continue;
          }
          hitSomething = true;
          state.stats.shotsHit += 1;
          if (headHit) state.stats.headshots += 1;
          const dmg = Math.round(a.damage * (headHit ? a.critMult : 1.0));
          combat.hitMarker = { timer: 0.26, crit: headHit, label: headHit ? "HEADSHOT!" : "" };
          SoundFX.hit(headHit);
          applyDamageToEntity(npc, dmg, headHit, "named");
          if (a.explosive) triggerArrowExplosion(a.x, a.y, a.z);
          break;
        }
      }
    }
    if (!hitSomething && !isIntroIsolated()) {
      for (const bg of BACKGROUND_NPCS) {
        if (bg.dead) continue;
        const headHit = segmentHitsSphere(px, py, pz, a.x, a.y, a.z, bg.wx, bg.wy + 2.25, bg.wz, 0.58);
        const bodyHit = !headHit && segmentHitsSphere(px, py, pz, a.x, a.y, a.z, bg.wx, bg.wy + 1.25, bg.wz, 1.0);
        if (headHit || bodyHit) {
          if (isFriendlyNpcImmuneToPlayer(bg, "villager")) {
            spawnWorldPopup(bg.wx, bg.wy + 2.5, bg.wz, "ALLY SAFE", false);
            continue;
          }
          hitSomething = true;
          state.stats.shotsHit += 1;
          if (headHit) state.stats.headshots += 1;
          const dmg = Math.round(a.damage * (headHit ? a.critMult : 1.0));
          combat.hitMarker = { timer: 0.26, crit: headHit, label: headHit ? "HEADSHOT!" : "" };
          SoundFX.hit(headHit);
          applyDamageToEntity(bg, dmg, headHit, "villager");
          if (a.explosive) triggerArrowExplosion(a.x, a.y, a.z);
          break;
        }
      }
    }

    // 4. Terrain Stick
    if (!hitSomething) {
      const gh = getHeight(a.x, a.z);
      if (a.y <= gh + 0.1 || a.life <= 0 || Math.abs(a.x) > HALF || Math.abs(a.z) > HALF) {
        if (a.isTutShot && (state.tutorialStep === 2 || state.tutorialStep === 3)) {
          missedTutShot = true;
        }
        if (a.duelMissionId) {
          const otherDuelArrows = combat.arrows.some((oa, idx2) => idx2 !== i && oa.duelMissionId === a.duelMissionId);
          const duel = combat.duels.find((d) => d.missionId === a.duelMissionId && d.turn === "player_flight");
          if (duel && !otherDuelArrows) {
            duel.turn = "npc_draw";
            duel.npcDrawTimer = bowStats.drawTime + 0.55;
            toast(`Missed! Now it's ${duel.npcName}'s shot (matched ${bowStats.bowName})...`);
          }
        }
        if (a.y <= gh + 0.15) {
          if (a.explosive) {
            triggerArrowExplosion(a.x, gh + 0.35, a.z);
          } else {
            combat.stuckArrows.push({ x: a.x, y: gh + 0.12, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz, legendary: a.legendary, life: 7.0 });
            if (combat.stuckArrows.length > 35) combat.stuckArrows.shift();
          }
          // Missed arrow landing near any non-hostile animal (deer, stags) spooks them into running away!
          for (const e of combat.entities) {
            if (e.state === "dead" || !e.isAnimal || !e.fleeWhenHit || e.missionId === "tut_boar") continue;
            if (Math.hypot(e.wx - a.x, e.wz - a.z) <= 18.0) {
              spookNonHostileAnimal(e, a.x, a.z, "arrow");
            }
          }
        }
        hitSomething = true;
      }
    }
    if (hitSomething) combat.arrows.splice(i, 1);
  }

  for (let i = combat.stuckArrows.length - 1; i >= 0; i--) {
    combat.stuckArrows[i].life -= worldDt;
    if (combat.stuckArrows[i].life <= 0) combat.stuckArrows.splice(i, 1);
  }

  // Enemy Arrows (can hit Sparrow OR protected/escorted allies!)
  const damageAlly = (ally, dmg, isEscort) => {
    ally.hp = Math.max(0, ally.hp - dmg);
    ally.hitFlash = 0.22;
    spawnWorldPopup(ally.wx, ally.wy + 2.6, ally.wz, `-${dmg}`, false);
    if (ally.hp <= 0) {
      failMission(ally.missionId, `${ally.name} was killed by the ambushers!`);
    }
    void isEscort;
  };

  for (let i = combat.enemyArrows.length - 1; i >= 0; i--) {
    const ea = combat.enemyArrows[i];
    if (!ea) continue;
    const px = ea.x, py = ea.y, pz = ea.z;
    ea.vy -= 12 * worldDt;
    ea.x += ea.vx * worldDt;
    ea.y += ea.vy * worldDt;
    ea.z += ea.vz * worldDt;
    ea.life -= worldDt;

    let hitAlly = false;
    for (const prot of combat.protectees) {
      if (prot.hp > 0 && segmentHitsSphere(px, py, pz, ea.x, ea.y, ea.z, prot.wx, prot.wy + 1.3, prot.wz, 1.15)) {
        damageAlly(prot, ea.damage, false);
        hitAlly = true;
        break;
      }
    }
    if (!hitAlly) {
      for (const esc of combat.escorts) {
        if (esc.hp > 0 && segmentHitsSphere(px, py, pz, ea.x, ea.y, ea.z, esc.wx, esc.wy + 1.3, esc.wz, 1.15)) {
          damageAlly(esc, ea.damage, true);
          hitAlly = true;
          break;
        }
      }
    }
    if (hitAlly) { combat.enemyArrows.splice(i, 1); continue; }

    if (!cloaked && !ea.targetAlly && segmentHitsSphere(px, py, pz, ea.x, ea.y, ea.z, player.x, player.y - 0.5, player.z, 1.05)) {
      damagePlayer(ea.damage, ea.sourceName);
      if (isPlayerDying) break;
      combat.enemyArrows.splice(i, 1);
      continue;
    }
    if (ea.y <= getHeight(ea.x, ea.z) || ea.life <= 0) {
      combat.enemyArrows.splice(i, 1);
    }
  }

  // Engage protect missions when Sparrow gets within 72m (so ambushers don't kill targets off-screen!)
  for (const prot of combat.protectees) {
    if (prot.hitFlash > 0) prot.hitFlash = Math.max(0, prot.hitFlash - rawDt);
    if (!prot.engaged && Math.hypot(player.x - prot.wx, player.z - prot.wz) <= 72) {
      prot.engaged = true;
      toast(`⚠ ${prot.name} is under attack! Stop the ambushers before they kill them!`);
    }
  }

  // Update Enemies & Wild Animals (affected by Slow-Mo `worldDt`!)
  for (const e of combat.entities) {
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - rawDt);
    if (e.swingAnim > 0) e.swingAnim = Math.max(0, e.swingAnim - rawDt);
    e.isMoving = false;
    e.isRunning = false;
    e.isAimingBow = false;
    if (e.state === "dead") {
      if (e.isWild) {
        e.respawnTimer -= worldDt;
        if (e.respawnTimer <= 0) {
          // NEVER respawn ambient hostile wildlife inside an active hunt mission's exclusion zone!
          if (e.isAnimal && e.damage > 0 && isNearAnyActiveHunt(e.homeX, e.homeZ, e.kind)) {
            e.respawnTimer = 20;
            continue;
          }
          e.state = "idle";
          e.hp = e.maxHp;
          e.wx = e.homeX; e.wz = e.homeZ; e.wy = getHeight(e.wx, e.wz);
        }
      }
      continue;
    }
    // Let launched enemies & animals finish soaring through the air cleanly before resuming ground AI!
    if (e.kbAirborne || Math.hypot(e.kbVx || 0, e.kbVz || 0) > 1.5) continue;

    const dxP = player.x - e.wx, dzP = player.z - e.wz;
    const distP = Math.hypot(dxP, dzP);

    // Sprinters race around their fast loop!
    if (e.isSprinter && e.sprintLoop) {
      const wp = e.sprintLoop[e.sprintIdx % e.sprintLoop.length];
      const dx = wp[0] - e.wx, dz = wp[1] - e.wz;
      const d = Math.hypot(dx, dz);
      if (d < 3.0) e.sprintIdx = (e.sprintIdx + 1) % e.sprintLoop.length;
      else {
        e.wx += (dx / d) * e.speed * worldDt;
        e.wz += (dz / d) * e.speed * worldDt;
        e.wy = getHeight(e.wx, e.wz);
        e.yaw = Math.atan2(dx, dz);
        e.walkPhase += worldDt * 12;
        e.isMoving = true; e.isRunning = true;
      }
      continue;
    }

    // Non-hostile prey (deer, stags) spook & bolt when Sparrow approaches too closely (or when hit / missed nearby!)
    if (e.fleeWhenHit && e.missionId !== "tut_boar") {
      const spookRange = e.isAnimal ? (keys[settings.keys.jog] ? 32 : 24) : 0;
      if (!cloaked && spookRange > 0 && distP < spookRange) {
        spookNonHostileAnimal(e, player.x, player.z, "near");
      }
      if (e.state === "flee") {
        e.fleeTimer = Math.max(0, (e.fleeTimer || 0) - worldDt);
        // Keep steering away from Sparrow if Sparrow is still close behind them
        let fx = e.fleeDirX ?? (distP > 0.1 ? -dxP / distP : 1);
        let fz = e.fleeDirZ ?? (distP > 0.1 ? -dzP / distP : 0);
        if (!cloaked && distP < 38 && distP > 0.1) {
          const ax = -dxP / distP, az = -dzP / distP;
          fx = fx * 0.65 + ax * 0.35;
          fz = fz * 0.65 + az * 0.35;
        }
        if (Math.abs(e.wx) > HALF - 42) fx = e.wx > 0 ? -Math.abs(fx) - 0.6 : Math.abs(fx) + 0.6;
        if (Math.abs(e.wz) > HALF - 42) fz = e.wz > 0 ? -Math.abs(fz) - 0.6 : Math.abs(fz) + 0.6;
        const fl = Math.hypot(fx, fz) || 1;
        fx /= fl; fz /= fl;
        e.fleeDirX = fx; e.fleeDirZ = fz;
        const runSpd = e.speed * (e.isAnimal ? 1.18 : 1.0);
        const nx = Math.max(-HALF + 22, Math.min(HALF - 22, e.wx + fx * runSpd * worldDt));
        const nz = Math.max(-HALF + 22, Math.min(HALF - 22, e.wz + fz * runSpd * worldDt));
        e.wx = nx; e.wz = nz; e.wy = getSurfaceHeight(nx, nz);
        e.yaw = Math.atan2(fx, fz);
        e.walkPhase += worldDt * 12.5;
        e.isMoving = true; e.isRunning = true;
        if (e.fleeTimer <= 0 && distP > 64) {
          e.state = "idle";
          e.homeX = e.wx; e.homeZ = e.wz;
          e.targetX = e.wx; e.targetZ = e.wz;
        }
        continue;
      }
    }

    // PROTECT & ESCORT AMBUSHERS: Attack the Protected/Escorted Target — NOT the player!
    const protectAlly = e.protectMissionId
      ? combat.protectees.find((p) => p.missionId === e.protectMissionId && p.hp > 0)
      : e.escortMissionId
        ? combat.escorts.find((esc) => esc.missionId === e.escortMissionId && esc.hp > 0)
        : null;

    if (protectAlly) {
      const isActiveFight = e.escortMissionId ? true : protectAlly.engaged;
      if (e.hitFlash > 0 && e.protectMissionId) protectAlly.engaged = true;
      const dxT = protectAlly.wx - e.wx, dzT = protectAlly.wz - e.wz;
      const distT = Math.hypot(dxT, dzT) || 0.01;
      e.yaw = Math.atan2(dxT, dzT);

      if (!isActiveFight) {
        // Circle menacingly around the target until Sparrow arrives within 72m
        continue;
      }
      e.attackCooldown -= worldDt;
      if (e.isArcher) {
        if (distT > 26) {
          e.wx += (dxT / distT) * (e.speed * 0.72) * worldDt;
          e.wz += (dzT / distT) * (e.speed * 0.72) * worldDt;
          e.wy = getHeight(e.wx, e.wz);
          e.walkPhase += worldDt * 7.0;
          e.isMoving = true; e.isRunning = false;
        } else {
          e.isAimingBow = true;
        }
        if (e.attackCooldown <= 0) {
          e.attackCooldown = 2.6;
          e.swingAnim = 0.28;
          const spd = 34;
          const flightT = distT / spd;
          const aimY = (protectAlly.wy + 1.3) - (e.wy + 1.8) + 0.5 * 12 * flightT * flightT;
          const len = Math.hypot(dxT, aimY, dzT) || 1;
          combat.enemyArrows.push({
            x: e.wx, y: e.wy + 1.85, z: e.wz,
            vx: (dxT / len) * spd, vy: (aimY / len) * spd, vz: (dzT / len) * spd,
            damage: 10, sourceName: e.name, targetAlly: true, life: 4.5,
          });
          SoundFX.bowShoot(0.5, false);
        }
      } else {
        if (distT > 2.4) {
          e.wx += (dxT / distT) * (e.speed * 0.72) * worldDt;
          e.wz += (dzT / distT) * (e.speed * 0.72) * worldDt;
          e.wy = getHeight(e.wx, e.wz);
          e.walkPhase += worldDt * 8.5;
          e.isMoving = true; e.isRunning = true;
        } else if (e.attackCooldown <= 0) {
          e.attackCooldown = 1.65;
          e.swingAnim = 0.34;
          damageAlly(protectAlly, 9, Boolean(e.escortMissionId));
          SoundFX.melee();
        }
      }
      continue;
    }

    // Hold fire peacefully if Coven Speaker hasn't offered the betrayal dialogue yet!
    if (e.covenHoldFire) {
      e.yaw = Math.atan2(dxP, dzP);
      continue;
    }

    // Ambush Target walking steadily through the pass (runs/fights if hit, fails mission if it escapes!)
    if (e.isAmbushTarget) {
      const dxE = e.ambushEndX - e.wx, dzE = e.ambushEndZ - e.wz;
      const dEnd = Math.hypot(dxE, dzE) || 0.01;
      if (dEnd < 6.0) {
        failMission(e.missionId, `${e.name} escaped through the pass before you stopped them!`);
        continue;
      }
      const wounded = e.hp < e.maxHp;
      const spd = wounded ? e.speed * 1.42 : e.speed;
      e.wx += (dxE / dEnd) * spd * worldDt;
      e.wz += (dzE / dEnd) * spd * worldDt;
      e.wy = getHeight(e.wx, e.wz);
      e.yaw = Math.atan2(dxE, dzE);
      e.walkPhase += worldDt * (wounded ? 12.0 : 8.0);
      e.isMoving = true; e.isRunning = wounded;
      continue;
    }

    // Aggro check (Cloak makes Sparrow completely unseen!)
    if (!cloaked && e.aggroRange > 0 && distP < e.aggroRange) {
      e.state = "chase";
    } else if (cloaked && e.state === "chase") {
      e.state = "idle";
    }

    if (e.state === "chase" && !cloaked) {
      e.yaw = Math.atan2(dxP, dzP);
      e.attackCooldown -= worldDt;

      if (e.isArcher) {
        // Keep comfortable archery distance & shoot glowing arrows!
        // Finale archers spawning outside the crater rim sprint straight OVER the crater wall into clear sight first!
        const outsideCraterRim = e.isFinaleEnemy && Math.hypot(e.wx, e.wz) > 46;
        if (outsideCraterRim || distP > e.attackRange * 0.78) {
          e.wx += (dxP / distP) * e.speed * worldDt;
          e.wz += (dzP / distP) * e.speed * worldDt;
          e.wy = getHeight(e.wx, e.wz);
          e.walkPhase += worldDt * (e.isFinaleEnemy ? 13.0 : 7.5);
          e.isMoving = true; e.isRunning = Boolean(e.isFinaleEnemy);
        } else {
          e.isAimingBow = true;
        }
        if (!outsideCraterRim && distP <= e.attackRange && e.attackCooldown <= 0) {
          e.attackCooldown = e.isBoss ? 1.55 : 2.3;
          e.swingAnim = 0.26;
          const spd = 40;
          const flightT = distP / spd;
          const aimY = (player.y - 0.5) - (e.wy + 1.8) + 0.5 * 12 * flightT * flightT;
          const len = Math.hypot(dxP, aimY, dzP) || 1;
          combat.enemyArrows.push({
            x: e.wx, y: e.wy + 1.85, z: e.wz,
            vx: (dxP / len) * spd, vy: (aimY / len) * spd, vz: (dzP / len) * spd,
            damage: e.damage, sourceName: e.name, life: 4.5,
          });
          SoundFX.bowShoot(0.6, false);
        }
      } else {
        if (distP > e.attackRange) {
          e.wx += (dxP / distP) * e.speed * worldDt;
          e.wz += (dzP / distP) * e.speed * worldDt;
          e.wy = getHeight(e.wx, e.wz);
          e.walkPhase += worldDt * 9.5;
          e.isMoving = true; e.isRunning = true;
        } else if (e.attackCooldown <= 0) {
          if (e.isAnimal) {
            e.attackCooldown = 1.45;
            e.swingAnim = 0.45;
            SoundFX.animalAttack(e.kind);
            damagePlayer(e.damage, e.name, { isAnimal: true, kind: e.kind, attackerX: e.wx, attackerZ: e.wz });
          } else {
            e.attackCooldown = 1.25;
            e.swingAnim = 0.34;
            damagePlayer(e.damage, e.name);
          }
        }
      }
      if (!e.isFinaleEnemy && distP > e.aggroRange * 2.2) e.state = "idle";
    } else {
      // Gentle idle patrol staying tightly near spawn home so targets never wander away!
      if (e.speed <= 0.05) {
        // Tutorial boar gently breathes/roots in place so it feels alive!
        if (e.missionId === "tut_boar") e.walkPhase += worldDt * 2.8;
        continue;
      }
      if (e.wait > 0) e.wait -= worldDt;
      else {
        const dx = e.targetX - e.wx, dz = e.targetZ - e.wz, d = Math.hypot(dx, dz);
        if (d < 1.2) {
          e.wait = 1.4 + Math.random() * 2.4;
          const a = Math.random() * Math.PI * 2;
          const roamR = e.missionId ? 7.5 : 14;
          e.targetX = e.homeX + Math.cos(a) * roamR;
          e.targetZ = e.homeZ + Math.sin(a) * roamR;
        } else {
          e.wx += (dx / d) * (e.speed * 0.35) * worldDt;
          e.wz += (dz / d) * (e.speed * 0.35) * worldDt;
          e.wy = getHeight(e.wx, e.wz);
          e.yaw = Math.atan2(dx, dz);
          e.walkPhase += worldDt * 5.0;
          e.isMoving = true; e.isRunning = false;
        }
      }
    }
  }

  // Act IV Crater Grand Finale: Wait until Sparrow enters the Great Conduit Crater, then pour fast enemies OVER the outer crater wall from out of sight!
  if (combat.finaleShowdown) {
    const fs = combat.finaleShowdown;
    if (!fs.triggered) {
      if (Math.hypot(player.x, player.z) <= 44) {
        fs.triggered = true;
        fs.timer = 0;
        const isWarlord = fs.enemyKind === "boss_warlord";
        SoundFX.killChord();
        toast(isWarlord
          ? "⚔ AMBUSH! Warlord Vane's elite warband pours over the crater walls!"
          : "⚔ AMBUSH! High Warden Thorne's elite wardens storm over the crater walls!");
        // Queue staggered over-the-rim wave coming from all around the hidden outer crater slope (r = 76..88m!)
        const baseAng = Math.atan2(player.x, player.z) + Math.PI; // Boss crests straight over the opposite rim in front of Sparrow!
        const delays = [0.0, 0.35, 0.85, 1.45, 2.1, 2.75];
        for (let i = 0; i < fs.totalCount; i++) {
          const ang = baseAng + (i / Math.max(1, fs.totalCount)) * Math.PI * 2 + (i === 0 ? 0 : 0.25);
          const rimDist = i === 0 ? 84 : (76 + (i % 3) * 5);
          fs.queue.push({ idx: i, delay: delays[i] ?? (i * 0.45), ang, rimDist });
        }
      }
    } else if (fs.queue.length > 0) {
      fs.timer += worldDt;
      const isWarlord = fs.enemyKind === "boss_warlord";
      for (let qi = fs.queue.length - 1; qi >= 0; qi--) {
        const item = fs.queue[qi];
        if (fs.timer < item.delay) continue;
        fs.queue.splice(qi, 1);
        const i = item.idx;
        const wx = Math.sin(item.ang) * item.rimDist;
        const wz = Math.cos(item.ang) * item.rimDist;
        const wy = getHeight(wx, wz);
        const isBoss = i === 0;
        const isArcher = isBoss || i % 2 === 1;
        const bossName = isWarlord ? "WARLORD VANE ★" : "HIGH WARDEN THORNE ★";
        const ent = makeEnemyEntity(`${fs.missionId}_e_${i}`, {
          kind: fs.enemyKind,
          name: isBoss ? bossName : (isArcher ? "Elite Crater Bowman" : "Elite Crater Vanguard"),
          wx, wy, wz,
          missionId: fs.missionId,
          isFinaleEnemy: true,
          hp: isBoss ? 360 : (isArcher ? 105 : 115),
          speed: isBoss ? 14.8 : (isArcher ? 13.4 : 15.6),
          damage: isBoss ? 22 : (isArcher ? 16 : 17),
          isArcher,
          attackRange: isBoss ? 62 : (isArcher ? 54 : 3.2),
          aggroRange: 220,
          model: isBoss ? (isWarlord ? "evil_wizard" : "manaos_soldier") : (isArcher ? "cloaked_assassin" : "viking"),
          isBoss,
          hitRadius: isBoss ? 1.35 : 1.08,
          coinDrop: isBoss ? 60 : 15,
        });
        ent.state = "chase";
        combat.entities.push(ent);
        fs.spawnedCount += 1;
      }
    }
  }

  // Stop the wolf/dog attack SFX immediately once NO live wolves are attacking/chasing Sparrow!
  syncWolfAttackAudio();

  // Detect attacking wild animals OR active Village Siege raiders inside any village -> Village Defense kicks in & grants +1.0s friendly-fire immunity!
  villageAnimalTargets.clear();
  if (!isIntroIsolated()) {
    for (const e of combat.entities) {
      if (e.state === "dead") continue;
      if (e.isSiegeRaider && e.siegeVillageKey) {
        const prev = villageAnimalTargets.get(e.siegeVillageKey);
        if (!prev || Math.hypot(e.wx - player.x, e.wz - player.z) < Math.hypot(prev.wx - player.x, prev.wz - player.z)) {
          villageAnimalTargets.set(e.siegeVillageKey, e);
        }
        villageAnimalGrace.set(e.siegeVillageKey, 1.5);
        continue;
      }
      if (!e.isAnimal || e.damage <= 0) continue;
      const dToPlayer = Math.hypot(e.wx - player.x, e.wz - player.z);
      const isAttacking = e.state === "chase" || (!cloaked && e.aggroRange > 0 && dToPlayer <= e.aggroRange);
      if (!isAttacking) continue;
      const vKey = getContainingVillageKey(e.wx, e.wz) || (dToPlayer < 28 ? getContainingVillageKey(player.x, player.z) : null);
      if (!vKey) continue;
      const prev = villageAnimalTargets.get(vKey);
      if (!prev || dToPlayer < Math.hypot(prev.wx - player.x, prev.wz - player.z)) {
        villageAnimalTargets.set(vKey, e);
      }
      villageAnimalGrace.set(vKey, 1.0);
      const nowMs = performance.now();
      if (nowMs - (villageAnimalToastAt.get(vKey) || 0) > 9000) {
        villageAnimalToastAt.set(vKey, nowMs);
        const vObj = VILLAGES.find((v) => v.id === vKey);
        toast(`🛡 ${vObj ? vObj.name : "Village"} defenders rush in to help slay the ${e.name}!`);
      }
    }
  }
  for (const [vKey, rem] of villageAnimalGrace.entries()) {
    if (villageAnimalTargets.has(vKey)) continue;
    const next = rem - rawDt;
    if (next <= 0) villageAnimalGrace.delete(vKey);
    else villageAnimalGrace.set(vKey, next);
  }

  // Village temporary alarm countdown (cools down if you flee the village & aren't permanently Notorious)
  for (const [vKey, rem] of hostileVillages.entries()) {
    const next = rem - worldDt;
    if (next <= 0) {
      hostileVillages.delete(vKey);
      if (!isTownsHostile(state)) {
        for (const n of NPC_WORLD) if (n.villageKey === vKey && n.alignment !== "evil") { n.provoked = false; n.crimeCounted = false; }
        for (const bg of BACKGROUND_NPCS) if (bg.villageKey === vKey) { bg.provoked = false; bg.crimeCounted = false; }
      }
    } else {
      hostileVillages.set(vKey, next);
    }
  }

  // Village Defense vs. Attacking Wild Animals (Allied villagers sprint in and slay attacking predators—Mirehollow stays dry on the dock!)
  const runNpcAnimalDefense = (actor, animal) => {
    if (actor.isThroneKing || actor.kbAirborne || Math.hypot(actor.kbVx || 0, actor.kbVz || 0) > 1.5) return;
    if (actor.hitFlash > 0) actor.hitFlash = Math.max(0, actor.hitFlash - rawDt);
    if (actor.swingAnim > 0) actor.swingAnim = Math.max(0, actor.swingAnim - rawDt);
    actor.isMoving = false; actor.isRunning = false; actor.isAimingBow = false;
    if (!animal || animal.state === "dead") return;
    const dx = animal.wx - actor.wx, dz = animal.wz - actor.wz;
    const d = Math.hypot(dx, dz) || 0.01;
    if (d > 96) return;
    actor.yaw = Math.atan2(dx, dz);
    actor.attackCooldown -= worldDt;

    const tryStepActor = (stepX, stepZ) => {
      const nx = actor.wx + stepX, nz = actor.wz + stepZ;
      if (actor.villageKey === "mirehollow" && getMireDockHeight(nx, nz) < -10) {
        // Hold at the wooden dock railing instead of jumping into the swamp water!
        return false;
      }
      actor.wx = nx;
      actor.wz = nz;
      actor.wy = getSurfaceHeight(nx, nz);
      return true;
    };

    if (actor.weapon === "bow") {
      if (d > 26 && tryStepActor((dx / d) * 10.5 * worldDt, (dz / d) * 10.5 * worldDt)) {
        actor.walkPhase += worldDt * 11.0;
        actor.isMoving = true; actor.isRunning = true;
      } else {
        actor.isAimingBow = true;
      }
      if (d <= 54 && actor.attackCooldown <= 0) {
        actor.attackCooldown = 0.95 + Math.random() * 0.3;
        actor.swingAnim = 0.22;
        SoundFX.bowShoot(0.6, false);
        applyDamageToEntity(animal, 24, false, false, true);
      }
    } else {
      const moveSpd = actor.weapon === "sword" ? 13.8 : 12.6;
      const dmg = actor.weapon === "sword" ? 30 : actor.weapon === "staff" ? 26 : 22;
      const stepped = d > 2.6 ? tryStepActor((dx / d) * moveSpd * worldDt, (dz / d) * moveSpd * worldDt) : false;
      if (stepped) {
        actor.walkPhase += worldDt * 13.5;
        actor.isMoving = true; actor.isRunning = true;
      } else if (actor.attackCooldown <= 0 && (d <= 3.0 || (actor.villageKey === "mirehollow" && d <= 22))) {
        actor.attackCooldown = actor.villageKey === "mirehollow" && d > 3.0 ? 1.15 : 0.72;
        actor.swingAnim = 0.30;
        SoundFX.melee();
        applyDamageToEntity(animal, dmg, false, false, true);
      }
    }
  };

  // Unified Fighting-Back AI for Named NPCs & Villagers (Village Defenders are FAST, STRONG & CONVERGE!)
  const runNpcCombatBehavior = (actor, isHostileNow) => {
    if (actor.isThroneKing || actor.kbAirborne || Math.hypot(actor.kbVx || 0, actor.kbVz || 0) > 1.5) return;
    if (actor.hitFlash > 0) actor.hitFlash = Math.max(0, actor.hitFlash - rawDt);
    if (actor.swingAnim > 0) actor.swingAnim = Math.max(0, actor.swingAnim - rawDt);
    actor.isAimingBow = false;
    if (!isHostileNow || cloaked) return;
    actor.isMoving = false; actor.isRunning = false;

    const isVillageDefender = actor.alignment !== "evil" && !actor.isRural;
    const dx = player.x - actor.wx, dz = player.z - actor.wz;
    const d = Math.hypot(dx, dz);
    const maxAggro = isVillageDefender ? 98 : (actor.weapon === "bow" ? 68 : 48);
    if (d > maxAggro) return;

    actor.yaw = Math.atan2(dx, dz);
    actor.attackCooldown -= worldDt;

    if (actor.weapon === "bow") {
      const bowChaseSpd = isVillageDefender ? 10.5 : 5.6;
      if (d > 38) {
        actor.wx += (dx / d) * bowChaseSpd * worldDt;
        actor.wz += (dz / d) * bowChaseSpd * worldDt;
        actor.wy = getSurfaceHeight(actor.wx, actor.wz);
        actor.walkPhase += worldDt * 11.0;
        actor.isMoving = true; actor.isRunning = true;
      } else if (d < 10) {
        actor.wx -= (dx / d) * 4.8 * worldDt;
        actor.wz -= (dz / d) * 4.8 * worldDt;
        actor.wy = getSurfaceHeight(actor.wx, actor.wz);
        actor.walkPhase += worldDt * 7.5;
        actor.isMoving = true; actor.isRunning = false;
      } else {
        actor.isAimingBow = true;
      }
      if (d <= 62 && actor.attackCooldown <= 0) {
        actor.attackCooldown = isVillageDefender ? (0.95 + Math.random() * 0.35) : (1.9 + Math.random() * 0.5);
        actor.swingAnim = 0.24;
        const spd = isVillageDefender ? 56 : 42;
        const flightT = d / spd;
        const aimY = (player.y - 0.5) - (actor.wy + 1.8) + 0.5 * 12 * flightT * flightT;
        const len = Math.hypot(dx, aimY, dz) || 1;
        combat.enemyArrows.push({
          x: actor.wx, y: actor.wy + 1.85, z: actor.wz,
          vx: (dx / len) * spd, vy: (aimY / len) * spd, vz: (dz / len) * spd,
          damage: isVillageDefender ? 26 : 14, sourceName: `${actor.name} (Bow)`, life: 4.5,
        });
        SoundFX.bowShoot(0.65, false);
      }
    } else {
      const moveSpd = isVillageDefender
        ? (actor.weapon === "sword" ? 15.2 : 14.0)
        : (actor.weapon === "sword" ? 7.8 : actor.weapon === "staff" ? 6.8 : 7.2);
      const dmg = isVillageDefender
        ? (actor.weapon === "sword" ? 36 : actor.weapon === "staff" ? 32 : 28)
        : (actor.weapon === "sword" ? 16 : actor.weapon === "staff" ? 13 : 10);
      if (d > 2.8) {
        actor.wx += (dx / d) * moveSpd * worldDt;
        actor.wz += (dz / d) * moveSpd * worldDt;
        actor.wy = getSurfaceHeight(actor.wx, actor.wz);
        actor.walkPhase += worldDt * (isVillageDefender ? 15.0 : 9.8);
        actor.isMoving = true; actor.isRunning = true;
      } else if (actor.attackCooldown <= 0) {
        actor.attackCooldown = isVillageDefender ? 0.68 : (actor.weapon === "fists" ? 0.95 : 1.25);
        actor.swingAnim = 0.30;
        SoundFX.melee();
        damagePlayer(dmg, `${actor.name} (${actor.weapon})`);
      }
    }
  };

  if (!isIntroIsolated()) {
    for (const npc of NPC_WORLD) {
      if (state.deadNpcs.includes(npc.id)) continue;
      if (npc.knockedOutTimer > 0) {
        npc.knockedOutTimer = Math.max(0, npc.knockedOutTimer - worldDt);
        continue;
      }
      const hostileNow = npc.provoked || (!npc.isShop && npc.alignment !== "evil" && (isTownsHostile(state) || hostileVillages.has(npc.villageKey) || isVillageHot(state, npc.villageKey)));
      const defendAnimal = !hostileNow && !npc.isShop && npc.alignment !== "evil" && npc.villageKey ? villageAnimalTargets.get(npc.villageKey) : null;
      npc.defendingAnimal = Boolean(defendAnimal && defendAnimal.state !== "dead");
      if (npc.defendingAnimal) runNpcAnimalDefense(npc, defendAnimal);
      else runNpcCombatBehavior(npc, hostileNow);
    }

    for (const bg of BACKGROUND_NPCS) {
      if (bg.dead) continue;
      const hostileNow = bg.provoked || isTownsHostile(state) || hostileVillages.has(bg.villageKey) || isVillageHot(state, bg.villageKey);
      const defendAnimal = !hostileNow && !bg.isRural && bg.villageKey ? villageAnimalTargets.get(bg.villageKey) : null;
      bg.defendingAnimal = Boolean(defendAnimal && defendAnimal.state !== "dead");
      if (bg.defendingAnimal) runNpcAnimalDefense(bg, defendAnimal);
      else runNpcCombatBehavior(bg, hostileNow);
    }
  }

  // Escort Missions Update (array)
  for (let ei = combat.escorts.length - 1; ei >= 0; ei--) {
    const esc = combat.escorts[ei];
    esc.isMoving = false;
    const dPlayer = Math.hypot(player.x - esc.wx, player.z - esc.wz);
    const dx = esc.destX - esc.wx, dz = esc.destZ - esc.wz;
    const dDest = Math.hypot(dx, dz);
    if (dDest < 6.5) {
      const mid = esc.missionId;
      combat.escorts.splice(ei, 1);
      markMissionObjectiveReady(mid);
    } else if (dPlayer < 24) {
      esc.wx += (dx / dDest) * 4.8 * worldDt;
      esc.wz += (dz / dDest) * 4.8 * worldDt;
      esc.wy = getHeight(esc.wx, esc.wz);
      esc.yaw = Math.atan2(dx, dz);
      esc.walkPhase += worldDt * 7.5;
      esc.isMoving = true;

      if ((esc.wavesSpawned === 0 && dDest < 95) || (esc.wavesSpawned === 1 && dDest < 45)) {
        esc.wavesSpawned += 1;
        toast(`⚠ Ambush! Stop the robbers attacking ${esc.name}!`);
        for (let w = 0; w < 2; w++) {
          const ax = esc.wx + (w === 0 ? -16 : 16), az = esc.wz - 16;
          combat.entities.push(makeEnemyEntity(`${esc.missionId}_amb_${esc.wavesSpawned}_${w}`, {
            kind: "bandit", name: "Ambush Robber", wx: ax, wy: getHeight(ax, az), wz: az,
            hp: 58, speed: 6.2, damage: 10, aggroRange: 40, model: "manaos_soldier", coinDrop: 10,
            escortMissionId: esc.missionId,
          }));
        }
      }
    }
  }

  // PI Tailing Missions Update (array — waits until Sparrow approaches within 44m!)
  for (let piIdx = combat.piTails.length - 1; piIdx >= 0; piIdx--) {
    const pi = combat.piTails[piIdx];
    pi.isMoving = false;
    const dx = pi.destX - pi.wx, dz = pi.destZ - pi.wz;
    const dDest = Math.hypot(dx, dz);
    const dP = Math.hypot(player.x - pi.wx, player.z - pi.wz);
    if (!pi.started) {
      if (dP <= 44) {
        pi.started = true;
        toast(`🕵 ${pi.name} is on the move! Stay 12–48m behind without being spotted.`);
      }
      continue;
    }
    if (dDest < 5.5) {
      const mid = pi.missionId;
      combat.piTails.splice(piIdx, 1);
      markMissionObjectiveReady(mid);
    } else {
      pi.wx += (dx / dDest) * 3.6 * worldDt;
      pi.wz += (dz / dDest) * 3.6 * worldDt;
      pi.wy = getHeight(pi.wx, pi.wz);
      pi.yaw = Math.atan2(dx, dz);
      pi.walkPhase += worldDt * 6.5;
      pi.isMoving = true;

      if (!cloaked && dP < 11) {
        pi.suspicion = Math.min(100, pi.suspicion + worldDt * 34);
      } else if (dP > 54) {
        pi.suspicion = Math.min(100, pi.suspicion + worldDt * 18);
      } else {
        pi.suspicion = Math.max(0, pi.suspicion - worldDt * 24);
      }
      if (pi.suspicion >= 100) {
        toast("Cover blown! Suspect returned to start—approach within 44m to try again.");
        pi.wx = pi.startX; pi.wz = pi.startZ; pi.wy = getHeight(pi.wx, pi.wz);
        pi.suspicion = 0;
        pi.started = false;
      }
    }
  }

  // Telescope Scouting Mission Update (works with Telescope [Z] up to 280m OR close look <55m!)
  if (combat.scoutPoints.length > 0) {
    const fx = -Math.sin(player.yaw) * Math.cos(player.pitch);
    const fy = Math.sin(player.pitch);
    const fz = -Math.cos(player.yaw) * Math.cos(player.pitch);
    const scoped = Boolean(keys[settings.keys.zoom]);
    for (const sp of combat.scoutPoints) {
      if (sp.scanned) continue;
      const dx = sp.wx - player.x, dy = sp.wy - player.y, dz = sp.wz - player.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      const dot = (dx * fx + dy * fy + dz * fz) / d;
      if ((scoped && dot > 0.975 && d < 280) || (!scoped && dot > 0.985 && d < 55)) {
        sp.scanProg = Math.min(1, sp.scanProg + rawDt * 1.45);
        if (sp.scanProg >= 1) {
          sp.scanned = true;
          SoundFX.chime(760, 0.25);
          const rem = combat.scoutPoints.filter((x) => x.missionId === sp.missionId && !x.scanned).length;
          toast(rem === 0 ? "All raider camps scouted! Report back." : `Scouted ${sp.label}! (${rem} left)`);
          if (rem === 0) markMissionObjectiveReady(sp.missionId);
        }
      }
    }
  }

  // Target-Shooting Duel Simulation (Side-by-Side, Matched Bow Stats, 1 Shot Each!)
  for (const duel of combat.duels) {
    if (duel.turn === "done") continue;
    const rowan = NPC_WORLD.find((n) => n.id === duel.npcId);
    if (rowan) {
      rowan.wx = duel.lineX; rowan.wz = duel.lineZ; rowan.wy = getHeight(duel.lineX, duel.lineZ);
      rowan.yaw = Math.atan2(duel.targetX - duel.lineX, duel.targetZ - duel.lineZ);
    }
    if (duel.turn === "approach") {
      if (Math.hypot(player.x - duel.lineX, player.z - duel.lineZ) < 12) {
        positionPlayerAtDuelLine(duel);
      }
      continue;
    }
    if (duel.turn === "npc_draw") {
      duel.npcDrawTimer -= rawDt;
      if (duel.npcDrawTimer <= 0) {
        // Rowan fires a real 3D ballistic arrow using Sparrow's EXACT bowStats (speed, gravity, spreadDeg)!
        // Iterative exact ballistic solution so Rowan actually compensates for arrow drop at ANY bow tier!
        const ox = duel.lineX, oy = getHeight(duel.lineX, duel.lineZ) + 1.9, oz = duel.lineZ;
        const speed = bowStats.speed;
        const grav = bowStats.gravity;
        const horiz0 = Math.hypot(duel.targetX - ox, duel.targetZ - oz) || 1;
        let estT = horiz0 / Math.max(12, speed);
        let basePitch = 0.08;
        let aimX = duel.targetX, aimZ = duel.targetZ;
        for (let iter = 0; iter < 4; iter++) {
          const swayAtImpact = Math.sin((nowSec + estT) * duel.swayFreq + duel.phase) * duel.swayAmp;
          aimX = duel.targetX;
          aimZ = duel.targetZ + swayAtImpact;
          const hDist = Math.hypot(aimX - ox, aimZ - oz) || 1;
          basePitch = Math.atan2((duel.targetY - oy) + 0.5 * grav * estT * estT, hDist);
          const cosP = Math.max(0.25, Math.cos(basePitch));
          estT = hDist / Math.max(10, speed * cosP);
        }
        const dx = aimX - ox, dz = aimZ - oz;
        // Fair round-tightening skill spread: Rowan misses often on Round 1, gets sharper on Rounds 2-4!
        const skillDeg = Math.max(0.22, 1.45 - (duel.round - 1) * 0.42) + bowStats.spreadDeg * 0.16;
        const spRad = (skillDeg * Math.PI) / 180;
        const jYaw = (Math.random() - 0.5) * 2 * spRad;
        const jPitch = (Math.random() - 0.5) * 2 * spRad;
        const finalYaw = Math.atan2(dx, dz) + jYaw;
        const finalPitch = basePitch + jPitch;
        const cp = Math.cos(finalPitch);
        duel.npcArrow = {
          x: ox, y: oy, z: oz,
          vx: Math.sin(finalYaw) * cp * speed,
          vy: Math.sin(finalPitch) * speed,
          vz: Math.cos(finalYaw) * cp * speed,
          gravity: grav,
          legendary: bowStats.bowTier === 4,
          life: 6.0,
        };
        duel.turn = "npc_flight";
        SoundFX.bowShoot(1.0, bowStats.bowTier === 4);
      }
    } else if (duel.turn === "npc_flight" && duel.npcArrow) {
      const a = duel.npcArrow;
      const px = a.x, py = a.y, pz = a.z;
      a.vy -= a.gravity * rawDt;
      a.x += a.vx * rawDt;
      a.y += a.vy * rawDt;
      a.z += a.vz * rawDt;
      a.life -= rawDt;
      const sway = Math.sin(nowSec * duel.swayFreq + duel.phase) * duel.swayAmp;
      const dtz = duel.targetZ + sway;
      if (segmentHitsSphere(px, py, pz, a.x, a.y, a.z, duel.targetX, duel.targetY, dtz, duel.radius + 0.15)) {
        duel.npcArrow = null;
        duel.turn = "done";
        SoundFX.hurt();
        spawnWorldPopup(duel.targetX, duel.targetY + 0.9, dtz, `${duel.npcName} HIT!`, true);
        const dm = getMissionById(duel.missionId);
        openBetaModal(
          `🎯 ${duel.npcName.toUpperCase()} HIT THE BULLSEYE FIRST!`,
          `<p style="font-size:18px;"><strong>${duel.npcName}</strong> nailed the distant swaying target on Round ${duel.round} using the same <strong>${bowStats.bowName}</strong>!</p>
           <p class="beta-note">Ready for a rematch? Stand right back on the firing line and claim the 145 Coin prize!</p>`,
          [
            {
              label: "↻ Rematch Right Now!",
              className: "start-btn",
              onClick: () => {
                closeBetaModal(true);
                duel.turn = "approach";
                duel.round = 1;
                positionPlayerAtDuelLine(duel);
                relockPointer();
              },
            },
            {
              label: "Step Away & Return to Oakhaven",
              className: "hud-btn",
              onClick: () => {
                closeBetaModal(true);
                finishDuelReturnToTown(duel);
                if (dm) {
                  state.activeMissions = state.activeMissions.filter((id) => id !== dm.id);
                  clearMissionSpawns(dm.id);
                  if (state.trackedMission === dm.id) state.trackedMission = state.activeMissions[0] || null;
                  autoSave();
                }
              },
            },
          ]
        );
      } else if (a.y <= getHeight(a.x, a.z) + 0.1 || a.life <= 0) {
        duel.npcArrow = null;
        duel.round += 1;
        duel.turn = "player";
        SoundFX.tick(420);
        toast(`🎯 ${duel.npcName} missed! Round ${duel.round} — YOUR TURN! Take your shot!`);
      }
    }
  }

  // Wandering Good NPC -> Evil Coven Auto-Popup Betrayal Trigger!
  for (const cc of combat.covenChoices) {
    if (cc.stage !== "approach_coven") continue;
    if (Math.hypot(player.x - cc.covenX, player.z - cc.covenZ) <= 38) {
      const m = getMissionById(cc.missionId);
      if (m) openCovenBetrayalDialogue(cc, m);
    }
  }

  // Patient Sniper Ambush Wait Mission (45-160s real-time wait in ambush position!)
  for (const amb of combat.ambushes) {
    if (amb.phase === "done") continue;
    const dPos = Math.hypot(player.x - amb.wx, player.z - amb.wz);
    if (amb.phase === "travel") {
      if (dPos <= amb.radius) {
        amb.phase = "waiting";
        amb.warnedOut = false;
        SoundFX.chime(560, 0.2);
        toast("🎯 IN AMBUSH POSITION! Sit tight and watch the pass—your target will arrive soon...");
      }
    } else if (amb.phase === "waiting") {
      if (dPos <= amb.radius + 5) {
        amb.waited += rawDt;
        amb.warnedOut = false;
        if (amb.waited >= amb.waitTotal) {
          amb.phase = "active";
          SoundFX.chime(760, 0.35);
          toast("👁 TARGET SPOTTED! The Rival Mercenary is entering the pass—drop them before they escape!");
          combat.entities.push(makeEnemyEntity(amb.targetId, {
            kind: "bandit",
            name: "Rival Mercenary (Target)",
            wx: amb.startX, wy: getHeight(amb.startX, amb.startZ), wz: amb.startZ,
            missionId: amb.missionId,
            hp: 95, speed: 6.2, damage: 12,
            aggroRange: 0,
            model: "hooded_adventurer",
            isAmbushTarget: true,
            ambushEndX: amb.endX,
            ambushEndZ: amb.endZ,
            coinDrop: 12,
          }));
        }
      } else if (!amb.warnedOut) {
        amb.warnedOut = true;
        toast("⚠ You stepped out of the ambush overlook—return to the glowing ring to resume waiting!");
      }
    }
  }

  // Night-Signal Smugglers: spawn smugglers when NIGHT falls!
  for (const ns of combat.nightSignals) {
    if (!ns.smugglersSpawned && player.isNight) {
      ns.smugglersSpawned = true;
      toast("🌙 Night has fallen! Blinking blue smuggler lanterns lit up in the western woods!");
      for (let i = 0; i < 2; i++) {
        const sx = ns.wx + (i === 0 ? -5 : 5), sz = ns.wz + (i === 0 ? 4 : -4);
        combat.entities.push(makeEnemyEntity(`${ns.missionId}_smug_${i}`, {
          kind: "bandit_mixed", name: i === 0 ? "Night Smuggler Captain" : "Night Smuggler Archer",
          wx: sx, wy: getHeight(sx, sz), wz: sz,
          missionId: ns.missionId,
          hp: 76, speed: 6.8, damage: 14, isArcher: i === 1,
          attackRange: i === 1 ? 48 : 2.8, aggroRange: 44,
          model: "cloaked_assassin", coinDrop: 12,
        }));
      }
    }
  }

  // Moving Golden Message-Hawk Flight Simulation!
  for (const bc of combat.birdCouriers) {
    if (bc.dead) continue;
    bc.wingPhase += worldDt * 12;
    if (!bc.started) {
      if (Math.hypot(player.x - bc.wx, player.z - bc.wz) <= 85) {
        bc.started = true;
        SoundFX.birdChirp();
        toast("🦅 THE GOLDEN MESSAGE-HAWK LAUNCHED! Chase it across the valley before it reaches Sunreach Gate!");
      }
      continue;
    }
    const dx = bc.destX - bc.wx, dz = bc.destZ - bc.wz;
    const d = Math.hypot(dx, dz) || 0.01;
    if (d < 8.0) {
      failMission(bc.missionId, "The Golden Message-Hawk reached Sunreach Gate with the sealed scroll!");
      continue;
    }
    bc.wx += (dx / d) * bc.speed * worldDt;
    bc.wz += (dz / d) * bc.speed * worldDt;
    bc.wy = getHeight(bc.wx, bc.wz) + 11.5 + Math.sin(nowSec * 2.2) * 1.1;
    bc.yaw = Math.atan2(dx, dz);
  }

  // Defend the Village Gate: 3-Wave Siege Spawner Timer!
  for (const vs of combat.villageSieges) {
    if (vs.done || vs.waveTimer <= 0) continue;
    vs.waveTimer -= worldDt;
    if (vs.waveTimer <= 0) {
      spawnNextVillageSiegeWave(vs);
    }
  }

  // Keep NPCs, enemies & wild animals safely inside the map bounds (ONLY the player can fall off the edge!)
  for (const e of combat.entities) {
    if (e.state !== "dead") { clampActorToMap(e); e.wy = getSurfaceHeight(e.wx, e.wz); }
  }
  for (const n of NPC_WORLD) { clampActorToMap(n); n.wy = getSurfaceHeight(n.wx, n.wz); }
  for (const bg of BACKGROUND_NPCS) { if (!bg.dead) { clampActorToMap(bg); bg.wy = getSurfaceHeight(bg.wx, bg.wz); } }

  // Outer-Map Lost Child Following Player (Matches Sparrow's Exact Speed, stays safely inside map edge!)
  if (state.activeLostChild && !isIntroIsolated()) {
    const ch = LOST_CHILDREN.find((c) => c.id === state.activeLostChild);
    if (ch && !isOffMapEdge(player.x, player.z)) {
      const dx = player.x - ch.wx, dz = player.z - ch.wz;
      const dist = Math.hypot(dx, dz);
      if (dist > 45) {
        // Fast-traveled or respawned -> teleport gently right behind Sparrow safely inside map!
        ch.wx = player.x + Math.sin(player.yaw) * 3.5;
        ch.wz = player.z + Math.cos(player.yaw) * 3.5;
        clampActorToMap(ch);
        ch.wy = getHeight(ch.wx, ch.wz);
      } else if (dist > 3.5) {
        const matchSpd = Math.max(12.8, (player.moveSpeed || 13.5) * 1.06);
        const step = Math.min(dist - 3.0, matchSpd * rawDt);
        ch.wx += (dx / dist) * step;
        ch.wz += (dz / dist) * step;
        clampActorToMap(ch);
        ch.wy = getHeight(ch.wx, ch.wz);
        ch.yaw = Math.atan2(dx, dz);
        ch.walkPhase += rawDt * (matchSpd > 16 ? 12 : 8.5);
        ch.isMoving = true;
        ch.isRunning = matchSpd > 15;
      } else {
        ch.isMoving = false;
        ch.isRunning = false;
      }
      // Auto-reunite when walking right up to the waiting parent!
      if (Math.hypot(player.x - ch.parentWx, player.z - ch.parentWz) <= 8.5) {
        openNpcDialogue({ kind: "lost_parent", childId: ch.id });
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Matrix & Render Loop
// ---------------------------------------------------------------------------
function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function mat4View(px, py, pz, yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const rx = cy, ry = 0, rz = -sy, ux = sy * sp, uy = cp, uz = cy * sp, fx = sy * cp, fy = -sp, fz = cy * cp;
  return new Float32Array([
    rx, ux, fx, 0, ry, uy, fy, 0, rz, uz, fz, 0,
    -(rx * px + ry * py + rz * pz), -(ux * px + uy * py + uz * pz), -(fx * px + fy * py + fz * pz), 1,
  ]);
}
function mulMat4Vec4(m, v) {
  return [
    m[0]*v[0] + m[4]*v[1] + m[8]*v[2] + m[12]*v[3],
    m[1]*v[0] + m[5]*v[1] + m[9]*v[2] + m[13]*v[3],
    m[2]*v[0] + m[6]*v[1] + m[10]*v[2] + m[14]*v[3],
    m[3]*v[0] + m[7]*v[1] + m[11]*v[2] + m[15]*v[3],
  ];
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);
}
window.addEventListener("resize", resize);
resize();

function drawBuffers(m) {
  for (const [attr, buf, sz] of [[loc.aPos, m.pos, 3], [loc.aNorm, m.norm, 3], [loc.aColor, m.col, 3], [loc.aEmissive, m.em, 1]]) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, sz, gl.FLOAT, false, 0, 0);
  }
  gl.drawArrays(gl.TRIANGLES, 0, m.count);
}

const dynBuf = { pos: gl.createBuffer(), norm: gl.createBuffer(), col: gl.createBuffer(), em: gl.createBuffer(), count: 0 };
const bowBuf = { pos: gl.createBuffer(), norm: gl.createBuffer(), col: gl.createBuffer(), em: gl.createBuffer(), count: 0 };

// Persistent DOM tag pools for NPCs & Enemies
const npcTagPool = NPC_WORLD.map((npc) => {
  const el = document.createElement("div");
  el.className = "npc-tag" + (npc.isShop ? " enemy-tag shop" : npc.alignment === "evil" ? " enemy-tag evil-npc" : "");
  el.style.display = "none";
  npcLabelLayer.appendChild(el);
  return { npc, el };
});
const enemyTagEls = new Map();

let prevTime = performance.now();

function frame(now) {
  const rawDt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;
  const nowSec = now * 0.001;
  const onTitle = !startOverlay.classList.contains("hidden");
  document.body.classList.toggle("in-conduit", Boolean(conduitSession) && !onTitle);
  document.body.classList.toggle("in-demon-boss", Boolean(demonSession) && !onTitle);
  const finaleBattleActive = Boolean(
    combat.finaleShowdown?.triggered &&
    state.activeMissions.some((id) => id === "fin_good_4" || id === "fin_evil_4") &&
    !state.endingReached
  );
  const musicMode = onTitle ? "overworld"
    : (Boolean(demonSession) || Boolean(portalWarp && portalWarp.mode === "demon_boss") || finaleBattleActive) ? "boss"
    : (Boolean(conduitSession) || Boolean(portalWarp && portalWarp.mode !== "demon_boss")) ? "conduit"
    : "overworld";
  MusicManager.update(rawDt, musicMode, introSeq?.phase === "title_zoom");
  const bowStats = computeBowStats(state, UPGRADES);

  // Slow-Mo Focus Meter: Base 5s, Tier 1 8s, Tier 2 12s, Tier 3 16s; empty -> full refills in 5s for ALL tiers!
  if (combat.focus.max !== bowStats.focusMax) {
    const ratio = combat.focus.max > 0 ? combat.focus.energy / combat.focus.max : 1;
    combat.focus.max = bowStats.focusMax;
    combat.focus.energy = Math.min(combat.focus.max, ratio * combat.focus.max);
  }
  if (!onTitle && !isUiBlocking()) {
    if (combat.bow.drawing) {
      combat.focus.energy = Math.max(0, combat.focus.energy - rawDt);
    } else {
      combat.focus.energy = Math.min(combat.focus.max, combat.focus.energy + (combat.focus.max / 5.0) * rawDt);
    }
    // Village Sanctuary Shrine 30s real-time cooldowns
    for (const [sid, rem] of shrineCooldowns.entries()) {
      const next = rem - rawDt;
      if (next <= 0) shrineCooldowns.delete(sid);
      else shrineCooldowns.set(sid, next);
    }
  }
  const slowMoActive = !isUiBlocking() && combat.bow.drawing && bowStats.slowMo < 0.99 && combat.focus.energy > 0.01;
  const timeScale = introSeq?.phase === "kill_cam" ? 0.25 : slowMoActive ? bowStats.slowMo : 1.0;
  const worldDt = rawDt * timeScale;

  if (!onTitle && focusMeterWrap && focusMeterFill && focusMeterText) {
    const fPct = combat.focus.max > 0 ? (combat.focus.energy / combat.focus.max) * 100 : 0;
    const isDepleted = combat.bow.drawing && combat.focus.energy <= 0.01;
    focusMeterFill.style.width = `${Math.max(0, Math.min(100, fPct)).toFixed(1)}%`;
    focusMeterWrap.classList.toggle("active", combat.bow.drawing || combat.focus.energy < combat.focus.max - 0.02);
    focusMeterWrap.classList.toggle("depleted", isDepleted);
    focusMeterText.textContent = isDepleted
      ? "👁 FOCUS DEPLETED (SLOW-MO OFF)"
      : `👁 FOCUS ${combat.focus.energy.toFixed(1)} / ${combat.focus.max.toFixed(0)}s`;
  }

  // -------------------------------------------------------------------------
  // 1) MYMA-STYLE SPACE PORTAL WARP TRANSITION (Overworld -> Ethereal Realm ONLY!)
  // -------------------------------------------------------------------------
  if (portalWarp) {
    portalWarp.t += rawDt;
    const t = portalWarp.t;
    for (const { el } of npcTagPool) el.style.display = "none";
    for (const el of enemyTagEls.values()) el.style.display = "none";

    gl.clearColor(0.01, 0.015, 0.04, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);

    const pProj = mat4Perspective((78 * Math.PI) / 180, canvas.width / canvas.height, 0.2, 420);
    const pView = mat4View(0, 0, 0, portalWarp.yaw, portalWarp.pitch);
    gl.uniformMatrix4fv(loc.uProj, false, pProj);
    gl.uniformMatrix4fv(loc.uView, false, pView);
    gl.uniformMatrix4fv(loc.uModel, false, MAT4_ID);
    gl.uniform3f(loc.uCamPos, 0, 0, 0);
    gl.uniform3f(loc.uSunDir, 0, 1, 0);
    gl.uniform3f(loc.uSunColor, 0.8, 0.9, 1.0);
    gl.uniform3f(loc.uAmbientSky, 0.4, 0.5, 0.8);
    gl.uniform3f(loc.uAmbientGround, 0.2, 0.2, 0.3);
    gl.uniform3f(loc.uFogColor, 0.01, 0.02, 0.05);
    gl.uniform1f(loc.uFogDensity, 0.0025);
    gl.uniform1f(loc.uLanternStrength, 0); gl.uniform1f(loc.uFireStrength, 0); gl.uniform1f(loc.uConduitStrength, 0);
    gl.uniform1f(loc.uAlpha, 1.0);

    const cd = new MeshBuilder();
    const eyePulse = 1 + ((t * 1.9) % 1) * 3.8;
    for (let k = 0; k < 12; k++) {
      const a = t * 1.2 + (k / 12) * Math.PI * 2;
      cd.addBox(Math.cos(a) * 4.5 * eyePulse, Math.sin(a) * 4.5 * eyePulse, -115, 2.2, 0.8, 1.2, [0.35, 0.95, 1.0], 1.8, a);
    }
    cd.addDisc(0, 0, -125, 8.5, 8.5, 14, [0.02, 0.02, 0.05], 0.1);
    // 160 rushing warp star-streaks in 360 degrees
    for (let i = 0; i < 160; i++) {
      const th = hash2(i, 951) * Math.PI * 2;
      const ph = (hash2(i, 953) - 0.5) * 2.2;
      const dist = 16 + ((hash2(i, 957) * 140 - t * 125) % 140 + 140) % 140;
      const sx = Math.cos(th) * Math.cos(ph) * dist;
      const sy = Math.sin(ph) * dist;
      const sz = Math.sin(th) * Math.cos(ph) * dist;
      const col = i % 3 === 0 ? [0.65, 0.90, 1.0] : i % 3 === 1 ? [1.0, 0.88, 0.55] : [0.85, 0.65, 1.0];
      cd.addBox(sx, sy, sz, 0.26, 0.26, 5.2, col, 1.85);
    }
    // 4 spinning spiral galaxy clusters rushing past
    for (let g = 0; g < 4; g++) {
      const gx = Math.cos(g * 1.57 + t * 0.45) * 52, gy = Math.sin(g * 2.1) * 30;
      const gz = -((180 - ((g * 45 + t * 72) % 180)) - 20);
      for (let arm = 0; arm < 10; arm++) {
        const aa = arm * 0.62 + t * 2.2, ar = 1.5 + arm * 0.9;
        cd.addBox(gx + Math.cos(aa) * ar, gy + Math.sin(aa) * ar, gz, 0.9, 0.9, 0.9, g % 2 ? [0.95, 0.65, 1.0] : [0.35, 0.92, 1.0], 1.75);
      }
    }
    if (t > portalWarp.duration - 0.55) {
      const wp = (t - (portalWarp.duration - 0.55)) / 0.55;
      cd.addDisc(0, 0, -120 + wp * 116, 26 * wp, 26 * wp, 16, [1.0, 0.92, 0.55], 2.0);
    }
    for (const [key, arr] of [["pos", cd.pos], ["norm", cd.norm], ["col", cd.col], ["em", cd.em]]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf[key]);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
    }
    dynBuf.count = cd.pos.length / 3;
    drawBuffers(dynBuf);
    gl.enable(gl.CULL_FACE);

    if (t >= portalWarp.duration) finishPortalWarp();
    requestAnimationFrame(frame);
    return;
  }

  // -------------------------------------------------------------------------
  // 2) ETHEREAL CONDUIT REALM — 30 WAVES & 4 MOVING TRAIN RIDES!
  // -------------------------------------------------------------------------
  if (conduitSession && !onTitle) {
    for (const { el } of npcTagPool) el.style.display = "none";
    conduitHud.classList.remove("hidden");
    interactPrompt.classList.add("hidden");
    missionStatusBox.classList.add("hidden");

    const cs = conduitSession;
    const realm = cs.realm;

    if (!isUiBlocking()) {
      const ySign = settings.invertY ? -1 : 1;
      if (keys["arrowleft"]) player.yaw += 1.9 * rawDt;
      if (keys["arrowright"]) player.yaw -= 1.9 * rawDt;
      if (keys["arrowup"]) player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch + 1.3 * rawDt * ySign));
      if (keys["arrowdown"]) player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch - 1.3 * rawDt * ySign));

      // Gentle platform/flatcar strafing clamped safely so you never fall off!
      let fwd = 0, strafe = 0;
      if (keys[settings.keys.forward]) fwd += 1;
      if (keys[settings.keys.back]) fwd -= 1;
      if (keys[settings.keys.left]) strafe -= 1;
      if (keys[settings.keys.right]) strafe += 1;
      if (fwd !== 0 || strafe !== 0) {
        const len = Math.hypot(fwd, strafe); fwd /= len; strafe /= len;
        const spd = 7.5 * (combat.bow.drawing ? 0.55 : 1.0);
        const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
        player.x += (-sy * fwd + cy * strafe) * spd * rawDt;
        player.z += (-cy * fwd - sy * strafe) * spd * rawDt;
        const r = Math.hypot(player.x, player.z);
        if (r > 4.2) { player.x = (player.x / r) * 4.2; player.z = (player.z / r) * 4.2; }
      }
      player.y = 2.4 + (cs.def.isMoving ? Math.sin(nowSec * 3.2) * 0.08 : 0);

      // Update bow charge, sway, recoil & hitmarker in real-time
      if (combat.hitMarker.timer > 0) combat.hitMarker.timer = Math.max(0, combat.hitMarker.timer - rawDt);
      if (combat.damageFlash > 0) combat.damageFlash = Math.max(0, combat.damageFlash - rawDt * 2.8);
      if (combat.bow.drawing) combat.bow.charge = Math.min(1, combat.bow.charge + rawDt / bowStats.drawTime);
      if (combat.bow.recoil > 0) combat.bow.recoil = Math.max(0, combat.bow.recoil - rawDt * 4.5);
      if (combat.bow.meleeTimer > 0) combat.bow.meleeTimer = Math.max(0, combat.bow.meleeTimer - rawDt);
      combat.bow.swayPhase += rawDt * (combat.bow.drawing ? 2.6 : 1.5);
      const swayScale = bowStats.swayAmp * (combat.bow.drawing ? 1.15 : 0.4);
      combat.bow.swayX = Math.sin(combat.bow.swayPhase * 1.1) * swayScale;
      combat.bow.swayY = Math.cos(combat.bow.swayPhase * 1.7) * swayScale * 0.7;

      updateConduitSession(cs, rawDt, worldDt, nowSec, player, bowStats, {
        onTargetSpawn: () => SoundFX.tick(760),
        onTrainClack: () => SoundFX.trainClack(),
        onExplode: () => SoundFX.explosion(),
        onHit: (crit, label, hx, hy, hz) => {
          state.stats.shotsHit += 1;
          if (crit) state.stats.headshots += 1;
          combat.hitMarker = { timer: 0.30, crit, label };
          SoundFX.hit(crit);
          spawnWorldPopup(hx, hy + 1.2, hz, label, crit);
        },
        onDecoyHit: (label, hx, hy, hz) => {
          combat.damageFlash = 0.65;
          combat.hitMarker = { timer: 0.35, crit: false, label };
          SoundFX.decoyBuzz();
          spawnWorldPopup(hx, hy + 1.2, hz, label, false);
        },
        onToast: (msg) => toast(msg),
        onWaveEnd: (sess) => showConduitWaveResult(sess),
      });
    }

    // Update Ethereal Conduit Live HUD & Reticle
    if (chLbl1) chLbl1.textContent = "SCORE / GOAL";
    if (chLbl2) chLbl2.textContent = "TIME LEFT";
    if (chLbl3) chLbl3.textContent = "COMBO";
    chRealmBadge.textContent = `${realm.badge} • ${realm.name.toUpperCase()}`;
    chRealmBadge.style.borderColor = realm.accent;
    chRealmBadge.style.color = realm.accent;
    chWaveNum.textContent = `WAVE ${cs.wave} / 30${cs.testMode ? " (TEST)" : ""}`;
    chTwistTag.textContent = cs.def.twistTag;
    chWaveTitle.textContent = cs.def.title;
    chScoreVal.textContent = `${cs.score} / ${cs.def.passQuota}`;
    chScoreVal.style.color = cs.score >= cs.def.passQuota ? "#7dffb0" : "#ffe59e";
    const remSec = Math.max(0, cs.duration - cs.t);
    chTimerVal.textContent = `${remSec.toFixed(1)}s`;
    chTimerVal.style.color = remSec <= 6 ? "#ff8878" : "#ffe59e";
    chComboVal.textContent = `×${cs.combo}`;

    regionNameEl.textContent = `ETHEREAL CONDUIT • ${realm.badge}`;
    coinReadout.textContent = `🪙 ${state.player.coins} Coin`;
    hpFill.style.width = `${Math.max(0, (state.player.hp / state.player.maxHp) * 100)}%`;
    hpText.textContent = `${state.player.hp}/${state.player.maxHp}`;
    const shMax = state.player.maxShield || 50;
    const shVal = state.player.shield || 0;
    if (shieldFill) shieldFill.style.width = `${Math.max(0, (shVal / shMax) * 100)}%`;
    if (shieldText) shieldText.textContent = `${shVal}/${shMax}`;
    damageVignette.style.opacity = combat.damageFlash.toFixed(2);
    slowMoVignette.style.opacity = slowMoActive ? "0.85" : "0";

    const retSpread = Math.max(4, (bowStats.spreadDeg * 5.2 + 8) * (1 - combat.bow.charge * 0.72));
    bowReticle.style.setProperty("--spread", `${retSpread.toFixed(1)}px`);
    bowReticle.classList.toggle("full", combat.bow.charge >= 0.98);
    bowReticle.classList.toggle("legendary", bowStats.bowTier === 4);
    dropTicks.classList.toggle("hidden", !bowStats.dropGuide || !combat.bow.drawing);
    hitMarkerEl.classList.toggle("hidden", combat.hitMarker.timer <= 0);
    hitMarkerEl.classList.toggle("crit", combat.hitMarker.crit);
    hitLabelEl.classList.toggle("hidden", combat.hitMarker.timer <= 0 || !combat.hitMarker.label);
    hitLabelEl.textContent = combat.hitMarker.label;
    bowDrawBar.querySelector(".bow-draw-track").classList.toggle("visible", combat.bow.drawing);
    bowDrawFill.style.width = `${Math.round(combat.bow.charge * 100)}%`;
    bowNameTag.textContent = `${bowStats.bowName}${slowMoActive ? " • SLOW-MO" : ""} • ∞ Arrows`;

    // Render Ethereal Realm 3D Scene
    gl.clearColor(realm.sky[0], realm.sky[1], realm.sky[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);

    const zoomScope = !isUiBlocking() && keys[settings.keys.zoom];
    if (telescopeOverlay) telescopeOverlay.classList.toggle("hidden", !zoomScope);
    const drawZoomFov = (slowMoActive && bowStats.drawZoom > 1)
      ? settings.fov / (1 + (bowStats.drawZoom - 1) * combat.bow.charge)
      : settings.fov;
    const targetFov = zoomScope ? telescopeFov : drawZoomFov;
    currentFov += (targetFov - currentFov) * Math.min(1, rawDt * 12);

    const cProj = mat4Perspective((currentFov * Math.PI) / 180, canvas.width / canvas.height, 0.25, 420);
    const cView = mat4View(player.x, player.y, player.z, player.yaw, player.pitch);
    gl.uniformMatrix4fv(loc.uProj, false, cProj);
    gl.uniformMatrix4fv(loc.uModel, false, MAT4_ID);
    gl.uniform3f(loc.uCamPos, player.x, player.y, player.z);
    gl.uniform1f(loc.uWindTime, nowSec);
    gl.uniform1f(loc.uSwayAmp, 0.0);
    gl.uniform1f(loc.uFoliageCutout, 0.0);
    gl.uniform3f(loc.uSunDir, 0.35, 0.85, 0.35);
    gl.uniform3f(loc.uSunColor, realm.sunColor[0], realm.sunColor[1], realm.sunColor[2]);
    gl.uniform3f(loc.uAmbientSky, realm.ambSky[0], realm.ambSky[1], realm.ambSky[2]);
    gl.uniform3f(loc.uAmbientGround, realm.ambGnd[0], realm.ambGnd[1], realm.ambGnd[2]);
    gl.uniform3f(loc.uFogColor, realm.fog[0], realm.fog[1], realm.fog[2]);
    gl.uniform1f(loc.uLanternStrength, 0); gl.uniform1f(loc.uFireStrength, 0); gl.uniform1f(loc.uConduitStrength, 0);
    gl.uniform1f(loc.uAlpha, 1.0);

    // Cosmic Starfield Skybox
    gl.depthMask(false);
    gl.uniformMatrix4fv(loc.uView, false, mat4View(0, 0, 0, player.yaw, player.pitch));
    gl.uniform1f(loc.uFogDensity, 0.0);
    drawBuffers(starMesh);
    gl.depthMask(true);

    // Ethereal Platform / Moving Train + Realm Scenery + Holographic Birds & Targets
    gl.uniformMatrix4fv(loc.uView, false, cView);
    gl.uniform1f(loc.uFogDensity, realm.fogDensity);
    const cdyn = new MeshBuilder();
    buildConduitSceneMeshes(cdyn, cs, nowSec);
    for (const [key, arr] of [["pos", cdyn.pos], ["norm", cdyn.norm], ["col", cdyn.col], ["em", cdyn.em]]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf[key]);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
    }
    dynBuf.count = cdyn.pos.length / 3;
    drawBuffers(dynBuf);

    // First-Person 3D Bow & Arrow Viewmodel Pass
    if (!zoomScope) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const vmProj = mat4Perspective((56 * Math.PI) / 180, canvas.width / canvas.height, 0.05, 10);
      gl.uniformMatrix4fv(loc.uProj, false, vmProj);
      gl.uniformMatrix4fv(loc.uView, false, MAT4_ID);
      gl.uniform3f(loc.uCamPos, 0, 0, 0);
      gl.uniform1f(loc.uFogDensity, 0.0);
      gl.uniform3f(loc.uSunColor, 0.95, 0.92, 0.85);
      const bmb = new MeshBuilder();
      buildBowViewmodel(bmb, combat.bow, bowStats, nowSec);
      for (const [key, arr] of [["pos", bmb.pos], ["norm", bmb.norm], ["col", bmb.col], ["em", bmb.em]]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, bowBuf[key]);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
      }
      bowBuf.count = bmb.pos.length / 3;
      drawBuffers(bowBuf);
    }
    gl.enable(gl.CULL_FACE);

    // Project crisp floating labels for special targets (Key-Rings, Rune I/II/III, Thunderbird Weak-Points!)
    const w = window.innerWidth, h = window.innerHeight;
    const liveIds = new Set();
    const projTag = (id, wx, wy, wz, text, cls) => {
      if (isUiBlocking()) return;
      const vClip = mulMat4Vec4(cProj, mulMat4Vec4(cView, [wx, wy, wz, 1]));
      if (vClip[3] <= 0.2) return;
      const nx = vClip[0] / vClip[3], ny = vClip[1] / vClip[3];
      if (nx < -1 || nx > 1 || ny < -1 || ny > 1) return;
      liveIds.add(id);
      let el = enemyTagEls.get(id);
      if (!el) {
        el = document.createElement("div");
        npcLabelLayer.appendChild(el);
        enemyTagEls.set(id, el);
      }
      el.className = cls;
      el.textContent = text;
      el.style.display = "block";
      el.style.left = `${(nx * 0.5 + 0.5) * w}px`;
      el.style.top = `${(-ny * 0.5 + 0.5) * h}px`;
    };
    for (const tg of cs.targets) {
      if (!tg.spawned || tg.dead) continue;
      if (tg.kind === "rune_chain") projTag(tg.id, tg.x, tg.y + tg.radius + 0.8, tg.z, tg.chainActive ? `⚡ ${tg.label} (SHOOT!)` : tg.label, tg.chainActive ? "enemy-tag boss" : "npc-tag");
      else if (tg.kind === "twin_key") projTag(tg.id, tg.x, tg.y + tg.radius + 0.8, tg.z, "🔑 SHOOT KEY FIRST", "enemy-tag boss");
      else if (tg.kind === "twin_core") projTag(tg.id, tg.x, tg.y + tg.radius + 0.8, tg.z, tg.shieldedBy ? "🔒 SHIELDED" : "★ CORE OPEN!", tg.shieldedBy ? "npc-tag" : "enemy-tag shop");
      else if (tg.isDecoy) projTag(tg.id, tg.x, tg.y + tg.radius + 0.7, tg.z, "✖ DO NOT SHOOT", "enemy-tag hostile");
      else if (tg.kind === "prism") projTag(tg.id, tg.x, tg.y + tg.radius + 0.8, tg.z, "💎 SHATTER PRISM", "enemy-tag shop");
      else if (tg.maxHp > 1 && tg.label) projTag(tg.id, tg.x, tg.y + tg.radius + 1.0, tg.z, `${tg.label} (${tg.hp}/${tg.maxHp})`, "enemy-tag boss");
    }
    if (cs.boss && cs.boss.spawned && !cs.boss.defeated) {
      const flapY = Math.sin(cs.boss.wingPhase) * 2.2;
      for (const p of cs.boss.parts) {
        if (!p.alive) continue;
        projTag(`boss_${p.id}`, cs.boss.x + p.ox, cs.boss.y + p.oy + (p.id.startsWith("wing") ? flapY : 0) + 1.6, cs.boss.z + p.oz, `⚡ ${p.label}`, "enemy-tag boss");
      }
    }
    for (const [id, el] of enemyTagEls.entries()) {
      if (!liveIds.has(id)) { el.remove(); enemyTagEls.delete(id); }
    }
    for (let i = combat.popups.length - 1; i >= 0; i--) {
      const p = combat.popups[i];
      p.life -= rawDt;
      p.wy += p.vy * rawDt;
      if (p.life <= 0) { p.el.remove(); combat.popups.splice(i, 1); continue; }
      const vClip = mulMat4Vec4(cProj, mulMat4Vec4(cView, [p.wx, p.wy, p.wz, 1]));
      if (vClip[3] <= 0.2) { p.el.style.display = "none"; continue; }
      const nx = vClip[0] / vClip[3], ny = vClip[1] / vClip[3];
      p.el.style.display = "block";
      p.el.style.opacity = Math.min(1, p.life * 2).toFixed(2);
      p.el.style.left = `${(nx * 0.5 + 0.5) * w}px`;
      p.el.style.top = `${(-ny * 0.5 + 0.5) * h}px`;
    }

    requestAnimationFrame(frame);
    return;
  }
  // -------------------------------------------------------------------------
  // 2B) MIREHOLLOW MONOLITH ETHEREAL ABYSS — FLOATING DEMON SPIRIT BOSS!
  // -------------------------------------------------------------------------
  if (demonSession && !onTitle) {
    for (const { el } of npcTagPool) el.style.display = "none";
    conduitHud.classList.remove("hidden");
    interactPrompt.classList.add("hidden");
    missionStatusBox.classList.add("hidden");

    const ds = demonSession;
    const b = ds.boss;

    if (!isUiBlocking()) {
      const ySign = settings.invertY ? -1 : 1;
      if (keys["arrowleft"]) player.yaw += 1.9 * rawDt;
      if (keys["arrowright"]) player.yaw -= 1.9 * rawDt;
      if (keys["arrowup"]) player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch + 1.3 * rawDt * ySign));
      if (keys["arrowdown"]) player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch - 1.3 * rawDt * ySign));

      // Responsive dodging/strafing on the floating obsidian abyss platform (r <= 7.4m)!
      let fwd = 0, strafe = 0;
      if (keys[settings.keys.forward]) fwd += 1;
      if (keys[settings.keys.back]) fwd -= 1;
      if (keys[settings.keys.left]) strafe -= 1;
      if (keys[settings.keys.right]) strafe += 1;
      if (fwd !== 0 || strafe !== 0) {
        const len = Math.hypot(fwd, strafe); fwd /= len; strafe /= len;
        const spd = (keys[settings.keys.jog] && !combat.bow.drawing ? 14.5 : 10.2) * (combat.bow.drawing ? 0.65 : 1.0);
        const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
        player.x += (-sy * fwd + cy * strafe) * spd * rawDt;
        player.z += (-cy * fwd - sy * strafe) * spd * rawDt;
        const r = Math.hypot(player.x, player.z);
        if (r > 7.4) { player.x = (player.x / r) * 7.4; player.z = (player.z / r) * 7.4; }
      }
      player.y = 2.4;

      if (combat.hitMarker.timer > 0) combat.hitMarker.timer = Math.max(0, combat.hitMarker.timer - rawDt);
      if (combat.damageFlash > 0) combat.damageFlash = Math.max(0, combat.damageFlash - rawDt * 2.5);
      if (combat.surge.cooldownTimer > 0) combat.surge.cooldownTimer = Math.max(0, combat.surge.cooldownTimer - rawDt);
      if (combat.bow.drawing) combat.bow.charge = Math.min(1, combat.bow.charge + rawDt / bowStats.drawTime);
      if (combat.bow.recoil > 0) combat.bow.recoil = Math.max(0, combat.bow.recoil - rawDt * 4.5);
      if (combat.bow.meleeTimer > 0) combat.bow.meleeTimer = Math.max(0, combat.bow.meleeTimer - rawDt);
      combat.bow.swayPhase += rawDt * (combat.bow.drawing ? 2.6 : 1.5);
      const swayScale = bowStats.swayAmp * (combat.bow.drawing ? 1.15 : 0.4);
      combat.bow.swayX = Math.sin(combat.bow.swayPhase * 1.1) * swayScale;
      combat.bow.swayY = Math.cos(combat.bow.swayPhase * 1.7) * swayScale * 0.7;

      updateDemonBossSession(ds, rawDt, worldDt, nowSec, player, bowStats, {
        onBossCast: () => SoundFX.bowShoot(0.8, true),
        onPhaseShift: () => SoundFX.killChord(),
        onExplode: () => SoundFX.explosion(),
        onBossDisintegrate: () => {
          combat.bow.drawing = false;
          combat.bow.charge = 0;
          SoundFX.killChord();
          killFlashOverlay.classList.add("active");
          setTimeout(() => killFlashOverlay.classList.remove("active"), 450);
          toast("★ MALVEX IS DISINTEGRATING INTO ETHEREAL STARDUST!");
        },
        onHit: (crit, label, hx, hy, hz) => {
          state.stats.shotsHit += 1;
          if (crit) state.stats.headshots += 1;
          combat.hitMarker = { timer: 0.30, crit, label };
          SoundFX.hit(crit);
          spawnWorldPopup(hx, hy + 1.0, hz, label, crit);
        },
        onShieldBlock: (label, hx, hy, hz) => {
          combat.hitMarker = { timer: 0.32, crit: false, label };
          SoundFX.decoyBuzz();
          spawnWorldPopup(hx, hy, hz, label, false);
        },
        onPlayerHit: (rawDmg) => {
          const { shieldAbsorbed, hpLost } = applyPlayerDamageWithShield(state, rawDmg);
          combat.damageFlash = hpLost > 0 ? 1.0 : 0.4;
          if (shieldAbsorbed > 0 && hpLost === 0) SoundFX.chime(720, 0.14);
          else SoundFX.hurt();
          if (state.player.hp <= 0) {
            ds.finished = true;
            ds.victory = false;
            showDemonBossDefeat();
          }
        },
        onToast: (msg) => toast(msg),
        onVictory: (sess) => showDemonBossVictory(sess),
      });
    }

    // Update Boss HUD (reusing #conduitHud cleanly as a Boss Health Bar!)
    const hpPct = Math.max(0, Math.round((b.hp / b.maxHp) * 100));
    if (chLbl1) chLbl1.textContent = "BOSS HP";
    if (chLbl2) chLbl2.textContent = "HEALTH";
    if (chLbl3) chLbl3.textContent = "DEFLECTED";
    chRealmBadge.textContent = "MIREHOLLOW MONOLITH RIFT";
    chRealmBadge.style.borderColor = "#ff6b8b";
    chRealmBadge.style.color = "#ff9bb0";
    chWaveNum.textContent = ds.disintegrating ? "★ SHATTERING!" : b.stunTimer > 0 ? "★ STUNNED!" : `PHASE ${["", "I", "II", "III"][b.phase]}`;
    chTwistTag.textContent = b.shielded ? "🟣 SHATTER 3 SOUL-LANTERNS" : "DODGE OR SHOOT ORBS";
    chWaveTitle.textContent = "👹 MALVEX — FLOATING DEMON SPIRIT";
    chScoreVal.textContent = `${b.hp} / ${b.maxHp}`;
    chScoreVal.style.color = hpPct <= 30 ? "#ff6b6b" : "#ffe59e";
    chTimerVal.textContent = `${hpPct}% HP`;
    chTimerVal.style.color = "#ff9bb0";
    chComboVal.textContent = `${ds.orbsShotDown} Orbs`;

    hpFill.style.width = `${Math.max(0, (state.player.hp / state.player.maxHp) * 100)}%`;
    hpText.textContent = `${state.player.hp}/${state.player.maxHp}`;
    const shMax = state.player.maxShield || 50;
    const shVal = state.player.shield || 0;
    if (shieldFill) shieldFill.style.width = `${Math.max(0, (shVal / shMax) * 100)}%`;
    if (shieldText) shieldText.textContent = `${shVal}/${shMax}`;
    healStock.textContent = `${state.player.tonics} Tonic • ${state.player.meat} Meat`;
    if (surgePill && surgeText) {
      if (bowStats.hasPowerSurge) {
        surgePill.classList.remove("hidden");
        const sKey = surgePill.querySelector(".keycap");
        if (sKey) sKey.textContent = formatKey(settings.keys.surge);
        if (combat.surge.cooldownTimer > 0) {
          surgePill.className = "cloak-pill surge-pill cooling";
          surgeText.textContent = `SURGE ${Math.ceil(combat.surge.cooldownTimer)}s`;
        } else {
          surgePill.className = "cloak-pill surge-pill ready";
          surgeText.textContent = "SURGE READY";
        }
      } else surgePill.classList.add("hidden");
    }
    damageVignette.style.opacity = combat.damageFlash.toFixed(2);
    slowMoVignette.style.opacity = slowMoActive ? "0.85" : "0";

    const retSpread = Math.max(4, (bowStats.spreadDeg * 5.2 + 8) * (1 - combat.bow.charge * 0.72));
    bowReticle.style.setProperty("--spread", `${retSpread.toFixed(1)}px`);
    bowReticle.classList.toggle("full", combat.bow.charge >= 0.98);
    bowReticle.classList.toggle("legendary", bowStats.bowTier === 4);
    dropTicks.classList.toggle("hidden", !bowStats.dropGuide || !combat.bow.drawing);
    hitMarkerEl.classList.toggle("hidden", combat.hitMarker.timer <= 0);
    hitMarkerEl.classList.toggle("crit", combat.hitMarker.crit);
    hitLabelEl.classList.toggle("hidden", combat.hitMarker.timer <= 0 || !combat.hitMarker.label);
    hitLabelEl.textContent = combat.hitMarker.label;
    bowDrawBar.querySelector(".bow-draw-track").classList.toggle("visible", combat.bow.drawing);
    bowDrawFill.style.width = `${Math.round(combat.bow.charge * 100)}%`;
    bowNameTag.textContent = `${bowStats.bowName}${slowMoActive ? " • SLOW-MO" : ""} • ∞ Arrows`;

    // Render Haunted Ethereal Abyss Scene
    const bgSky = b.phase === 3 ? [0.16, 0.03, 0.08] : [0.06, 0.02, 0.11];
    gl.clearColor(bgSky[0], bgSky[1], bgSky[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);

    const zoomScope = !isUiBlocking() && keys[settings.keys.zoom];
    if (telescopeOverlay) telescopeOverlay.classList.toggle("hidden", !zoomScope);
    const drawZoomFov = (slowMoActive && bowStats.drawZoom > 1)
      ? settings.fov / (1 + (bowStats.drawZoom - 1) * combat.bow.charge)
      : settings.fov;
    const targetFov = zoomScope ? telescopeFov : drawZoomFov;
    currentFov += (targetFov - currentFov) * Math.min(1, rawDt * 12);

    const dProj = mat4Perspective((currentFov * Math.PI) / 180, canvas.width / canvas.height, 0.25, 420);
    const dView = mat4View(player.x, player.y, player.z, player.yaw, player.pitch);
    gl.uniformMatrix4fv(loc.uProj, false, dProj);
    gl.uniformMatrix4fv(loc.uModel, false, MAT4_ID);
    gl.uniform3f(loc.uCamPos, player.x, player.y, player.z);
    gl.uniform1f(loc.uWindTime, nowSec);
    gl.uniform1f(loc.uSwayAmp, 0.0);
    gl.uniform1f(loc.uFoliageCutout, 0.0);
    gl.uniform3f(loc.uSunDir, 0.3, 0.85, 0.35);
    gl.uniform3f(loc.uSunColor, 1.0, 0.55, 0.65);
    gl.uniform3f(loc.uAmbientSky, 0.42, 0.20, 0.46);
    gl.uniform3f(loc.uAmbientGround, 0.16, 0.08, 0.18);
    gl.uniform3f(loc.uFogColor, bgSky[0], bgSky[1], bgSky[2]);
    gl.uniform1f(loc.uLanternStrength, 0); gl.uniform1f(loc.uFireStrength, 0); gl.uniform1f(loc.uConduitStrength, 0);
    gl.uniform1f(loc.uAlpha, 1.0);

    gl.depthMask(false);
    gl.uniformMatrix4fv(loc.uView, false, mat4View(0, 0, 0, player.yaw, player.pitch));
    gl.uniform1f(loc.uFogDensity, 0.0);
    drawBuffers(starMesh);
    gl.depthMask(true);

    gl.uniformMatrix4fv(loc.uView, false, dView);
    gl.uniform1f(loc.uFogDensity, 0.0022);
    const ddyn = new MeshBuilder();
    buildDemonBossMeshes(ddyn, ds, nowSec);
    for (const [key, arr] of [["pos", ddyn.pos], ["norm", ddyn.norm], ["col", ddyn.col], ["em", ddyn.em]]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf[key]);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
    }
    dynBuf.count = ddyn.pos.length / 3;
    drawBuffers(dynBuf);

    if (!zoomScope) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const vmProj = mat4Perspective((56 * Math.PI) / 180, canvas.width / canvas.height, 0.05, 10);
      gl.uniformMatrix4fv(loc.uProj, false, vmProj);
      gl.uniformMatrix4fv(loc.uView, false, MAT4_ID);
      gl.uniform3f(loc.uCamPos, 0, 0, 0);
      gl.uniform1f(loc.uFogDensity, 0.0);
      gl.uniform3f(loc.uSunColor, 0.95, 0.92, 0.85);
      const bmb = new MeshBuilder();
      buildBowViewmodel(bmb, combat.bow, bowStats, nowSec);
      for (const [key, arr] of [["pos", bmb.pos], ["norm", bmb.norm], ["col", bmb.col], ["em", bmb.em]]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, bowBuf[key]);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
      }
      bowBuf.count = bmb.pos.length / 3;
      drawBuffers(bowBuf);
    }
    gl.enable(gl.CULL_FACE);

    // Floating labels on Malvex & Phase II Soul-Lanterns!
    const w = window.innerWidth, h = window.innerHeight;
    const liveIds = new Set();
    const projD = (id, wx, wy, wz, text, cls) => {
      if (isUiBlocking()) return;
      const vClip = mulMat4Vec4(dProj, mulMat4Vec4(dView, [wx, wy, wz, 1]));
      if (vClip[3] <= 0.2) return;
      const nx = vClip[0] / vClip[3], ny = vClip[1] / vClip[3];
      if (nx < -1 || nx > 1 || ny < -1 || ny > 1) return;
      liveIds.add(id);
      let el = enemyTagEls.get(id);
      if (!el) { el = document.createElement("div"); npcLabelLayer.appendChild(el); enemyTagEls.set(id, el); }
      el.className = cls;
      el.textContent = text;
      el.style.display = "block";
      el.style.left = `${(nx * 0.5 + 0.5) * w}px`;
      el.style.top = `${(-ny * 0.5 + 0.5) * h}px`;
    };
    if (b.hp > 0) {
      const bLbl = b.shielded ? "🔒 MALVEX (SHIELDED — SHOOT LANTERNS!)" : b.stunTimer > 0 ? "★ MALVEX STUNNED! SHOOT SOUL-CORE!" : `👹 MALVEX (${b.hp} HP)`;
      projD("demon_boss_tag", b.x, b.y + 5.8, b.z, bLbl, b.stunTimer > 0 ? "enemy-tag shop" : "enemy-tag hostile");
    }
    for (const lt of ds.lanterns) {
      if (lt.alive) projD(lt.id, lt.x, lt.y + 2.2, lt.z, "🟣 SHOOT SOUL-LANTERN!", "enemy-tag boss");
    }
    for (const [id, el] of enemyTagEls.entries()) {
      if (!liveIds.has(id)) { el.remove(); enemyTagEls.delete(id); }
    }
    for (let i = combat.popups.length - 1; i >= 0; i--) {
      const p = combat.popups[i];
      p.life -= rawDt;
      p.wy += p.vy * rawDt;
      if (p.life <= 0) { p.el.remove(); combat.popups.splice(i, 1); continue; }
      const vClip = mulMat4Vec4(dProj, mulMat4Vec4(dView, [p.wx, p.wy, p.wz, 1]));
      if (vClip[3] <= 0.2) { p.el.style.display = "none"; continue; }
      const nx = vClip[0] / vClip[3], ny = vClip[1] / vClip[3];
      p.el.style.display = "block";
      p.el.style.opacity = Math.min(1, p.life * 2).toFixed(2);
      p.el.style.left = `${(nx * 0.5 + 0.5) * w}px`;
      p.el.style.top = `${(-ny * 0.5 + 0.5) * h}px`;
    }

    requestAnimationFrame(frame);
    return;
  }

  conduitHud.classList.add("hidden");

  // Update Cinematic Intro Sequence (Kill-Cam -> Hal Sprint-In -> Full-Map Title Zoom-Out)
  let cutsceneCam = null;
  if (introSeq) {
    introSeq.t += rawDt;
    if (introSeq.phase === "kill_cam") {
      if (introSeq.t >= 0.85) {
        introSeq.phase = "hal_run_in";
        introSeq.t = 0;
        railBanner.classList.remove("hidden");
        railStepTag.textContent = "A HUNTER EMERGES FROM THE WOODS";
        railMainText.textContent = "\"Hey!! Nice shot!\"";
        railSubText.textContent = "Tanner Hal sprints through the pines toward you...";
      }
    } else if (introSeq.phase === "hal_run_in") {
      const hal = introSeq.hal;
      const dx = introSeq.stopX - hal.wx, dz = introSeq.stopZ - hal.wz;
      const dist = Math.hypot(dx, dz);
      // Smoothly turn Sparrow's camera to watch Hal sprinting in from the pines!
      const lookYaw = Math.atan2(-(hal.wx - player.x), -(hal.wz - player.z));
      let dYaw = ((lookYaw - player.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      player.yaw += dYaw * Math.min(1, rawDt * 4.5);
      player.pitch += (-0.04 - player.pitch) * Math.min(1, rawDt * 4.5);

      if (dist > 0.9) {
        const step = Math.min(dist, 12.8 * rawDt);
        hal.wx += (dx / dist) * step;
        hal.wz += (dz / dist) * step;
        hal.wy = getHeight(hal.wx, hal.wz);
        hal.yaw = Math.atan2(dx, dz);
        hal.walkPhase += rawDt * 16;
        introSeq.stepAcc += rawDt;
        if (introSeq.stepAcc >= 0.24) { introSeq.stepAcc = 0; SoundFX.footstep(true, false); }
      } else {
        hal.yaw = Math.atan2(player.x - hal.wx, player.z - hal.wz);
        hal.walkPhase = 0;
        railBanner.classList.add("hidden");
        setLetterbox(false);
        const hRef = hal;
        introSeq = null;
        openHalTutorialRewardDialogue(hRef);
      }
    } else if (introSeq.phase === "title_zoom") {
      const t = introSeq.t;
      const isVictory = Boolean(introSeq.isFinaleVictory);
      const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
      const easeOut = (u) => 1 - Math.pow(1 - u, 3);

      // Compute majestic full-map orbital camera showing all 5 biomes & Great Conduit!
      // Final Victory spins sweepingly around the entire Ring (~370°) before landing smoothly back on Sparrow!
      const orbitAng = introSeq.orbitStart + t * (isVictory ? 0.48 : 0.085);
      const highR = isVictory ? 305 : 300;
      const highX = Math.sin(orbitAng) * highR;
      const highY = isVictory ? 212 : 205;
      const highZ = Math.cos(orbitAng) * highR;
      const highYaw = Math.atan2(highX, highZ); // faces (0, 0, 0) center of the Ring!
      const highPitch = -Math.atan2(highY - 2, Math.hypot(highX, highZ)) - 0.04;

      const riseEnd = isVictory ? 4.5 : 6.0;
      const holdEnd = isVictory ? 10.2 : 9.0;
      const landDur = Math.max(1.5, introSeq.duration - holdEnd);
      let cx, cy, cz, cyaw, cpitch, fogMult = 1.0;
      if (t < riseEnd) {
        const u = easeOut(Math.min(1, t / riseEnd));
        cx = introSeq.startX + (highX - introSeq.startX) * u;
        cy = introSeq.startY + (highY - introSeq.startY) * u;
        cz = introSeq.startZ + (highZ - introSeq.startZ) * u;
        let dY = ((highYaw - introSeq.startYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        cyaw = introSeq.startYaw + dY * u;
        cpitch = introSeq.startPitch + (highPitch - introSeq.startPitch) * u;
        fogMult = 1 - u * 0.84;
      } else if (t < holdEnd) {
        cx = highX; cy = highY; cz = highZ; cyaw = highYaw; cpitch = highPitch;
        fogMult = 0.16;
      } else {
        const u = easeInOut(Math.min(1, (t - holdEnd) / landDur));
        cx = highX + (introSeq.startX - highX) * u;
        cy = highY + (introSeq.startY - highY) * u;
        cz = highZ + (introSeq.startZ - highZ) * u;
        let dY = ((introSeq.startYaw - highYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        cyaw = highYaw + dY * u;
        cpitch = highPitch + (introSeq.startPitch - highPitch) * u;
        fogMult = 0.16 + u * 0.84;
      }
      cutsceneCam = { x: cx, y: cy, z: cz, yaw: cyaw, pitch: cpitch, fogMult };

      // Show stylized floating "SPARROW" bird emblem seamlessly over the 3D spinning map!
      const logoStart = isVictory ? 2.2 : 2.4;
      const logoEnd = isVictory ? 9.8 : 8.5;
      if (t >= logoStart && t < logoEnd) {
        titleRevealOverlay.classList.remove("hidden");
        titleRevealOverlay.classList.add("visible");
      } else if (t >= logoEnd) {
        titleRevealOverlay.classList.remove("visible");
      }
      if (t >= introSeq.duration) finishTitleRevealCutscene();
    }
  }

  // Update Field Completion Runner (sprints up out of frame & pays you right on-site!)
  if (fieldPayoffSeq) {
    fieldPayoffSeq.t += rawDt;
    const rn = fieldPayoffSeq.runner;
    const dx = fieldPayoffSeq.stopX - rn.wx, dz = fieldPayoffSeq.stopZ - rn.wz;
    const dist = Math.hypot(dx, dz);
    const lookYaw = Math.atan2(-(rn.wx - player.x), -(rn.wz - player.z));
    let dYaw = ((lookYaw - player.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    player.yaw += dYaw * Math.min(1, rawDt * 4.5);
    player.pitch += (-0.04 - player.pitch) * Math.min(1, rawDt * 4.5);
    if (dist > 1.2 && fieldPayoffSeq.t < 2.6) {
      const step = Math.min(dist, 12.2 * rawDt);
      rn.wx += (dx / dist) * step;
      rn.wz += (dz / dist) * step;
      rn.wy = getHeight(rn.wx, rn.wz);
      rn.yaw = Math.atan2(dx, dz);
      rn.walkPhase += rawDt * 16;
      fieldPayoffSeq.stepAcc += rawDt;
      if (fieldPayoffSeq.stepAcc >= 0.24) { fieldPayoffSeq.stepAcc = 0; SoundFX.footstep(true, false); }
    } else {
      finishFieldPayoffRunner();
    }
  }

  if (!isUiBlocking()) {
    const ySign = settings.invertY ? -1 : 1;
    if (keys["arrowleft"]) player.yaw += 1.9 * rawDt;
    if (keys["arrowright"]) player.yaw -= 1.9 * rawDt;
    if (keys["arrowup"]) player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch + 1.3 * rawDt * ySign));
    if (keys["arrowdown"]) player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch - 1.3 * rawDt * ySign));

    let fwd = 0, strafe = 0;
    if (!isOnRailsTutorial()) {
      if (keys[settings.keys.forward]) fwd += 1;
      if (keys[settings.keys.back]) fwd -= 1;
      if (keys[settings.keys.left]) strafe -= 1;
      if (keys[settings.keys.right]) strafe += 1;
    }

    if (fwd !== 0 || strafe !== 0) {
      const len = Math.hypot(fwd, strafe); fwd /= len; strafe /= len;
      const drawSlowWalk = combat.bow.drawing ? 0.62 : 1.0;
      const speed = (keys[settings.keys.jog] && !combat.bow.drawing ? 23.0 : 13.5) * drawSlowWalk;
      player.moveSpeed = speed;
      const sinY = Math.sin(player.yaw), cosY = Math.cos(player.yaw);
      // Player CAN walk right off the outer cliffs of the map and fall into the abyss!
      const nx = player.x + (-sinY * fwd + cosY * strafe) * speed * rawDt;
      const nz = player.z + (-cosY * fwd - sinY * strafe) * speed * rawDt;
      const maxStep = player.onGround ? 3.2 : 1.5;
      if (isOffMapEdge(nx, nz) || getSurfaceHeight(nx, nz) + 2.4 - player.y < maxStep) {
        player.x = nx;
        player.z = nz;
      }
      for (const s of WORLD_STRUCTURES) {
        if (!s.colR) continue;
        const dx = player.x - s.wx, dz = player.z - s.wz;
        const dist = Math.hypot(dx, dz);
        if (dist < s.colR && dist > 0.001) {
          player.x = s.wx + (dx / dist) * s.colR;
          player.z = s.wz + (dz / dist) * s.colR;
        }
      }
      applyCastleWallCollision(player, 0.85);
      const prevBob = player.bob;
      player.bob += rawDt * (keys[settings.keys.jog] ? 13 : 9);
      if (player.onGround && Math.floor(prevBob / Math.PI) !== Math.floor(player.bob / Math.PI)) {
        const stB = getBiomeWeightsD(player.x * DIORAMA_SCALE, player.z * DIORAMA_SCALE);
        const onWoodDock = getMireDockHeight(player.x, player.z) > getHeight(player.x, player.z) - 0.05;
        SoundFX.footstep(Boolean(keys[settings.keys.jog]), !onWoodDock && stB.wMire > 0.35, onWoodDock);
      }
    } else {
      player.moveSpeed = 0;
    }

    // Apply physical knockback impulse (e.g., when mauled by a wolf, boar, or marsh gator!)
    if (Math.hypot(player.kbVx, player.kbVz) > 0.25) {
      const kNx = player.x + player.kbVx * rawDt;
      const kNz = player.z + player.kbVz * rawDt;
      if (isOffMapEdge(kNx, kNz) || getSurfaceHeight(kNx, kNz) + 2.4 - player.y < 3.4) {
        player.x = kNx;
        player.z = kNz;
      }
      for (const s of WORLD_STRUCTURES) {
        if (!s.colR) continue;
        const dx = player.x - s.wx, dz = player.z - s.wz;
        const dist = Math.hypot(dx, dz);
        if (dist < s.colR && dist > 0.001) {
          player.x = s.wx + (dx / dist) * s.colR;
          player.z = s.wz + (dz / dist) * s.colR;
        }
      }
      applyCastleWallCollision(player, 0.85);
      const damp = Math.exp(-6.2 * rawDt);
      player.kbVx *= damp;
      player.kbVz *= damp;
    } else {
      player.kbVx = 0;
      player.kbVz = 0;
    }
    if (player.camShake > 0) player.camShake = Math.max(0, player.camShake - rawDt);
    if (player.camRecoilPitch > 0) player.camRecoilPitch = Math.max(0, player.camRecoilPitch - rawDt * 0.42);

    if (isOffMapEdge(player.x, player.z)) {
      // Plunging off the edge of the Shattered Ring into the abyss!
      player.onGround = false;
      if (!player.fallingOffEdge) {
        player.fallingOffEdge = true;
        SoundFX.hurt();
        toast("⚠ You stepped off the edge of the Shattered Ring!");
      }
      player.vy -= 34 * rawDt;
      player.y += player.vy * rawDt;
      combat.damageFlash = Math.max(combat.damageFlash, Math.min(0.85, Math.max(0, (-player.y) / 60)));
      if (player.y < -62 && !isPlayerDying) {
        state.player.hp = 0;
        handlePlayerDeath("abyss_fall");
      }
    } else {
      player.fallingOffEdge = false;
      const groundY = getSurfaceHeight(player.x, player.z);
      if (player.onGround) {
        player.y += (groundY + 2.4 - player.y) * Math.min(1, rawDt * 14);
        player.vy = 0;
      } else {
        player.vy -= 28 * rawDt;
        player.y += player.vy * rawDt;
        if (player.y <= groundY + 2.4) { player.y = groundY + 2.4; player.vy = 0; player.onGround = true; }
      }
    }

    updateCombatSimulation(rawDt, worldDt, nowSec);

    // On-Rails Boar Hunt Step Detection (Spot Boar -> Hold Charge -> Release to One-Shot Kill)
    if (isOnRailsTutorial()) {
      const tutBoar = combat.entities.find((e) => e.missionId === "tut_boar" && e.state !== "dead");
      const bowKey = formatKey(settings.keys.bow);
      railBanner.classList.remove("hidden");
      if (state.tutorialStep === 1 && tutBoar) {
        railStepTag.textContent = "STEP 1 OF 3 • LOOK AROUND";
        railMainText.textContent = "TURN AROUND TO FIND THE WILD BOAR";
        railSubText.textContent = "Move your mouse to look behind you in the woods";
        const dx = tutBoar.wx - player.x, dy = (tutBoar.wy + 0.9) - player.y, dz = tutBoar.wz - player.z;
        const dist = Math.hypot(dx, dy, dz) || 1;
        const fx = -Math.sin(player.yaw) * Math.cos(player.pitch);
        const fy = Math.sin(player.pitch);
        const fz = -Math.cos(player.yaw) * Math.cos(player.pitch);
        const dot = (dx * fx + dy * fy + dz * fz) / dist;
        if (dot >= Math.cos((15 * Math.PI) / 180)) {
          boarSpotTimer += rawDt;
          railMainText.textContent = "BOAR SPOTTED!";
          railSubText.textContent = "Hold steady...";
          if (boarSpotTimer >= 0.25) advanceTutorialToChargeStep();
        } else {
          boarSpotTimer = Math.max(0, boarSpotTimer - rawDt);
        }
      } else if (state.tutorialStep === 2) {
        railStepTag.textContent = "STEP 2 OF 3 • DRAW BOW";
        railMainText.textContent = `HOLD ${bowKey.toUpperCase()}`;
        railSubText.textContent = missedTutShot
          ? "Hold until the bar is FULL — aim a little high!"
          : "Pull back your bowstring until the bar is FULL";
        if (combat.bow.drawing && combat.bow.charge >= 0.98) {
          state.tutorialStep = 3;
          SoundFX.chime(640, 0.18);
        }
      } else if (state.tutorialStep === 3) {
        railStepTag.textContent = "STEP 3 OF 3 • SHOOT!";
        railMainText.textContent = `RELEASE ${bowKey.toUpperCase()} TO FIRE!`;
        railSubText.textContent = missedTutShot
          ? `Missed! Hold ${bowKey.toUpperCase()} again and aim a bit higher`
          : "Aim at the Wild Boar and let go!";
        if (!combat.bow.drawing && missedTutShot) {
          state.tutorialStep = 2;
        }
      }
    } else if (!fieldPayoffSeq) {
      railBanner.classList.add("hidden");
    }

    // Day/Night cycle
    player.cycleSec = (player.cycleSec + worldDt) % 900.0;
    if (player.cycleSec < 540.0) player.dayLight = 1.0;
    else if (player.cycleSec < 600.0) player.dayLight = 1.0 - (player.cycleSec - 540.0) / 60.0;
    else if (player.cycleSec < 840.0) player.dayLight = 0.0;
    else player.dayLight = (player.cycleSec - 840.0) / 60.0;
    player.isNight = player.dayLight < 0.45;
  }

  // Ambient Audio
  const ambB = getBiomeWeightsD(player.x * DIORAMA_SCALE, player.z * DIORAMA_SCALE);
  SoundFX.updateAmbient(!isUiBlocking(), ambB.wFrost, ambB.wCanopy);

  // Update HUD
  if (!onTitle) {
    const { dCrater, wFrost, wSun, wMire, wCanopy } = ambB;
    const pdx = player.x * DIORAMA_SCALE, pdz = player.z * DIORAMA_SCALE;
    const inCastleHall = Math.abs(player.x) < 15.0 && player.z < -275.4 && player.z > -297.4;
    const inCastleCourt = !inCastleHall && isPointInFrostCastle(player.x, player.z, 0.0);
    regionNameEl.textContent = dCrater < 30 ? "GREAT CONDUIT CRATER"
      : inCastleHall ? "FROSTSPIRE CITADEL • GREAT HALL"
      : inCastleCourt ? "FROSTSPIRE CITADEL • COURTYARD"
      : Math.hypot(pdx + 102, pdz + 86) < 22 ? "RED-DUNE OUTPOST"
      : Math.hypot(pdx + 132, pdz + 54) < 22 ? "SUNKEN SUN-SPIRE RUINS"
      : Math.hypot(pdx + 128, pdz - 46) < 20 ? "WHISPERING ARCH • MIRAGE OASIS"
      : Math.hypot(pdx + 98, pdz - 74) < 22 ? "SCORPION RIDGE TRADING POST"
      : wFrost > 0.35 ? "FROSTSPIRE MOUNTAINS"
      : wSun > 0.35 ? "SUNREACH DESERT"
      : wMire > 0.35 ? "MIREHOLLOW SWAMP"
      : wCanopy > 0.35 ? "VERDANT CANOPY" : "OAKHAVEN PLAINS";

    const deg = (((-player.yaw * 180) / Math.PI) % 360 + 360) % 360;
    headingReadout.textContent = `${["N","NE","E","SE","S","SW","W","NW"][Math.round(deg / 45) % 8]} ${Math.round(deg)}°`;
    altitudeReadout.textContent = isOffMapEdge(player.x, player.z)
      ? `Elev ${Math.round(player.y - 2.4)}m (ABYSS!)`
      : `Elev ${Math.round(getSurfaceHeight(player.x, player.z))}m`;
    coinReadout.textContent = `🪙 ${state.player.coins} Coin`;
    const aInfo = getAlignmentInfo(state.alignment);
    alignBadge.textContent = aInfo.badge;
    alignBadge.style.color = aInfo.color;
    alignBadge.style.borderColor = aInfo.color;
    timeStateEl.textContent = player.isNight ? "NIGHT" : "DAY";
    timePhasePill.textContent = player.isNight ? "🌙 NIGHT" : "☀️ DAY";

    hpFill.style.width = `${Math.max(0, (state.player.hp / state.player.maxHp) * 100)}%`;
    hpText.textContent = `${state.player.hp}/${state.player.maxHp}`;
    const shMax = state.player.maxShield || 50;
    const shVal = state.player.shield || 0;
    if (shieldFill) shieldFill.style.width = `${Math.max(0, (shVal / shMax) * 100)}%`;
    if (shieldText) shieldText.textContent = `${shVal}/${shMax}`;
    healStock.textContent = `${state.player.tonics} Tonic • ${state.player.meat} Meat`;

    // Shadow Cloak pill
    if (state.hasCloak) {
      cloakPill.classList.remove("hidden");
      const cKey = cloakPill.querySelector(".keycap");
      if (cKey) cKey.textContent = formatKey(settings.keys.cloak);
      if (combat.cloak.activeTimer > 0) {
        cloakPill.className = "cloak-pill active";
        cloakText.textContent = `CLOAKED ${combat.cloak.activeTimer.toFixed(1)}s`;
      } else if (combat.cloak.cooldownTimer > 0) {
        cloakPill.className = "cloak-pill cooling";
        cloakText.textContent = `CLOAK ${Math.ceil(combat.cloak.cooldownTimer)}s`;
      } else {
        cloakPill.className = "cloak-pill";
        cloakText.textContent = "CLOAK READY";
      }
    } else cloakPill.classList.add("hidden");

    // Power Surge [F] pill
    if (surgePill && surgeText) {
      if (bowStats.hasPowerSurge) {
        surgePill.classList.remove("hidden");
        const sKey = surgePill.querySelector(".keycap");
        if (sKey) sKey.textContent = formatKey(settings.keys.surge);
        if (combat.surge.cooldownTimer > 0) {
          surgePill.className = "cloak-pill surge-pill cooling";
          surgeText.textContent = `SURGE ${Math.ceil(combat.surge.cooldownTimer)}s`;
        } else {
          surgePill.className = "cloak-pill surge-pill ready";
          surgeText.textContent = "SURGE READY";
        }
      } else surgePill.classList.add("hidden");
    }

    // Vignettes
    damageVignette.style.opacity = combat.damageFlash.toFixed(2);
    cloakVignette.style.opacity = combat.cloak.activeTimer > 0 ? "0.9" : "0";
    slowMoVignette.style.opacity = slowMoActive ? "0.85" : "0";

    // Bow Reticle & Draw Bar
    const retSpread = Math.max(4, (bowStats.spreadDeg * 5.2 + 8) * (1 - combat.bow.charge * 0.72));
    bowReticle.style.setProperty("--spread", `${retSpread.toFixed(1)}px`);
    bowReticle.classList.toggle("full", combat.bow.charge >= 0.98);
    bowReticle.classList.toggle("legendary", bowStats.bowTier === 4);
    dropTicks.classList.toggle("hidden", !bowStats.dropGuide || !combat.bow.drawing);
    hitMarkerEl.classList.toggle("hidden", combat.hitMarker.timer <= 0);
    hitMarkerEl.classList.toggle("crit", combat.hitMarker.crit);
    hitLabelEl.classList.toggle("hidden", combat.hitMarker.timer <= 0 || !combat.hitMarker.label);
    hitLabelEl.textContent = combat.hitMarker.label;

    bowDrawBar.querySelector(".bow-draw-track").classList.toggle("visible", combat.bow.drawing);
    bowDrawFill.style.width = `${Math.round(combat.bow.charge * 100)}%`;
    bowNameTag.textContent = `${bowStats.bowName}${slowMoActive ? " • SLOW-MO" : ""} • ∞ Arrows`;

    // Live Mission Status Widget (keyed to tracked mission!)
    const activeChildObj = state.activeLostChild ? LOST_CHILDREN.find((c) => c.id === state.activeLostChild) : null;
    const activeRopeHud = combat.ropeRescues.find((r) => r.missionId === state.trackedMission && !r.cut);
    const activeNightHud = combat.nightSignals.find((x) => x.missionId === state.trackedMission);
    const activeSabHud = combat.sabotages.find((s) => s.missionId === state.trackedMission);
    const activeHawkHud = combat.birdCouriers.find((b) => b.missionId === state.trackedMission && !b.dead);
    const activeSiegeHud = combat.villageSieges.find((s) => s.missionId === state.trackedMission && !s.done);
    const activeDuelHud = combat.duels.find((d) => d.missionId === state.trackedMission) || combat.duels[0];
    const activeInvHud = combat.investigations.find((x) => x.missionId === state.trackedMission) || combat.investigations[0];
    const activeAmbHud = combat.ambushes.find((a) => a.missionId === state.trackedMission) || combat.ambushes[0];
    const activeCovenHud = combat.covenChoices.find((c) => c.missionId === state.trackedMission) || combat.covenChoices[0];
    const activePi = combat.piTails.find((p) => p.missionId === state.trackedMission) || combat.piTails[0];
    const activeEsc = combat.escorts.find((e) => e.missionId === state.trackedMission) || combat.escorts[0];
    const activeScouts = combat.scoutPoints.filter((s) => s.missionId === state.trackedMission);
    if (activeChildObj) {
      const remD = Math.round(Math.hypot(player.x - activeChildObj.parentWx, player.z - activeChildObj.parentWz));
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">💛 ESCORTING ${activeChildObj.name.toUpperCase()} HOME</div>
        <div>Following at your pace! Lead to <strong>${activeChildObj.parentName}</strong> in <strong>${activeChildObj.homeVillage}</strong> (${remD}m)</div>`;
    } else if (activeRopeHud) {
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">✂ THE ROPE-CUT RESCUE</div>
        <div>Snipe the <strong>single glowing taut rope</strong> above the hanging cage to free the captive instantly!</div>`;
    } else if (activeNightHud) {
      const smugLeft = combat.entities.filter((e) => e.missionId === activeNightHud.missionId && e.state !== "dead").length;
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">🌙 NIGHT-SIGNAL SMUGGLERS</div>
        <div>${!player.isNight ? `<strong style="color:#9beeff;">Press [T] to switch to NIGHT</strong> so the blue signal lanterns ignite!` : `Follow blinking blue lights — Smugglers left: <strong>${smugLeft}</strong>`}</div>`;
    } else if (activeSabHud) {
      const leftT = activeSabHud.targets.filter((t) => !t.hit).length;
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">🔧 SILENT SABOTAGE (${2 - leftT}/2)</div>
        <div>Shoot the glowing Wheel Spoke &amp; Oil Lantern — <strong style="color:#ff9e94;">DO NOT hurt either guard!</strong></div>`;
    } else if (activeHawkHud) {
      const distGate = Math.round(Math.hypot(activeHawkHud.destX - activeHawkHud.wx, activeHawkHud.destZ - activeHawkHud.wz));
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">🦅 INTERCEPT THE MESSAGE-HAWK</div>
        <div>${activeHawkHud.started ? `<strong>IN FLIGHT!</strong> Look up &amp; shoot it before Sunreach Gate (${distGate}m left)!` : `Approach ridge to launch the Golden Message-Hawk!`}</div>`;
    } else if (activeSiegeHud) {
      const rLeft = combat.entities.filter((e) => e.missionId === activeSiegeHud.missionId && e.state !== "dead").length;
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">🛡 DEFEND ${activeSiegeHud.village.toUpperCase()} GATE — WAVE ${activeSiegeHud.wave}/${activeSiegeHud.maxWaves}</div>
        <div>Raiders Left: <strong>${rLeft}</strong> &bull; Allied villagers are immune to your arrows!</div>`;
    } else if (activeDuelHud && state.trackedMission === activeDuelHud.missionId && activeDuelHud.turn !== "done") {
      const distT = Math.round(Math.hypot(activeDuelHud.targetX - activeDuelHud.lineX, activeDuelHud.targetZ - activeDuelHud.lineZ));
      const turnText = activeDuelHud.turn === "approach"
        ? `Walk up beside ${activeDuelHud.npcName} to start!`
        : activeDuelHud.turn === "player"
          ? `<strong style="color:#7dffb0;">YOUR TURN — Take 1 Shot!</strong>`
          : activeDuelHud.turn === "player_flight"
            ? `<strong style="color:#ffe49c;">Arrow in flight...</strong>`
            : `<strong style="color:#ff9e94;">${activeDuelHud.npcName}'s Turn — Hold Fire!</strong>`;
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">🎯 MARKSMAN DUEL — ROUND ${activeDuelHud.round} (${distT}m)</div>
        <div>${turnText}</div>
        <div style="font-size:12px;color:#b8d4f0;margin-top:3px;">Matched Gear: ${bowStats.bowName} • First hit wins!</div>`;
    } else if (activeInvHud && state.trackedMission === activeInvHud.missionId) {
      const ld = activeInvHud.leads[activeInvHud.stageIdx];
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">🔎 INVESTIGATION — CLUE ${activeInvHud.stageIdx + 1} OF ${activeInvHud.leads.length}</div>
        <div>${ld?.isFinal ? `Search Canyon Shelf: Find <strong>${ld.name} [E]</strong>` : `Question <strong>${ld?.name || "Lead"} [E]</strong>`}</div>
        <div class="ms-bar-track"><div class="ms-bar-fill" style="width:${Math.round(((activeInvHud.stageIdx) / activeInvHud.leads.length) * 100)}%;background:#52e4ff;"></div></div>`;
    } else if (activeAmbHud && state.trackedMission === activeAmbHud.missionId) {
      const inZone = Math.hypot(player.x - activeAmbHud.wx, player.z - activeAmbHud.wz) <= activeAmbHud.radius + 5;
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">⏳ SNIPER AMBUSH — THE LONG WAIT</div>
        <div>${activeAmbHud.phase === "travel"
          ? `Travel to the rocky pass overlook (${Math.round(Math.hypot(player.x - activeAmbHud.wx, player.z - activeAmbHud.wz))}m)`
          : activeAmbHud.phase === "waiting"
            ? (inZone ? `<strong style="color:#ffe49c;">Holding Ambush...</strong> Watched: <strong>${Math.floor(activeAmbHud.waited)}s</strong> (Watch the pass!)` : `<strong style="color:#ff8e86;">Return to Ambush Ring!</strong>`)
            : `<strong style="color:#ff7878;">TARGET IN THE PASS!</strong> Drop them before they escape!`}</div>`;
    } else if (activeCovenHud && state.trackedMission === activeCovenHud.missionId) {
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">⚖ THE HOLLOW PACT</div>
        <div>${activeCovenHud.stage === "approach_coven"
          ? `Approach the Hollow Pines Coven camp (${Math.round(Math.hypot(player.x - activeCovenHud.covenX, player.z - activeCovenHud.covenZ))}m)`
          : activeCovenHud.stage === "kill_gideon"
            ? `<strong style="color:#ff8080;">BETRAYAL:</strong> Hunt down Ranger Gideon for 265 Coin!`
            : `<strong style="color:#7dffb0;">LOYAL TO GIDEON:</strong> Eliminate all 4 Coven cultists!`}</div>`;
    } else if (activePi && state.trackedMission === activePi.missionId) {
      const d = Math.round(Math.hypot(player.x - activePi.wx, player.z - activePi.wz));
      const goodBand = d >= 12 && d <= 48;
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">🕵 PI SURVEILLANCE — ${activePi.name.toUpperCase()}</div>
        <div>${activePi.started ? `Distance: <strong style="color:${goodBand ? "#7dffb0" : "#ff8080"}">${d}m</strong> (Keep 12–48m)` : `Approach within 44m to begin tail (${d}m)`}</div>
        <div class="ms-bar-track"><div class="ms-bar-fill" style="width:${Math.round(activePi.suspicion)}%;background:${activePi.suspicion > 55 ? "#ff5244" : "#f3d286"};"></div></div>`;
    } else if (activeEsc && state.trackedMission === activeEsc.missionId) {
      const dP = Math.round(Math.hypot(player.x - activeEsc.wx, player.z - activeEsc.wz));
      const rem = Math.round(Math.hypot(activeEsc.destX - activeEsc.wx, activeEsc.destZ - activeEsc.wz));
      const hpPct = Math.round((activeEsc.hp / activeEsc.maxHp) * 100);
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">🛡 ESCORTING ${activeEsc.name.toUpperCase()} (${activeEsc.hp}/${activeEsc.maxHp} HP)</div>
        <div>${dP > 20 ? `Return to ${activeEsc.name} (${dP}m) — waiting for you!` : `Destination: <strong>${rem}m</strong> — Keep ambushers off them!`}</div>
        <div class="ms-bar-track"><div class="ms-bar-fill" style="width:${hpPct}%;background:${hpPct < 35 ? "#ff5244" : "#49e08d"};"></div></div>`;
    } else if (combat.protectees.some((p) => p.missionId === state.trackedMission)) {
      const prot = combat.protectees.find((p) => p.missionId === state.trackedMission);
      const eLeft = combat.entities.filter((e) => e.missionId === state.trackedMission && e.state !== "dead").length;
      const hpPct = Math.round((prot.hp / prot.maxHp) * 100);
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">🛡 PROTECT ${prot.name.toUpperCase()} (${prot.hp}/${prot.maxHp} HP)</div>
        <div>Ambushers Left: <strong>${eLeft}</strong> — Mission fails if ${prot.name} dies!</div>
        <div class="ms-bar-track"><div class="ms-bar-fill" style="width:${hpPct}%;background:${hpPct < 35 ? "#ff5244" : "#49e08d"};"></div></div>`;
    } else if (activeScouts.length > 0) {
      const done = activeScouts.filter((s) => s.scanned).length;
      const zLbl = formatKey(settings.keys.zoom);
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">🔭 TELESCOPE SCOUTING [${zLbl}]</div>
        <div>Raider Camps Marked: <strong>${done} / ${activeScouts.length}</strong> (Hold ${zLbl} &amp; aim at glowing banners)</div>`;
    } else if (combat.finaleShowdown && state.trackedMission === combat.finaleShowdown.missionId) {
      const fs = combat.finaleShowdown;
      const aliveF = combat.entities.filter((e) => e.missionId === fs.missionId && e.state !== "dead").length + fs.queue.length;
      const distC = Math.round(Math.hypot(player.x, player.z));
      missionStatusBox.classList.remove("hidden");
      missionStatusBox.innerHTML = `<div class="ms-title">⚡ ${fs.title.toUpperCase()}</div>
        <div>${fs.triggered
          ? `Warband Charging Over the Rim! Enemies Left: <strong style="color:#ff9e94;">${aliveF} / ${fs.totalCount}</strong>`
          : `Enter the <strong>Great Conduit Crater (0, 0)</strong> (${distC}m) to trigger the Final Showdown!`}</div>`;
    } else if (state.trackedMission && state.activeMissions.includes(state.trackedMission)) {
      const tm = getMissionById(state.trackedMission);
      if (tm?.type === "shrines") {
        const doneS = (state.unlockedShrines || []).length;
        missionStatusBox.classList.remove("hidden");
        missionStatusBox.innerHTML = `<div class="ms-title">✦ SHRINES OF THE FIVE HEARTHS</div>
          <div>Sanctuary Shrines Attuned: <strong>${doneS} / 5</strong> (Follow ★ on Compass)</div>
          <div class="ms-bar-track"><div class="ms-bar-fill" style="width:${Math.round((doneS / 5) * 100)}%;background:#52e4ff;"></div></div>`;
      } else {
        const tLeft = combat.treeTargets.filter((t) => t.missionId === state.trackedMission && !t.hit).length;
        const eAll = combat.entities.filter((e) => e.missionId === state.trackedMission);
        const eLeft = eAll.filter((e) => e.state !== "dead").length;
        const eDone = eAll.filter((e) => e.state === "dead" && e.hp <= 0).length;
        const dObj = combat.deliverPoints.find((d) => d.missionId === state.trackedMission);
        if (tLeft > 0 || eLeft > 0 || dObj) {
          const totalPack = tm?.type === "hunt" ? Math.max(tm.count || 1, eAll.length) : eAll.length;
          missionStatusBox.classList.remove("hidden");
          missionStatusBox.innerHTML = `<div class="ms-title">🏹 ${tm?.title.toUpperCase() || "MISSION"}</div>
            <div>${tLeft > 0
              ? `LOOK UP! Hanging Targets Left: <strong>${tLeft}</strong>`
              : dObj
                ? `${dObj.kind === "find" ? "Find" : "Deliver to"}: <strong>${dObj.label} [E]</strong>`
                : (tm?.type === "hunt" && totalPack > 1
                  ? `Pack Slain: <strong>${eDone} / ${totalPack}</strong> &bull; Remaining: <strong>${eLeft}</strong>`
                  : `Targets Remaining: <strong>${eLeft}</strong>`)}</div>
            ${tm?.type === "hunt" && totalPack > 1 ? `<div class="ms-bar-track"><div class="ms-bar-fill" style="width:${Math.round((eDone / totalPack) * 100)}%;background:#ffe07d;"></div></div>` : ""}`;
        } else missionStatusBox.classList.add("hidden");
      }
    } else {
      missionStatusBox.classList.add("hidden");
    }

    // Interact Prompt
    const near = !isUiBlocking() ? getNearbyTarget() : null;
    if (near) {
      interactPrompt.textContent = (near.kind === "shop_hut" || near.kind === "sanctuary_shrine" || near.kind === "conduit_portal" || near.kind === "mire_monolith")
        ? `[Click / ${formatKey(settings.keys.interact)}] ${near.name}`
        : `[${formatKey(settings.keys.interact)}] ${near.name}`;
      interactPrompt.classList.remove("hidden");
    } else interactPrompt.classList.add("hidden");

    const objNav = getActiveObjectiveForNav();
    compassTarget.textContent = objNav ? `${objNav.label} (${Math.round(Math.hypot(player.x - objNav.wx, player.z - objNav.wz))}m)` : "Visit an Archery Shop or talk to any NPC for work!";
    updateCompasses(deg, objNav);
  }

  // -------------------------------------------------------------------------
  // 3D Render Pass
  // -------------------------------------------------------------------------
  const dl = onTitle ? 1.0 : cutsceneCam ? Math.max(player.dayLight, 0.88) : player.dayLight;
  const useNight = dl < 0.45;
  // Keep full daytime crisp vibrant blue (no murky brown haze!); only add subtle dawn/dusk warmth near twilight!
  const twilightWarm = Math.pow(Math.max(0, Math.sin(dl * Math.PI)), 2.6);
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const baseFog = mix3([0.03, 0.06, 0.13], [0.62, 0.83, 0.98], dl);
  const fogCol = mix3(baseFog, [0.92, 0.68, 0.48], twilightWarm * 0.24);

  gl.clearColor(fogCol[0], fogCol[1], fogCol[2], 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);

  const zoomScope = !isUiBlocking() && keys[settings.keys.zoom];
  if (telescopeOverlay) telescopeOverlay.classList.toggle("hidden", !zoomScope);
  const drawZoomFov = (slowMoActive && bowStats.drawZoom > 1)
    ? settings.fov / (1 + (bowStats.drawZoom - 1) * combat.bow.charge)
    : settings.fov;
  const targetFov = zoomScope ? telescopeFov : drawZoomFov;
  currentFov += (targetFov - currentFov) * Math.min(1, rawDt * 12);

  const titleAngle = now * 0.00011;
  const shakeAmt = !cutsceneCam && !onTitle && player.camShake > 0 ? player.camShake * 0.085 : 0;
  const shakeYaw = shakeAmt > 0 ? Math.sin(nowSec * 58) * shakeAmt : 0;
  const shakePitch = shakeAmt > 0 ? Math.cos(nowSec * 67) * shakeAmt * 0.8 + player.camRecoilPitch : player.camRecoilPitch;
  const camX = cutsceneCam ? cutsceneCam.x : onTitle ? Math.sin(titleAngle) * 215 : player.x;
  const camY = cutsceneCam ? cutsceneCam.y : onTitle ? 96 : player.y + (settings.headBob && player.onGround ? Math.sin(player.bob) * 0.11 : 0);
  const camZ = cutsceneCam ? cutsceneCam.z : onTitle ? Math.cos(titleAngle) * 215 : player.z;
  const camYaw = cutsceneCam ? cutsceneCam.yaw : onTitle ? titleAngle : player.yaw + shakeYaw;
  const camPitch = cutsceneCam ? cutsceneCam.pitch : onTitle ? -0.32 : Math.max(-1.18, Math.min(1.18, player.pitch + shakePitch));

  // Crosshair Distance Raymarch
  if (crosshairDist && !onTitle) {
    const dx = -Math.sin(camYaw) * Math.cos(camPitch), dy = Math.sin(camPitch), dz = -Math.cos(camYaw) * Math.cos(camPitch);
    let hit = null;
    for (let d = 4; d <= 520; d += d < 80 ? 2.5 : 8) {
      const rx = camX + dx * d, ry = camY + dy * d, rz = camZ + dz * d;
      if (Math.abs(rx) > HALF || Math.abs(rz) > HALF) break;
      if (ry <= getHeight(rx, rz)) { hit = d; break; }
    }
    crosshairDist.textContent = hit ? formatDist(hit) : "—";
  }

  // Raise near plane during high-altitude title/intro zoom-out cutscenes for 14x sharper depth precision (zero water Z-fighting!)
  const camNear = cutsceneCam ? 3.5 : onTitle ? 2.5 : 0.35;
  const proj = mat4Perspective(((cutsceneCam ? 62 : onTitle ? 58 : currentFov) * Math.PI) / 180, canvas.width / canvas.height, camNear, cutsceneCam ? 1250 : onTitle ? 900 : 480);
  const view = mat4View(camX, camY, camZ, camYaw, camPitch);
  gl.uniformMatrix4fv(loc.uProj, false, proj);
  gl.uniform1f(loc.uWindTime, nowSec);
  gl.uniform1f(loc.uSwayAmp, 0.0);
  gl.uniform1f(loc.uFoliageCutout, 0.0);
  gl.uniformMatrix4fv(loc.uView, false, view);
  gl.uniformMatrix4fv(loc.uModel, false, MAT4_ID);
  gl.uniform3f(loc.uCamPos, camX, camY, camZ);

  const sunDir = mix3([-0.4, 0.65, -0.5], [0.55, 0.78, 0.32], dl);
  const sunCol = mix3(mix3([0.24, 0.32, 0.52], [1.05, 0.99, 0.90], dl), [1.10, 0.72, 0.44], twilightWarm * 0.32);
  const ambSky = mix3(mix3([0.18, 0.24, 0.40], [0.40, 0.60, 0.84], dl), [0.52, 0.42, 0.42], twilightWarm * 0.22);
  const ambGnd = mix3([0.08, 0.10, 0.14], [0.26, 0.26, 0.22], dl);
  gl.uniform3f(loc.uSunDir, sunDir[0], sunDir[1], sunDir[2]);
  gl.uniform3f(loc.uSunColor, sunCol[0], sunCol[1], sunCol[2]);
  gl.uniform3f(loc.uAmbientSky, ambSky[0], ambSky[1], ambSky[2]);
  gl.uniform3f(loc.uAmbientGround, ambGnd[0], ambGnd[1], ambGnd[2]);
  // Crisp clear daytime air (far less hazy!) while keeping rich nighttime fog
  const finalFogDensity = cutsceneCam ? (0.0020 * cutsceneCam.fogMult) : onTitle ? 0.0011 : (0.0046 + (0.00145 - 0.0046) * dl);
  gl.uniform3f(loc.uFogColor, fogCol[0], fogCol[1], fogCol[2]);
  gl.uniform1f(loc.uFogDensity, finalFogDensity);

  const flicker = 1 + Math.sin(now * 0.013) * 0.1;
  gl.uniform3f(loc.uLanternPos, player.x, player.y - 0.3, player.z);
  gl.uniform1f(loc.uLanternStrength, !onTitle && state.lanternLit ? 3.2 * flicker : 0.0);
  gl.uniform1f(loc.uConduitY, getHeight(0, 0) + 3.0);
  gl.uniform1f(loc.uConduitStrength, 2.4 + Math.sin(now * 0.0024) * 1.4);
  let nearestFire = CAMPFIRES[0], nearestFireD = Infinity, fireOffY = 1.4, fireLumBase = 2.4;
  for (const cf of CAMPFIRES) {
    const fd = Math.hypot(camX - cf.wx, camZ - cf.wz);
    if (fd < nearestFireD) {
      nearestFireD = fd;
      nearestFire = cf;
      const inCastleFire = cf.village === "Frostspire Great Hall" && fd < 26;
      fireOffY = inCastleFire ? 2.2 : 1.4;
      fireLumBase = inCastleFire ? 4.4 : 2.4;
    }
  }
  // Include all 4 Roadside Casino Show-Wagons with a subtle, localized warm highlight just hitting the dealer's face
  for (const gm of ROADSIDE_GAMBLERS) {
    const gd = Math.hypot(camX - gm.tableX, camZ - gm.tableZ);
    if (gd < 24 && gd < nearestFireD) {
      nearestFireD = gd;
      const fx = Math.sin(gm.yaw), fz = Math.cos(gm.yaw);
      // Nestled right in front of the dealer's face at low intensity so ONLY their face catches a gentle warm glow
      nearestFire = { wx: gm.wx + fx * 0.55, wy: gm.wy, wz: gm.wz + fz * 0.55 };
      fireOffY = 1.92;
      fireLumBase = 1.25;
    }
  }
  const fireLum = fireLumBase * flicker;
  gl.uniform3f(loc.uFirePos, nearestFire.wx, nearestFire.wy + fireOffY, nearestFire.wz);
  gl.uniform1f(loc.uFireStrength, fireLum);

  // Sky Pass: Vibrant blue gradient sky dome + drifting 3D fluffy cumulus clouds by day, starry night sky by night!
  {
    const skyView = mat4View(0, 0, 0, camYaw, camPitch);
    gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.uniformMatrix4fv(loc.uView, false, skyView);
    gl.uniform1f(loc.uFogDensity, 0.0);
    gl.uniform3f(loc.uCamPos, 0, 0, 0);
    gl.uniform1f(loc.uLanternStrength, 0.0);
    gl.uniform1f(loc.uFireStrength, 0.0);
    gl.uniform1f(loc.uConduitStrength, 0.0);

    // Zero out world lighting during sky pass so sky dome & clouds render their exact rich cerulean/white colors without 2x overexposure!
    gl.uniform3f(loc.uSunColor, 0.0, 0.0, 0.0);
    gl.uniform3f(loc.uAmbientSky, 0.0, 0.0, 0.0);
    gl.uniform3f(loc.uAmbientGround, 0.0, 0.0, 0.0);

    const daySkyAlpha = smoothstep(0.06, 0.62, dl);
    if (daySkyAlpha > 0.01) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(loc.uModel, false, MAT4_ID);
      gl.uniform1f(loc.uAlpha, daySkyAlpha);
      drawBuffers(daySkyDomeMesh);
      // Slowly drifting fluffy white clouds across the rich blue sky!
      gl.uniformMatrix4fv(loc.uModel, false, mat4Character(0, 0, 0, nowSec * 0.0055, 1, 1, 1, 0));
      gl.uniform1f(loc.uAlpha, daySkyAlpha * 0.94);
      drawBuffers(cloudMesh);
      gl.uniformMatrix4fv(loc.uModel, false, MAT4_ID);
      gl.disable(gl.BLEND);
    }
    if (useNight) {
      gl.uniform1f(loc.uAlpha, 1.0);
      drawBuffers(starMesh);
    }
    gl.uniform3f(loc.uSunColor, sunCol[0], sunCol[1], sunCol[2]);
    gl.uniform3f(loc.uAmbientSky, ambSky[0], ambSky[1], ambSky[2]);
    gl.uniform3f(loc.uAmbientGround, ambGnd[0], ambGnd[1], ambGnd[2]);
    gl.uniform1f(loc.uAlpha, 1.0);
    gl.uniform1f(loc.uFogDensity, finalFogDensity);
    gl.uniform3f(loc.uCamPos, camX, camY, camZ);
    gl.uniform1f(loc.uLanternStrength, !onTitle && state.lanternLit ? 3.2 * flicker : 0.0);
    gl.uniform1f(loc.uFireStrength, fireLum);
    gl.uniform1f(loc.uConduitStrength, 2.4 + Math.sin(now * 0.0024) * 1.4);
    gl.uniformMatrix4fv(loc.uView, false, view);
    gl.enable(gl.CULL_FACE); gl.depthMask(true);
  }

  gl.disable(gl.BLEND); gl.uniform1f(loc.uAlpha, 1.0);
  drawBuffers(worldMesh);

  gl.disable(gl.CULL_FACE);
  gl.uniform1f(loc.uSwayAmp, 0.16);
  gl.uniform1f(loc.uFoliageCutout, 1.0);
  drawBuffers(foliageMesh);
  gl.uniform1f(loc.uFoliageCutout, 0.0);
  gl.uniform1f(loc.uSwayAmp, 0.0);
  gl.enable(gl.CULL_FACE);

  // Dynamic Entities, Animals, Tree Targets, Arrows, Campfire Flames & GLB Models
  const dyn = new MeshBuilder();
  const glbQueue = [];
  const canMove = !isUiBlocking();

  // Campfire glowing flames
  for (const cf of CAMPFIRES) {
    if (Math.hypot(camX - cf.wx, camZ - cf.wz) > 130) continue;
    const isHearth = cf.village === "Frostspire Great Hall";
    const fh = (isHearth ? 1.65 : 0.9) + Math.sin(now * 0.015 + cf.wx) * (isHearth ? 0.38 : 0.25);
    dyn.addPyramid(cf.wx, cf.wy + (isHearth ? 0.65 : 0.4), cf.wz, isHearth ? 0.68 : 0.45, fh, 5, [1.0, 0.56, 0.12], isHearth ? 1.75 : 1.3);
    if (isHearth) {
      dyn.addPyramid(cf.wx, cf.wy + 0.72, cf.wz - 0.42, 0.38, fh * 0.78, 5, [1.0, 0.84, 0.28], 1.9);
      dyn.addPyramid(cf.wx, cf.wy + 0.72, cf.wz + 0.42, 0.38, fh * 0.72, 5, [1.0, 0.40, 0.10], 1.7);
    }
  }

  // Frostspire Citadel & Great Hall Live Brazier / Wall-Sconce Flames + Royal Honor Guard Knights!
  if (Math.hypot(camX - CASTLE_CX, camZ - CASTLE_CZ) < 150) {
    // 2 South Gatehouse Entrance Braziers + 2 Grand Staircase Braziers
    for (const [bx, by, bz] of [
      [-4.5, CASTLE_COURT_Y + 1.68, -254.2], [4.5, CASTLE_COURT_Y + 1.68, -254.2],
      [-5.1, CASTLE_COURT_Y + 2.10, -272.2], [5.1, CASTLE_COURT_Y + 2.10, -272.2],
    ]) {
      const f = 0.82 + Math.sin(nowSec * 11 + bx + bz) * 0.20;
      dyn.addPyramid(bx, by, bz, 0.36, f, 5, [1.0, 0.52, 0.12], 1.7);
      dyn.addPyramid(bx, by + 0.1, bz, 0.20, f * 0.7, 5, [1.0, 0.88, 0.34], 1.9);
    }
    // 6 Great Hall Interior Pillar Wall-Sconces
    for (const side of [-1, 1]) {
      for (const pz of [-279.5, -285.0, -290.5]) {
        const sx = side * 7.08, sy = CASTLE_HALL_Y + 3.40;
        const f = 0.55 + Math.sin(nowSec * 12 + pz + side) * 0.14;
        dyn.addPyramid(sx, sy, pz, 0.20, f, 4, [1.0, 0.62, 0.16], 1.8);
      }
    }
    // 4 Royal Honor Guard Knights standing sentinel at the South Gatehouse & Throne Dais!
    if (!isIntroIsolated()) {
      for (const g of CASTLE_HONOR_GUARDS) {
        const gm = pickCharacterFrame(GLB_CACHE[g.model] || GLB_CACHE.soldier, g, nowSec, { isMoving: false });
        if (gm) glbQueue.push({ mesh: gm, mat: mat4Character(g.wx, g.wy, g.wz, g.yaw, 1.06, 1.06, 1.06, 0) });
      }
    }
  }

  // Floating emerald beacon above each of the 5 Archery Shop Huts
  for (const sh of ARCHERY_SHOPS) {
    if (Math.hypot(camX - sh.wx, camZ - sh.wz) > 190) continue;
    dyn.addPyramid(sh.wx, sh.wy + 4.4 + Math.sin(nowSec * 3) * 0.22, sh.wz, 0.42, 0.90, 4, [0.32, 0.98, 0.62], 1.25);
  }

  // 5 Village Sanctuary Shrines — Sculpted Octagonal Waystone Obelisk with Recessed Rune Chamber & Floating Crystals!
  for (const sr of VILLAGE_SHRINES) {
    if (Math.hypot(camX - sr.wx, camZ - sr.wz) > 220) continue;
    const onCd = (shrineCooldowns.get(sr.id) || 0) > 0;
    const stone1 = [0.28, 0.31, 0.38], stone2 = [0.36, 0.39, 0.47];
    const runeCol = onCd ? [0.16, 0.42, 0.52] : [0.26, 0.96, 1.0];
    const runeEm = onCd ? 0.35 : 1.75;
    dyn.addCylinder(sr.wx, sr.wy - 0.1, sr.wz, 1.85, 1.55, 0.55, 8, stone1);
    dyn.addCylinder(sr.wx, sr.wy + 0.45, sr.wz, 1.25, 0.96, 2.0, 8, stone2);
    // Glowing recessed rune chamber framed by 4 slender corner pillars
    dyn.addCylinder(sr.wx, sr.wy + 2.45, sr.wz, 0.74, 0.74, 1.25, 8, runeCol, runeEm);
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + 0.78;
      dyn.addCylinder(sr.wx + Math.cos(ca) * 0.88, sr.wy + 2.35, sr.wz + Math.sin(ca) * 0.88, 0.16, 0.14, 1.45, 6, stone1);
    }
    dyn.addCylinder(sr.wx, sr.wy + 3.70, sr.wz, 1.08, 0.80, 0.85, 8, stone2);
    dyn.addCylinder(sr.wx, sr.wy + 4.48, sr.wz, 0.82, 1.08, 0.22, 8, stone1);
    dyn.addPyramid(sr.wx, sr.wy + 4.68, sr.wz, 1.08, 1.05, 8, stone1);
    dyn.addOctahedron(sr.wx, sr.wy + 6.15 + Math.sin(nowSec * 3.0) * 0.16, sr.wz, 0.34, 0.55, 0.34, runeCol, runeEm, nowSec * 1.4);
    for (const o of sr.orbs) {
      const a = o.ang0 + nowSec * (onCd ? o.speed * 0.28 : o.speed);
      const ox = sr.wx + Math.cos(a) * o.r;
      const oz = sr.wz + Math.sin(a) * o.r;
      const oy = o.yBase + Math.sin(nowSec * 1.9 + o.phase) * 0.45;
      dyn.addOctahedron(ox, oy, oz, o.size * 0.85, o.size * 1.4, o.size * 0.85, o.col, onCd ? 0.45 : 1.7, a);
    }
  }

  // Rural Outlaw Covens (Sinister Crimson Bonfires, Peaked War Tents, Palisade Stakes & Syndicate Banners!)
  for (const cov of OUTLAW_COVENS) {
    if (Math.hypot(camX - cov.wx, camZ - cov.wz) > 210) continue;
    const fy = cov.wy;
    dyn.addDisc(cov.wx, fy + 0.08, cov.wz, 3.8, 3.8, 16, [0.16, 0.08, 0.10], 0.2);
    for (let st = 0; st < 8; st++) {
      const a = (st / 8) * Math.PI * 2;
      dyn.addSphere(cov.wx + Math.cos(a) * 1.15, fy + 0.22, cov.wz + Math.sin(a) * 1.15, 0.32, 0.24, 0.32, [0.24, 0.22, 0.24]);
    }
    dyn.addPyramid(cov.wx, fy + 0.2, cov.wz, 0.65, 1.45 + Math.sin(nowSec * 11 + cov.wx) * 0.3, 6, [1.0, 0.24, 0.16], 1.7);
    // Peaked Dark Crimson War Tent with timber ridge & side poles
    dyn.addPyramid(cov.wx - 4.2, fy, cov.wz - 3.2, 3.2, 3.8, 6, [0.24, 0.09, 0.15], 0.15);
    dyn.addCylinder(cov.wx - 4.2, fy, cov.wz - 3.2, 0.14, 0.10, 4.3, 6, [0.34, 0.22, 0.14]);
    dyn.addCylinder(cov.wx + 3.6, fy, cov.wz - 2.4, 0.16, 0.12, 6.6, 6, [0.26, 0.16, 0.14]);
    dyn.addBox(cov.wx + 4.8, fy + 5.3, cov.wz - 2.4, 2.4, 1.5, 0.16, [0.92, 0.16, 0.22], 1.15);
    dyn.addBox(cov.wx + 4.8, fy + 6.1, cov.wz - 2.4, 2.6, 0.16, 0.18, [0.85, 0.72, 0.32], 0.4);
  }

  // Mirehollow Monolith — Intricate Carved Gothic/Arcane Obelisk (CRIMSON RED before Malvex -> CYAN Sanctuary Shrine after!)
  if (Math.hypot(camX - MIRE_MONOLITH.wx, camZ - MIRE_MONOLITH.wz) < 280) {
    const purified = isMalvexDefeated();
    const monOnCd = purified && (shrineCooldowns.get("mire_monolith") || 0) > 0;
    const monCol = purified ? (monOnCd ? [0.16, 0.44, 0.48] : [0.28, 0.92, 0.88]) : [0.95, 0.14, 0.18];
    const stoneDark = purified ? [0.24, 0.34, 0.38] : [0.22, 0.14, 0.18];
    const monEm = purified ? (monOnCd ? 0.30 : 1.05) : (1.15 + Math.sin(nowSec * 3.5) * 0.25);
    const mx = MIRE_MONOLITH.wx, my = MIRE_MONOLITH.wy, mz = MIRE_MONOLITH.wz;
    // 3-tier octagonal stepped pedestal
    dyn.addCylinder(mx, my - 0.2, mz, 3.6, 3.2, 0.75, 8, stoneDark);
    dyn.addCylinder(mx, my + 0.55, mz, 2.7, 2.3, 0.75, 8, stoneDark);
    // Tapered 8-sided fluted obelisk core with glowing energy heart & pyramidion apex
    dyn.addCylinder(mx, my + 1.3, mz, 1.65, 1.15, 7.2, 8, monCol, monEm);
    dyn.addPyramid(mx, my + 8.5, mz, 1.15, 2.6, 8, monCol, monEm + 0.25);
    // 4 Corner Gothic Stone Buttress Spires with glowing crystal tips!
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + 0.78;
      const bx = mx + Math.cos(ca) * 2.15, bz = mz + Math.sin(ca) * 2.15;
      dyn.addCylinder(bx, my + 0.5, bz, 0.52, 0.32, 5.2, 6, stoneDark, 0, ca);
      dyn.addOctahedron(bx, my + 6.15, bz, 0.34, 0.55, 0.34, monCol, monEm + 0.35, nowSec + c);
    }
    // Floating Crown Crystal above apex
    dyn.addOctahedron(mx, my + 12.2 + Math.sin(nowSec * 2.6) * 0.35, mz, 0.62, 1.05, 0.62, monCol, monEm + 0.45, nowSec * 1.2);
    const wCol1 = purified ? [0.36, 0.98, 0.86] : [1.0, 0.20, 0.24];
    const wCol2 = purified ? [1.0, 0.90, 0.48] : [0.95, 0.42, 0.16];
    for (let k = 0; k < 8; k++) {
      const a = nowSec * (monOnCd ? 0.35 : (k % 2 ? 1.2 : -0.95)) + (k / 8) * Math.PI * 2;
      const r = 3.2 + (k % 3) * 1.1;
      const wy = my + 1.8 + (k % 4) * 1.9 + Math.sin(nowSec * 2.5 + k) * 0.5;
      dyn.addOctahedron(mx + Math.cos(a) * r, wy, mz + Math.sin(a) * r, 0.32, 0.62, 0.32, k % 2 ? wCol1 : wCol2, monOnCd ? 0.45 : 1.8, a);
    }
  }

  // Center Crater Great Conduit Ethereal Portal (0, 0) — Ornate Carved Stone & Gold Curved Rift Archway!
  if (Math.hypot(camX - CONDUIT_PORTAL.wx, camZ - CONDUIT_PORTAL.wz) < 340) {
    const px = CONDUIT_PORTAL.wx, py = CONDUIT_PORTAL.wy, pz = CONDUIT_PORTAL.wz;
    const bossInCrater = state.activeMissions.some((id) => id === "fin_good_4" || id === "fin_evil_4");
    const portalCol = bossInCrater ? [1.0, 0.34, 0.28] : [0.36, 0.94, 1.0];
    const goldTrim = [0.96, 0.82, 0.38], archStone = [0.23, 0.26, 0.36];
    dyn.addDisc(px, py + 0.18, pz, 6.4, 6.4, 24, portalCol, 0.65);
    // Fluted twin portal pillars with stepped bases & gilded collars
    for (const sx of [-4.2, 4.2]) {
      dyn.addCylinder(px + sx, py, pz, 1.05, 0.88, 0.9, 8, archStone, 0.25);
      dyn.addCylinder(px + sx, py + 0.9, pz, 0.72, 0.64, 7.6, 8, archStone, 0.3);
      dyn.addCylinder(px + sx, py + 4.4, pz, 0.84, 0.84, 0.42, 8, goldTrim, 0.95);
      dyn.addCylinder(px + sx, py + 8.3, pz, 0.88, 1.05, 0.65, 8, goldTrim, 1.05);
    }
    // 7-segment curved ornate golden-stone archway spanning over the vortex!
    for (let s = 0; s <= 6; s++) {
      const u = (s / 6) * 2 - 1;
      const ax = px + u * 4.2;
      const ay = py + 8.8 + (1 - u * u) * 2.2;
      dyn.addCylinder(ax, ay - 0.55, pz, 0.72, 0.72, 1.1, 8, s % 2 === 0 ? goldTrim : archStone, s % 2 === 0 ? 1.1 : 0.45);
    }
    dyn.addOctahedron(px, py + 12.1 + Math.sin(nowSec * 3.0) * 0.22, pz, 0.58, 0.95, 0.58, portalCol, 1.85, nowSec);
    // Swirling central portal vortex core + 6 orbiting faceted crystal octahedrons
    const vp = 1 + Math.sin(nowSec * 3.5) * 0.12;
    dyn.addSphere(px, py + 4.8, pz, 2.7 * vp, 3.7 * vp, 0.45, portalCol, 1.75);
    dyn.addSphere(px, py + 4.8, pz, 1.5 * vp, 2.3 * vp, 0.55, [0.85, 0.56, 1.0], 1.9);
    for (let k = 0; k < 6; k++) {
      const a = nowSec * 1.1 + (k / 6) * Math.PI * 2;
      dyn.addOctahedron(px + Math.cos(a) * 4.9, py + 4.8 + Math.sin(a * 2) * 1.4, pz + Math.sin(a) * 4.9, 0.34, 0.68, 0.34, goldTrim, 1.55, a);
    }
  }

  // Roadside Casino Show-Wagons: Seated Gamblers + Chasing Marquee Lights + Spinning Rooftop Casino Crown & Dice!
  if (!isIntroIsolated()) {
    for (const gm of ROADSIDE_GAMBLERS) {
      const distG = Math.hypot(camX - gm.tableX, camZ - gm.tableZ);
      if (distG < 220) {
        const tx = gm.tableX, ty = gm.tableY, tz = gm.tableZ, yaw = gm.yaw;
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const gpt = (lx, ly, lz) => [tx + lx * c + lz * s, ty + ly, tz - lx * s + lz * c];

        // 1. 11 Chasing Broadway/Casino Marquee Bulbs sparkling across the front cornice!
        for (let b = 0; b < 11; b++) {
          const lx = -2.30 + b * 0.46;
          const wave = Math.sin(nowSec * 7.2 - b * 0.72);
          const hot = wave > 0.25;
          const bCol = hot ? [1.0, 0.92, 0.40] : (b % 2 === 0 ? [1.0, 0.34, 0.40] : [0.98, 0.72, 0.28]);
          const bEm = hot ? 1.95 : 0.85;
          const [bx, by, bz] = gpt(lx, 3.38, 1.00);
          dyn.addSphere(bx, by, bz, hot ? 0.105 : 0.08, hot ? 0.105 : 0.08, hot ? 0.105 : 0.08, bCol, bEm);
        }
        // 2. Twin Warm Swaying Brass Entrance Lanterns on the road-facing brackets
        for (const side of [-1, 1]) {
          const sway = Math.sin(nowSec * 2.4 + side) * 0.06;
          const [lx, ly, lz] = gpt(side * 2.58 + sway, 2.74, 1.24);
          dyn.addOctahedron(lx, ly, lz, 0.22, 0.34, 0.22, [1.0, 0.84, 0.34], 1.75, nowSec * 0.4);
        }
        // 3. Towering Spinning Giant Golden Casino Ace Diamond + Flanking Orbiting Ivory Dice above the Roof!
        const bobCrown = Math.sin(nowSec * 2.4 + gm.dx) * 0.18;
        const [rx, ry, rz] = gpt(0, 5.45 + bobCrown, -0.15);
        dyn.addOctahedron(rx, ry, rz, 0.56, 0.88, 0.56, [1.0, 0.86, 0.30], 1.85, nowSec * 1.45);
        for (const side of [-1, 1]) {
          const dBob = Math.sin(nowSec * 3.1 + side * 1.5) * 0.14;
          const [dx, dy, dz] = gpt(side * 1.28, 5.18 + dBob, 0.05);
          dyn.addBox(dx, dy, dz, 0.34, 0.34, 0.34, [0.98, 0.95, 0.86], 1.15, nowSec * 1.8 * side);
          dyn.addOctahedron(dx, dy + 0.42, dz, 0.14, 0.18, 0.14, side > 0 ? [1.0, 0.28, 0.34] : [0.32, 0.98, 0.62], 1.75, -nowSec * 2.0);
        }
        // 4. Shimmering gold sparkle rising softly over the 3-Card Monte felt
        if (distG < 65) {
          for (let sp = 0; sp < 3; sp++) {
            const prog = (nowSec * 0.75 + sp * 0.33) % 1;
            const [sx, sy, sz] = gpt((sp - 1) * 0.42, 1.42 + prog * 0.65, 0.18);
            dyn.addOctahedron(sx, sy, sz, 0.06, 0.09, 0.06, [1.0, 0.90, 0.42], 1.75 * (1 - prog), nowSec * 3);
          }
        }
        // 5. Seated Gambler behind the casino counter
        const baseMesh = GLB_CACHE[gm.model] || GLB_CACHE.man_long_sleeves || GLB_CACHE.adventurer;
        const mesh = pickCharacterFrame(baseMesh, gm, nowSec, { isMoving: false, isRunning: false });
        const seatSway = Math.sin(nowSec * 1.9 + gm.dx) * 0.03;
        if (mesh) glbQueue.push({ mesh, mat: mat4Character(gm.wx, gm.wy - 0.32, gm.wz, gm.yaw, 1.0, 0.92, 1.0, seatSway) });
      }
    }
  }

  // Named NPCs (hidden during opening intro except Tanner Hal after boar kill; show weapon when fighting, defending, or dueling!)
  for (const npc of NPC_WORLD) {
    if (state.deadNpcs.includes(npc.id) || npc.knockedOutTimer > 0) continue;
    if (isIntroIsolated() && npc.id !== "hal") continue;
    if (npc.id === "hal" && state.tutorialStep < 4) continue;
    if (combat.covenChoices.some((c) => c.stage === "kill_gideon" && c.giverId === npc.id)) continue;
    const activeDuelNpc = combat.duels.find((d) => d.npcId === npc.id && d.turn !== "done");
    const isFighting = npc.provoked || (!npc.isShop && npc.alignment !== "evil" && (isTownsHostile(state) || hostileVillages.has(npc.villageKey) || isVillageHot(state, npc.villageKey)));
    if (canMove && !isFighting && !npc.defendingAnimal && !activeDuelNpc) updateWanderer(npc, worldDt, dialogueOpen && activeDialogNpc?.id === npc.id);
    if (Math.hypot(camX - npc.wx, camZ - npc.wz) < 190) {
      const baseMesh = GLB_CACHE[npc.model] || GLB_CACHE.hooded_stranger || GLB_CACHE.adventurer || GLB_CACHE.farmer;
      const halRunning = introSeq?.phase === "hal_run_in" && npc.id === "hal";
      const duelAiming = Boolean(activeDuelNpc && (activeDuelNpc.turn === "npc_draw" || activeDuelNpc.turn === "npc_flight"));
      const mesh = pickCharacterFrame(baseMesh, npc, nowSec, {
        isMoving: halRunning || Boolean(npc.isMoving),
        isRunning: halRunning || Boolean(npc.isRunning),
        swingAnim: npc.swingAnim || 0,
        swingDur: 0.30,
        isAimingBow: duelAiming || Boolean(npc.isAimingBow),
        isSeated: Boolean(npc.isThroneKing),
      });
      const runBob = halRunning ? Math.abs(Math.sin(npc.walkPhase)) * 0.14 : 0;
      const runTilt = npc.kbAirborne ? (npc.kbSpin || 0) : (halRunning ? Math.sin(npc.walkPhase) * 0.05 : 0);
      if (npc.isThroneKing) {
        // Armored Nordic Sovereign King Kael seated cleanly in true bent-knee seated pose on the Frostspire High Throne!
        if (mesh) glbQueue.push({ mesh, mat: mat4Character(npc.wx, npc.wy, npc.wz, 0.0, 1.12, 1.12, 1.12, 0) });
        else dyn.addBox(npc.wx, npc.wy + 1.35, npc.wz, 0.95, 2.4, 0.95, [0.36, 0.24, 0.18]);
      } else {
        if (mesh) glbQueue.push({ mesh, mat: mat4Character(npc.wx, npc.wy + runBob, npc.wz, npc.yaw, 1, 1, 1, runTilt) });
        else dyn.addBox(npc.wx, npc.wy + 1.3 + runBob, npc.wz, 0.9, 2.5, 0.9, npc.isShop ? [0.25, 0.78, 0.45] : [0.5, 0.4, 0.3]);
      }
      if (isFighting) {
        addNpcWeaponMesh(dyn, npc, nowSec);
        dyn.addPyramid(npc.wx, npc.wy + 3.25, npc.wz, 0.28, 0.60, 4, [1.0, 0.22, 0.22], 1.3);
      } else if (activeDuelNpc) {
        addNpcWeaponMesh(dyn, npc, nowSec);
        dyn.addPyramid(npc.wx, npc.wy + 3.35, npc.wz, 0.30, 0.65, 4, [1.0, 0.86, 0.26], 1.4);
      } else if (npc.defendingAnimal) {
        addNpcWeaponMesh(dyn, npc, nowSec);
        dyn.addPyramid(npc.wx, npc.wy + 3.25, npc.wz, 0.30, 0.62, 4, [0.30, 0.94, 1.0], 1.35);
      } else if (npc.isShop) {
        dyn.addPyramid(npc.wx, npc.wy + 3.4 + Math.sin(nowSec * 3) * 0.2, npc.wz, 0.34, 0.72, 4, [0.32, 0.98, 0.62], 1.1);
      } else {
        // Huge glowing golden diamond beacon above any Named NPC you have a ready turn-in with!
        const hasReadyTurnIn = state.readyMissions.some((mid) => getMissionById(mid)?.giver === npc.id);
        if (hasReadyTurnIn) {
          const by = npc.wy + 3.6 + Math.sin(nowSec * 4.2) * 0.35;
          dyn.addPyramid(npc.wx, by, npc.wz, 0.52, 1.05, 4, [1.0, 0.86, 0.22], 1.85);
          dyn.addPyramid(npc.wx, by, npc.wz, 0.52, -0.75, 4, [1.0, 0.72, 0.14], 1.75);
        }
      }
    }
  }

  // Field Payoff Runner (3D sprinting client/courier delivering your Coin right in the wilds!)
  if (fieldPayoffSeq) {
    const rn = fieldPayoffSeq.runner;
    const mesh = pickCharacterFrame(GLB_CACHE[rn.model] || GLB_CACHE.adventurer, rn, nowSec, { isMoving: true, isRunning: true });
    const runBob = Math.abs(Math.sin(rn.walkPhase)) * 0.14;
    if (mesh) glbQueue.push({ mesh, mat: mat4Character(rn.wx, rn.wy + runBob, rn.wz, rn.yaw, 1, 1, 1, 0) });
    else dyn.addBox(rn.wx, rn.wy + 1.3 + runBob, rn.wz, 0.9, 2.5, 0.9, [0.35, 0.72, 0.92]);
    dyn.addPyramid(rn.wx, rn.wy + 3.4 + runBob, rn.wz, 0.42, 0.85, 4, [1.0, 0.88, 0.28], 1.7);
  }

  // Background Villagers (hidden during opening intro; show weapon & red/cyan diamond when fighting or defending!)
  if (!isIntroIsolated()) {
    for (const bg of BACKGROUND_NPCS) {
      if (bg.dead) continue;
      const isFighting = bg.provoked || isTownsHostile(state) || hostileVillages.has(bg.villageKey) || isVillageHot(state, bg.villageKey);
      if (canMove && !isFighting && !bg.defendingAnimal) updateWanderer(bg, worldDt, false);
      if (Math.hypot(camX - bg.wx, camZ - bg.wz) < 155) {
        const mesh = pickCharacterFrame(GLB_CACHE[bg.model] || GLB_CACHE.man_long_sleeves || GLB_CACHE.farmer, bg, nowSec, {
          isMoving: Boolean(bg.isMoving),
          isRunning: Boolean(bg.isRunning),
          swingAnim: bg.swingAnim || 0,
          swingDur: 0.30,
          isAimingBow: Boolean(bg.isAimingBow),
        });
        if (mesh) glbQueue.push({ mesh, mat: mat4Character(bg.wx, bg.wy, bg.wz, bg.yaw, 1, 1, 1, bg.kbAirborne ? (bg.kbSpin || 0) : 0) });
        if (isFighting && Math.hypot(player.x - bg.wx, player.z - bg.wz) < 55) {
          addNpcWeaponMesh(dyn, bg, nowSec);
          dyn.addPyramid(bg.wx, bg.wy + 3.15, bg.wz, 0.26, 0.55, 4, [1.0, 0.22, 0.22], 1.25);
        } else if (bg.defendingAnimal) {
          addNpcWeaponMesh(dyn, bg, nowSec);
          dyn.addPyramid(bg.wx, bg.wy + 3.15, bg.wz, 0.28, 0.58, 4, [0.30, 0.94, 1.0], 1.3);
        } else if (state.dynamicMission && state.dynamicMission.giverId === bg.id) {
          // Big golden 3D diamond beacon above the EXACT villager who gave you your active side-job!
          const by = bg.wy + 3.55 + Math.sin(nowSec * 4.2) * 0.35;
          dyn.addPyramid(bg.wx, by, bg.wz, 0.52, 1.05, 4, [1.0, 0.86, 0.22], 1.85);
          dyn.addPyramid(bg.wx, by, bg.wz, 0.52, -0.75, 4, [1.0, 0.72, 0.14], 1.75);
        }
      }
    }
  }

  // Combat Enemies & Wild Animals
  for (const e of combat.entities) {
    if (e.state === "dead") continue;
    if (Math.hypot(camX - e.wx, camZ - e.wz) > 220) continue;
    if (e.isAnimal) {
      addAnimalMesh(dyn, e, nowSec);
      if (e.missionId) {
        // Prominent glowing beacon above EVERY mission animal (boars, wolves, white stag, bog gators!)
        const col = e.missionId === "tut_boar" ? [1.0, 0.88, 0.26] : [1.0, 0.42, 0.26];
        dyn.addPyramid(e.wx, e.wy + (e.height || 1.4) + 0.95 + Math.sin(nowSec * 4) * 0.22, e.wz, 0.38, 0.88, 4, col, 1.4);
      }
    } else {
      const mesh = pickCharacterFrame(GLB_CACHE[e.model] || GLB_CACHE.soldier, e, nowSec, {
        isMoving: Boolean(e.isMoving),
        isRunning: Boolean(e.isRunning),
        swingAnim: e.swingAnim || 0,
        swingDur: 0.34,
        isAimingBow: Boolean(e.isAimingBow),
      });
      const sc = e.isBoss ? 1.32 : 1.02;
      if (mesh) glbQueue.push({ mesh, mat: mat4Character(e.wx, e.wy, e.wz, e.yaw, sc, sc, sc, e.kbAirborne ? (e.kbSpin || 0) : 0) });
      else dyn.addBox(e.wx, e.wy + 1.3, e.wz, 0.9, 2.5, 0.9, [0.75, 0.2, 0.2], e.hitFlash > 0 ? 0.8 : 0);
      // Boss golden crown beacon or enemy alert diamond
      if (e.isBoss) dyn.addPyramid(e.wx, e.wy + 3.9 + Math.sin(nowSec * 4) * 0.25, e.wz, 0.52, 1.0, 4, [1.0, 0.84, 0.22], 1.4);
      else if (e.missionId) dyn.addPyramid(e.wx, e.wy + 3.2, e.wz, 0.28, 0.62, 4, [1.0, 0.35, 0.28], 1.1);
    }
  }

  // Shootable Tree / Swaying Targets
  for (const t of combat.treeTargets) {
    if (!t.hit) addTreeTargetMesh(dyn, t, nowSec);
  }

  // Target-Shooting Duel Bullseye Stand + Rowan's Flying Arrow!
  for (const duel of combat.duels) {
    if (duel.turn === "done") continue;
    const sway = Math.sin(nowSec * duel.swayFreq + duel.phase) * duel.swayAmp;
    const bx = duel.targetX, by = duel.targetY, bz = duel.targetZ + sway;
    // Tall timber post + glowing concentric red/white/gold bullseye target facing East toward firing line!
    dyn.addBox(duel.targetX, duel.groundY + 1.9, duel.targetZ, 0.36, 3.8, 0.36, [0.42, 0.26, 0.14]);
    dyn.addSphere(bx, by, bz, 0.28, duel.radius, duel.radius, [0.94, 0.18, 0.18], 0.95);
    dyn.addSphere(bx, by, bz, 0.34, duel.radius * 0.65, duel.radius * 0.65, [0.98, 0.96, 0.92], 0.85);
    dyn.addSphere(bx, by, bz, 0.40, duel.radius * 0.32, duel.radius * 0.32, [1.0, 0.84, 0.16], 1.45);
    dyn.addPyramid(bx, by + duel.radius + 0.9 + Math.sin(nowSec * 4) * 0.2, bz, 0.36, 0.85, 4, [1.0, 0.88, 0.25], 1.6);
    if (duel.npcArrow) addArrowMesh(dyn, duel.npcArrow, false);
  }

  // Multi-Lead Investigation NPCs (Current active lead + warm campfire for Elena!)
  for (const inv of combat.investigations) {
    const ld = inv.leads[inv.stageIdx];
    if (!ld) continue;
    const mesh = GLB_CACHE[ld.model];
    if (mesh) glbQueue.push({ mesh, mat: mat4Character(ld.wx, ld.wy, ld.wz, Math.atan2(player.x - ld.wx, player.z - ld.wz), 1, 1, 1, 0) });
    else dyn.addBox(ld.wx, ld.wy + 1.3, ld.wz, 0.9, 2.5, 0.9, [0.28, 0.72, 0.92], 0.2);
    if (ld.isFinal) {
      dyn.addPyramid(ld.wx + 2.0, ld.wy + 0.3, ld.wz + 1.4, 0.55, 1.3 + Math.sin(nowSec * 9) * 0.28, 5, [1.0, 0.58, 0.14], 1.45);
    }
    dyn.addPyramid(ld.wx, ld.wy + 3.5 + Math.sin(nowSec * 3.5) * 0.28, ld.wz, 0.46, 1.0, 4, [0.38, 0.95, 1.0], 1.65);
  }

  // Patient Sniper Ambush Overlook Ring & Tactical Marker!
  for (const amb of combat.ambushes) {
    if (amb.phase === "done") continue;
    const ringCol = amb.phase === "active" ? [1.0, 0.28, 0.24] : amb.phase === "waiting" ? [1.0, 0.84, 0.26] : [0.35, 0.92, 1.0];
    dyn.addDisc(amb.wx, amb.wy + 0.12, amb.wz, 3.4, 3.4, 16, ringCol, 0.45);
    dyn.addPyramid(amb.wx, amb.wy + 2.8 + Math.sin(nowSec * 3.2) * 0.25, amb.wz, 0.34, 0.78, 4, ringCol, 1.35);
  }

  // Rope-Cut Rescue: Braced Timber Gallows + Open-Barred Hanging Iron Cage + Captive + Glowing Taut Rope!
  for (const rope of combat.ropeRescues) {
    if (rope.cut) continue;
    const gx = rope.wx, gy = rope.groundY, gz = rope.wz;
    const wood = [0.36, 0.22, 0.12], iron = [0.24, 0.25, 0.30];
    dyn.addCylinder(gx - 2.6, gy, gz, 0.26, 0.22, 7.4, 8, wood);
    dyn.addBox(gx - 2.6, gy + 0.22, gz, 1.1, 0.44, 1.1, [0.28, 0.28, 0.32]);
    dyn.addBox(gx - 1.0, gy + 7.2, gz, 3.8, 0.36, 0.36, wood);
    dyn.addBox(gx - 1.85, gy + 6.3, gz, 1.65, 0.22, 0.22, wood, 0, 0.0); // timber brace
    // Glowing Snipable Braided Rope!
    dyn.addCylinder(rope.ropeX, rope.ropeY - 1.1, rope.ropeZ, 0.09, 0.09, 2.2, 6, [1.0, 0.90, 0.28], 1.85);
    dyn.addOctahedron(rope.ropeX, rope.ropeY, rope.ropeZ, 0.34, 0.34, 0.34, [1.0, 0.48, 0.18], 1.85, nowSec * 2.0);
    // Open-Barred Iron Hanging Cage + Visible Captive inside!
    dyn.addCylinder(gx, gy + 2.0, gz, 1.05, 1.05, 0.16, 10, iron, 0.15);
    dyn.addCylinder(gx, gy + 4.1, gz, 1.05, 1.05, 0.16, 10, iron, 0.15);
    for (let b = 0; b < 8; b++) {
      const ba = (b / 8) * Math.PI * 2;
      dyn.addCylinder(gx + Math.cos(ba) * 0.96, gy + 2.1, gz + Math.sin(ba) * 0.96, 0.05, 0.05, 2.05, 5, iron, 0.15);
    }
    dyn.addCylinder(gx, gy + 2.2, gz, 0.34, 0.28, 1.25, 8, [0.30, 0.84, 0.56], 0.30); // Captive torso
    dyn.addSphere(gx, gy + 3.68, gz, 0.28, 0.28, 0.28, [0.82, 0.64, 0.48], 0.25);     // Captive head
  }

  // Night-Signal Smugglers: Ornate Wrought-Iron Crook Lamp-Posts with Octagonal Electric-Blue Lanterns!
  for (const ns of combat.nightSignals) {
    for (const lt of ns.lanterns) {
      const blink = player.isNight ? (0.45 + 0.55 * Math.max(0, Math.sin(nowSec * 4.5 + lt.phase))) : 0.08;
      const iron = [0.22, 0.20, 0.24];
      dyn.addCylinder(lt.wx, lt.wy - 3.4, lt.wz, 0.22, 0.11, 3.2, 6, iron);
      dyn.addBox(lt.wx + 0.28, lt.wy + 0.25, lt.wz, 0.72, 0.12, 0.12, iron);
      dyn.addPyramid(lt.wx + 0.42, lt.wy + 0.05, lt.wz, 0.42, 0.34, 6, iron);
      dyn.addOctahedron(lt.wx + 0.42, lt.wy - 0.25, lt.wz, 0.36, 0.48, 0.36, player.isNight ? [0.22, 0.84, 1.0] : [0.24, 0.32, 0.38], blink * 2.0, nowSec);
    }
  }

  // Silent Sabotage: Detailed Covered Supply Wagon (4 Spoked Wheels, Plank Bed, Curved Canvas Hoops, Driver Seat & Oil Lantern!)
  for (const sab of combat.sabotages) {
    const gx = sab.wx, gy = sab.groundY, gz = sab.wz;
    const wood = [0.46, 0.28, 0.15], darkWood = [0.30, 0.19, 0.11], canvasCol = [0.84, 0.78, 0.64];
    // Plank wagon bed + wooden side rails + driver bench + hitch shafts
    dyn.addBox(gx, gy + 1.25, gz, 4.6, 0.36, 2.4, darkWood);
    dyn.addBox(gx, gy + 1.75, gz - 1.15, 4.6, 0.72, 0.14, wood);
    dyn.addBox(gx, gy + 1.75, gz + 1.15, 4.6, 0.72, 0.14, wood);
    dyn.addBox(gx - 2.25, gy + 1.75, gz, 0.14, 0.72, 2.3, wood);
    dyn.addBox(gx + 2.45, gy + 1.55, gz, 0.75, 0.32, 2.0, darkWood); // driver seat
    dyn.addBox(gx + 3.45, gy + 1.15, gz - 0.65, 1.8, 0.14, 0.14, darkWood);
    dyn.addBox(gx + 3.45, gy + 1.15, gz + 0.65, 1.8, 0.14, 0.14, darkWood);
    // Curved ribbed canvas canopy!
    for (let h = -1.6; h <= 1.65; h += 0.8) {
      dyn.addCylinder(gx + h, gy + 2.05, gz, 1.22, 1.18, 0.72, 8, canvasCol, 0.05);
    }
    // 4 Round Wheels with hubs & axles!
    for (const wxOff of [-1.45, 1.45]) {
      dyn.addBox(gx + wxOff, gy + 0.78, gz, 0.22, 0.22, 2.85, darkWood);
      for (const wzOff of [-1.36, 1.36]) {
        dyn.addSphere(gx + wxOff, gy + 0.78, gz + wzOff, 0.78, 0.78, 0.16, darkWood);
        dyn.addSphere(gx + wxOff, gy + 0.78, gz + wzOff, 0.24, 0.24, 0.24, [0.58, 0.44, 0.24]);
      }
    }
    for (const st of sab.targets) {
      if (st.hit) continue;
      dyn.addOctahedron(st.wx, st.wy, st.wz, 0.56, 0.56, 0.56, [1.0, 0.80, 0.22], 1.9, nowSec * 2.2);
    }
  }

  // Moving Golden Message-Hawk (Flapping Golden Wings + Crimson Scroll!)
  for (const bc of combat.birdCouriers) {
    if (bc.dead) continue;
    const flap = Math.sin(bc.wingPhase) * 0.95;
    const cosH = Math.cos(bc.yaw), sinH = Math.sin(bc.yaw);
    dyn.addBox(bc.wx, bc.wy, bc.wz, 0.65, 0.45, 1.65, [1.0, 0.82, 0.22], 1.65, -bc.yaw);
    dyn.addBox(bc.wx - cosH * 1.55, bc.wy + flap, bc.wz + sinH * 1.55, 2.35, 0.16, 0.95, [1.0, 0.90, 0.38], 1.75, -bc.yaw);
    dyn.addBox(bc.wx + cosH * 1.55, bc.wy + flap, bc.wz - sinH * 1.55, 2.35, 0.16, 0.95, [1.0, 0.90, 0.38], 1.75, -bc.yaw);
    dyn.addBox(bc.wx, bc.wy - 0.45, bc.wz, 0.35, 0.35, 0.95, [1.0, 0.22, 0.28], 1.85, -bc.yaw); // Crimson scroll!
  }

  // Outer-Map Lost Children (Child-Scale 0.64 + Campfire / Waiting Parent!)
  if (!isIntroIsolated()) {
    for (const ch of LOST_CHILDREN) {
      if ((state.rescuedChildren || []).includes(ch.id)) continue;
      const isFollowing = state.activeLostChild === ch.id;
      if (Math.hypot(camX - ch.wx, camZ - ch.wz) < 160) {
        const mesh = pickCharacterFrame(GLB_CACHE[ch.model] || GLB_CACHE.adventurer, ch, nowSec, {
          isMoving: isFollowing && Boolean(ch.isMoving),
          isRunning: isFollowing && Boolean(ch.isRunning),
        });
        const hop = !isFollowing ? Math.abs(Math.sin(nowSec * 3.5)) * 0.14 : 0;
        if (mesh) glbQueue.push({ mesh, mat: mat4Character(ch.wx, ch.wy + hop, ch.wz, ch.yaw, 0.64, 0.64, 0.64, 0) });
        else dyn.addBox(ch.wx, ch.wy + 0.9 + hop, ch.wz, 0.6, 1.6, 0.6, [0.42, 0.86, 1.0], 0.3);
        if (!isFollowing) {
          dyn.addPyramid(ch.wx + 1.5, ch.wy + 0.25, ch.wz + 1.2, 0.42, 1.0 + Math.sin(nowSec * 9) * 0.22, 5, [1.0, 0.56, 0.14], 1.45);
          dyn.addPyramid(ch.wx, ch.wy + 2.5 + Math.sin(nowSec * 4) * 0.22, ch.wz, 0.32, 0.72, 4, [1.0, 0.86, 0.32], 1.55);
        }
      }
      if (isFollowing && Math.hypot(camX - ch.parentWx, camZ - ch.parentWz) < 170) {
        const pmesh = GLB_CACHE[ch.parentModel];
        if (pmesh) glbQueue.push({ mesh: pmesh, mat: mat4Character(ch.parentWx, ch.parentWy, ch.parentWz, Math.atan2(player.x - ch.parentWx, player.z - ch.parentWz), 1, 1, 1, 0) });
        dyn.addPyramid(ch.parentWx, ch.parentWy + 3.6 + Math.sin(nowSec * 4) * 0.3, ch.parentWz, 0.52, 1.05, 4, [1.0, 0.86, 0.22], 1.85);
      }
    }

    // Desolate-Area Wild Gold Nuggets (Gleaming Rotating Gold Crystals!)
    for (const nug of GOLD_NUGGETS) {
      if ((state.collectedNuggets || []).includes(nug.id)) continue;
      if (Math.hypot(camX - nug.wx, camZ - nug.wz) > 130) continue;
      const bob = Math.sin(nowSec * 2.6 + nug.phase) * 0.14;
      const rot = nowSec * 1.4 + nug.phase;
      dyn.addBox(nug.wx, nug.wy + 0.45 + bob, nug.wz, 0.62, 0.52, 0.56, [1.0, 0.84, 0.18], 1.45, rot);
      dyn.addPyramid(nug.wx, nug.wy + 0.78 + bob, nug.wz, 0.38, 0.65, 5, [1.0, 0.94, 0.48], 1.85);
      dyn.addPyramid(nug.wx + Math.cos(rot * 2) * 0.55, nug.wy + 1.15 + bob, nug.wz + Math.sin(rot * 2) * 0.55, 0.12, 0.24, 4, [1.0, 0.98, 0.72], 2.0);
    }
  }

  // Protected Allies (for 'protect' missions — green shield beacon & 3D character!)
  for (const prot of combat.protectees) {
    const mesh = pickCharacterFrame(GLB_CACHE[prot.model], prot, nowSec, { isMoving: false });
    if (mesh) glbQueue.push({ mesh, mat: mat4Character(prot.wx, prot.wy, prot.wz, Math.atan2(player.x - prot.wx, player.z - prot.wz), 1, 1, 1, 0) });
    else dyn.addBox(prot.wx, prot.wy + 1.3, prot.wz, 0.9, 2.5, 0.9, [0.28, 0.86, 0.52], prot.hitFlash > 0 ? 0.9 : 0.25);
    dyn.addPyramid(prot.wx, prot.wy + 3.4 + Math.sin(nowSec * 4) * 0.2, prot.wz, 0.38, 0.85, 4, [0.30, 0.96, 0.56], 1.35);
  }

  // Escort Allies (+ Destination Cyan Pillars), PI Suspects, Raider Scout Camps, Delivery Crates & Missing Persons
  for (const esc of combat.escorts) {
    const mesh = pickCharacterFrame(GLB_CACHE[esc.model], esc, nowSec, { isMoving: Boolean(esc.isMoving) });
    if (mesh) glbQueue.push({ mesh, mat: mat4Character(esc.wx, esc.wy, esc.wz, esc.yaw, 1, 1, 1, 0) });
    else dyn.addBox(esc.wx, esc.wy + 1.3, esc.wz, 0.9, 2.5, 0.9, [0.25, 0.72, 0.88], 0.2);
    dyn.addPyramid(esc.wx, esc.wy + 3.4 + Math.sin(nowSec * 3.5) * 0.2, esc.wz, 0.36, 0.8, 4, [0.35, 0.95, 1.0], 1.3);
    // Visible Destination Pillar so player always sees where to escort them!
    const dy = getHeight(esc.destX, esc.destZ);
    dyn.addDisc(esc.destX, dy + 0.12, esc.destZ, 2.6, 2.6, 16, [0.30, 0.92, 1.0], 0.7);
    dyn.addBox(esc.destX, dy + 5.0, esc.destZ, 0.35, 10.0, 0.35, [0.35, 0.95, 1.0], 1.2);
  }
  for (const pi of combat.piTails) {
    const mesh = pickCharacterFrame(GLB_CACHE[pi.model], pi, nowSec, { isMoving: Boolean(pi.isMoving) });
    if (mesh) glbQueue.push({ mesh, mat: mat4Character(pi.wx, pi.wy, pi.wz, pi.yaw, 1, 1, 1, 0) });
    else dyn.addBox(pi.wx, pi.wy + 1.3, pi.wz, 0.9, 2.5, 0.9, [0.32, 0.24, 0.44], 0.2);
    dyn.addPyramid(pi.wx, pi.wy + 3.5 + Math.sin(nowSec * 3.5) * 0.2, pi.wz, 0.36, 0.8, 4, [1.0, 0.84, 0.24], 1.35);
  }
  for (const sp of combat.scoutPoints) {
    const col = sp.scanned ? [0.35, 0.95, 0.52] : [1.0, 0.32, 0.20];
    const gy = sp.groundY !== undefined ? sp.groundY : (sp.wy - 4.8);
    // Detailed 3D Raider Camp: Peaked War Tent + Palisade Stakes + Stone-Ringed Campfire + Heraldic War Banner!
    dyn.addPyramid(sp.wx - 2.4, gy, sp.wz + 1.2, 2.8, 3.4, 6, [0.58, 0.20, 0.16], 0.15);
    dyn.addCylinder(sp.wx - 2.4, gy, sp.wz + 1.2, 0.14, 0.10, 3.9, 6, [0.34, 0.22, 0.13]);
    for (let st = 0; st < 5; st++) {
      dyn.addCylinder(sp.wx - 3.6 + st * 0.72, gy, sp.wz - 1.6, 0.16, 0.05, 1.9, 5, [0.36, 0.24, 0.14]);
    }
    dyn.addDisc(sp.wx + 1.8, gy + 0.08, sp.wz + 1.5, 1.1, 1.1, 10, [0.22, 0.20, 0.22]);
    dyn.addPyramid(sp.wx + 1.8, gy + 0.2, sp.wz + 1.5, 0.55, 1.4 + Math.sin(nowSec * 10 + sp.wx) * 0.3, 6, [1.0, 0.54, 0.12], 1.4);
    dyn.addCylinder(sp.wx, gy, sp.wz, 0.16, 0.12, 6.6, 6, [0.38, 0.24, 0.14]);
    dyn.addBox(sp.wx + 1.4, gy + 6.25, sp.wz, 3.0, 0.18, 0.20, [0.82, 0.68, 0.30], 0.35);
    dyn.addBox(sp.wx + 1.4, gy + 5.2, sp.wz, 2.8, 1.9, 0.16, col, 1.3);
  }
  for (const dp of combat.deliverPoints) {
    if (dp.kind === "find") {
      if (dp.model && GLB_CACHE[dp.model]) glbQueue.push({ mesh: GLB_CACHE[dp.model], mat: mat4Character(dp.wx, dp.wy, dp.wz, Math.atan2(player.x - dp.wx, player.z - dp.wz), 1, 1, 1, 0) });
      else dyn.addBox(dp.wx, dp.wy + 1.3, dp.wz, 0.9, 2.5, 0.9, [0.24, 0.62, 0.86], 0.25);
      dyn.addPyramid(dp.wx + 1.8, dp.wy + 0.3, dp.wz + 1.2, 0.45, 1.1 + Math.sin(nowSec * 9) * 0.25, 6, [1.0, 0.58, 0.14], 1.3);
    } else {
      // Detailed Banded Cargo Pallet + Iron-Strapped Crates + Glowing Delivery Beacon!
      dyn.addDisc(dp.wx, dp.wy + 0.10, dp.wz, 2.0, 2.0, 18, [0.32, 0.92, 1.0], 0.55);
      dyn.addBox(dp.wx, dp.wy + 0.14, dp.wz, 2.1, 0.20, 1.9, [0.38, 0.25, 0.14]);
      dyn.addBox(dp.wx - 0.18, dp.wy + 0.78, dp.wz, 1.35, 1.15, 1.35, [0.60, 0.40, 0.20], 0.15, 0.25);
      dyn.addBox(dp.wx - 0.18, dp.wy + 0.78, dp.wz, 1.42, 0.14, 1.42, [0.28, 0.30, 0.34], 0.1, 0.25);
      dyn.addCylinder(dp.wx + 0.62, dp.wy + 0.22, dp.wz + 0.35, 0.36, 0.38, 0.88, 8, [0.46, 0.29, 0.16]);
      dyn.addBox(dp.wx - 0.18, dp.wy + 1.56, dp.wz, 0.92, 0.52, 0.92, [0.76, 0.60, 0.34], 0.2, 0.55);
    }
    dyn.addOctahedron(dp.wx, dp.wy + 3.4 + Math.sin(nowSec * 3.2) * 0.3, dp.wz, 0.48, 0.95, 0.48, [0.42, 0.96, 1.0], 1.55, nowSec);
  }

  // Arrows (Player, Enemy & Stuck)
  for (const a of combat.arrows) addArrowMesh(dyn, a, false);
  for (const ea of combat.enemyArrows) addArrowMesh(dyn, ea, true);
  for (const sa of combat.stuckArrows) addArrowMesh(dyn, sa, false);

  // Fiery 3D Explosive Arrow Detonations!
  for (const ex of combat.explosions) {
    const p = 1 - Math.max(0, ex.life / ex.maxLife); // 0 -> 1
    const fade = Math.max(0, 1 - p);
    const coreR = ex.maxRadius * (0.28 + Math.sin(Math.min(1, p * 1.35) * Math.PI * 0.5) * 0.72) * (1 - p * 0.28);
    // Blazing white-yellow inner blast flash + roaring orange fireball
    if (p < 0.45) {
      const flashR = coreR * 0.65 * (1 - p / 0.45);
      dyn.addSphere(ex.x, ex.y, ex.z, flashR, flashR, flashR, [1.0, 0.96, 0.68], 2.2 * fade);
    }
    dyn.addSphere(ex.x, ex.y, ex.z, coreR, coreR * 0.92, coreR, [1.0, 0.44 - p * 0.24, 0.08], 1.9 * fade);
    // 12 flying fiery ember shards bursting outward
    for (let k = 0; k < 12; k++) {
      const ang = ex.seed + (k / 12) * Math.PI * 2;
      const elev = 0.25 + (k % 3) * 0.45;
      const dist = p * ex.maxRadius * 1.65;
      const sx = ex.x + Math.cos(ang) * dist;
      const sy = ex.y + elev * dist - p * p * 2.6;
      const sz = ex.z + Math.sin(ang) * dist;
      const szShard = (0.48 - p * 0.34);
      if (szShard > 0.05) {
        dyn.addOctahedron(sx, sy, sz, szShard, szShard * 1.4, szShard, k % 2 ? [1.0, 0.78, 0.20] : [1.0, 0.30, 0.08], 2.0 * fade, nowSec * 6 + k);
      }
    }
  }

  // Glowing 360° Power Surge [F] Knockback Shockwave Rings!
  for (const sr of combat.surgeRings) {
    const fade = Math.max(0, sr.life / sr.maxLife);
    const segs = 24;
    const thick = 0.55 + fade * 0.45;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2 + (1 - fade) * 0.8;
      const rx = sr.x + Math.cos(a) * sr.radius;
      const rz = sr.z + Math.sin(a) * sr.radius;
      const ry = Math.max(sr.y, getSurfaceHeight(rx, rz) + 0.85);
      dyn.addOctahedron(rx, ry, rz, thick, thick * 1.5, thick, s % 2 ? [0.32, 0.96, 1.0] : [1.0, 0.92, 0.42], 2.0 * fade, a);
      // Inner secondary ripple ring
      if (s % 2 === 0 && sr.radius > 4.0) {
        const ir = sr.radius * 0.65;
        const ix = sr.x + Math.cos(a) * ir;
        const iz = sr.z + Math.sin(a) * ir;
        dyn.addBox(ix, Math.max(sr.y, getSurfaceHeight(ix, iz) + 0.55), iz, thick * 0.7, thick * 0.4, thick * 1.8, [0.48, 0.92, 1.0], 1.6 * fade, -a);
      }
    }
  }

  // Ambient Butterflies, Fireflies, Dawn Pollen Motes & Soaring Woodland Sparrows!
  for (const c of AMBIENT_CRITTERS) {
    if (c.type === "bird") {
      const a = c.ang0 + nowSec * c.speed;
      const bx = c.cx + Math.cos(a) * c.r;
      const bz = c.cz + Math.sin(a) * c.r;
      const by = c.baseY + Math.sin(nowSec * 1.4 + c.phase) * 2.2;
      if (Math.hypot(camX - bx, camZ - bz) > 420) continue;
      const flap = Math.sin(nowSec * 9.5 + c.phase) * 0.28;
      const yawB = a + Math.PI * 0.5;
      const cosB = Math.cos(yawB), sinB = Math.sin(yawB);
      dyn.addBox(bx, by, bz, 0.24, 0.18, 0.65, [0.46, 0.30, 0.18], 0.12, -yawB);
      dyn.addBox(bx - cosB * 0.52, by + flap, bz + sinB * 0.52, 0.85, 0.06, 0.34, [0.68, 0.48, 0.26], 0.15, -yawB);
      dyn.addBox(bx + cosB * 0.52, by + flap, bz - sinB * 0.52, 0.85, 0.06, 0.34, [0.68, 0.48, 0.26], 0.15, -yawB);
      continue;
    }
    if (c.type === "mote") {
      const mx = c.wx + Math.sin(nowSec * 0.55 + c.phase) * 1.6;
      const mz = c.wz + Math.cos(nowSec * 0.45 + c.phase) * 1.6;
      if (Math.hypot(camX - mx, camZ - mz) > 65) continue;
      const my = c.wy + Math.sin(nowSec * 0.9 + c.phase) * 0.7;
      dyn.addPyramid(mx, my, mz, 0.08, 0.14, 4, c.col, 1.5);
      continue;
    }
    if (c.type === "firefly" && !useNight) continue;
    if (c.type === "butterfly" && useNight) continue;
    const cx = c.wx + Math.sin(nowSec * 1.1 + c.phase) * 2.4;
    const cz = c.wz + Math.cos(nowSec * 0.9 + c.phase) * 2.4;
    if (Math.hypot(camX - cx, camZ - cz) > 80) continue;
    const cy = c.wy + 1.4 + Math.sin(nowSec * 2.0 + c.phase) * 0.45;
    dyn.addPyramid(cx, cy, cz, 0.14, 0.24, 4, c.col, c.type === "firefly" ? 1.6 : 0.2);
  }

  for (const [key, arr] of [["pos", dyn.pos], ["norm", dyn.norm], ["col", dyn.col], ["em", dyn.em]]) {
    gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf[key]);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
  }
  dynBuf.count = dyn.pos.length / 3;
  drawBuffers(dynBuf);

  // World Structures
  for (const s of WORLD_STRUCTURES) {
    const smesh = STRUCT_CACHE[s.key];
    if (!smesh || Math.hypot(camX - s.wx, camZ - s.wz) > 250) continue;
    glbQueue.push({ mesh: smesh, mat: mat4Character(s.wx, s.wy - 0.15, s.wz, s.yaw, s.scale, s.scale, s.scale, 0) });
  }
  if (glbQueue.length) {
    gl.disable(gl.CULL_FACE);
    for (const item of glbQueue) {
      gl.uniformMatrix4fv(loc.uModel, false, item.mat);
      drawBuffers(item.mesh);
    }
    gl.uniformMatrix4fv(loc.uModel, false, MAT4_ID);
    gl.enable(gl.CULL_FACE);
  }

  // Water Pass (polygon offset prevents any shoreline/swamp Z-fighting at all camera distances!)
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.POLYGON_OFFSET_FILL);
  gl.polygonOffset(-1.5, -2.0);
  gl.uniform1f(loc.uAlpha, 0.76);
  drawBuffers(waterMesh);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.disable(gl.BLEND);

  // -------------------------------------------------------------------------
  // First-Person 3D Bow & Arrow Viewmodel Pass (depth-cleared, camera-space)
  // -------------------------------------------------------------------------
  if (!onTitle && !zoomScope && !cutsceneCam) {
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    const vmProj = mat4Perspective((56 * Math.PI) / 180, canvas.width / canvas.height, 0.05, 10);
    gl.uniformMatrix4fv(loc.uProj, false, vmProj);
    gl.uniformMatrix4fv(loc.uView, false, MAT4_ID);
    gl.uniformMatrix4fv(loc.uModel, false, MAT4_ID);
    gl.uniform3f(loc.uCamPos, 0, 0, 0);
    gl.uniform1f(loc.uFogDensity, 0.0);
    gl.uniform3f(loc.uSunDir, 0.4, 0.8, 0.5);
    gl.uniform3f(loc.uSunColor, 0.95, 0.92, 0.85);
    gl.uniform3f(loc.uAmbientSky, 0.48, 0.52, 0.60);
    gl.uniform3f(loc.uAmbientGround, 0.25, 0.22, 0.20);
    gl.uniform1f(loc.uLanternStrength, 0.0);
    gl.uniform1f(loc.uFireStrength, 0.0);
    gl.uniform1f(loc.uConduitStrength, 0.0);
    gl.uniform1f(loc.uAlpha, combat.cloak.activeTimer > 0 ? 0.45 : 1.0);
    if (combat.cloak.activeTimer > 0) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }

    const bmb = new MeshBuilder();
    buildBowViewmodel(bmb, combat.bow, bowStats, nowSec);
    for (const [key, arr] of [["pos", bmb.pos], ["norm", bmb.norm], ["col", bmb.col], ["em", bmb.em]]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, bowBuf[key]);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
    }
    bowBuf.count = bmb.pos.length / 3;
    drawBuffers(bowBuf);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
  }

  // -------------------------------------------------------------------------
  // Floating Screen-Space Tags for NPCs, Enemies & Damage Popups
  // -------------------------------------------------------------------------
  const w = window.innerWidth, h = window.innerHeight;
  const hideTags = isUiBlocking();

  for (const { npc, el } of npcTagPool) {
    const dist = Math.hypot(player.x - npc.wx, player.z - npc.wz);
    if (hideTags || dist > 55 || state.deadNpcs.includes(npc.id) || npc.knockedOutTimer > 0 || (isIntroIsolated() && npc.id !== "hal") || (npc.id === "hal" && state.tutorialStep < 4) || combat.covenChoices.some((c) => c.stage === "kill_gideon" && c.giverId === npc.id)) { el.style.display = "none"; continue; }
    const vClip = mulMat4Vec4(proj, mulMat4Vec4(view, [npc.wx, npc.wy + 3.2, npc.wz, 1]));
    if (vClip[3] <= 0.2) { el.style.display = "none"; continue; }
    const nx = vClip[0] / vClip[3], ny = vClip[1] / vClip[3];
    if (nx < -1 || nx > 1 || ny < -1 || ny > 1) { el.style.display = "none"; continue; }
    const isFighting = npc.provoked || (!npc.isShop && npc.alignment !== "evil" && (isTownsHostile(state) || hostileVillages.has(npc.villageKey) || isVillageHot(state, npc.villageKey)));
    if (isFighting) {
      const pct = Math.max(0, Math.min(100, (npc.hp / npc.maxHp) * 100));
      el.className = "npc-tag enemy-tag hostile";
      el.innerHTML = `${WEAPON_ICON[npc.weapon] || "⚔"} ${npc.name}<div class="enemy-hp-bar"><div class="enemy-hp-fill" style="width:${pct.toFixed(0)}%"></div></div>`;
    } else if (npc.defendingAnimal) {
      el.className = "npc-tag enemy-tag protectee";
      el.textContent = `🛡 DEFENDING: ${npc.name}`;
    } else {
      el.className = "npc-tag" + (npc.isShop ? " enemy-tag shop" : npc.alignment === "evil" ? " enemy-tag evil-npc" : "");
      const av = getAvailableMissionsForNpc(npc);
      const hasReady = av.some((m) => state.readyMissions.includes(m.id));
      el.textContent = npc.isShop
        ? `🏹 ${npc.name} (SHOP)`
        : `${hasReady ? "★ " : av.length ? "! " : ""}${npc.name}`;
    }
    el.style.display = "block";
    el.style.left = `${(nx * 0.5 + 0.5) * w}px`;
    el.style.top = `${(-ny * 0.5 + 0.5) * h}px`;
  }

  // Enemy HP Tags + Mission Objective World Labels (Tree Targets, Deliveries, Scouts, Escorts, PI!)
  const liveIds = new Set();
  const projectObjectiveTag = (id, wx, wy, wz, htmlText, cls = "enemy-tag shop", maxDist = 110) => {
    const dist = Math.hypot(player.x - wx, player.z - wz);
    if (hideTags || dist > maxDist) return;
    const vClip = mulMat4Vec4(proj, mulMat4Vec4(view, [wx, wy, wz, 1]));
    if (vClip[3] <= 0.2) return;
    const nx = vClip[0] / vClip[3], ny = vClip[1] / vClip[3];
    if (nx < -1 || nx > 1 || ny < -1 || ny > 1) return;
    liveIds.add(id);
    let el = enemyTagEls.get(id);
    if (!el) {
      el = document.createElement("div");
      npcLabelLayer.appendChild(el);
      enemyTagEls.set(id, el);
    }
    if (el.className !== cls) el.className = cls;
    el.innerHTML = htmlText;
    el.style.display = "block";
    el.style.left = `${(nx * 0.5 + 0.5) * w}px`;
    el.style.top = `${(-ny * 0.5 + 0.5) * h}px`;
  };

  if (!isIntroIsolated()) {
    for (const sh of ARCHERY_SHOPS) {
      projectObjectiveTag(sh.id, sh.wx, sh.wy + 5.4, sh.wz, `🏹 ${sh.name} [Click / E]`, "enemy-tag shop", 85);
    }
    for (const sr of VILLAGE_SHRINES) {
      const remCd = Math.ceil(shrineCooldowns.get(sr.id) || 0);
      projectObjectiveTag(
        sr.id, sr.wx, sr.wy + 6.0, sr.wz,
        remCd > 0 ? `⏳ ${sr.name} (Recharging ${remCd}s)` : `✦ ${sr.name} (Heal + Shield)`,
        remCd > 0 ? "enemy-tag" : "enemy-tag protectee", 95
      );
    }
    for (const cov of OUTLAW_COVENS) {
      projectObjectiveTag(cov.id, cov.wx, cov.wy + 6.8, cov.wz, `☠ ${cov.name}`, "enemy-tag hostile", 110);
    }
    for (const gm of ROADSIDE_GAMBLERS) {
      projectObjectiveTag(gm.id, gm.tableX, gm.tableY + 6.5, gm.tableZ, `🃏 ${gm.name} — Blackjack & Dice [Click / E]`, "enemy-tag shop", 95);
    }
    {
      const monDone = isMalvexDefeated();
      const monCd = Math.ceil(shrineCooldowns.get("mire_monolith") || 0);
      projectObjectiveTag(
        "mire_monolith_tag", MIRE_MONOLITH.wx, MIRE_MONOLITH.wy + 9.2, MIRE_MONOLITH.wz,
        monDone
          ? (monCd > 0 ? `⏳ PURIFIED MONOLITH SHRINE (Recharging ${monCd}s)` : "✦ PURIFIED MONOLITH — HEALTH SHRINE [Click / E]")
          : "👹 CURSED MONOLITH — FIGHT DEMON SPIRIT [Click / E]",
        monDone ? (monCd > 0 ? "enemy-tag" : "enemy-tag protectee") : "enemy-tag hostile", 130
      );
    }
  }
  // High-visibility golden nametag above ANY Named NPC or Background Villager you need to turn a mission in to!
  for (const npc of NPC_WORLD) {
    if (isIntroIsolated() && npc.id !== "hal") continue;
    if (state.deadNpcs.includes(npc.id) || npc.knockedOutTimer > 0) continue;
    const readyForNpc = state.readyMissions.some((mid) => getMissionById(mid)?.giver === npc.id);
    if (readyForNpc) {
      projectObjectiveTag(
        `turnin_npc_${npc.id}`, npc.wx, npc.wy + 4.9, npc.wz,
        `<div class="turnin-star-lbl">TURN IN TO ${npc.name.toUpperCase()}</div>`,
        "turnin-beacon-tag", 150
      );
    }
  }
  if (state.dynamicMission) {
    const dmBg = BACKGROUND_NPCS.find((b) => b.id === state.dynamicMission.giverId && !b.dead);
    if (dmBg) {
      const dmLbl = state.dynamicMission.ready ? `TURN IN TO ${dmBg.name.toUpperCase()}` : `CLIENT: ${dmBg.name.toUpperCase()}`;
      projectObjectiveTag(
        `turnin_bg_${dmBg.id}`, dmBg.wx, dmBg.wy + 4.8, dmBg.wz,
        `<div class="turnin-star-lbl">${dmLbl}</div>`,
        "turnin-beacon-tag", 150
      );
    }
  }
  if (!state.activeMissions.some((id) => id === "fin_good_4" || id === "fin_evil_4")) {
    const doneW = state.conduit?.highestWaveCleared || 0;
    projectObjectiveTag("conduit_portal_tag", CONDUIT_PORTAL.wx, CONDUIT_PORTAL.wy + 10.6, CONDUIT_PORTAL.wz, `⚡ CONDUIT PORTAL — ETHEREAL TRIALS (${doneW}/30) [Click / E]`, "enemy-tag boss", 170);
  }

  if (!isIntroIsolated()) {
    for (const bg of BACKGROUND_NPCS) {
      if (bg.dead) continue;
      const isFighting = bg.provoked || isTownsHostile(state) || hostileVillages.has(bg.villageKey) || isVillageHot(state, bg.villageKey);
      if (isFighting) {
        const pct = Math.max(0, Math.min(100, (bg.hp / bg.maxHp) * 100));
        projectObjectiveTag(
          bg.id, bg.wx, bg.wy + 3.1, bg.wz,
          `${WEAPON_ICON[bg.weapon] || "✊"} ${bg.name}<div class="enemy-hp-bar"><div class="enemy-hp-fill" style="width:${pct.toFixed(0)}%"></div></div>`,
          "enemy-tag hostile", 55
        );
      } else if (bg.defendingAnimal) {
        projectObjectiveTag(
          bg.id, bg.wx, bg.wy + 3.1, bg.wz,
          `🛡 ${bg.name} (Defending Town)`,
          "enemy-tag protectee", 65
        );
      }
    }
  }

  for (const e of combat.entities) {
    if (e.state === "dead") continue;
    const pct = Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100));
    const isPackTarget = Boolean(e.missionId && e.isAnimal);
    projectObjectiveTag(
      e.id, e.wx, e.wy + (e.height || 2.4) + 0.7, e.wz,
      `${isPackTarget ? "★ " : ""}${e.name}<div class="enemy-hp-bar"><div class="enemy-hp-fill" style="width:${pct.toFixed(0)}%"></div></div>`,
      "enemy-tag" + (e.isBoss || isPackTarget ? " boss" : ""), 105
    );
  }
  for (const t of combat.treeTargets) {
    if (t.hit) continue;
    const sway = t.swayAmp ? Math.sin(nowSec * t.swayFreq + t.phase) * t.swayAmp : 0;
    projectObjectiveTag(t.id, t.wx + sway, t.wy + 1.1, t.wz, `🎯 ${t.label || "Shoot Target"}`, "enemy-tag boss", 95);
  }
  for (const dp of combat.deliverPoints) {
    const lbl = dp.kind === "find" ? `★ [E] ${dp.label}` : `📦 [E] Deliver: ${dp.label}`;
    projectObjectiveTag(`dp_${dp.missionId}`, dp.wx, dp.wy + 4.4, dp.wz, lbl, "enemy-tag shop", 110);
  }
  for (const prot of combat.protectees) {
    const pct = Math.max(0, Math.min(100, (prot.hp / prot.maxHp) * 100));
    projectObjectiveTag(
      `prot_${prot.missionId}`, prot.wx, prot.wy + 4.3, prot.wz,
      `🛡 PROTECT: ${prot.name}<div class="enemy-hp-bar"><div class="enemy-hp-fill" style="width:${pct.toFixed(0)}%"></div></div>`,
      "enemy-tag protectee", 130
    );
  }
  for (const esc of combat.escorts) {
    const pct = Math.max(0, Math.min(100, (esc.hp / esc.maxHp) * 100));
    projectObjectiveTag(
      `esc_${esc.missionId}`, esc.wx, esc.wy + 4.3, esc.wz,
      `🛡 ESCORT: ${esc.name}<div class="enemy-hp-bar"><div class="enemy-hp-fill" style="width:${pct.toFixed(0)}%"></div></div>`,
      "enemy-tag protectee", 105
    );
    projectObjectiveTag(`escd_${esc.missionId}`, esc.destX, getHeight(esc.destX, esc.destZ) + 6.0, esc.destZ, `★ Escort Destination`, "enemy-tag shop", 160);
  }
  for (const pi of combat.piTails) {
    const lbl = pi.started ? `🕵 ${pi.name} (Stay 12–48m)` : `🕵 ${pi.name} (Approach to Tail)`;
    projectObjectiveTag(`pi_${pi.missionId}`, pi.wx, pi.wy + 4.3, pi.wz, lbl, "enemy-tag boss", 110);
  }
  for (const sp of combat.scoutPoints) {
    if (sp.scanned) continue;
    const pct = Math.round(sp.scanProg * 100);
    projectObjectiveTag(sp.id, sp.wx, sp.wy + 2.2, sp.wz, `🔭 Hold [${formatKey(settings.keys.zoom)}] Scout: ${sp.label}${pct > 0 ? ` (${pct}%)` : ""}`, "enemy-tag boss", 240);
  }
  for (const duel of combat.duels) {
    if (duel.turn === "done") continue;
    const sway = Math.sin(nowSec * duel.swayFreq + duel.phase) * duel.swayAmp;
    projectObjectiveTag(`duel_${duel.missionId}`, duel.targetX, duel.targetY + duel.radius + 1.8, duel.targetZ + sway, `🎯 DUEL TARGET (${Math.round(Math.hypot(duel.targetX - player.x, duel.targetZ - player.z))}m)`, "enemy-tag boss", 160);
  }
  for (const inv of combat.investigations) {
    const ld = inv.leads[inv.stageIdx];
    if (!ld) continue;
    const lbl = ld.isFinal ? `★ [E] ${ld.name} (FOUND!)` : `🔎 [E] Question ${ld.name} (Lead #${inv.stageIdx + 1})`;
    projectObjectiveTag(`inv_${inv.missionId}`, ld.wx, ld.wy + 4.4, ld.wz, lbl, "enemy-tag shop", 130);
  }
  for (const amb of combat.ambushes) {
    if (amb.phase === "done") continue;
    const lbl = amb.phase === "travel" ? "⏳ AMBUSH OVERLOOK (Stand Here)" : amb.phase === "waiting" ? `🎯 HOLDING AMBUSH (${Math.floor(amb.waited)}s)` : "👁 TARGET IN PASS!";
    projectObjectiveTag(`amb_${amb.missionId}`, amb.wx, amb.wy + 3.9, amb.wz, lbl, "enemy-tag boss", 150);
  }
  for (const rope of combat.ropeRescues) {
    if (rope.cut) continue;
    projectObjectiveTag(`rope_${rope.missionId}`, rope.ropeX, rope.ropeY + 1.2, rope.ropeZ, "✂ SNIPE ROPE (FREE CAPTIVE!)", "enemy-tag boss", 130);
  }
  for (const sab of combat.sabotages) {
    for (const st of sab.targets) {
      if (st.hit) continue;
      projectObjectiveTag(st.id, st.wx, st.wy + 1.1, st.wz, `🔧 ${st.label}`, "enemy-tag boss", 110);
    }
  }
  for (const bc of combat.birdCouriers) {
    if (bc.dead) continue;
    projectObjectiveTag(`hawk_${bc.missionId}`, bc.wx, bc.wy + 1.8, bc.wz, "🦅 GOLDEN MESSAGE-HAWK (SHOOT!)", "enemy-tag boss", 220);
  }
  if (!isIntroIsolated()) {
    for (const ch of LOST_CHILDREN) {
      if ((state.rescuedChildren || []).includes(ch.id)) continue;
      const isFollowing = state.activeLostChild === ch.id;
      projectObjectiveTag(
        `child_${ch.id}`, ch.wx, ch.wy + 2.7, ch.wz,
        isFollowing ? `💛 ${ch.name} (Following)` : `😢 Lost Child: ${ch.name} [E]`,
        isFollowing ? "enemy-tag protectee" : "enemy-tag boss", 72
      );
      if (isFollowing) {
        projectObjectiveTag(`parent_${ch.id}`, ch.parentWx, ch.parentWy + 4.7, ch.parentWz, `<div class="turnin-star-lbl">💛 ${ch.parentName.toUpperCase()} (WAITING FOR ${ch.name.toUpperCase()})</div>`, "turnin-beacon-tag", 150);
      }
    }
    for (const nug of GOLD_NUGGETS) {
      if ((state.collectedNuggets || []).includes(nug.id)) continue;
      projectObjectiveTag(`nug_${nug.id}`, nug.wx, nug.wy + 1.8, nug.wz, "✨ Wild Gold Nugget [E]", "enemy-tag boss", 34);
    }
    const gxTag = getGoldExchangeTargetPos();
    if (gxTag) {
      projectObjectiveTag("gold_exchange_tag", gxTag.wx, gxTag.wy + 4.8, gxTag.wz, `<div class="turnin-star-lbl">🪙 EXCHANGE GOLD WITH ${gxTag.name.toUpperCase()} (+${state.player.goldNuggets * GOLD_NUGGET_VALUE} COIN)</div>`, "turnin-beacon-tag", 150);
    }
  }

  for (const [id, el] of enemyTagEls.entries()) {
    if (!liveIds.has(id)) { el.remove(); enemyTagEls.delete(id); }
  }

  // Floating Damage Popups
  for (let i = combat.popups.length - 1; i >= 0; i--) {
    const p = combat.popups[i];
    p.life -= rawDt;
    p.wy += p.vy * rawDt;
    if (p.life <= 0) { p.el.remove(); combat.popups.splice(i, 1); continue; }
    const vClip = mulMat4Vec4(proj, mulMat4Vec4(view, [p.wx, p.wy, p.wz, 1]));
    if (vClip[3] <= 0.2) { p.el.style.display = "none"; continue; }
    const nx = vClip[0] / vClip[3], ny = vClip[1] / vClip[3];
    p.el.style.display = "block";
    p.el.style.opacity = Math.min(1, p.life * 2).toFixed(2);
    p.el.style.left = `${(nx * 0.5 + 0.5) * w}px`;
    p.el.style.top = `${(-ny * 0.5 + 0.5) * h}px`;
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
