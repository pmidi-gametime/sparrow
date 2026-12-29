// SPARROW — First-Person 3D Bow Viewmodel, Arrow Ballistics, Melee Bash, Wildlife & Enemy Combat AI

export function createCombatState() {
  return {
    bow: {
      drawing: false,
      charge: 0,       // 0..1
      recoil: 0,       // 0..1
      meleeTimer: 0,   // >0 while swinging
      meleeHitDone: false,
      swayPhase: 0,
      swayX: 0,
      swayY: 0,
    },
    cloak: {
      activeTimer: 0,  // 10s when active (stays active even when firing!)
      cooldownTimer: 0,// 20s cooldown
    },
    surge: {
      cooldownTimer: 0,// 30s cooldown for Power Surge [F]
    },
    explosions: [],    // Expanding fiery 3D explosions from Explosive Arrows!
    surgeRings: [],    // Expanding cyan-gold 360° Power Surge shockwave rings!
    focus: {
      energy: 5.0,     // Current Focus Meter seconds remaining
      max: 5.0,        // Max Focus Meter seconds (5 / 8 / 12 / 16)
    },
    hitMarker: {
      timer: 0,
      crit: false,
      label: "",
    },
    damageFlash: 0,    // 0..1 red vignette flash when player takes damage
    arrows: [],        // Flying player arrows
    enemyArrows: [],   // Flying enemy arrows
    stuckArrows: [],   // Arrows stuck in ground/props
    entities: [],      // All active combat enemies & wild animals
    treeTargets: [],   // Shootable pouches, lanterns, nests, moving beacons
    protectees: [],    // Protected innocent NPCs for 'protect' missions (fail if they die!)
    escorts: [],       // Active escort NPCs (array so multiple escorts never overwrite!)
    piTails: [],       // Active PI tailing suspects (array!)
    scoutPoints: [],   // Active telescope scout banners
    deliverPoints: [], // Active courier/deliver or find markers (array!)
    duels: [],         // Active side-by-side target-shooting competitions!
    covenChoices: [],  // Active wandering-good-NPC vs evil-coven betrayal dilemmas!
    investigations: [],// Active multi-lead investigation chains!
    ambushes: [],      // Active patient sniper ambush wait zones!
    ropeRescues: [],   // Active rope-cut hostage trick-shot rescues!
    nightSignals: [],  // Active night-only blue lantern smuggler chains!
    sabotages: [],     // Active bloodless wagon wheel/lantern sabotage targets!
    birdCouriers: [],  // Active fast-flying Golden Message-Hawk intercepts!
    villageSieges: [], // Active 3-wave village gate siege defenses!
    finaleShowdown: null, // Active Act IV Crater Grand Finale over-the-rim ambush!
    popups: [],        // Floating world-space damage numbers
  };
}

