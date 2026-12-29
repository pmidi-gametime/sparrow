// SPARROW — 3-Slot Versioned Auto-Save Manager & Unified Bow Stat Calculator
export const SAVE_VERSION = 1;
const SLOT_PREFIX = "sparrow_save_slot_";

export const POINT_OF_NO_RETURN_COUNT = 10; // ~3/4 of the core campaign triggers the Good vs Evil Crossroads
export const VILLAGE_SIDE_JOB_CAP = 2;      // Max background villager side-jobs per village before money dries up
export const VILLAGE_HEAT_HOSTILE = 25;     // Regional heat threshold that turns a village hostile locally

export function createDefaultState(slot = 1) {
  return {
    saveVersion: SAVE_VERSION,
    saveSlot: slot,
    playtimeSeconds: 0,
    player: {
      x: 0,
      z: 0,
      yaw: 0,
      hp: 100,
      maxHp: 100,
      shield: 0,
      maxShield: 50,
      coins: 0,
      meat: 0,
      tonics: 1,
      goldNuggets: 0,
    },
    conduit: {
      highestWaveCleared: 0,
      bestScores: {},
      totalCoinsEarned: 0,
    },
    timeOfDay: { phase: "DAY", cycleSec: 90 },
    hasLantern: true,
    lanternLit: false,
    upgrades: [],           // Purchased upgrade IDs (any order, no locks!)
    alignment: 0,           // -100 (Notorious Villain) to +100 (Folk Hero)
    chosenPath: null,       // null | "good" | "evil" (locked at 3/4 Point of No Return)
    hasSunfeatherBow: false,
    hasCloak: false,
    tutorialStep: 0,        // 0=welcome popup, 1=controls popup, 2=hunt boar, 3=talk to Hal, 4=done
    flags: {},
    metNpcs: [],
    deadNpcs: [],
    activeMissions: [],     // Mission IDs currently accepted
    readyMissions: [],      // Mission IDs with objective done, awaiting turn-in
    completedMissions: [],  // Completed Mission IDs
    failedMissions: [],     // Failed Mission IDs (e.g. protectee died — can be retried)
    trackedMission: null,
    dynamicMission: null,   // Active side-contract offered by any background villager
    dynamicCompleted: 0,
    npcNotes: {},
    discoveredVillages: ["oakhaven"],
    unlockedShrines: [],          // Sanctuary Shrine IDs touched (unlocks Fast Travel to each biome!)
    villageSideJobsDone: {},      // { oakhaven: 2, ... } — capped at VILLAGE_SIDE_JOB_CAP per village
    villageHeat: {},              // { oakhaven: 25, ... } — Evil contracts raise local village heat
    villageOffenses: {},          // { oakhaven: 0=Trusted, 1=Wary/Redeemable, 2=Exiled! }
    villageGoodDone: {},          // { oakhaven: 2, ... } — Good deeds earn Village Letters of Recommendation
    recommendedVillages: [],      // Villages where Sparrow earned a Letter of Recommendation
    rescuedChildren: [],          // Outer-map Lost Children escorted safely home
    activeLostChild: null,        // Currently following Lost Child ID (null | string)
    collectedNuggets: [],         // Desolate-area Wild Gold Nugget IDs collected
    goldExchange: null,           // { npcId, npcName, village, villageKey, isVillager }
    waypoint: null,
    endingReached: null,    // null | "good" | "evil"
    stats: {
      shotsFired: 0,
      shotsHit: 0,
      headshots: 0,
      kills: 0,
      coinsEarned: 0,
      deaths: 0,
    },
  };
}

