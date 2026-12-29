// SPARROW — Center Conduit: 30-Wave Ethereal Archery Range & 4 Moving Train Rides
// Self-contained wave definitions, 6 cosmic realms, target/bird/boss simulation & 3D mesh builders.

export const ALL_15_UPGRADES = [
  "bow_ash", "bow_recurve", "bow_warbow",
  "flight_goose", "flight_bodkin", "flight_windpiercer",
  "focus_breath", "focus_hawkeye", "focus_trance",
  "pow_iron", "pow_steel", "pow_tempered",
];

const TIER1_ALL = ["bow_ash", "flight_goose", "focus_breath", "pow_iron"];
const TIER2_ALL = [...TIER1_ALL, "bow_recurve", "flight_bodkin", "focus_hawkeye", "pow_steel"];

export const ETHEREAL_REALMS = {
  1: {
    id: 1, name: "Starlight Dawn Void", badge: "REALM I", accent: "#f6cf7a",
    sky: [0.06, 0.07, 0.17], fog: [0.07, 0.08, 0.19], fogDensity: 0.0022,
    sunColor: [1.0, 0.86, 0.56], ambSky: [0.30, 0.34, 0.55], ambGnd: [0.16, 0.13, 0.22],
    primary: [1.0, 0.82, 0.36], secondary: [0.46, 0.84, 1.0],
    platformCol: [0.16, 0.17, 0.28], trimCol: [0.98, 0.78, 0.32],
  },
  2: {
    id: 2, name: "Emerald Aurora Spire", badge: "REALM II", accent: "#58f2b0",
    sky: [0.03, 0.11, 0.14], fog: [0.04, 0.13, 0.16], fogDensity: 0.0020,
    sunColor: [0.55, 1.0, 0.82], ambSky: [0.22, 0.48, 0.45], ambGnd: [0.09, 0.18, 0.22],
    primary: [0.34, 0.98, 0.70], secondary: [0.68, 0.46, 1.0],
    platformCol: [0.10, 0.20, 0.22], trimCol: [0.34, 0.98, 0.72],
  },
  3: {
    id: 3, name: "Solar Prism Sanctum", badge: "REALM III", accent: "#ffae54",
    sky: [0.15, 0.06, 0.14], fog: [0.19, 0.08, 0.16], fogDensity: 0.0018,
    sunColor: [1.05, 0.72, 0.38], ambSky: [0.46, 0.28, 0.44], ambGnd: [0.24, 0.12, 0.18],
    primary: [1.0, 0.70, 0.24], secondary: [1.0, 0.40, 0.76],
    platformCol: [0.22, 0.14, 0.20], trimCol: [1.0, 0.74, 0.30],
  },
  4: {
    id: 4, name: "Abyssal Glass Observatory", badge: "REALM IV", accent: "#52e4ff",
    sky: [0.02, 0.07, 0.16], fog: [0.03, 0.09, 0.20], fogDensity: 0.0017,
    sunColor: [0.50, 0.90, 1.05], ambSky: [0.18, 0.42, 0.58], ambGnd: [0.06, 0.14, 0.24],
    primary: [0.32, 0.92, 1.0], secondary: [0.66, 0.56, 1.0],
    platformCol: [0.08, 0.15, 0.24], trimCol: [0.38, 0.94, 1.0],
  },
  5: {
    id: 5, name: "Storm-Crown Vortex", badge: "REALM V", accent: "#c584ff",
    sky: [0.09, 0.04, 0.18], fog: [0.11, 0.06, 0.22], fogDensity: 0.0016,
    sunColor: [0.84, 0.66, 1.05], ambSky: [0.36, 0.24, 0.56], ambGnd: [0.15, 0.09, 0.24],
    primary: [0.80, 0.52, 1.0], secondary: [1.0, 0.86, 0.34],
    platformCol: [0.15, 0.11, 0.24], trimCol: [0.96, 0.80, 0.32],
  },
  6: {
    id: 6, name: "The Conduit Singularity", badge: "REALM VI", accent: "#ffe37a",
    sky: [0.05, 0.03, 0.12], fog: [0.08, 0.05, 0.16], fogDensity: 0.0014,
    sunColor: [1.08, 0.92, 0.62], ambSky: [0.42, 0.36, 0.66], ambGnd: [0.18, 0.12, 0.28],
    primary: [1.0, 0.88, 0.42], secondary: [0.36, 0.96, 1.0],
    platformCol: [0.13, 0.11, 0.22], trimCol: [1.0, 0.90, 0.48],
  },
};