// ---------------------------------------------------------------------------
// 3D First-Person Bow & Arrow Viewmodel (drawn in camera space)
// ---------------------------------------------------------------------------
export function buildBowViewmodel(mb, bow, bowStats, timeSec) {
  const tier = bowStats.bowTier;
  // Wood/frame palette per tier
  const limbCol =
    tier === 4 ? [0.96, 0.80, 0.30] : // Sunfeather Greatbow (Gold)
    tier === 3 ? [0.24, 0.27, 0.34] : // Composite Warbow (Dark Steel)
    tier === 2 ? [0.46, 0.25, 0.13] : // Ranger's Recurve (Mahogany)
    tier === 1 ? [0.68, 0.50, 0.28] : // Hunter's Ash
                 [0.54, 0.43, 0.26];  // Homemade Willow
  const trimCol =
    tier === 4 ? [0.45, 0.96, 1.00] :
    tier === 3 ? [0.90, 0.72, 0.26] :
    tier === 2 ? [0.90, 0.84, 0.68] :
    tier === 1 ? [0.36, 0.24, 0.14] :
                 [0.36, 0.30, 0.20];
  const limbEm = tier === 4 ? 0.42 : 0.0;
  const trimEm = tier === 4 ? 0.95 : 0.0;
  const stringCol = tier === 4 ? [0.80, 0.98, 1.0] : [0.85, 0.82, 0.74];
  const arrowShaft = tier === 4 ? [1.0, 0.92, 0.55] : [0.76, 0.62, 0.38];
  const arrowTip = tier === 4 ? [0.45, 0.96, 1.0] : tier >= 2 ? [0.82, 0.88, 0.96] : [0.58, 0.60, 0.64];
  const fletchCol = tier === 4 ? [1.0, 0.82, 0.28] : tier === 3 ? [0.92, 0.28, 0.24] : [0.88, 0.90, 0.94];

  const charge = bow.charge;
  const recoil = bow.recoil;
  const meleeT = bow.meleeTimer > 0 ? 1 - bow.meleeTimer / 0.34 : 0;

  // Base anchor in camera view space (+X right, +Y up, -Z forward)
  let ox = 0.34 - charge * 0.18;
  let oy = -0.22 + charge * 0.10 - recoil * 0.05;
  let oz = -0.68 + recoil * 0.08 + Math.sin(timeSec * 2.4) * 0.006;

  // Apply gentle idle/draw sway
  ox += bow.swayX * 0.018;
  oy += bow.swayY * 0.018;

  // Melee bow-bash sweeping arc!
  let rotZ = 0.22 - charge * 0.16;
  let rotY = -0.10 + charge * 0.08;
  if (bow.meleeTimer > 0) {
    const swing = Math.sin(meleeT * Math.PI);
    ox -= swing * 0.62;
    oy += swing * 0.14;
    oz -= swing * 0.18;
    rotZ += swing * 1.45;
    rotY += swing * 0.95;
  }

  const cz = Math.cos(rotZ), sz = Math.sin(rotZ);
  const cy = Math.cos(rotY), sy = Math.sin(rotY);

  const xf = (lx, ly, lz) => {
    // Rotate Z then Y, then translate to view anchor
    const x1 = lx * cz - ly * sz;
    const y1 = lx * sz + ly * cz;
    const z1 = lz;
    const x2 = x1 * cy + z1 * sy;
    const z2 = -x1 * sy + z1 * cy;
    return [ox + x2, oy + y1, oz + z2];
  };

  const addSeg = (pA, pB, thick, col, em = 0) => {
    const mx = (pA[0] + pB[0]) * 0.5;
    const my = (pA[1] + pB[1]) * 0.5;
    const mz = (pA[2] + pB[2]) * 0.5;
    const dx = pB[0] - pA[0], dy = pB[1] - pA[1], dz = pB[2] - pA[2];
    const len = Math.hypot(dx, dy, dz) || 0.01;
    // Build a 4-sided prism along segment
    const ux = dx / len, uy = dy / len, uz = dz / len;
    let rx = -uz, ry = 0, rz = ux;
    let rlen = Math.hypot(rx, ry, rz);
    if (rlen < 0.05) { rx = 1; ry = 0; rz = 0; rlen = 1; }
    rx /= rlen; ry /= rlen; rz /= rlen;
    const vx = uy * rz - uz * ry, vy = uz * rx - ux * rz, vz = ux * ry - uy * rx;
    const r = thick * 0.5;
    const ring = (p) => [
      [p[0] + rx * r, p[1] + ry * r, p[2] + rz * r],
      [p[0] + vx * r, p[1] + vy * r, p[2] + vz * r],
      [p[0] - rx * r, p[1] - ry * r, p[2] - rz * r],
      [p[0] - vx * r, p[1] - vy * r, p[2] - vz * r],
    ];
    const a = ring(pA), b = ring(pB);
    for (let i = 0; i < 4; i++) {
      const ni = (i + 1) % 4;
      mb.pushTri(a[i], b[i], b[ni], col, em);
      mb.pushTri(a[i], b[ni], a[ni], col, em);
    }
    // end caps
    mb.pushTri(a[0], a[2], a[1], col, em);
    mb.pushTri(b[0], b[1], b[2], col, em);
    void mx; void my; void mz;
  };

  // Bow flexes backward as charge increases
  const flex = charge * 0.085;
  const crook = tier === 0 ? 0.022 : 0.0; // Homemade willow bow is slightly gnarled!
  const topTip = xf(crook, 0.44 - flex * 0.25, 0.14 + flex);
  const topMid = xf(-crook * 0.8, 0.26, -0.02 + flex * 0.35);
  const gripTop = xf(0, 0.08, -0.07);
  const gripBot = xf(0, -0.08, -0.07);
  const botMid = xf(crook * 0.7, -0.26, -0.02 + flex * 0.35);
  const botTip = xf(-crook * 0.5, -0.44 + flex * 0.25, 0.14 + flex);

  const limbW = tier >= 3 ? 0.032 : tier === 0 ? 0.024 : 0.028;
  addSeg(gripBot, gripTop, limbW * 1.25, trimCol, trimEm);
  addSeg(gripTop, topMid, limbW, limbCol, limbEm);
  addSeg(topMid, topTip, limbW * 0.82, tier >= 2 ? trimCol : limbCol, tier === 4 ? 0.65 : limbEm);
  addSeg(gripBot, botMid, limbW, limbCol, limbEm);
  addSeg(botMid, botTip, limbW * 0.82, tier >= 2 ? trimCol : limbCol, tier === 4 ? 0.65 : limbEm);

  // Bowstring pulled back to nock point
  const nockZ = 0.14 + flex + charge * 0.26;
  const nockPt = xf(0.015, 0.0, nockZ);
  addSeg(topTip, nockPt, 0.0055, stringCol, tier === 4 ? 0.7 : 0.1);
  addSeg(botTip, nockPt, 0.0055, stringCol, tier === 4 ? 0.7 : 0.1);

  // Nocked Arrow(s) (hidden briefly during recoil/melee; Double Arrows shows twin paired arrows; Explosive Arrows glows fiery orange!)
  if (recoil < 0.35 && bow.meleeTimer <= 0) {
    const isExpl = Boolean(bowStats.explosiveArrows);
    const tipCol = isExpl ? [1.0, 0.44, 0.14] : arrowTip;
    const tipEm = isExpl ? 1.85 : (tier === 4 ? 1.1 : 0.15);
    const offsets = bowStats.doubleArrows ? [-0.015, 0.015] : [0];
    for (const dxOff of offsets) {
      const arrowTail = xf(0.015 + dxOff, 0.0, nockZ);
      const arrowHeadBase = xf(0.015 + dxOff, 0.0, nockZ - 0.54);
      const arrowTipPt = xf(0.015 + dxOff, 0.0, nockZ - 0.62);
      addSeg(arrowTail, arrowHeadBase, 0.011, arrowShaft, tier === 4 ? 0.55 : 0);
      addSeg(arrowHeadBase, arrowTipPt, isExpl ? 0.032 : 0.024, tipCol, tipEm);
      const f1 = xf(0.015 + dxOff, 0.026, nockZ - 0.05);
      const f2 = xf(0.015 + dxOff, -0.026, nockZ - 0.05);
      addSeg(arrowTail, f1, 0.009, fletchCol, tier === 4 ? 0.6 : 0);
      addSeg(arrowTail, f2, 0.009, fletchCol, tier === 4 ? 0.6 : 0);
    }
  }
}