export function migrateSave(raw, slot = 1) {
  const base = createDefaultState(slot);
  if (!raw || typeof raw !== "object") return base;
  const rawFlags = { ...(raw.flags || {}) };
  const rawCompleted = Array.isArray(raw.completedMissions) ? raw.completedMissions : [];
  if (rawCompleted.includes("mire_demon_monolith")) rawFlags.malvexDefeated = true;
  const cleanActive = (Array.isArray(raw.activeMissions) ? raw.activeMissions : []).filter((id) => id !== "mire_demon_monolith");
  const cleanReady = (Array.isArray(raw.readyMissions) ? raw.readyMissions : []).filter((id) => id !== "mire_demon_monolith");
  const cleanCompleted = rawCompleted.filter((id) => id !== "mire_demon_monolith");
  const cleanTracked = raw.trackedMission === "mire_demon_monolith" ? (cleanActive[0] || null) : (raw.trackedMission || null);
  return {
    ...base,
    ...raw,
    saveVersion: SAVE_VERSION,
    saveSlot: slot,
    player: { ...base.player, ...(raw.player || {}) },
    conduit: {
      ...base.conduit,
      ...(raw.conduit || {}),
      bestScores: { ...((raw.conduit && raw.conduit.bestScores) || {}) },
    },
    timeOfDay: { ...base.timeOfDay, ...(raw.timeOfDay || {}) },
    upgrades: Array.isArray(raw.upgrades) ? raw.upgrades : [],
    flags: rawFlags,
    metNpcs: Array.isArray(raw.metNpcs) ? raw.metNpcs : [],
    deadNpcs: Array.isArray(raw.deadNpcs) ? raw.deadNpcs : [],
    activeMissions: cleanActive,
    readyMissions: cleanReady,
    completedMissions: cleanCompleted,
    failedMissions: Array.isArray(raw.failedMissions) ? raw.failedMissions : [],
    trackedMission: cleanTracked,
    npcNotes: { ...(raw.npcNotes || {}) },
    discoveredVillages: Array.isArray(raw.discoveredVillages) ? raw.discoveredVillages : ["oakhaven"],
    unlockedShrines: Array.isArray(raw.unlockedShrines) ? raw.unlockedShrines : [],
    villageSideJobsDone: { ...(raw.villageSideJobsDone || {}) },
    villageHeat: { ...(raw.villageHeat || {}) },
    villageOffenses: { ...(raw.villageOffenses || {}) },
    villageGoodDone: { ...(raw.villageGoodDone || {}) },
    recommendedVillages: Array.isArray(raw.recommendedVillages) ? raw.recommendedVillages : [],
    rescuedChildren: Array.isArray(raw.rescuedChildren) ? raw.rescuedChildren : [],
    activeLostChild: raw.activeLostChild || null,
    collectedNuggets: Array.isArray(raw.collectedNuggets) ? raw.collectedNuggets : [],
    goldExchange: raw.goldExchange || null,
    stats: { ...base.stats, ...(raw.stats || {}) },
  };
}

export function loadSlot(slot) {
  try {
    const raw = localStorage.getItem(`${SLOT_PREFIX}${slot}`);
    if (!raw) return null;
    return migrateSave(JSON.parse(raw), slot);
  } catch {
    return null;
  }
}