export const CONDUIT_WAVES = [
  // REALM I — Starlight Dawn Void (Waves 1–5)
  {
    wave: 1, realm: 1, isMoving: false,
    title: "Awakening of the Bow",
    duration: 38, totalTargets: 10, passQuota: 7, coinReward: 25,
    requiredUpgrades: [],
    twistTag: "✦ POP-UP TARGETS • STARTER BOW",
    desc: "Stand on the floating Starlight Platform as 10 bright golden targets pop up steadily in front of you—simple, clear, and fun with your starting Willow Bow!",
  },
  {
    wave: 2, realm: 1, isTrain: false,
    title: "Stepping Stones of Light",
    duration: 35, totalTargets: 9, passQuota: 7, coinReward: 25,
    requiredUpgrades: [],
    twistTag: "ARC & ELEVATION",
    desc: "Stationary golden discs hover at staggered near, mid, and high elevations (18–38m). Compensate for your willow bow's arrow drop!",
  },
  {
    wave: 3, realm: 1, isTrain: false,
    title: "The Swaying Lanterns",
    duration: 35, totalTargets: 10, passQuota: 7, coinReward: 30,
    requiredUpgrades: [],
    twistTag: "PENDULUM RHYTHM",
    desc: "Glowing amber lanterns swing smoothly along light-tethers while 2 holographic mini-sparrows cross overhead. Time the apex or lead the sweep!",
  },
  {
    wave: 4, realm: 1, isTrain: false,
    title: "First Flock of Dawn",
    duration: 38, totalTargets: 10, passQuota: 8, coinReward: 35,
    requiredUpgrades: ["bow_ash"],
    twistTag: "HOLOGRAPHIC FLOCK",
    desc: "Six large translucent holographic Sparrows bank gracefully across the twilight sky alongside hovering dawn rings.",
  },
  {
    wave: 5, realm: 1, isTrain: false,
    title: "The Two-Tiers Dance",
    duration: 40, totalTargets: 12, passQuota: 9, coinReward: 40,
    requiredUpgrades: ["bow_ash"],
    twistTag: "COUNTER-SCROLL LANES",
    desc: "Low targets drift right while high targets drift left—switch elevations smoothly and pick clean crossing shots.",
  },

  // REALM II — Emerald Aurora Spire (Waves 6–10)
  {
    wave: 6, realm: 2, isTrain: false,
    title: "Crimson Deceit",
    duration: 35, totalTargets: 10, passQuota: 8, coinReward: 45,
    requiredUpgrades: ["flight_goose"],
    twistTag: "⚠ AVOID RED DECOYS",
    desc: "Emerald rings drift past jagged Crimson Decoy Orbs. Hold your fire when red orbs cross your sightline—hitting red deducts 1 point!",
  },
  {
    wave: 7, realm: 2, isTrain: false,
    title: "Distant Spire Marks",
    duration: 38, totalTargets: 10, passQuota: 8, coinReward: 45,
    requiredUpgrades: ["flight_goose"],
    twistTag: "LONG-RANGE OBELISKS",
    desc: "Jade diamonds ignite atop distant floating obelisks (50–72m) while 2 Aurora Owls circle the peaks. Let Goose-Feather Fletching fly flat!",
  },
  {
    wave: 8, realm: 2, isTrain: false,
    title: "Flanking Shadows",
    duration: 40, totalTargets: 12, passQuota: 9, coinReward: 50,
    requiredUpgrades: ["flight_goose", "pow_iron"],
    twistTag: "200° WIDE FLANKING",
    desc: "Emerald rings materialize across wide left and right flanks with crimson decoys weaving in—stay alert and sweep smoothly!",
  },
  {
    wave: 9, realm: 2, isTrain: false,
    title: "Crystal Carapace",
    duration: 40, totalTargets: 9, passQuota: 7, coinReward: 55,
    requiredUpgrades: ["flight_goose", "pow_iron"],
    twistTag: "ARMORED CORES + BULLSEYE CRIT",
    desc: "Faceted 2-HP Crystal Orbs require 2 shots—OR shatter in 1 arrow if you nail their glowing center bullseye! 4 Aurora Falcons swoop between them.",
  },
  {
    wave: 10, realm: 2, isMoving: true, glideSpeed: 28,
    title: "ASTRAL DRIFT I: Aurora Crossing",
    duration: 45, totalTargets: 14, passQuota: 10, coinReward: 75,
    requiredUpgrades: ["bow_ash", "flight_goose", "pow_iron", "focus_breath"],
    twistTag: "✦ MOVING PLATFORM • SLOW-MO I",
    desc: "Your floating platform glides smoothly through emerald aurora monoliths & cosmic arches! Use Slow-Mo I to shatter armored pylons, avoid red orbs, and drop soaring Aurora Falcons.",
  },

  // REALM III — Solar Prism Sanctum (Waves 11–15)
  {
    wave: 11, realm: 3, isTrain: false,
    title: "Sunburst Pop-Ups",
    duration: 35, totalTargets: 12, passQuota: 9, coinReward: 60,
    requiredUpgrades: [...TIER1_ALL, "bow_recurve"],
    twistTag: "3.5–4.2s BLOOM WINDOWS",
    desc: "Golden sun-discs bloom open in overlapping pairs and fold shut quickly. Put your Recurve Bow's snappy draw speed to work!",
  },
  {
    wave: 12, realm: 3, isTrain: false,
    title: "Solar Geysers",
    duration: 38, totalTargets: 12, passQuota: 9, coinReward: 65,
    requiredUpgrades: [...TIER1_ALL, "bow_recurve"],
    twistTag: "VERTICAL SKEET ARCS",
    desc: "Luminous orbs rocket skyward from below and hang briefly at peak apex before plummeting, joined by 2 soaring holographic Sun-Cranes.",
  },
  {
    wave: 13, realm: 3, isTrain: false,
    title: "Twin-Link Seals",
    duration: 42, totalTargets: 12, passQuota: 10, coinReward: 70,
    requiredUpgrades: [...TIER1_ALL, "bow_recurve", "flight_bodkin"],
    twistTag: "🔗 BREAK KEY → SHOOT CORE",
    desc: "Shielded cores at 55–75m are tethered to hovering Key-Rings. Shoot the bright Key-Ring first to snap the beam and expose the core!",
  },
  {
    wave: 14, realm: 3, isTrain: false,
    title: "Astrolabe Owls",
    duration: 40, totalTargets: 10, passQuota: 7, coinReward: 75,
    requiredUpgrades: [...TIER1_ALL, "bow_recurve", "flight_bodkin"],
    twistTag: "FIGURE-8 GIANT OWLS",
    desc: "Ten giant translucent Solar Owls weave along wide figure-8 flights behind rotating astrolabe beams while crimson decoys guard the center.",
  },
  {
    wave: 15, realm: 3, isTrain: false,
    title: "Horizon Totems",
    duration: 42, totalTargets: 11, passQuota: 9, coinReward: 80,
    requiredUpgrades: [...TIER1_ALL, "bow_recurve", "flight_bodkin"],
    twistTag: "🎯 70–95m LONG-ARC SNIPING",
    desc: "Read your Bodkin Shafts' trajectory arc to nail slim distant monolith totems across the astral chasm plus 3 high kestrels.",
  },

  // REALM IV — Abyssal Glass Observatory (Waves 16–20)
  {
    wave: 16, realm: 4, isTrain: false,
    title: "Orbiting Guardians",
    duration: 40, totalTargets: 10, passQuota: 8, coinReward: 80,
    requiredUpgrades: [...TIER1_ALL, "bow_recurve", "flight_bodkin", "pow_steel"],
    twistTag: "THREAD SPINNING BLOCKERS",
    desc: "Glowing cyan cores are guarded by orbiting Crimson Blocker Spheres. Time the rotation and thread your arrow cleanly through the gap!",
  },
  {
    wave: 17, realm: 4, isTrain: false,
    title: "Shatter Prisms",
    duration: 40, totalTargets: 15, passQuota: 11, coinReward: 85,
    requiredUpgrades: [...TIER1_ALL, "bow_recurve", "flight_bodkin", "pow_steel"],
    twistTag: "💎 PRISMS SPLIT INTO 2 SHARDS",
    desc: "Each Mirror Prism shatters into 2 fast glowing cyan shards arcing outward for 4.2s—trigger the burst and snap-shoot both shards!",
  },
  {
    wave: 18, realm: 4, isTrain: false,
    title: "Bullet-Time Crossing",
    duration: 38, totalTargets: 12, passQuota: 9, coinReward: 90,
    requiredUpgrades: TIER2_ALL,
    twistTag: "👁 SLOW-MO II SHOWCASE",
    desc: "Blistering fast holographic Abyssal Swallows streak across the observatory—draw your bow to engage Hawk-Eye Slow-Mo II and freeze their sprint!",
  },
  {
    wave: 19, realm: 4, isTrain: false,
    title: "Armored Leviathan Cranes",
    duration: 42, totalTargets: 8, passQuota: 6, coinReward: 95,
    requiredUpgrades: TIER2_ALL,
    twistTag: "MULTI-HIT GIANT SKY-CRANES",
    desc: "Four colossal 3-HP Holographic Glass Cranes glide across the dome with glowing chest cores (crit = double damage!) plus 4 orbiting orbs.",
  },
  {
    wave: 20, realm: 4, isMoving: true, glideSpeed: 40,
    title: "ASTRAL DRIFT II: The Nebula Passage",
    duration: 45, totalTargets: 16, passQuota: 11, coinReward: 115,
    requiredUpgrades: TIER2_ALL,
    twistTag: "✦ HIGH-SPEED PLATFORM • EAGLES",
    desc: "Glide swiftly on your floating astral platform through luminous nebula arches! Shatter mirror prisms, bypass red blockers, and drop twin giant diving Golden Eagles.",
  },

  // REALM V — Storm-Crown Vortex (Waves 21–25)
  {
    wave: 21, realm: 5, isTrain: false,
    title: "V-Formation Storm Flock",
    duration: 38, totalTargets: 12, passQuota: 9, coinReward: 95,
    requiredUpgrades: [...TIER2_ALL, "bow_warbow"],
    twistTag: "3-BIRD FLOCK SWEEPS",
    desc: "Four tight V-formations of crackling holographic Storm Hawks sweep across the tempest sky—use your Composite Warbow to clear entire flocks!",
  },
  {
    wave: 22, realm: 5, isTrain: false,
    title: "Lightning Rune Chains",
    duration: 40, totalTargets: 12, passQuota: 9, coinReward: 100,
    requiredUpgrades: [...TIER2_ALL, "bow_warbow"],
    twistTag: "⚡ SEQUENTIAL I → II → III",
    desc: "Four glowing 3-step Rune Chains ignite across the void. Shoot Rune I to energize Rune II, then III—read the constellation ahead of time!",
  },
  {
    wave: 23, realm: 5, isTrain: false,
    title: "Mile-High Thunderheads",
    duration: 42, totalTargets: 11, passQuota: 9, coinReward: 105,
    requiredUpgrades: [...TIER2_ALL, "bow_warbow", "flight_windpiercer"],
    twistTag: "85–120m LASER SNIPING",
    desc: "Blazing storm-beacons hover up to 120m out amid distant spires while giant Storm Condors circle in cosmic lightning. Wind-Piercer Quiver shines!",
  },
  {
    wave: 24, realm: 5, isTrain: false,
    title: "Dive-Bomber Gauntlet",
    duration: 40, totalTargets: 12, passQuota: 9, coinReward: 110,
    requiredUpgrades: [...TIER2_ALL, "bow_warbow", "flight_windpiercer"],
    twistTag: "INCOMING DIVE-BOMBERS",
    desc: "Twelve luminous holographic Storm Ravens dive straight down toward your platform alongside crimson lightning decoys—track their closing depth!",
  },
  {
    wave: 25, realm: 5, isTrain: false,
    title: "Deadeye Pinpoints",
    duration: 42, totalTargets: 12, passQuota: 9, coinReward: 115,
    requiredUpgrades: [...TIER2_ALL, "bow_warbow", "flight_windpiercer"],
    twistTag: "PINPOINT PRECISION",
    desc: "Compact golden precision medallions drift at 55–90m with 2 swift humming-sparrows. Put your Warbow and Wind-Piercer Quiver to the ultimate marksmanship test!",
  },

  // REALM VI — The Conduit Singularity (Waves 26–30)
  {
    wave: 26, realm: 6, isTrain: false,
    title: "Armored Constellations",
    duration: 42, totalTargets: 10, passQuota: 8, coinReward: 120,
    requiredUpgrades: [...TIER2_ALL, "bow_warbow", "flight_windpiercer", "pow_tempered"],
    twistTag: "SHIELDS + ORBITERS + ARMOR",
    desc: "Heavy Armored Singularity Cores guarded by orbiting crimson blockers & Twin-Link key-rings. Stay cool under layered mechanics!",
  },
  {
    wave: 27, realm: 6, isTrain: false,
    title: "Twin Phoenix Ascent",
    duration: 42, totalTargets: 12, passQuota: 9, coinReward: 125,
    requiredUpgrades: [...TIER2_ALL, "bow_warbow", "flight_windpiercer", "pow_tempered"],
    twistTag: "🔥 TWIN GIANT PHOENIXES",
    desc: "Two colossal flaming-gold Holographic Phoenixes spiral upward around the Singularity, shedding ten glowing feather-sparks mid-flight!",
  },
  {
    wave: 28, realm: 6, isTrain: false,
    title: "Still-World Lightning",
    duration: 40, totalTargets: 17, passQuota: 10, coinReward: 130,
    requiredUpgrades: ALL_15_UPGRADES,
    twistTag: "⏱ SLOW-MO III • RAPID STARS",
    desc: "Twelve rapid astral stars flash across a wide forward panorama while five streaking comet-birds blaze past—Still-World Trance (0.24× Slow-Mo) turns chaos into calm!",
  },
  {
    wave: 29, realm: 6, isTrain: false,
    title: "The Proving Choir",
    duration: 45, totalTargets: 15, passQuota: 12, coinReward: 140,
    requiredUpgrades: ALL_15_UPGRADES,
    twistTag: "MASTER MEDLEY EXAM",
    desc: "Every mechanic combined in three 15-second movements: Rune Chains, Shatter Prisms, Orbiting Cores, crimson decoys, and Singularity Eagles.",
  },
  {
    wave: 30, realm: 6, isMoving: true, glideSpeed: 52,
    title: "ASTRAL DRIFT III: THE SINGULARITY VOYAGE",
    duration: 45, totalTargets: 20, passQuota: 14, coinReward: 200,
    requiredUpgrades: ALL_15_UPGRADES,
    twistTag: "✦ GRAND FINALE • THUNDERBIRD BOSS",
    desc: "Soar at full speed on a floating cosmic platform through collapsing prism arches! Blast speed-gates & prisms, then fell the Colossal 6-Part Holographic Thunderbird soaring overhead to shatter the Conduit Seal!",
  },
];

export function getWaveDef(waveNum) {
  return CONDUIT_WAVES.find((w) => w.wave === waveNum) || CONDUIT_WAVES[0];
}