// ---------------------------------------------------------------------------
// 3D Sculpted Wildlife (Boar, Wolf, White Stag, Gator) & Tree Targets
// ---------------------------------------------------------------------------
export function addAnimalMesh(mb, ent, nowSec) {
  const { kind, wx: x, wy: y, wz: z, yaw, walkPhase, hitFlash = 0, swingAnim = 0 } = ent;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const lunge = swingAnim > 0 ? Math.sin(Math.min(1, swingAnim / 0.45) * Math.PI) : 0;
  const lungeZ = lunge * (kind === "gator" ? 1.05 : 0.92);
  const lungeY = lunge * (kind === "wolf" ? 0.56 : kind === "boar" ? 0.36 : 0.14);
  const pt = (lx, ly, lz) => {
    const az = lz + lungeZ;
    return [x + lx * cos + az * sin, y + ly + lungeY, z - lx * sin + az * cos];
  };
  const flash = hitFlash > 0 ? 0.55 : 0;
  const tint = (c) => hitFlash > 0 ? [Math.min(1, c[0] + 0.45), c[1] * 0.5, c[2] * 0.5] : c;
  const box = (lx, ly, lz, sx, sy, sz, col, em = 0) => {
    const [ax, ay, az] = pt(lx, ly, lz);
    mb.addBox(ax, ay, az, sx, sy, sz, tint(col), Math.max(em, flash), -yaw);
  };
  const step = Math.sin(walkPhase) * 0.20;
  const angryEye = lunge > 0.08 ? [1.0, 0.18, 0.10] : [1.0, 0.80, 0.22];
  const eyeEm = lunge > 0.08 ? 1.65 : 0.55;

  if (kind === "boar") {
    const fur = [0.28, 0.19, 0.13], dark = [0.16, 0.11, 0.08], tusk = [0.97, 0.94, 0.84];
    const bob = Math.abs(Math.sin(walkPhase)) * 0.08;
    const headThrust = lunge * 0.32;
    const tuskLift = lunge * 0.28;
    // Barrel torso + bristled ridge
    box(0, 0.72 + bob, 0, 0.82, 0.72, 1.48, fur);
    box(0, 1.12 + bob + lunge * 0.08, 0.08, 0.26, 0.20 + lunge * 0.08, 1.14, dark);
    // Head + snout + slashing upward tusks + blazing angry eyes
    box(0, 0.76 + bob + tuskLift * 0.5, 0.90 + headThrust, 0.58, 0.54, 0.60, fur);
    box(0, 0.64 + bob + tuskLift * 0.6, 1.24 + headThrust, 0.34, 0.26, 0.26, [0.46, 0.30, 0.24]);
    box(-0.24, 0.72 + bob + tuskLift, 1.26 + headThrust, 0.10, 0.28 + lunge * 0.16, 0.12, tusk, 0.15 + lunge * 0.45);
    box(0.24, 0.72 + bob + tuskLift, 1.26 + headThrust, 0.10, 0.28 + lunge * 0.16, 0.12, tusk, 0.15 + lunge * 0.45);
    box(-0.18, 0.88 + bob + tuskLift * 0.5, 1.16 + headThrust, 0.09, 0.09, 0.07, angryEye, eyeEm);
    box(0.18, 0.88 + bob + tuskLift * 0.5, 1.16 + headThrust, 0.09, 0.09, 0.07, angryEye, eyeEm);
    // Ears + 4 sturdy legs (front legs pawing up during gore charge) + tail
    box(-0.26, 1.04 + bob + tuskLift * 0.4, 0.80 + headThrust * 0.6, 0.16, 0.20, 0.10, dark);
    box(0.26, 1.04 + bob + tuskLift * 0.4, 0.80 + headThrust * 0.6, 0.16, 0.20, 0.10, dark);
    box(-0.26, 0.26 + lunge * 0.26, 0.46 + step + lunge * 0.36, 0.18, 0.52, 0.18, dark);
    box(0.26, 0.26 + lunge * 0.26, 0.46 - step + lunge * 0.36, 0.18, 0.52, 0.18, dark);
    box(-0.26, 0.26 - lunge * 0.12, -0.46 - step, 0.18, 0.52, 0.18, dark);
    box(0.26, 0.26 - lunge * 0.12, -0.46 + step, 0.18, 0.52, 0.18, dark);
    box(0, 0.76 + bob, -0.82, 0.10, 0.10, 0.28, dark);
  } else if (kind === "wolf") {
    const coat = [0.42, 0.44, 0.49], light = [0.66, 0.68, 0.72], fang = [0.98, 0.98, 0.95];
    const bob = Math.abs(Math.sin(walkPhase)) * 0.12;
    const jawDrop = lunge * 0.22;
    const headFwd = lunge * 0.28;
    // Lean predator torso (rears up slightly on pounce)
    box(0, 0.74 + bob + lunge * 0.14, 0, 0.54, 0.50, 1.34, coat);
    // Fierce head + upper snout + snapping open lower jaw + bared white fangs!
    box(0, 0.92 + bob + lunge * 0.22, 0.78 + headFwd, 0.42, 0.38, 0.52, coat);
    box(0, 0.90 + bob + lunge * 0.24, 1.12 + headFwd, 0.24, 0.14, 0.34, light);
    box(0, 0.78 + bob + lunge * 0.20 - jawDrop, 1.10 + headFwd, 0.20, 0.10, 0.30, [0.58, 0.22, 0.24]);
    if (lunge > 0.08) {
      // Bared upper & lower fangs flashing during pounce bite!
      box(-0.08, 0.82 + bob + lunge * 0.22, 1.24 + headFwd, 0.05, 0.12, 0.05, fang, 0.85);
      box(0.08, 0.82 + bob + lunge * 0.22, 1.24 + headFwd, 0.05, 0.12, 0.05, fang, 0.85);
      box(-0.07, 0.80 + bob + lunge * 0.18 - jawDrop, 1.22 + headFwd, 0.04, 0.10, 0.04, fang, 0.85);
      box(0.07, 0.80 + bob + lunge * 0.18 - jawDrop, 1.22 + headFwd, 0.04, 0.10, 0.04, fang, 0.85);
    }
    box(-0.15, 1.18 + bob + lunge * 0.24, 0.72 + headFwd, 0.11, 0.22, 0.08, coat);
    box(0.15, 1.18 + bob + lunge * 0.24, 0.72 + headFwd, 0.11, 0.22, 0.08, coat);
    box(-0.13, 0.98 + bob + lunge * 0.24, 1.00 + headFwd, 0.08, 0.07, 0.06, angryEye, eyeEm);
    box(0.13, 0.98 + bob + lunge * 0.24, 1.00 + headFwd, 0.08, 0.07, 0.06, angryEye, eyeEm);
    // Front legs lunge aggressively forward & upward with claw swipe!
    box(-0.22, 0.30 + lunge * 0.48, 0.44 + step + lunge * 0.54, 0.14, 0.62, 0.14, light);
    box(0.22, 0.30 + lunge * 0.48, 0.44 - step + lunge * 0.54, 0.14, 0.62, 0.14, light);
    if (lunge > 0.12) {
      box(-0.22, 0.58 + lunge * 0.44, 0.98 + lunge * 0.35, 0.16, 0.08, 0.20, fang, 0.75);
      box(0.22, 0.58 + lunge * 0.44, 0.98 + lunge * 0.35, 0.16, 0.08, 0.20, fang, 0.75);
    }
    box(-0.18, 0.30 - lunge * 0.16, -0.44 - step - lunge * 0.18, 0.13, 0.60, 0.13, light);
    box(0.18, 0.30 - lunge * 0.16, -0.44 + step - lunge * 0.18, 0.13, 0.60, 0.13, light);
    box(step * 0.4, 0.76 + bob + lunge * 0.10, -0.84, 0.16, 0.16, 0.62, light);
  } else if (kind === "stag" || kind === "deer") {
    const isWhite = kind === "stag";
    const coat = isWhite ? [0.92, 0.95, 0.98] : [0.64, 0.42, 0.24];
    const antler = isWhite ? [0.76, 0.94, 1.0] : [0.46, 0.34, 0.20];
    const bob = Math.abs(Math.sin(walkPhase)) * 0.14;
    box(0, 1.12 + bob, 0, 0.60, 0.62, 1.56, coat, isWhite ? 0.18 : 0);
    box(0, 1.62 + bob, 0.68, 0.30, 0.66, 0.34, coat, isWhite ? 0.18 : 0);
    box(0, 1.98 + bob, 0.86, 0.36, 0.34, 0.52, coat, isWhite ? 0.18 : 0);
    // Antlers
    box(-0.24, 2.38 + bob, 0.76, 0.08, 0.56, 0.08, antler, isWhite ? 0.55 : 0);
    box(0.24, 2.38 + bob, 0.76, 0.08, 0.56, 0.08, antler, isWhite ? 0.55 : 0);
    box(-0.42, 2.54 + bob, 0.76, 0.34, 0.08, 0.08, antler, isWhite ? 0.55 : 0);
    box(0.42, 2.54 + bob, 0.76, 0.34, 0.08, 0.08, antler, isWhite ? 0.55 : 0);
    // Legs
    box(-0.22, 0.46, 0.52 + step, 0.13, 0.92, 0.13, coat);
    box(0.22, 0.46, 0.52 - step, 0.13, 0.92, 0.13, coat);
    box(-0.22, 0.46, -0.52 - step, 0.13, 0.92, 0.13, coat);
    box(0.22, 0.46, -0.52 + step, 0.13, 0.92, 0.13, coat);
  } else if (kind === "gator") {
    const sway = Math.sin(walkPhase) * 0.16;
    const jawGape = lunge * 0.34;
    box(0, 0.30, 0, 0.86, 0.36, 1.85, [0.16, 0.29, 0.14]);
    box(0, 0.50, 0.05, 0.42, 0.12, 1.48, [0.11, 0.22, 0.10]);
    // Upper jaw tilts/lifts up & lower jaw drops open with gleaming jagged teeth during snap!
    box(0, 0.36 + jawGape * 0.85, 1.34, 0.54, 0.16, 1.02, [0.18, 0.31, 0.15]);
    box(0, 0.22 - jawGape * 0.25, 1.32, 0.50, 0.12, 0.96, [0.22, 0.34, 0.17]);
    if (lunge > 0.08) {
      for (const tz of [1.10, 1.36, 1.62]) {
        box(-0.21, 0.28 + jawGape * 0.45, tz, 0.06, 0.14, 0.06, [0.98, 0.97, 0.92], 0.85);
        box(0.21, 0.28 + jawGape * 0.45, tz, 0.06, 0.14, 0.06, [0.98, 0.97, 0.92], 0.85);
      }
      box(0, 0.28 + jawGape * 0.18, 1.30, 0.36, 0.10, 0.72, [0.64, 0.16, 0.18], 0.4);
    }
    box(-0.18, 0.48 + jawGape * 0.4, 0.96, 0.11, 0.09, 0.11, angryEye, eyeEm);
    box(0.18, 0.48 + jawGape * 0.4, 0.96, 0.11, 0.09, 0.11, angryEye, eyeEm);
    box(sway, 0.24, -1.45, 0.38, 0.22, 1.45, [0.15, 0.26, 0.13]);
  }
  void nowSec;
}