export function saveSlot(state) {
  try {
    localStorage.setItem(`${SLOT_PREFIX}${state.saveSlot}`, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function eraseSlot(slot) {
  localStorage.removeItem(`${SLOT_PREFIX}${slot}`);
}

export function getAlignmentInfo(alignment) {
  if (alignment >= 55) return { label: "Folk Hero", color: "#ffe07d", badge: "☀ HERO" };
  if (alignment >= 20) return { label: "Honest Archer", color: "#7dffb0", badge: "✦ GOOD" };
  if (alignment > -20) return { label: "Freelance Bow", color: "#c8d6e8", badge: "◈ NEUTRAL" };
  if (alignment > -45) return { label: "Shady Mercenary", color: "#ffb26b", badge: "⚠ SHADY" };
  if (alignment > -65) return { label: "Wanted Outlaw", color: "#ff7866", badge: "☠ OUTLAW" };
  return { label: "Notorious Villain", color: "#ff4455", badge: "☠ VILLAIN (VIGILANTES)" };
}

// Villages NEVER mob-attack you just for completing Evil missions or having low alignment!
// Town militias only fight back if you physically attack villagers inside town (villageOffenses / hostileVillages).
export function isTownsHostile(state) {
  void state;
  return false;
}

// True when Sparrow has progressed deep into the Evil path -> roving Good Vigilantes hunt you (NOT whole villages!)
export function isVigilanteHunted(state) {
  return state?.chosenPath === "evil" || (state?.alignment || 0) <= -60;
}

// True when rumors of your Evil contracts upset this nearby village (refuses Good missions & side-jobs, but does NOT attack!)
export function isVillageRumored(state, villageKey) {
  if (!villageKey) return false;
  return (state?.villageHeat?.[villageKey] || 0) >= VILLAGE_HEAT_HOSTILE;
}

// True ONLY when physically exiled from a village (attacked villagers inside town a 2nd time)
export function isVillageHot(state, villageKey) {
  if (!villageKey) return false;
  return (state?.villageOffenses?.[villageKey] || 0) >= 2;
}

export function isVillageWary(state, villageKey) {
  if (!villageKey) return false;
  return (state?.villageOffenses?.[villageKey] || 0) === 1;
}

export function isVillageExiled(state, villageKey) {
  if (!villageKey) return false;
  return (state?.villageOffenses?.[villageKey] || 0) >= 2;
}

export function isVillageFastTravelUnlocked(state, villageKey) {
  if (!villageKey || villageKey === "oakhaven" || villageKey === "conduit") return true;
  const shrineId = `shrine_${villageKey}`;
  return (state?.unlockedShrines || []).includes(shrineId);
}

export function isGoodNpcRefusing(state, npc) {
  if (!npc || npc.alignment !== "good" || npc.isShop) return false;
  if (state.chosenPath === "evil") return true;
  // Local village rumors after completing a nearby Evil contract shut down Good jobs in THAT village!
  if (npc.villageKey && isVillageRumored(state, npc.villageKey)) return true;
  // Progressive global lockouts only when reputation gets deeply Evil
  if (state.alignment <= -50) return true;
  return false;
}

export function isUpgradeLocked(state, upgrade, upgradeCatalog) {
  if (!upgrade || upgrade.tier <= 1) return false;
  const owned = new Set(state.upgrades || []);
  const prev = (upgradeCatalog?.upgrades || []).find(
    (x) => x.category === upgrade.category && x.tier === upgrade.tier - 1
  );
  return prev ? !owned.has(prev.id) : false;
}

export function hasClearedAllConduitWaves(state) {
  return (state?.conduit?.highestWaveCleared || 0) >= 30;
}

export function getMissingWaveUpgrades(state, waveDef) {
  if (!waveDef || !Array.isArray(waveDef.requiredUpgrades) || !waveDef.requiredUpgrades.length) return [];
  const owned = new Set(state?.upgrades || []);
  return waveDef.requiredUpgrades.filter((id) => !owned.has(id));
}

export function applyPlayerDamageWithShield(state, rawDmg) {
  let dmg = Math.max(0, Math.round(rawDmg));
  let shieldAbsorbed = 0;
  let hpLost = 0;
  if ((state.player.shield || 0) > 0 && dmg > 0) {
    shieldAbsorbed = Math.min(state.player.shield, dmg);
    state.player.shield = Math.max(0, state.player.shield - shieldAbsorbed);
    dmg -= shieldAbsorbed;
  }
  if (dmg > 0) {
    hpLost = Math.min(state.player.hp, dmg);
    state.player.hp = Math.max(0, state.player.hp - dmg);
  }
  return { shieldAbsorbed, hpLost };
}

export function computeBowStats(state, upgradeCatalog) {
  // Base stats: Homemade Willow Bow (weak, short range, noticeable drop & sway)
  let bowTier = 0;
  let bowName = "Homemade Willow Bow";
  let damage = 18;
  let meleeDamage = 18;
  let speed = 34;          // m/s
  let gravity = 18.5;      // m/s^2 (steep arc on homemade bow!)
  let drawTime = 0.92;     // seconds for full draw (-20% faster than 1.15s!)
  let spreadDeg = 3.4;     // homemade crooked arrows drift noticeably
  let swayAmp = 1.0;       // visual/aim sway multiplier
  let slowMo = 0.78;       // Base light slow-mo (5s Focus Meter)
  let drawZoom = 1.15;     // Base slight draw zoom
  let focusMax = 5.0;      // Seconds of Focus Meter: Base 5s, T1 8s, T2 12s, T3 16s
  let critMult = 2.0;
  let dropGuide = false;

  const owned = new Set(state.upgrades || []);
  const list = upgradeCatalog?.upgrades || [];

  // Best tier per track (or cumulative where sensible — taking highest tier in each track keeps buying any tier out-of-order clean & fair!)
  let bestBow = null, bestFlight = null, bestAcc = null, bestFocus = null, bestPow = null;
  for (const u of list) {
    if (!owned.has(u.id)) continue;
    if (u.category === "bow" && (!bestBow || u.tier > bestBow.tier)) bestBow = u;
    if (u.category === "flight" && (!bestFlight || u.tier > bestFlight.tier)) bestFlight = u;
    if (u.category === "accuracy" && (!bestAcc || u.tier > bestAcc.tier)) bestAcc = u;
    if (u.category === "focus" && (!bestFocus || u.tier > bestFocus.tier)) bestFocus = u;
    if (u.category === "power" && (!bestPow || u.tier > bestPow.tier)) bestPow = u;
  }

  if (bestBow) {
    bowTier = bestBow.tier;
    bowName = bestBow.name;
    damage += bestBow.effects.damage || 0;
    speed += bestBow.effects.speed || 0;
    drawTime = Math.max(0.30, drawTime * (1 - (bestBow.effects.drawSpeed || 0) * 0.65));
    spreadDeg *= bestBow.effects.spreadMult || 1;
  }
  if (bestFlight) {
    speed += bestFlight.effects.speed || 0;
    gravity *= bestFlight.effects.gravityMult || 1;
  }
  if (bestAcc) {
    spreadDeg *= bestAcc.effects.spreadMult || 1;
    swayAmp *= bestAcc.effects.swayMult || 1;
    critMult += bestAcc.effects.critBonus || 0;
    if (bestAcc.effects.dropGuide) dropGuide = true;
  }
  if (bestFocus) {
    slowMo = bestFocus.effects.slowMo || 0.78;
    drawZoom = bestFocus.effects.drawZoom || 1.15;
    focusMax = bestFocus.effects.focusMax || 5.0;
  }
  if (bestPow) {
    damage += bestPow.effects.damage || 0;
    meleeDamage += bestPow.effects.meleeDamage || 0;
  }

  // Good Path Legendary Unlock: SUNFEATHER GREATBOW (most powerful bow in the game!)
  if (state.hasSunfeatherBow) {
    bowTier = 4;
    bowName = "Sunfeather Greatbow ★";
    damage = Math.max(damage + 48, 128);
    meleeDamage = Math.max(meleeDamage + 18, 52);
    speed = Math.max(speed + 26, 128);
    gravity = Math.min(gravity * 0.45, 3.2);
    drawTime = Math.min(drawTime, 0.29);
    spreadDeg = Math.min(spreadDeg, 0.12);
    swayAmp = Math.min(swayAmp, 0.04);
    critMult = Math.max(critMult + 0.4, 2.6);
    dropGuide = true;
  }

  return {
    bowTier,
    bowName,
    damage: Math.round(damage),
    meleeDamage: Math.round(meleeDamage),
    speed: Math.round(speed),
    gravity,
    drawTime,
    spreadDeg,
    swayAmp,
    slowMo,
    drawZoom,
    focusMax,
    critMult,
    dropGuide,
  };
}