// Deterministic pseudo-random helper so each wave feels handcrafted & learnable
function sr(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// ---------------------------------------------------------------------------
// Wave Schedule Builder — Generates rich, fair, ≥3.0s-window target queues
// ---------------------------------------------------------------------------
function buildWaveSchedule(def) {
  const w = def.wave;
  const list = [];
  let uid = 1;
  const push = (obj) => {
    const minLife = Math.max(3.2, obj.life || 5.0);
    list.push({
      id: `ct_${w}_${uid++}`,
      spawnAt: Math.max(0.4, obj.spawnAt ?? 1.0),
      life: minLife,
      age: 0,
      spawned: false,
      dead: false,
      hitFlash: 0,
      kind: obj.kind || "ring",
      birdSpecies: obj.birdSpecies || "sparrow",
      birdScale: obj.birdScale || 1.8,
      radius: obj.radius || 1.8,
      hp: obj.hp || 1,
      maxHp: obj.hp || 1,
      isDecoy: Boolean(obj.isDecoy),
      isBonus: Boolean(obj.isBonus),
      shieldedBy: obj.shieldedBy || null,
      chainGroup: obj.chainGroup || null,
      chainOrder: obj.chainOrder || 0,
      chainActive: obj.chainOrder ? obj.chainOrder === 1 : true,
      orbitCount: obj.orbitCount || 0,
      orbitR: obj.orbitR || 2.6,
      orbitSpeed: obj.orbitSpeed || 2.2,
      shatterCount: obj.shatterCount || 0,
      col: obj.col || null,
      // Trajectory parameters (always relative to player/train frame so Train Rides feel seamless!)
      move: obj.move || "static",
      bx: obj.bx ?? 0,
      by: obj.by ?? 5,
      bz: obj.bz ?? -30,
      vx: obj.vx ?? 0,
      vy: obj.vy ?? 0,
      vz: obj.vz ?? 0,
      ampX: obj.ampX ?? 0,
      ampY: obj.ampY ?? 0,
      ampZ: obj.ampZ ?? 0,
      freq: obj.freq ?? 1.2,
      phase: obj.phase ?? 0,
      x: obj.bx ?? 0,
      y: obj.by ?? 5,
      z: obj.bz ?? -30,
      yaw: 0,
      wingPhase: (uid * 1.1) % 6.28,
      label: obj.label || "",
    });
  };

  if (w === 1) {
    // Wave 1: Awakening of the Bow — Simple, super fun stationary pop-up golden targets!
    const spots = [
      [0, 5.2, -22], [-10, 5.8, -24], [10, 5.5, -24],
      [-6, 7.6, -27], [7, 7.2, -26], [0, 8.8, -29],
      [-13, 6.2, -28], [13, 6.6, -28], [-4, 6.5, -25], [4, 8.4, -30],
    ];
    spots.forEach(([x, y, z], i) => {
      push({
        kind: "ring", move: "bob",
        spawnAt: 0.7 + i * 3.1, life: 6.5,
        bx: x, by: y, bz: z, ampY: 0.35, radius: 2.35, label: "STARLIGHT TARGET",
      });
    });
  } else if (w === 2) {
    // Stepping Stones of Light: 9 stationary staggered distance/height discs
    const spots = [
      [-8, 3.5, -20], [8, 4.5, -22], [0, 6.2, -26],
      [-14, 7.5, -30], [12, 8.2, -32], [-4, 10.5, -35],
      [15, 6.0, -36], [-12, 11.5, -38], [2, 12.5, -40],
    ];
    spots.forEach(([x, y, z], i) => {
      push({ kind: "ring", move: "bob", spawnAt: 0.8 + i * 3.1, life: 6.5, bx: x, by: y, bz: z, ampY: 0.45, radius: 2.0 });
    });
  } else if (w === 3) {
    // Swaying Lanterns: 8 pendulum lanterns + 2 mini-sparrows
    for (let i = 0; i < 8; i++) {
      push({
        kind: "lantern", move: "pendulum",
        spawnAt: 0.8 + i * 3.5, life: 6.2,
        bx: -14 + (i % 4) * 9.5, by: 6.5 + (i % 2) * 3.2, bz: -28 - (i % 3) * 6,
        ampX: 5.5, freq: 1.45, phase: i * 0.9, radius: 1.85,
      });
    }
    for (let b = 0; b < 2; b++) {
      push({
        kind: "bird", birdSpecies: "sparrow", birdScale: 1.9, move: "drift",
        spawnAt: 10 + b * 13, life: 6.8,
        bx: b === 0 ? -24 : 24, by: 12 + b * 2, bz: -34,
        vx: b === 0 ? 7.2 : -7.2, ampY: 1.3, radius: 2.1,
      });
    }
  } else if (w === 4) {
    // First Flock of Dawn: 6 sweeping holographic Sparrows + 4 dawn rings
    for (let i = 0; i < 6; i++) {
      const fromL = i % 2 === 0;
      push({
        kind: "bird", birdSpecies: "sparrow", birdScale: 2.4, move: "arc_bird",
        spawnAt: 1.0 + i * 5.2, life: 6.8,
        bx: fromL ? -28 : 28, by: 9 + (i % 3) * 3, bz: -34 - (i % 2) * 10,
        vx: fromL ? 8.6 : -8.6, ampY: 2.8, freq: 0.9, radius: 2.35,
      });
    }
    for (let j = 0; j < 4; j++) {
      push({
        kind: "ring", move: "bob", spawnAt: 3.5 + j * 7.5, life: 5.8,
        bx: (j % 2 ? 1 : -1) * 13, by: 5 + j * 1.4, bz: -30 - j * 4, ampY: 0.9, radius: 1.85,
      });
    }
  } else if (w === 5) {
    // Two-Tiers Dance: 6 low right-moving + 6 high left-moving
    for (let i = 0; i < 6; i++) {
      push({
        kind: "ring", move: "drift", spawnAt: 0.8 + i * 5.4, life: 6.2,
        bx: -24, by: 4.0 + (i % 2) * 1.4, bz: -28 - (i % 3) * 5, vx: 8.2, radius: 1.85,
      });
      push({
        kind: "ring", move: "drift", spawnAt: 2.8 + i * 5.4, life: 6.2,
        bx: 26, by: 12.0 + (i % 2) * 1.8, bz: -38 - (i % 2) * 6, vx: -8.8, radius: 1.85,
      });
    }
  } else if (w === 6) {
    // Crimson Deceit: 10 valid emerald rings + 5 red decoys weaving nearby
    for (let i = 0; i < 10; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      push({
        kind: "ring", move: "drift", spawnAt: 0.8 + i * 2.8, life: 5.6,
        bx: -dir * 22, by: 5.5 + (i % 3) * 3.0, bz: -36 - (i % 3) * 7, vx: dir * 7.8, radius: 1.85,
      });
    }
    for (let d = 0; d < 5; d++) {
      const dir = d % 2 === 0 ? -1 : 1;
      push({
        kind: "decoy", isDecoy: true, move: "drift", spawnAt: 2.2 + d * 5.6, life: 6.0,
        bx: -dir * 20, by: 6.8 + (d % 3) * 2.4, bz: -35 - (d % 2) * 7, vx: dir * 8.4, ampY: 1.8, radius: 1.7,
        label: "CRIMSON DECOY",
      });
    }
  } else if (w === 7) {
    // Distant Spire Marks: 8 distant obelisk diamonds (50-72m) + 2 circling Aurora Owls
    for (let i = 0; i < 8; i++) {
      const ang = -0.58 + (i / 7) * 1.16;
      const dist = 52 + (i % 3) * 9;
      push({
        kind: "ring", move: "bob", spawnAt: 0.8 + i * 3.8, life: 5.8,
        bx: Math.sin(ang) * dist, by: 8 + (i % 3) * 4.5, bz: -Math.cos(ang) * dist,
        ampY: 0.6, radius: 2.05,
      });
    }
    for (let b = 0; b < 2; b++) {
      push({
        kind: "bird", birdSpecies: "owl", birdScale: 2.8, move: "arc_bird",
        spawnAt: 10 + b * 14, life: 7.5,
        bx: b === 0 ? -36 : 36, by: 16 + b * 3, bz: -56, vx: b === 0 ? 10 : -10, ampY: 2.5, radius: 2.7,
      });
    }
  } else if (w === 8) {
    // Flanking Shadows: 12 targets across wide forward ±67° flanks + 4 crimson decoys
    for (let i = 0; i < 12; i++) {
      const ang = -1.16 + (i % 5) * 0.58 + (sr(i * 19) - 0.5) * 0.16;
      const dist = 34 + (i % 3) * 9;
      push({
        kind: "ring", move: "bob", spawnAt: 0.8 + i * 2.8, life: 5.4,
        bx: Math.sin(ang) * dist, by: 5 + (i % 3) * 3.5, bz: -Math.cos(ang) * dist, ampY: 0.9, radius: 1.85,
      });
    }
    for (let d = 0; d < 4; d++) {
      const ang = -1.2 + d * 0.8;
      push({
        kind: "decoy", isDecoy: true, move: "pendulum", spawnAt: 4 + d * 7.5, life: 5.5,
        bx: Math.sin(ang) * 36, by: 7 + (d % 2) * 3, bz: -Math.cos(ang) * 36, ampX: 4, freq: 1.6, radius: 1.65,
      });
    }
  } else if (w === 9) {
    // Crystal Carapace: 5 armored 2-HP crystals + 4 Aurora Falcons
    for (let i = 0; i < 5; i++) {
      push({
        kind: "armored", hp: 2, move: "bob", spawnAt: 0.8 + i * 6.5, life: 7.0,
        bx: -18 + i * 9, by: 6.5 + (i % 2) * 3.5, bz: -38 - (i % 3) * 6, ampY: 0.8, radius: 2.0,
        label: "ARMORED CORE",
      });
    }
    for (let b = 0; b < 4; b++) {
      const fromL = b % 2 === 0;
      push({
        kind: "bird", birdSpecies: "falcon", birdScale: 2.3, move: "arc_bird",
        spawnAt: 3.5 + b * 8.0, life: 5.5,
        bx: fromL ? -32 : 32, by: 11 + (b % 2) * 4, bz: -42, vx: fromL ? 12.0 : -12.0, ampY: 2.8, radius: 2.25,
      });
    }
  } else if (w === 10) {
    // TRAIN RIDE II: Aurora Canyon Run (6 wall discs + 4 armored pylons + 4 swooping Falcons + 3 red mines)
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      push({
        kind: "ring", move: "train_pass", spawnAt: 0.9 + i * 6.2, life: 5.2,
        bx: side * (13 + (i % 2) * 4), by: 5 + (i % 3) * 2.5, bz: -68, vz: 19.5, radius: 2.1,
      });
    }
    for (let a = 0; a < 4; a++) {
      const side = a % 2 === 0 ? 1 : -1;
      push({
        kind: "armored", hp: 2, move: "train_pass", spawnAt: 4.0 + a * 9.2, life: 5.8,
        bx: side * 14, by: 7 + (a % 2) * 3, bz: -72, vz: 17.5, radius: 2.2,
      });
    }
    for (let f = 0; f < 4; f++) {
      const side = f % 2 === 0 ? -1 : 1;
      push({
        kind: "bird", birdSpecies: "falcon", birdScale: 2.6, move: "train_pace",
        spawnAt: 6.5 + f * 8.8, life: 6.8,
        bx: side * 16, by: 11 + (f % 2) * 3, bz: -36 - (f % 2) * 8, ampX: 4.5, ampY: 3.0, freq: 1.25, radius: 2.5,
        label: "AURORA FALCON",
      });
    }
    for (let m = 0; m < 3; m++) {
      push({
        kind: "decoy", isDecoy: true, move: "train_pass", spawnAt: 8.5 + m * 12, life: 5.0,
        bx: (m % 2 === 0 ? -9 : 9), by: 5.5, bz: -68, vz: 20, radius: 1.75,
      });
    }
  } else if (w === 11) {
    // Sunburst Pop-Ups: 12 blooming golden sun-discs (3.5-4.2s)
    for (let i = 0; i < 12; i++) {
      const ang = -0.85 + ((i * 37) % 100) / 100 * 1.7;
      const dist = 32 + (i % 3) * 11;
      push({
        kind: "ring", move: "bob", spawnAt: 0.7 + i * 2.45, life: 3.9,
        bx: Math.sin(ang) * dist, by: 4.5 + (i % 4) * 3.2, bz: -Math.cos(ang) * dist, ampY: 0.6, radius: 1.75,
      });
    }
  } else if (w === 12) {
    // Solar Geysers: 10 vertically launching orbs + 2 soaring Sun-Cranes
    for (let i = 0; i < 10; i++) {
      push({
        kind: "ring", move: "geyser", spawnAt: 0.8 + i * 3.1, life: 4.6,
        bx: -20 + (i % 5) * 10, by: -2, bz: -34 - (i % 3) * 8,
        vy: 15.5 + (i % 3) * 2.0, radius: 1.85,
      });
    }
    for (let b = 0; b < 2; b++) {
      push({
        kind: "bird", birdSpecies: "crane", birdScale: 2.9, move: "arc_bird",
        spawnAt: 11 + b * 14, life: 6.8,
        bx: b === 0 ? -36 : 36, by: 16, bz: -50, vx: b === 0 ? 11 : -11, ampY: 2.4, radius: 2.7,
      });
    }
  } else if (w === 13) {
    // Twin-Link Seals: 6 Key-Ring + Shielded-Core pairs (12 targets)
    for (let p = 0; p < 6; p++) {
      const t0 = 0.9 + p * 6.0;
      const ang = -0.58 + (p / 5) * 1.16;
      const dist = 54 + (p % 2) * 14;
      const cx = Math.sin(ang) * dist, cz = -Math.cos(ang) * dist, cy = 8 + (p % 3) * 3.2;
      const keyId = `ct_${w}_${uid}`;
      push({
        kind: "twin_key", move: "bob", spawnAt: t0, life: 6.5,
        bx: cx + (p % 2 ? -6.5 : 6.5), by: cy + 3.5, bz: cz + 4, ampY: 0.9, radius: 1.7,
        label: "KEY-RING",
      });
      push({
        kind: "twin_core", shieldedBy: keyId, move: "bob", spawnAt: t0, life: 9.0,
        bx: cx, by: cy, bz: cz, ampY: 0.5, radius: 2.1,
        label: "SEALED CORE",
      });
    }
  } else if (w === 14) {
    // Astrolabe Owls: 10 giant Solar Owls in figure-8 flight + 3 crimson decoys (10 valid targets for goal 7!)
    for (let i = 0; i < 10; i++) {
      push({
        kind: "bird", birdSpecies: "owl", birdScale: 2.8, move: "figure8",
        spawnAt: 0.7 + i * 3.3, life: 6.6,
        bx: (i % 2 ? 1 : -1) * 10, by: 12 + (i % 3) * 3.5, bz: -48 - (i % 3) * 9,
        ampX: 24, ampY: 4.5, freq: 0.72, phase: i * 1.1, radius: 2.6, label: "SOLAR OWL",
      });
    }
    for (let d = 0; d < 3; d++) {
      push({
        kind: "decoy", isDecoy: true, move: "pendulum", spawnAt: 5 + d * 10, life: 6.0,
        bx: 0, by: 12 + d * 2, bz: -44, ampX: 16, freq: 1.1, radius: 1.8,
      });
    }
  } else if (w === 15) {
    // Horizon Totems: 8 distant precision totems (70-95m) + 3 high kestrels
    for (let i = 0; i < 8; i++) {
      const ang = -0.55 + (i / 7) * 1.1;
      const dist = 72 + (i % 3) * 10;
      push({
        kind: "ring", move: "static", spawnAt: 0.8 + i * 4.3, life: 5.8,
        bx: Math.sin(ang) * dist, by: 10 + (i % 3) * 4.5, bz: -Math.cos(ang) * dist, radius: 2.1,
      });
    }
    for (let b = 0; b < 3; b++) {
      const fromL = b % 2 === 0;
      push({
        kind: "bird", birdSpecies: "falcon", birdScale: 2.4, move: "arc_bird",
        spawnAt: 8 + b * 10.5, life: 6.2,
        bx: fromL ? -46 : 46, by: 20 + b * 2, bz: -70, vx: fromL ? 15 : -15, ampY: 3.0, radius: 2.4,
      });
    }
  } else if (w === 16) {
    // Orbiting Guardians: 10 cyan cores orbited by 1-2 spinning crimson blockers
    for (let i = 0; i < 10; i++) {
      const ang = -0.72 + (i % 5) * 0.36;
      const dist = 42 + (i % 3) * 9;
      push({
        kind: "orbit_core", orbitCount: i >= 5 ? 2 : 1, orbitR: 2.9, orbitSpeed: 2.0 + (i % 3) * 0.4,
        move: "bob", spawnAt: 0.8 + i * 3.3, life: 6.0,
        bx: Math.sin(ang) * dist, by: 6.5 + (i % 3) * 3.2, bz: -Math.cos(ang) * dist, ampY: 0.5, radius: 1.85,
        label: "GUARDED CORE",
      });
    }
  } else if (w === 17) {
    // Shatter Prisms: 5 large Mirror Prisms (each bursts into 2 fast cyan shards = 15 total hits!)
    for (let i = 0; i < 5; i++) {
      push({
        kind: "prism", shatterCount: 2, move: "bob",
        spawnAt: 1.0 + i * 6.4, life: 6.5,
        bx: -18 + i * 9, by: 8.5 + (i % 2) * 3.5, bz: -40 - (i % 3) * 7, ampY: 1.0, radius: 2.15,
        label: "MIRROR PRISM",
      });
    }
  } else if (w === 18) {
    // Bullet-Time Crossing: 8 fast Abyssal Swallows + 4 blinking cyan beacons
    for (let i = 0; i < 8; i++) {
      const fromL = i % 2 === 0;
      push({
        kind: "bird", birdSpecies: "swallow", birdScale: 2.2, move: "arc_bird",
        spawnAt: 0.8 + i * 3.9, life: 3.9,
        bx: fromL ? -40 : 40, by: 7 + (i % 4) * 3.2, bz: -40 - (i % 3) * 8,
        vx: fromL ? 21.5 : -21.5, ampY: 2.4, freq: 1.6, radius: 2.1, label: "ABYSSAL SWALLOW",
      });
    }
    for (let j = 0; j < 4; j++) {
      push({
        kind: "ring", move: "bob", spawnAt: 4.0 + j * 8.2, life: 3.6,
        bx: (j % 2 ? 18 : -18), by: 10 + (j % 2) * 4, bz: -48, ampY: 0.8, radius: 1.65,
      });
    }
  } else if (w === 19) {
    // Armored Leviathan Cranes: 4 giant 3-HP Glass Cranes + 4 orbiting orbs
    for (let i = 0; i < 4; i++) {
      const fromL = i % 2 === 0;
      push({
        kind: "bird", birdSpecies: "crane", birdScale: 3.8, hp: 3, move: "arc_bird",
        spawnAt: 1.0 + i * 8.8, life: 9.0,
        bx: fromL ? -44 : 44, by: 14 + (i % 2) * 4, bz: -54 - (i % 2) * 8,
        vx: fromL ? 10.2 : -10.2, ampY: 2.6, freq: 0.7, radius: 3.2, label: "LEVIATHAN CRANE (3 HP)",
      });
      push({
        kind: "orbit_core", orbitCount: 1, orbitR: 2.8, orbitSpeed: 2.2, move: "bob",
        spawnAt: 4.2 + i * 8.8, life: 5.5,
        bx: (fromL ? 14 : -14), by: 7.5, bz: -42, ampY: 0.7, radius: 1.85,
      });
    }
  } else if (w === 20) {
    // ASTRAL DRIFT II: The Nebula Passage (8 crystal gates + 2 prisms [=6 hits w/ shards] + 2 giant Golden Eagles = 16 valid + 4 decoys)
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      push({
        kind: "ring", move: "train_pass", spawnAt: 0.8 + i * 4.6, life: 4.5,
        bx: side * (13 + (i % 2) * 5), by: 5.5 + (i % 3) * 2.5, bz: -78, vz: 25, radius: 2.0,
      });
    }
    for (let p = 0; p < 2; p++) {
      push({
        kind: "prism", shatterCount: 2, move: "train_pass", spawnAt: 6.5 + p * 14, life: 5.2,
        bx: p === 0 ? -14 : 14, by: 8.5, bz: -76, vz: 21, radius: 2.2, label: "VIADUCT PRISM",
      });
    }
    for (let e = 0; e < 2; e++) {
      push({
        kind: "bird", birdSpecies: "eagle", birdScale: 3.4, hp: 2, move: "train_pace",
        spawnAt: 11 + e * 16, life: 9.5,
        bx: e === 0 ? -17 : 17, by: 13.5, bz: -40, ampX: 6.5, ampY: 3.8, freq: 1.25, radius: 2.9,
        label: "GOLDEN EAGLE",
      });
    }
    for (let r = 0; r < 4; r++) {
      push({
        kind: "decoy", isDecoy: true, move: "train_pass", spawnAt: 5 + r * 9.5, life: 4.4,
        bx: (r % 2 ? -10 : 10), by: 6.0, bz: -78, vz: 25, radius: 1.75,
      });
    }
  } else if (w === 21) {
    // V-Formation Storm Flock: 4 tight 3-bird V-formations (12 birds)
    for (let f = 0; f < 4; f++) {
      const fromL = f % 2 === 0;
      const t0 = 1.0 + f * 8.2;
      const baseX = fromL ? -38 : 38;
      const vx = fromL ? 14.5 : -14.5;
      const by = 11 + (f % 2) * 4.5;
      const bz = -46 - (f % 2) * 8;
      const offsets = [[0, 0, 0], [fromL ? -4.8 : 4.8, 2.2, -3.5], [fromL ? -4.8 : 4.8, -2.0, 3.5]];
      offsets.forEach(([ox, oy, oz]) => {
        push({
          kind: "bird", birdSpecies: "hawk", birdScale: 2.2, move: "arc_bird",
          spawnAt: t0, life: 5.4, bx: baseX + ox, by: by + oy, bz: bz + oz, vx, ampY: 2.0, radius: 2.15,
        });
      });
    }
  } else if (w === 22) {
    // Lightning Rune Chains: 4 sequential 3-step Rune Chains (I -> II -> III)
    for (let c = 0; c < 4; c++) {
      const t0 = 0.8 + c * 8.8;
      const gId = `chain_${w}_${c}`;
      const baseAng = -0.65 + (c % 2) * 0.45;
      for (let step = 1; step <= 3; step++) {
        const ang = baseAng + (step - 1) * 0.42;
        const dist = 38 + step * 7;
        push({
          kind: "rune_chain", chainGroup: gId, chainOrder: step,
          move: "bob", spawnAt: t0, life: 8.6,
          bx: Math.sin(ang) * dist, by: 6 + step * 3.0, bz: -Math.cos(ang) * dist,
          ampY: 0.6, radius: 1.9, label: `RUNE ${["", "I", "II", "III"][step]}`,
        });
      }
    }
  } else if (w === 23) {
    // Mile-High Thunderheads: 8 ultra-long-range beacons (85-120m) + 3 distant Storm Condors
    for (let i = 0; i < 8; i++) {
      const ang = -0.52 + (i / 7) * 1.04;
      const dist = 86 + (i % 3) * 15;
      push({
        kind: "ring", move: "bob", spawnAt: 0.8 + i * 4.3, life: 5.5,
        bx: Math.sin(ang) * dist, by: 14 + (i % 3) * 5.5, bz: -Math.cos(ang) * dist, ampY: 0.7, radius: 2.25,
      });
    }
    for (let b = 0; b < 3; b++) {
      const fromL = b % 2 === 0;
      push({
        kind: "bird", birdSpecies: "condor", birdScale: 3.6, move: "arc_bird",
        spawnAt: 7 + b * 11, life: 6.8,
        bx: fromL ? -58 : 58, by: 24 + b * 3, bz: -95, vx: fromL ? 17 : -17, ampY: 3.0, radius: 3.1,
      });
    }
  } else if (w === 24) {
    // Dive-Bomber Gauntlet: 12 Storm Ravens diving straight toward platform + 4 red decoys (12 valid for goal 9!)
    for (let i = 0; i < 12; i++) {
      const ang = -0.75 + (i % 4) * 0.5;
      push({
        kind: "bird", birdSpecies: "raven", birdScale: 2.3, move: "dive_in",
        spawnAt: 0.7 + i * 2.9, life: 4.3,
        bx: Math.sin(ang) * 74, by: 26 + (i % 2) * 5, bz: -Math.cos(ang) * 74,
        vx: -Math.sin(ang) * 14.5, vy: -4.8, vz: Math.cos(ang) * 14.5, radius: 2.25,
        label: "STORM RAVEN",
      });
    }
    for (let d = 0; d < 4; d++) {
      push({
        kind: "decoy", isDecoy: true, move: "pendulum", spawnAt: 3.5 + d * 8.5, life: 5.0,
        bx: (d % 2 ? 10 : -10), by: 10, bz: -38, ampX: 12, freq: 1.5, radius: 1.75,
      });
    }
  } else if (w === 25) {
    // Deadeye Pinpoints: 10 compact precision medallions + 2 fast humming-sparrows
    for (let i = 0; i < 10; i++) {
      const ang = -0.68 + (i % 5) * 0.34;
      const dist = 58 + (i % 3) * 14;
      push({
        kind: "ring", move: "drift", spawnAt: 0.8 + i * 3.4, life: 4.5,
        bx: Math.sin(ang) * dist, by: 7 + (i % 3) * 4.0, bz: -Math.cos(ang) * dist,
        vx: (i % 2 ? 3.5 : -3.5), radius: 1.35,
      });
    }
    for (let b = 0; b < 2; b++) {
      push({
        kind: "bird", birdSpecies: "sparrow", birdScale: 1.7, move: "arc_bird",
        spawnAt: 11 + b * 14, life: 4.2,
        bx: b === 0 ? -36 : 36, by: 13, bz: -55, vx: b === 0 ? 18 : -18, ampY: 3.2, radius: 1.75,
      });
    }
  } else if (w === 26) {
    // Armored Constellations: 6 heavy Armored Cores w/ orbiting blockers + 4 Twin-Link pairs
    for (let i = 0; i < 6; i++) {
      const ang = -0.7 + (i / 5) * 1.4;
      const dist = 48 + (i % 2) * 14;
      push({
        kind: "orbit_core", hp: 2, orbitCount: 2, orbitR: 3.0, orbitSpeed: 2.5,
        move: "bob", spawnAt: 0.8 + i * 5.8, life: 6.0,
        bx: Math.sin(ang) * dist, by: 8 + (i % 3) * 3.5, bz: -Math.cos(ang) * dist, ampY: 0.6, radius: 1.9,
      });
    }
    for (let p = 0; p < 2; p++) {
      const t0 = 7 + p * 16;
      const keyId = `ct_${w}_${uid}`;
      push({
        kind: "twin_key", move: "bob", spawnAt: t0, life: 6.0,
        bx: p === 0 ? -18 : 18, by: 14, bz: -52, ampY: 1.0, radius: 1.65,
      });
      push({
        kind: "twin_core", shieldedBy: keyId, hp: 2, move: "bob", spawnAt: t0, life: 8.5,
        bx: p === 0 ? -8 : 8, by: 11, bz: -58, ampY: 0.6, radius: 2.0,
      });
    }
  } else if (w === 27) {
    // Twin Phoenix Ascent: 2 colossal 3-HP Holographic Phoenixes + 10 drifting fiery feather-sparks (12 valid for goal 9!)
    for (let p = 0; p < 2; p++) {
      const t0 = 1.0 + p * 17.0;
      push({
        kind: "bird", birdSpecies: "phoenix", birdScale: 4.2, hp: 3, move: "figure8",
        spawnAt: t0, life: 15.0,
        bx: p === 0 ? -8 : 8, by: 16, bz: -52, ampX: 28, ampY: 6.5, freq: 0.58, phase: p * 3.1,
        radius: 3.4, label: "SINGULARITY PHOENIX (3 HP)",
      });
      for (let f = 0; f < 5; f++) {
        push({
          kind: "ring", move: "geyser", spawnAt: t0 + 2.2 + f * 2.8, life: 4.5,
          bx: -18 + f * 9, by: 6, bz: -44 - (f % 3) * 4, vy: 9.5, radius: 1.65,
          col: [1.0, 0.56, 0.16], label: "PHOENIX FEATHER",
        });
      }
    }
  } else if (w === 28) {
    // Still-World Lightning: 12 crisp forward-panorama astral stars (±60°, 4.0s) + 5 streaking comet-birds (17 valid for goal 10!)
    for (let i = 0; i < 12; i++) {
      const ang = -1.04 + (i % 5) * 0.52;
      const dist = 38 + (i % 3) * 12;
      push({
        kind: "ring", move: "bob", spawnAt: 0.7 + i * 2.85, life: 4.1,
        bx: Math.sin(ang) * dist, by: 6 + (i % 4) * 3.2, bz: -Math.cos(ang) * dist, ampY: 0.8, radius: 1.8,
      });
    }
    for (let c = 0; c < 5; c++) {
      const fromL = c % 2 === 0;
      push({
        kind: "bird", birdSpecies: "swallow", birdScale: 2.6, move: "arc_bird",
        spawnAt: 3.5 + c * 6.8, life: 4.3,
        bx: fromL ? -44 : 44, by: 13 + (c % 2) * 5, bz: -46, vx: fromL ? 21.5 : -21.5, ampY: 2.8, radius: 2.3,
        label: "COMET BIRD",
      });
    }
  } else if (w === 29) {
    // The Proving Choir: Master Medley (Rune Chain + 2 Prisms [6] + 2 Orbit Cores + 4 Eagles + 3 decoys)
    const gId = `chain_${w}_0`;
    for (let step = 1; step <= 3; step++) {
      push({
        kind: "rune_chain", chainGroup: gId, chainOrder: step, move: "bob",
        spawnAt: 0.8, life: 10.0, bx: -18 + (step - 1) * 18, by: 7 + step * 2.5, bz: -46, radius: 1.85,
      });
    }
    for (let p = 0; p < 2; p++) {
      push({
        kind: "prism", shatterCount: 2, move: "bob", spawnAt: 10.5 + p * 7.5, life: 6.2,
        bx: p === 0 ? -16 : 16, by: 10, bz: -48, radius: 2.05,
      });
    }
    for (let o = 0; o < 2; o++) {
      push({
        kind: "orbit_core", hp: 2, orbitCount: 2, orbitR: 2.9, orbitSpeed: 2.6, move: "bob",
        spawnAt: 22 + o * 6.5, life: 6.2, bx: o === 0 ? -14 : 14, by: 9, bz: -54, radius: 1.85,
      });
    }
    for (let e = 0; e < 4; e++) {
      const fromL = e % 2 === 0;
      push({
        kind: "bird", birdSpecies: "eagle", birdScale: 3.0, move: "arc_bird",
        spawnAt: 14 + e * 6.8, life: 4.8,
        bx: fromL ? -44 : 44, by: 15 + (e % 2) * 4, bz: -52, vx: fromL ? 19 : -19, ampY: 3.0, radius: 2.6,
      });
    }
    for (let d = 0; d < 3; d++) {
      push({
        kind: "decoy", isDecoy: true, move: "pendulum", spawnAt: 9 + d * 11, life: 5.5,
        bx: 0, by: 10, bz: -44, ampX: 16, freq: 1.4, radius: 1.75,
      });
    }
  } else if (w === 30) {
    // WAVE 30 — TRAIN RIDE IV: THE SINGULARITY EXPRESS (GRAND FINALE + COLOSSAL THUNDERBIRD BOSS!)
    // Phase 1 (0–15s): 6 trackside Speed-Gate Rings & Armored Pylons + 3 red blockers
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      push({
        kind: i % 2 === 1 ? "armored" : "ring", hp: i % 2 === 1 ? 2 : 1,
        move: "train_pass", spawnAt: 0.8 + i * 2.1, life: 4.4,
        bx: side * (13 + (i % 2) * 5), by: 5.5 + (i % 3) * 2.5, bz: -86, vz: 29, radius: 2.1,
      });
    }
    for (let d = 0; d < 3; d++) {
      push({
        kind: "decoy", isDecoy: true, move: "train_pass", spawnAt: 3.2 + d * 4.5, life: 4.2,
        bx: d % 2 === 0 ? -9 : 9, by: 6.2, bz: -86, vz: 29, radius: 1.7,
      });
    }
    // Phase 2 (14–27s): 2 Shatter Prisms (=6 hits w/ shards) + 2 Swooping Escort Hawks
    for (let p = 0; p < 2; p++) {
      push({
        kind: "prism", shatterCount: 2, move: "train_pass", spawnAt: 14.5 + p * 5.2, life: 5.0,
        bx: p === 0 ? -15 : 15, by: 9.0, bz: -82, vz: 23, radius: 2.2,
      });
    }
    for (let h = 0; h < 2; h++) {
      push({
        kind: "bird", birdSpecies: "hawk", birdScale: 2.7, move: "train_pace",
        spawnAt: 16.5 + h * 4.5, life: 6.5,
        bx: h === 0 ? -18 : 18, by: 12.5, bz: -38, ampX: 5.5, ampY: 3.0, freq: 1.35, radius: 2.5,
      });
    }
    // Phase 3 (24.5–45s): COLOSSAL 6-PART HOLOGRAPHIC THUNDERBIRD BOSS soaring over the Singularity Express!
    // Modeled as a unified multi-part boss entity updated in updateConduitSession!
  }

  return list;
}