export function addTreeTargetMesh(mb, t, nowSec) {
  const sway = t.swayAmp ? Math.sin(nowSec * t.swayFreq + t.phase) * t.swayAmp : 0;
  const x = t.wx + sway;
  const y = t.wy;
  const z = t.wz;
  const groundY = t.groundY !== undefined ? t.groundY : (y - 6.5);
  const branchY = y + 2.2;
  const trunkX = t.wx + 2.6;
  const trunkH = Math.max(4.5, branchY - groundY + 1.8);

  // Real 3D Tree Trunk, Canopy Crown & Overhanging Branch directly holding the hanging target!
  const barkCol = t.propKind === "nest" ? [0.24, 0.18, 0.14] : [0.30, 0.19, 0.11];
  const leafCol = t.propKind === "nest" ? [0.14, 0.36, 0.24] : [0.16, 0.42, 0.20];
  mb.addBox(trunkX, groundY + trunkH * 0.5, z, 0.72, trunkH, 0.72, barkCol);
  mb.addPyramid(trunkX, groundY + trunkH - 1.2, z, 3.2, 4.8, 6, leafCol);
  // Horizontal overhanging branch from trunk out to hanging point
  mb.addBox(t.wx + 1.3, branchY, z, 2.8, 0.28, 0.28, barkCol);
  // Rope tether down from branch to hanging target
  mb.addBox(x, (branchY + y) * 0.5, z, 0.08, Math.max(0.8, branchY - y), 0.08, [0.76, 0.64, 0.38], 0.25);

  if (t.propKind === "pouch") {
    mb.addSphere(x, y, z, 0.56, 0.62, 0.56, [0.86, 0.62, 0.22], 0.48);
    mb.addBox(x, y + 0.56, z, 0.34, 0.20, 0.34, [1.0, 0.88, 0.36], 0.90);
  } else if (t.propKind === "nest") {
    mb.addSphere(x, y, z, 0.64, 0.70, 0.64, [0.24, 0.86, 0.52], 0.75);
    mb.addSphere(x, y - 0.12, z, 0.38, 0.38, 0.38, [0.74, 1.0, 0.38], 1.25);
  } else if (t.propKind === "moving_beacon") {
    mb.addBox(x, y, z, 0.52, 0.66, 0.52, [1.0, 0.46, 0.18], 1.3, nowSec * 1.4);
    mb.addBox(x, y + 0.42, z, 0.62, 0.14, 0.62, [1.0, 0.90, 0.45], 0.75);
  } else {
    mb.addBox(x, y, z, 0.58, 0.76, 0.58, [1.0, 0.72, 0.20], 1.2, nowSec * 0.8);
    mb.addBox(x, y + 0.46, z, 0.70, 0.15, 0.70, [0.24, 0.20, 0.18]);
    mb.addBox(x, y - 0.46, z, 0.70, 0.15, 0.70, [0.24, 0.20, 0.18]);
  }
}

export function addArrowMesh(mb, a, isEnemy = false) {
  const vx = a.vx, vy = a.vy, vz = a.vz;
  const len = Math.hypot(vx, vy, vz) || 1;
  const dx = vx / len, dy = vy / len, dz = vz / len;
  const shaftLen = isEnemy ? 1.05 : 1.15;
  const tx = a.x - dx * shaftLen, ty = a.y - dy * shaftLen, tz = a.z - dz * shaftLen;
  const col = isEnemy ? [1.0, 0.32, 0.22] : a.explosive ? [1.0, 0.56, 0.18] : a.legendary ? [1.0, 0.88, 0.36] : [0.94, 0.86, 0.62];
  const em = isEnemy ? 1.2 : a.explosive ? 1.65 : a.legendary ? 1.35 : 0.45;
  const r = isEnemy ? 0.065 : a.explosive ? 0.072 : 0.055;
  // Simple crisp 3D arrow bolt
  mb.pushTri([a.x, a.y + r, a.z], [tx, ty + r, tz], [tx, ty - r, tz], col, em);
  mb.pushTri([a.x, a.y - r, a.z], [a.x, a.y + r, a.z], [tx, ty - r, tz], col, em);
  mb.pushTri([a.x + r, a.y, a.z], [tx + r, ty, tz], [tx - r, ty, tz], col, em);
  mb.pushTri([a.x - r, a.y, a.z], [a.x + r, a.y, a.z], [tx - r, ty, tz], col, em);
  // Glowing arrowhead tip (fiery ember bulb for Explosive Arrows!)
  const tipSize = a.explosive ? r * 3.6 : r * 2.2;
  mb.addBox(a.x, a.y, a.z, tipSize, tipSize, tipSize, isEnemy ? [1.0, 0.6, 0.3] : a.explosive ? [1.0, 0.36, 0.08] : [0.75, 0.96, 1.0], a.explosive ? 2.0 : 1.1);
}