export function createConduitSession(waveNum, { testMode = false, autoUpgrades = false } = {}) {
  const def = getWaveDef(waveNum);
  const realm = ETHEREAL_REALMS[def.realm] || ETHEREAL_REALMS[1];
  const targets = buildWaveSchedule(def);

  // Wave 30 Colossal Holographic Thunderbird Boss (6 glowing weak-points!)
  const boss = def.wave === 30 ? {
    spawnAt: 24.5,
    spawned: false,
    defeated: false,
    x: 0, y: 17, z: -42,
    wingPhase: 0,
    hitFlash: 0,
    parts: [
      { id: "wing_l", label: "LEFT WING-CREST", ox: -9.5, oy: 1.8, oz: 0.5, r: 2.6, alive: true, hp: 1 },
      { id: "wing_r", label: "RIGHT WING-CREST", ox: 9.5, oy: 1.8, oz: 0.5, r: 2.6, alive: true, hp: 1 },
      { id: "talon_l", label: "LEFT CRYSTAL TALON", ox: -3.2, oy: -3.0, oz: 1.2, r: 2.2, alive: true, hp: 1 },
      { id: "talon_r", label: "RIGHT CRYSTAL TALON", ox: 3.2, oy: -3.0, oz: 1.2, r: 2.2, alive: true, hp: 1 },
      { id: "tail", label: "STORM TAIL PLUME", ox: 0.0, oy: 1.0, oz: -6.2, r: 2.4, alive: true, hp: 1 },
      { id: "heart", label: "THUNDERBIRD HEART-CORE", ox: 0.0, oy: 0.2, oz: 2.6, r: 2.7, alive: true, hp: 1, finalCore: true },
    ],
  } : null;

  return {
    wave: def.wave,
    def,
    realm,
    testMode,
    autoUpgrades,
    t: 0,
    duration: def.duration,
    score: 0,
    hits: 0,
    decoyPenalties: 0,
    combo: 0,
    bestCombo: 0,
    trainDist: 0,
    chugAcc: 0,
    targets,
    boss,
    bursts: [],
    arrows: [],
    finished: false,
    passed: false,
    pausedBetweenWaves: false,
  };
}