// 3D Held Weapon Mesh for Fighting NPCs & Villagers (Sword, Bow, Staff, Fists)
export function addNpcWeaponMesh(mb, npc, nowSec) {
  const w = npc.weapon || "fists";
  const cos = Math.cos(npc.yaw), sin = Math.sin(npc.yaw);
  const swing = npc.swingAnim > 0 ? Math.sin((npc.swingAnim / 0.28) * Math.PI) : 0;
  const pt = (lx, ly, lz) => [npc.wx + lx * cos + lz * sin, npc.wy + ly, npc.wz - lx * sin + lz * cos];
  const box = (lx, ly, lz, sx, sy, sz, col, em = 0, rotExtra = 0) => {
    const [ax, ay, az] = pt(lx, ly, lz);
    mb.addBox(ax, ay, az, sx, sy, sz, col, em, -npc.yaw + rotExtra);
  };

  if (w === "sword") {
    const fwd = 0.55 + swing * 0.55;
    const hY = 1.48 - swing * 0.22;
    box(0.54, hY, fwd, 0.10, 0.24, 0.10, [0.36, 0.24, 0.14]);                    // grip
    box(0.54, hY + 0.16, fwd + 0.04, 0.34, 0.08, 0.10, [0.82, 0.68, 0.26], 0.2); // crossguard
    box(0.54, hY + 0.66, fwd + 0.14 + swing * 0.25, 0.10, 1.05, 0.18, [0.84, 0.89, 0.96], 0.25); // steel blade
  } else if (w === "bow") {
    // Held vertical bow + glowing readied arrow aimed forward
    box(0.46, 1.62, 0.62, 0.09, 1.28, 0.12, [0.58, 0.36, 0.18]);
    box(0.46, 2.22, 0.48, 0.08, 0.28, 0.18, [0.52, 0.32, 0.16]);
    box(0.46, 1.02, 0.48, 0.08, 0.28, 0.18, [0.52, 0.32, 0.16]);
    box(0.46, 1.62, 0.36, 0.03, 1.15, 0.03, [0.90, 0.88, 0.80]);
    box(0.46, 1.62, 0.72, 0.06, 0.06, 0.95, [1.0, 0.48, 0.22], 0.9);
  } else if (w === "staff") {
    const fwd = 0.52 + swing * 0.48;
    box(0.54, 1.45, fwd, 0.10, 2.35, 0.10, [0.40, 0.26, 0.14]);
    box(0.54, 2.66, fwd, 0.24, 0.26, 0.24, [0.35, 0.92, 1.0], 0.95);
  } else {
    // Brawling fists jabbing alternately!
    const jabL = Math.max(0, Math.sin(nowSec * 11)) * 0.32 + swing * 0.35;
    const jabR = Math.max(0, -Math.sin(nowSec * 11)) * 0.32 + swing * 0.35;
    box(-0.46, 1.48, 0.42 + jabL, 0.22, 0.22, 0.26, [0.82, 0.64, 0.50], 0.1);
    box(0.46, 1.48, 0.42 + jabR, 0.22, 0.22, 0.26, [0.82, 0.64, 0.50], 0.1);
  }
}