// Swept line-segment vs sphere collision so fast arrows NEVER tunnel through targets or birds!
function segHitsSphere(ax, ay, az, bx, by, bz, cx, cy, cz, r) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len2 = dx * dx + dy * dy + dz * dz;
  let t = 0;
  if (len2 > 1e-8) {
    t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy + (cz - az) * dz) / len2));
  }
  const px = ax + dx * t - cx, py = ay + dy * t - cy, pz = az + dz * t - cz;
  return px * px + py * py + pz * pz <= r * r;
}

// Multi-sphere swept hitbox covering a holographic bird's entire body, head, tail & flapping wings!
function arrowHitsBird(ax, ay, az, bx, by, bz, tg) {
  const sc = Math.max(0.4, tg.birdScale || 2.0);
  const flap = Math.sin(tg.wingPhase) * 0.95 * sc;
  const flapTip = Math.sin(tg.wingPhase - 0.55) * 1.45 * sc;
  const c = Math.cos(tg.yaw), s = Math.sin(tg.yaw);
  const toW = (lx, ly, lz) => [tg.x + lx * c + lz * s, tg.y + ly, tg.z - lx * s + lz * c];

  // 1. Torso center (also counts as bullseye!)
  const torso = toW(0, 0, 0.25 * sc);
  if (segHitsSphere(ax, ay, az, bx, by, bz, torso[0], torso[1], torso[2], Math.max(tg.radius, sc * 1.15) + 0.5)) {
    return { hit: true, bullseye: true };
  }
  // 2. Head, Tail & Both Inner/Outer Flapping Wings!
  const extras = [
    [toW(0, 0.22 * sc, 1.1 * sc), sc * 0.85],
    [toW(0, 0.08 * sc, -1.2 * sc), sc * 0.95],
    [toW(-1.15 * sc, flap * 0.55, 0.0), sc * 1.15],
    [toW(1.15 * sc, flap * 0.55, 0.0), sc * 1.15],
    [toW(-2.25 * sc, flapTip, -0.25 * sc), sc * 1.15],
    [toW(2.25 * sc, flapTip, -0.25 * sc), sc * 1.15],
  ];
  for (const [pt, rad] of extras) {
    if (segHitsSphere(ax, ay, az, bx, by, bz, pt[0], pt[1], pt[2], rad + 0.45)) {
      return { hit: true, bullseye: false };
    }
  }
  return { hit: false, bullseye: false };
}