// ---------------------------------------------------------------------------
// Ray-Segment vs Sphere Intersection (for crisp, zero-tunneling arrow hits)
// ---------------------------------------------------------------------------
export function segmentHitsSphere(ax, ay, az, bx, by, bz, cx, cy, cz, radius) {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const acx = cx - ax, acy = cy - ay, acz = cz - az;
  const abLen2 = abx * abx + aby * aby + abz * abz || 1e-6;
  const t = Math.max(0, Math.min(1, (acx * abx + acy * aby + acz * abz) / abLen2));
  const px = ax + abx * t, py = ay + aby * t, pz = az + abz * t;
  const d2 = (px - cx) ** 2 + (py - cy) ** 2 + (pz - cz) ** 2;
  return d2 <= radius * radius;
}

// ---------------------------------------------------------------------------
// Entity Factory Helpers
// ---------------------------------------------------------------------------
export function makeEnemyEntity(id, opts) {
  const {
    kind, name, wx, wy, wz, hp, maxHp = hp, speed = 5.5,
    damage = 10, attackRange = 2.6, isArcher = false, isAnimal = false,
    aggroRange = 30, missionId = null, model = "soldier",
    fleeWhenHit = false, isSprinter = false, sprintLoop = null,
    height = 2.6, hitRadius = 1.05, headY = 2.2, headRadius = 0.52,
    coinDrop = 0, meatDrop = 0, isBoss = false, isHostileVillager = false,
    protectMissionId = null, escortMissionId = null,
    ...extra
  } = opts;
  return {
    ...extra,
    id, kind, name, wx, wy, wz,
    homeX: wx, homeZ: wz,
    targetX: wx, targetZ: wz,
    yaw: Math.random() * Math.PI * 2,
    hp, maxHp, speed, damage, attackRange,
    isArcher, isAnimal, aggroRange, missionId, model,
    fleeWhenHit, isSprinter, sprintLoop, sprintIdx: 0,
    height, hitRadius, headY, headRadius,
    coinDrop, meatDrop, isBoss, isHostileVillager,
    protectMissionId, escortMissionId,
    state: "idle", // idle | chase | flee | attack | dead
    wait: 0.5 + Math.random() * 1.8,
    walkPhase: Math.random() * 6.28,
    attackCooldown: 0.6 + Math.random() * 0.8,
    hitFlash: 0,
    respawnTimer: 0,
    isWild: !missionId && !isHostileVillager,
  };
}