// ---------------------------------------------------------------------------
// Update Ethereal Wave Simulation + Arrow Hit Detection
// ---------------------------------------------------------------------------
export function updateConduitSession(session, rawDt, worldDt, nowSec, player, bowStats, hooks) {
  if (!session || session.finished || session.pausedBetweenWaves) return;

  session.t += worldDt;
  if (session.def.isMoving) {
    session.trainDist += (session.def.glideSpeed || 32) * worldDt;
  }

  // Spawn & update targets
  for (const tg of session.targets) {
    if (tg.dead) continue;
    if (!tg.spawned) {
      if (session.t >= tg.spawnAt) {
        tg.spawned = true;
        tg.age = 0;
        if (hooks.onTargetSpawn && !tg.isDecoy) hooks.onTargetSpawn(tg);
      } else continue;
    }
    tg.age += worldDt;
    if (tg.hitFlash > 0) tg.hitFlash = Math.max(0, tg.hitFlash - rawDt * 4);
    tg.wingPhase += worldDt * (tg.birdSpecies === "swallow" ? 13 : tg.birdSpecies === "phoenix" ? 5.5 : 8.5);

    if (tg.age >= tg.life) {
      tg.dead = true;
      continue;
    }

    const a = tg.age;
    if (tg.move === "static") {
      tg.x = tg.bx; tg.y = tg.by; tg.z = tg.bz;
    } else if (tg.move === "bob") {
      tg.x = tg.bx;
      tg.y = tg.by + Math.sin(a * 2.2 + tg.phase) * (tg.ampY || 0.7);
      tg.z = tg.bz;
    } else if (tg.move === "pendulum") {
      tg.x = tg.bx + Math.sin(a * tg.freq + tg.phase) * tg.ampX;
      tg.y = tg.by - Math.abs(Math.cos(a * tg.freq + tg.phase)) * 1.4;
      tg.z = tg.bz;
    } else if (tg.move === "drift") {
      tg.x = tg.bx + tg.vx * a;
      tg.y = tg.by + Math.sin(a * 2.0 + tg.phase) * (tg.ampY || 0.5);
      tg.z = tg.bz + tg.vz * a;
      tg.yaw = Math.atan2(tg.vx, tg.vz || 0.001);
    } else if (tg.move === "arc_bird") {
      tg.x = tg.bx + tg.vx * a;
      tg.y = tg.by + Math.sin(a * (tg.freq || 1.0) + tg.phase) * (tg.ampY || 2.5);
      tg.z = tg.bz + Math.cos(a * 0.65 + tg.phase) * 5.0;
      tg.yaw = Math.atan2(tg.vx, -Math.sin(a * 0.65 + tg.phase) * 3.2);
    } else if (tg.move === "figure8") {
      const s = a * tg.freq + tg.phase;
      const nx = tg.bx + Math.sin(s) * tg.ampX;
      const ny = tg.by + Math.sin(s * 2) * tg.ampY;
      const nz = tg.bz + Math.cos(s) * 9.0;
      tg.yaw = Math.atan2(nx - tg.x, nz - tg.z);
      tg.x = nx; tg.y = ny; tg.z = nz;
    } else if (tg.move === "geyser") {
      const g = 7.4;
      tg.x = tg.bx + tg.vx * a;
      tg.y = Math.max(1.2, tg.by + tg.vy * a - 0.5 * g * a * a);
      tg.z = tg.bz;
    } else if (tg.move === "dive_in") {
      tg.x = tg.bx + tg.vx * a;
      tg.y = Math.max(3.2, tg.by + tg.vy * a);
      tg.z = Math.min(-7.5, tg.bz + tg.vz * a);
      tg.yaw = Math.atan2(tg.vx, tg.vz);
    } else if (tg.move === "train_pass") {
      tg.x = tg.bx;
      tg.y = tg.by + Math.sin(a * 2.4 + tg.phase) * 0.7;
      tg.z = tg.bz + tg.vz * a;
    } else if (tg.move === "train_pace") {
      tg.x = tg.bx + Math.sin(a * tg.freq + tg.phase) * (tg.ampX || 4.0);
      tg.y = tg.by + Math.cos(a * tg.freq * 1.3 + tg.phase) * (tg.ampY || 2.2);
      tg.z = tg.bz + Math.sin(a * 0.7) * 6.0;
      tg.yaw = Math.PI; // Flying forward alongside the locomotive!
    } else if (tg.move === "shard") {
      tg.x = tg.bx + tg.vx * a;
      tg.y = Math.max(2.0, tg.by + tg.vy * a - 1.2 * a * a);
      tg.z = tg.bz + tg.vz * a;
    }
  }

  // Update Wave 30 Colossal Holographic Thunderbird Boss
  const boss = session.boss;
  if (boss && !boss.defeated) {
    const preBossAllDone = !session.targets.some((t) => !t.isDecoy && !t.dead);
    if (!boss.spawned && (session.t >= boss.spawnAt || (preBossAllDone && session.t > 16.0))) {
      boss.spawned = true;
      boss.spawnAt = session.t;
      if (hooks.onToast) hooks.onToast("⚡ THE COLOSSAL HOLOGRAPHIC THUNDERBIRD DESCENDS OVER YOUR PLATFORM!");
    }
    if (boss.spawned) {
      const bt = session.t - boss.spawnAt;
      boss.wingPhase += worldDt * 5.2;
      if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - rawDt * 4);
      boss.x = Math.sin(bt * 0.75) * 15.0;
      boss.y = 14.5 + Math.cos(bt * 1.1) * 3.2;
      boss.z = -36 + Math.sin(bt * 0.5) * 6.0;
    }
  }

  // Update Ethereal Arrows & Swept-Segment Collision
  for (let i = session.arrows.length - 1; i >= 0; i--) {
    const a = session.arrows[i];
    const sub = 3, sdt = worldDt / sub;
    let consumed = false;
    for (let s = 0; s < sub && !consumed; s++) {
      const prevX = a.x, prevY = a.y, prevZ = a.z;
      a.vy -= a.gravity * sdt;
      a.x += a.vx * sdt; a.y += a.vy * sdt; a.z += a.vz * sdt;
      a.age += sdt;

      // 1. Check Wave 30 Thunderbird Boss weak-points (swept segment!)
      if (boss && boss.spawned && !boss.defeated) {
        const flapY = Math.sin(boss.wingPhase) * 2.2;
        for (const p of boss.parts) {
          if (!p.alive) continue;
          const px = boss.x + p.ox;
          const py = boss.y + p.oy + (p.id.startsWith("wing") ? flapY : 0);
          const pz = boss.z + p.oz;
          if (segHitsSphere(prevX, prevY, prevZ, a.x, a.y, a.z, px, py, pz, p.r + 0.7)) {
            p.alive = false;
            boss.hitFlash = 1.0;
            session.score++;
            session.hits++;
            session.combo++;
            session.bestCombo = Math.max(session.bestCombo, session.combo);
            session.bursts.push({ x: px, y: py, z: pz, t: 0, col: [1.0, 0.90, 0.36], scale: 2.6 });
            const rem = boss.parts.filter((pp) => pp.alive).length;
            if (hooks.onHit) hooks.onHit(true, `${p.label} SHATTERED! (${6 - rem}/6)`, px, py, pz);
            if (rem === 0) {
              boss.defeated = true;
              session.bursts.push({ x: boss.x, y: boss.y, z: boss.z, t: 0, col: [0.45, 0.98, 1.0], scale: 5.5 });
              if (hooks.onToast) hooks.onToast("★ THUNDERBIRD FELLED! THE CONDUIT SEAL SHATTERS!");
            }
            consumed = true;
            break;
          }
        }
        if (consumed) break;
      }

      // 2. Check all active targets (swept segment + full multi-sphere wingspan for birds!)
      for (const tg of session.targets) {
        if (!tg.spawned || tg.dead) continue;

        // First check orbiting crimson blocker spheres!
        if (tg.orbitCount > 0) {
          let hitBlocker = false;
          for (let k = 0; k < tg.orbitCount; k++) {
            const oa = tg.age * tg.orbitSpeed + (k / tg.orbitCount) * Math.PI * 2;
            const ox = tg.x + Math.cos(oa) * tg.orbitR;
            const oy = tg.y + Math.sin(oa) * tg.orbitR;
            if (segHitsSphere(prevX, prevY, prevZ, a.x, a.y, a.z, ox, oy, tg.z, 1.0)) {
              hitBlocker = true;
              session.score = Math.max(0, session.score - 1);
              session.decoyPenalties++;
              session.combo = 0;
              session.bursts.push({ x: ox, y: oy, z: tg.z, t: 0, col: [1.0, 0.20, 0.20], scale: 1.5 });
              if (hooks.onDecoyHit) hooks.onDecoyHit("BLOCKED! -1", ox, oy, tg.z);
              consumed = true;
              break;
            }
          }
          if (hitBlocker) break;
        }

        let didHit = false;
        let isBullseye = false;
        if (tg.kind === "bird") {
          const res = arrowHitsBird(prevX, prevY, prevZ, a.x, a.y, a.z, tg);
          didHit = res.hit;
          isBullseye = res.bullseye;
        } else {
          didHit = segHitsSphere(prevX, prevY, prevZ, a.x, a.y, a.z, tg.x, tg.y, tg.z, tg.radius + 0.55);
          if (didHit) isBullseye = segHitsSphere(prevX, prevY, prevZ, a.x, a.y, a.z, tg.x, tg.y, tg.z, tg.radius * 0.52 + 0.2);
        }

        if (didHit) {
          // Decoy check
          if (tg.isDecoy) {
            tg.dead = true;
            session.score = Math.max(0, session.score - 1);
            session.decoyPenalties++;
            session.combo = 0;
            session.bursts.push({ x: tg.x, y: tg.y, z: tg.z, t: 0, col: [1.0, 0.18, 0.22], scale: 2.0 });
            if (hooks.onDecoyHit) hooks.onDecoyHit("DECOY! -1", tg.x, tg.y, tg.z);
            consumed = true;
            break;
          }

          // Twin-Link shielded check
          if (tg.shieldedBy) {
            const keyTarget = session.targets.find((k) => k.id === tg.shieldedBy);
            if (keyTarget && !keyTarget.dead) {
              tg.hitFlash = 1.0;
              if (hooks.onDecoyHit) hooks.onDecoyHit("SHIELDED! SHOOT KEY FIRST", tg.x, tg.y, tg.z);
              consumed = true;
              break;
            }
          }

          // Sequential Rune Chain check
          if (tg.kind === "rune_chain" && !tg.chainActive) {
            tg.hitFlash = 1.0;
            if (hooks.onDecoyHit) hooks.onDecoyHit("WAIT — SHOOT IN ORDER!", tg.x, tg.y, tg.z);
            consumed = true;
            break;
          }

          // Valid Hit! (Explosive Arrows deal double armored damage + blast nearby non-decoy targets!)
          const dmgSteps = (isBullseye || a.explosive) ? 2 : 1;
          tg.hp -= dmgSteps;
          tg.hitFlash = 1.0;
          if (a.explosive) {
            session.bursts.push({ x: tg.x, y: tg.y, z: tg.z, t: 0, col: [1.0, 0.45, 0.14], scale: 3.4 });
            if (hooks.onExplode) hooks.onExplode(tg.x, tg.y, tg.z);
            for (const other of session.targets) {
              if (other === tg || !other.spawned || other.dead || other.isDecoy || other.shieldedBy) continue;
              if (other.kind === "rune_chain" && !other.chainActive) continue;
              if (Math.hypot(other.x - tg.x, other.y - tg.y, other.z - tg.z) <= 5.5) {
                other.hp -= 2;
                if (other.hp <= 0) {
                  other.dead = true;
                  session.score++;
                  session.hits++;
                  session.combo++;
                  session.bestCombo = Math.max(session.bestCombo, session.combo);
                  session.bursts.push({ x: other.x, y: other.y, z: other.z, t: 0, col: [1.0, 0.72, 0.24], scale: 2.2 });
                }
              }
            }
          }

          if (tg.hp <= 0) {
            tg.dead = true;
            session.score++;
            session.hits++;
            session.combo++;
            session.bestCombo = Math.max(session.bestCombo, session.combo);
            const bCol = tg.col || session.realm.primary;
            session.bursts.push({ x: tg.x, y: tg.y, z: tg.z, t: 0, col: bCol, scale: tg.kind === "bird" ? 2.6 : 1.7 });

            // Unlock next rune in sequence
            if (tg.kind === "rune_chain") {
              const nextR = session.targets.find((r) => r.chainGroup === tg.chainGroup && r.chainOrder === tg.chainOrder + 1 && !r.dead);
              if (nextR) { nextR.chainActive = true; nextR.life = Math.max(nextR.life, nextR.age + 4.2); }
            }

            // Twin-Link Key unlocks shielded core with fresh ≥4.5s window!
            if (tg.kind === "twin_key") {
              const core = session.targets.find((c) => c.shieldedBy === tg.id && !c.dead);
              if (core) { core.shieldedBy = null; core.life = Math.max(core.life, core.age + 4.8); }
            }

            // Mirror Prism shatters into 2 fast glowing shards!
            if (tg.kind === "prism" && tg.shatterCount > 0) {
              for (let sh = 0; sh < tg.shatterCount; sh++) {
                const dir = sh === 0 ? -1 : 1;
                session.targets.push({
                  id: `${tg.id}_sh_${sh}`,
                  spawnAt: session.t,
                  life: 4.3, age: 0, spawned: true, dead: false, hitFlash: 0,
                  kind: "ring", move: "shard", radius: 1.65, hp: 1, maxHp: 1,
                  isDecoy: false, orbitCount: 0, shatterCount: 0,
                  col: [0.40, 0.98, 1.0],
                  bx: tg.x, by: tg.y, bz: tg.z, x: tg.x, y: tg.y, z: tg.z,
                  vx: dir * 6.8, vy: 5.5 + sh * 1.4, vz: session.def.isMoving ? 10 : 0,
                  phase: sh, wingPhase: 0, label: "PRISM SHARD",
                });
              }
            }

            const lbl = isBullseye
              ? (session.combo >= 3 ? `BULLSEYE ×${session.combo}!` : "BULLSEYE!")
              : (session.combo >= 3 ? `HIT ×${session.combo}` : "+1");
            if (hooks.onHit) hooks.onHit(isBullseye, lbl, tg.x, tg.y, tg.z);
          } else {
            if (hooks.onHit) hooks.onHit(false, `CRACKED! (${tg.hp} HP LEFT)`, tg.x, tg.y, tg.z);
          }

          consumed = true;
          break;
        }
      }
    }
    if (consumed || a.age > 4.5 || Math.hypot(a.x, a.y, a.z) > 220) {
      session.arrows.splice(i, 1);
    }
  }

  // Update bursts
  for (let i = session.bursts.length - 1; i >= 0; i--) {
    session.bursts[i].t += rawDt;
    if (session.bursts[i].t > 0.55) session.bursts.splice(i, 1);
  }

  // End wave IMMEDIATELY the instant the goal is met (or when all targets/timer expire)!
  const anyLive = session.targets.some((t) => !t.isDecoy && !t.dead);
  const bossDone = !boss || boss.defeated;
  const goalMet = session.score >= session.def.passQuota && bossDone;
  if (goalMet || session.t >= session.duration || (!anyLive && bossDone && session.t > 4.0)) {
    if (goalMet && !boss) session.score = session.def.passQuota;
    session.finished = true;
    session.passed = goalMet;
    if (hooks.onWaveEnd) hooks.onWaveEnd(session);
  }
}

// ---------------------------------------------------------------------------
// 3D Geometry Builders — Ethereal Realms, Moving Train, Holographic Birds & Targets
// ---------------------------------------------------------------------------
function addHolographicBird(dyn, x, y, z, yaw, scale, wingPhase, primaryCol, accentCol, flash = 0) {
  const flap = Math.sin(wingPhase) * 0.95 * scale;
  const flapTip = Math.sin(wingPhase - 0.55) * 1.45 * scale;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const toW = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
  const em = flash > 0 ? 2.0 : 1.35;
  const bodyCol = flash > 0 ? [1.0, 0.98, 0.85] : primaryCol;

  // Sleek glowing holographic torso + chest core
  const chest = toW(0, 0, 0.35 * scale);
  dyn.addSphere(chest[0], chest[1], chest[2], 0.45 * scale, 0.38 * scale, 0.82 * scale, bodyCol, em);
  // Head & glowing beak
  const head = toW(0, 0.24 * scale, 1.05 * scale);
  dyn.addSphere(head[0], head[1], head[2], 0.28 * scale, 0.26 * scale, 0.34 * scale, accentCol, em + 0.2);
  const beak = toW(0, 0.20 * scale, 1.48 * scale);
  dyn.addBox(beak[0], beak[1], beak[2], 0.14 * scale, 0.12 * scale, 0.36 * scale, [1.0, 0.95, 0.65], 1.7, -yaw);

  // Articulated Inner & Outer Holographic Wings (left & right!)
  for (const side of [-1, 1]) {
    const inner = toW(side * 1.05 * scale, flap * 0.55, 0.05 * scale);
    dyn.addBox(inner[0], inner[1], inner[2], 1.45 * scale, 0.10 * scale, 0.72 * scale, bodyCol, em, -yaw);
    const outer = toW(side * 2.15 * scale, flapTip, -0.22 * scale);
    dyn.addBox(outer[0], outer[1], outer[2], 1.25 * scale, 0.08 * scale, 0.48 * scale, accentCol, em + 0.25, -yaw);
    // Feather tips
    const tip = toW(side * 2.85 * scale, flapTip * 1.15, -0.45 * scale);
    dyn.addPyramid(tip[0], tip[1], tip[2], 0.22 * scale, 0.45 * scale, 4, [1.0, 0.96, 0.78], 1.6);
  }

  // Luminous Tail Plumes
  for (const ts of [-0.32, 0, 0.32]) {
    const tail = toW(ts * scale, 0.08 * scale - flap * 0.12, -1.25 * scale);
    dyn.addBox(tail[0], tail[1], tail[2], 0.22 * scale, 0.07 * scale, 1.15 * scale, accentCol, em + 0.1, -yaw);
  }
}

function addTargetRing(dyn, x, y, z, r, outerCol, innerCol, flash = 0) {
  const em = flash > 0 ? 2.0 : 1.35;
  // 8-segment glowing octagonal ring + bright center bullseye orb
  const segs = 8;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const rx = x + Math.cos(a) * r * 0.85;
    const ry = y + Math.sin(a) * r * 0.85;
    dyn.addBox(rx, ry, z, r * 0.44, r * 0.24, 0.28, outerCol, em);
  }
  dyn.addSphere(x, y, z, r * 0.38, r * 0.38, 0.32, innerCol, em + 0.35);
}

export function buildConduitSceneMeshes(dyn, session, nowSec) {
  const realm = session.realm;
  const isMoving = Boolean(session.def.isMoving);
  const pCol = realm.primary;
  const sCol = realm.secondary;

  // 1. FLOATING ASTRAL PLATFORM (Stationary OR Smoothly Gliding Through Open Space on Waves 10, 20, 30!)
  const hover = isMoving ? Math.sin(nowSec * 3.2) * 0.08 : 0;
  dyn.addDisc(0, hover, 0, 5.8, 5.8, 8, realm.platformCol, 0.25);
  dyn.addDisc(0, hover + 0.04, 0, 6.0, 6.0, 8, realm.trimCol, 0.85);
  dyn.addDisc(0, hover + 0.08, 0, 5.2, 5.2, 8, realm.platformCol, 0.16);
  // Subtle luminous halo hovering beneath the platform deck
  dyn.addDisc(0, hover - 0.55, 0, 4.4, 4.4, 8, sCol, 0.95);
  // 4 Low Corner Energy Pylons (never blocking sightlines!)
  for (let c = 0; c < 4; c++) {
    const ca = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
    const bx = Math.cos(ca) * 5.0, bz = Math.sin(ca) * 5.0;
    dyn.addBox(bx, hover + 0.45, bz, 0.45, 0.9, 0.45, [0.20, 0.24, 0.34], 0.25);
    dyn.addPyramid(bx, hover + 0.95 + Math.sin(nowSec * 3.5 + c) * 0.12, bz, 0.24, 0.55, 4, pCol, 1.5);
  }

  // On Moving Platform Waves (10, 20, 30): giant cosmic prism arches, floating monoliths & star-streaks glide smoothly past!
  if (isMoving) {
    const td = session.trainDist;
    // Passing Floating Monolith Spires & Luminous Cosmic Prism Arches (NO tracks, NO locomotive, NO steam!)
    const archSpacing = 40;
    const archOff = td % archSpacing;
    for (let a = 0; a < 5; a++) {
      const az = 24 - a * archSpacing + archOff;
      const archIdx = Math.floor((td - az) / archSpacing);
      for (const side of [-1, 1]) {
        const sx = side * (22 + (Math.abs(archIdx) % 3) * 4.5);
        dyn.addBox(sx, 7, az, 4.0, 26, 4.0, realm.platformCol, 0.28);
        dyn.addBox(sx - side * 2.1, 9, az, 0.35, 21, 0.75, pCol, 1.25);
      }
      if (Math.abs(archIdx) % 2 === 0) {
        dyn.addBox(0, 21, az, 46, 0.9, 1.3, sCol, 1.35);
      }
    }
    // Gentle outer cosmic speed-beacons drifting cleanly along the far left/right flanks for crisp sense of motion
    for (let s = 0; s < 18; s++) {
      const side = s % 2 === 0 ? -1 : 1;
      const sz = 20 - (((s * 11 + td * 1.15) % 160 + 160) % 160);
      const sx = side * (12 + (s % 4) * 7.5);
      const sy = -3 + (s % 5) * 4.5;
      dyn.addBox(sx, sy, sz, 0.16, 0.16, 3.6, s % 3 === 0 ? pCol : sCol, 1.45);
    }
  }

  // 2. REALM-SPECIFIC COSMIC BACKGROUND SCENERY (6 Distinct Environments!)
  if (realm.id === 1) {
    // Starlight Dawn Void: Floating amber ruin islands & distant golden moons
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + nowSec * 0.02;
      const r = 95 + (i % 3) * 28;
      const ix = Math.cos(a) * r, iz = Math.sin(a) * r, iy = -6 + (i % 4) * 9;
      dyn.addBox(ix, iy, iz, 9, 3.2, 9, [0.16, 0.15, 0.26], 0.2, a);
      dyn.addPyramid(ix, iy + 1.8, iz, 2.2, 7.5, 4, pCol, 0.85);
    }
  } else if (realm.id === 2) {
    // Emerald Aurora Spire: Rippling overhead aurora ribbons & jade monoliths
    for (let i = 0; i < 14; i++) {
      const ax = -78 + i * 12;
      const ay = 34 + Math.sin(nowSec * 1.1 + i * 0.6) * 5.5;
      const az = -85 + Math.cos(nowSec * 0.7 + i * 0.5) * 14;
      dyn.addBox(ax, ay, az, 3.2, 16, 0.6, i % 2 ? pCol : sCol, 1.35);
    }
  } else if (realm.id === 3) {
    // Solar Prism Sanctum: Giant rotating concentric golden astrolabe rings!
    for (let rIdx = 0; rIdx < 2; rIdx++) {
      const rad = rIdx === 0 ? 64 : 88;
      const rot = nowSec * (rIdx === 0 ? 0.18 : -0.11);
      for (let k = 0; k < 16; k++) {
        const a = rot + (k / 16) * Math.PI * 2;
        const rx = Math.cos(a) * rad;
        const ry = 18 + Math.sin(a) * (rIdx === 0 ? 22 : 34);
        const rz = -55 + Math.sin(a) * rad * 0.35;
        dyn.addBox(rx, ry, rz, 7.5, 1.2, 1.2, rIdx === 0 ? pCol : sCol, 1.35, a);
      }
    }
  } else if (realm.id === 4) {
    // Abyssal Glass Observatory: Giant floating translucent crystal mirrors & cyan sky-jellyfish
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + nowSec * 0.04;
      const mx = Math.cos(a) * 84, mz = Math.sin(a) * 84;
      const my = 14 + Math.sin(nowSec * 0.9 + i) * 5;
      dyn.addSphere(mx, my, mz, 3.6, 2.2, 3.6, pCol, 1.15);
      for (let t = 0; t < 3; t++) {
        dyn.addBox(mx + (t - 1) * 1.4, my - 5.2, mz, 0.25, 7.5, 0.25, sCol, 1.1);
      }
    }
  } else if (realm.id === 5) {
    // Storm-Crown Vortex: Crackling violet lightning spires & orbiting storm shards
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + nowSec * 0.05;
      const sx = Math.cos(a) * 100, sz = Math.sin(a) * 100;
      dyn.addPyramid(sx, -10, sz, 4.5, 42 + (i % 3) * 12, 4, [0.18, 0.11, 0.30], 0.35);
      if (Math.sin(nowSec * 9 + i * 2.7) > 0.72) {
        dyn.addBox(sx, 26, sz, 0.7, 36, 0.7, [1.0, 0.92, 0.55], 2.0);
      }
    }
  } else if (realm.id === 6) {
    // The Conduit Singularity: Blazing prismatic star-core vortex & sacred geometry halos!
    const pulse = 1 + Math.sin(nowSec * 2.6) * 0.12;
    dyn.addSphere(0, 26, -110, 14 * pulse, 14 * pulse, 14 * pulse, [1.0, 0.90, 0.48], 1.8);
    for (let k = 0; k < 18; k++) {
      const a = nowSec * 0.35 + (k / 18) * Math.PI * 2;
      dyn.addBox(Math.cos(a) * 32, 26 + Math.sin(a) * 32, -108, 4.5, 0.9, 0.9, k % 2 ? pCol : sCol, 1.6, a);
    }
  }

  // 3. RENDER ALL ACTIVE TARGETS, BIRDS, TETHERS, BLOCKERS & BOSS!
  for (const tg of session.targets) {
    if (!tg.spawned || tg.dead) continue;
    // Smooth scale-in & fade-out telegraph in final 0.5s
    const fadeIn = Math.min(1, tg.age / 0.25);
    const fadeOut = Math.min(1, (tg.life - tg.age) / 0.45);
    const sc = Math.max(0.2, Math.min(fadeIn, fadeOut));
    const r = tg.radius * sc;

    if (tg.isDecoy) {
      // Jagged Pulsing Crimson Forbidden Orb
      const pulse = 1 + Math.sin(nowSec * 12) * 0.12;
      dyn.addSphere(tg.x, tg.y, tg.z, r * 0.72 * pulse, r * 0.72 * pulse, r * 0.72 * pulse, [0.98, 0.14, 0.18], 1.85);
      dyn.addBox(tg.x, tg.y, tg.z, r * 1.9, r * 0.28, r * 0.28, [1.0, 0.35, 0.25], 1.8, nowSec * 2.5);
      dyn.addBox(tg.x, tg.y, tg.z, r * 0.28, r * 1.9, r * 0.28, [1.0, 0.35, 0.25], 1.8, nowSec * 2.5);
    } else if (tg.kind === "bird") {
      const bPrim = tg.birdSpecies === "phoenix" ? [1.0, 0.52, 0.14]
        : tg.birdSpecies === "eagle" ? [1.0, 0.84, 0.28]
        : tg.birdSpecies === "falcon" ? [0.34, 0.98, 0.74]
        : tg.birdSpecies === "crane" || tg.birdSpecies === "swallow" ? [0.36, 0.94, 1.0]
        : tg.birdSpecies === "raven" || tg.birdSpecies === "hawk" ? [0.82, 0.54, 1.0]
        : pCol;
      const bAcc = tg.birdSpecies === "phoenix" ? [1.0, 0.92, 0.42] : sCol;
      addHolographicBird(dyn, tg.x, tg.y, tg.z, tg.yaw, tg.birdScale * sc, tg.wingPhase, bPrim, bAcc, tg.hitFlash);
    } else if (tg.kind === "lantern") {
      // Glowing pendulum light-tether + amber crystal lantern
      dyn.addBox(tg.x, tg.y + 5.5, tg.z, 0.08, 10.0, 0.08, [1.0, 0.90, 0.60], 1.1);
      dyn.addPyramid(tg.x, tg.y, tg.z, r * 0.72, r * 1.1, 4, [1.0, 0.80, 0.28], 1.6);
      dyn.addPyramid(tg.x, tg.y, tg.z, r * 0.72, -r * 0.9, 4, [1.0, 0.60, 0.18], 1.4);
    } else if (tg.kind === "armored") {
      // Faceted armored crystal core + bright bullseye center
      const cracked = tg.hp < tg.maxHp;
      dyn.addBox(tg.x, tg.y, tg.z, r * 1.35, r * 1.35, r * 1.35, cracked ? [1.0, 0.65, 0.25] : [0.45, 0.78, 1.0], 1.1, nowSec * 1.4);
      dyn.addSphere(tg.x, tg.y, tg.z, r * 0.45, r * 0.45, r * 0.95, [1.0, 0.95, 0.45], 2.0);
    } else if (tg.kind === "prism") {
      // Rotating radiant Mirror Prism diamond
      dyn.addPyramid(tg.x, tg.y, tg.z, r * 0.9, r * 1.35, 6, [0.42, 0.96, 1.0], 1.65);
      dyn.addPyramid(tg.x, tg.y, tg.z, r * 0.9, -r * 1.35, 6, [0.82, 0.62, 1.0], 1.55);
    } else if (tg.kind === "twin_key") {
      addTargetRing(dyn, tg.x, tg.y, tg.z, r, [1.0, 0.92, 0.34], [1.0, 1.0, 0.85], tg.hitFlash);
    } else if (tg.kind === "twin_core") {
      const keyAlive = tg.shieldedBy && session.targets.some((k) => k.id === tg.shieldedBy && !k.dead);
      if (keyAlive) {
        const keyT = session.targets.find((k) => k.id === tg.shieldedBy);
        // Glowing golden energy tether connecting Key-Ring to Shielded Core!
        if (keyT) {
          for (let seg = 1; seg <= 6; seg++) {
            const u = seg / 7;
            dyn.addSphere(
              tg.x + (keyT.x - tg.x) * u,
              tg.y + (keyT.y - tg.y) * u,
              tg.z + (keyT.z - tg.z) * u,
              0.24, 0.24, 0.24, [1.0, 0.86, 0.32], 1.75
            );
          }
        }
        // Translucent-looking protective shield cage
        dyn.addSphere(tg.x, tg.y, tg.z, r * 1.05, r * 1.05, r * 1.05, [0.55, 0.58, 0.72], 0.55);
      } else {
        addTargetRing(dyn, tg.x, tg.y, tg.z, r, [0.36, 1.0, 0.68], [1.0, 0.96, 0.55], tg.hitFlash);
      }
    } else if (tg.kind === "orbit_core") {
      addTargetRing(dyn, tg.x, tg.y, tg.z, r, pCol, [1.0, 0.98, 0.62], tg.hitFlash);
      for (let k = 0; k < tg.orbitCount; k++) {
        const oa = tg.age * tg.orbitSpeed + (k / tg.orbitCount) * Math.PI * 2;
        const ox = tg.x + Math.cos(oa) * tg.orbitR;
        const oy = tg.y + Math.sin(oa) * tg.orbitR;
        dyn.addSphere(ox, oy, tg.z, 0.78, 0.78, 0.78, [1.0, 0.16, 0.22], 1.85);
      }
    } else if (tg.kind === "rune_chain") {
      const col = tg.chainActive ? [1.0, 0.88, 0.30] : [0.34, 0.28, 0.52];
      const inner = tg.chainActive ? [1.0, 1.0, 0.88] : [0.45, 0.42, 0.62];
      addTargetRing(dyn, tg.x, tg.y, tg.z, r * (tg.chainActive ? 1.08 : 0.82), col, inner, tg.hitFlash);
    } else {
      addTargetRing(dyn, tg.x, tg.y, tg.z, r, tg.col || pCol, [1.0, 0.96, 0.70], tg.hitFlash);
    }
  }

  // 4. WAVE 30 COLOSSAL HOLOGRAPHIC THUNDERBIRD BOSS!
  const boss = session.boss;
  if (boss && boss.spawned && !boss.defeated) {
    const flapY = Math.sin(boss.wingPhase) * 2.2;
    addHolographicBird(dyn, boss.x, boss.y, boss.z, Math.PI, 4.6, boss.wingPhase, [1.0, 0.82, 0.26], [0.38, 0.96, 1.0], boss.hitFlash);
    // Glowing Shootable Weak-Point Orbs on the Thunderbird!
    for (const p of boss.parts) {
      if (!p.alive) continue;
      const px = boss.x + p.ox;
      const py = boss.y + p.oy + (p.id.startsWith("wing") ? flapY : 0);
      const pz = boss.z + p.oz;
      const pulse = 1 + Math.sin(nowSec * 9) * 0.15;
      dyn.addSphere(px, py, pz, p.r * 0.55 * pulse, p.r * 0.55 * pulse, p.r * 0.55 * pulse, p.finalCore ? [1.0, 0.38, 0.86] : [0.38, 1.0, 0.92], 2.0);
    }
  }

  // 5. ETHEREAL ARROWS & SHATTER BURST PARTICLES
  for (const a of session.arrows) {
    const yaw = Math.atan2(a.vx, a.vz);
    dyn.addBox(a.x, a.y, a.z, 0.09, 0.09, 1.35, [1.0, 0.92, 0.52], 1.75, -yaw);
  }
  for (const b of session.bursts) {
    const u = b.t / 0.55;
    const spread = u * 4.5 * b.scale;
    const sz = Math.max(0.08, (1 - u) * 0.55 * b.scale);
    for (let k = 0; k < 8; k++) {
      const ka = (k / 8) * Math.PI * 2 + u * 2;
      const ky = ((k % 3) - 1) * spread * 0.6;
      dyn.addBox(b.x + Math.cos(ka) * spread, b.y + ky, b.z + Math.sin(ka) * spread, sz, sz, sz, b.col, 1.9);
    }
  }
}
