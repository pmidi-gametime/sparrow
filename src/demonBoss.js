// SPARROW — Mirehollow Monolith Ethereal Boss: MALVEX, THE FLOATING DEMON SPIRIT
// Self-contained 3-phase ethereal boss battle simulation & 3D WebGL geometry builder.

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

export function createDemonBossSession() {
  return {
    t: 0,
    finished: false,
    victory: false,
    disintegrating: false,
    disintegrateT: 0,
    disintegrateDuration: 2.8,
    disintegrateParticles: [],
    boss: {
      name: "MALVEX, THE FLOATING DEMON SPIRIT",
      hp: 460,
      maxHp: 460,
      phase: 1,              // 1: Stalk & Orbs, 2: Soul-Lantern Barrier, 3: Hellfire Rage
      phase2Triggered: false,
      phase3Triggered: false,
      shielded: false,
      stunTimer: 0,
      hitFlash: 0,
      x: 0, y: 12.5, z: -32,
      yaw: 0,
      orbitAng: 0,
      attackCd: 2.4,
      castAnim: 0,
    },
    lanterns: [],            // Phase 2 orbiting Cursed Soul-Lanterns shielding Malvex
    orbs: [],                // Incoming fiery Spirit Orbs (dodge OR shoot them out of the sky!)
    arrows: [],
    bursts: [],
    orbsShotDown: 0,
  };
}

function spawnSoulLanterns(session) {
  session.boss.shielded = true;
  session.lanterns = [];
  for (let i = 0; i < 3; i++) {
    session.lanterns.push({
      id: `soul_lantern_${i}`,
      ang0: (i / 3) * Math.PI * 2,
      r: 7.5,
      yOff: -0.5 + (i % 2) * 2.2,
      alive: true,
      x: 0, y: 10, z: -30,
    });
  }
}

export function powerSurgeDemonSession(session) {
  if (!session || session.finished || session.disintegrating) return 0;
  const cleared = session.orbs.length;
  for (const o of session.orbs) {
    session.bursts.push({ x: o.x, y: o.y, z: o.z, t: 0, col: [0.36, 0.96, 1.0], scale: 2.2 });
  }
  session.orbs = [];
  session.orbsShotDown += cleared;
  return cleared;
}

export function updateDemonBossSession(session, rawDt, worldDt, nowSec, player, bowStats, hooks) {
  if (!session || session.finished) return;

  // Dramatic 2.8-second Boss Particle Disintegration Victory Animation before the Victory Modal!
  if (session.disintegrating) {
    session.disintegrateT += rawDt;
    const dt = rawDt;
    for (const p of session.disintegrateParticles) {
      if (session.disintegrateT < p.delay) continue;
      p.age += dt;
      // Swirl outward & rise up into cosmic stardust
      const ang = Math.atan2(p.vx, p.vz) + p.swirl * dt;
      const spd = Math.hypot(p.vx, p.vz) * (1 - Math.min(0.6, dt * 0.55));
      p.vx = Math.sin(ang) * spd;
      p.vz = Math.cos(ang) * spd;
      p.vy += 2.6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.rotSpd * dt;
    }
    for (let i = session.bursts.length - 1; i >= 0; i--) {
      session.bursts[i].t += rawDt;
      if (session.bursts[i].t > 0.75) session.bursts.splice(i, 1);
    }
    if (session.disintegrateT >= session.disintegrateDuration) {
      session.disintegrating = false;
      session.finished = true;
      session.victory = true;
      session.arrows = [];
      session.bursts = [];
      session.orbs = [];
      session.lanterns = [];
      session.disintegrateParticles = [];
      if (hooks.onVictory) hooks.onVictory(session);
    }
    return;
  }

  session.t += worldDt;
  const b = session.boss;
  if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - rawDt * 4.5);
  if (b.castAnim > 0) b.castAnim = Math.max(0, b.castAnim - rawDt * 2.4);

  // Phase transitions
  const hpRatio = b.hp / b.maxHp;
  if (!b.phase2Triggered && hpRatio <= 0.65) {
    b.phase2Triggered = true;
    b.phase = 2;
    spawnSoulLanterns(session);
    if (hooks.onToast) hooks.onToast("🔥 PHASE II: Malvex raises a Soul-Barrier! Shatter all 3 orbiting Soul-Lanterns to stun it!");
    if (hooks.onPhaseShift) hooks.onPhaseShift(2);
  } else if (!b.phase3Triggered && hpRatio <= 0.30) {
    b.phase3Triggered = true;
    b.phase = 3;
    b.shielded = false;
    session.lanterns = [];
    if (hooks.onToast) hooks.onToast("⚡ FINAL PHASE: Malvex ignites in Hellfire Rage! Dodge or shoot its twin Spirit Orbs!");
    if (hooks.onPhaseShift) hooks.onPhaseShift(3);
  }

  // Boss Floating Movement
  if (b.stunTimer > 0) {
    b.stunTimer = Math.max(0, b.stunTimer - worldDt);
    b.y = 8.2 + Math.sin(nowSec * 6) * 0.35; // Sinks low & vulnerable while stunned!
  } else {
    const spd = b.phase === 3 ? 0.68 : b.phase === 2 ? 0.44 : 0.36;
    b.orbitAng += worldDt * spd;
    const dist = b.phase === 3 ? 28 + Math.sin(b.orbitAng * 2.1) * 7 : 33 + Math.sin(b.orbitAng * 1.4) * 5;
    b.x = Math.sin(b.orbitAng) * dist * 0.85;
    b.z = -Math.abs(Math.cos(b.orbitAng)) * dist * 0.72 - 14;
    b.y = (b.phase === 3 ? 11.5 : 12.2) + Math.sin(b.orbitAng * 2.3) * 3.2;
  }
  b.yaw = Math.atan2(player.x - b.x, player.z - b.z);

  // Update Phase 2 Orbiting Cursed Soul-Lanterns
  for (const lt of session.lanterns) {
    if (!lt.alive) continue;
    const a = lt.ang0 + session.t * 1.35;
    lt.x = b.x + Math.cos(a) * lt.r;
    lt.z = b.z + Math.sin(a) * lt.r;
    lt.y = b.y + lt.yOff + Math.sin(nowSec * 3.0 + lt.ang0) * 0.9;
  }

  // Boss Attack — Hurls glowing Spirit Orbs toward Sparrow!
  if (b.stunTimer <= 0) {
    b.attackCd -= worldDt;
    if (b.attackCd <= 0) {
      b.castAnim = 1.0;
      const volley = b.phase === 3 ? 2 : 1;
      b.attackCd = b.phase === 3 ? 2.1 : b.phase === 2 ? 2.5 : 2.7;
      for (let v = 0; v < volley; v++) {
        const sx = b.x + (v === 0 ? -2.2 : 2.2);
        const sy = b.y + 0.5;
        const sz = b.z + 1.2;
        const leadX = player.x + (volley === 2 ? (v === 0 ? -1.4 : 1.4) : 0);
        const dx = leadX - sx, dy = (player.y - 0.3) - sy, dz = player.z - sz;
        const d = Math.hypot(dx, dy, dz) || 1;
        const orbSpd = b.phase === 3 ? 21 : 16.5;
        session.orbs.push({
          x: sx, y: sy, z: sz,
          vx: (dx / d) * orbSpd, vy: (dy / d) * orbSpd, vz: (dz / d) * orbSpd,
          r: 1.05, life: 5.0,
        });
      }
      if (hooks.onBossCast) hooks.onBossCast();
    }
  }

  // Update Incoming Spirit Orbs (player can dodge OR shoot them down!)
  for (let i = session.orbs.length - 1; i >= 0; i--) {
    const o = session.orbs[i];
    o.x += o.vx * worldDt;
    o.y += o.vy * worldDt;
    o.z += o.vz * worldDt;
    o.life -= worldDt;
    if (Math.hypot(o.x - player.x, o.y - (player.y - 0.5), o.z - player.z) <= o.r + 0.9) {
      session.orbs.splice(i, 1);
      session.bursts.push({ x: o.x, y: o.y, z: o.z, t: 0, col: [1.0, 0.22, 0.32], scale: 2.0 });
      if (hooks.onPlayerHit) hooks.onPlayerHit(b.phase === 3 ? 22 : 16);
      continue;
    }
    if (o.life <= 0) session.orbs.splice(i, 1);
  }

  // Update Player Arrows & Swept Collision
  for (let i = session.arrows.length - 1; i >= 0; i--) {
    const a = session.arrows[i];
    const sub = 3, sdt = worldDt / sub;
    let consumed = false;
    for (let s = 0; s < sub && !consumed; s++) {
      const px = a.x, py = a.y, pz = a.z;
      a.vy -= a.gravity * sdt;
      a.x += a.vx * sdt; a.y += a.vy * sdt; a.z += a.vz * sdt;
      a.age += sdt;

      // 1. Shoot incoming Spirit Orbs out of the air!
      for (let oi = session.orbs.length - 1; oi >= 0; oi--) {
        const o = session.orbs[oi];
        if (segHitsSphere(px, py, pz, a.x, a.y, a.z, o.x, o.y, o.z, o.r + 0.65)) {
          session.orbs.splice(oi, 1);
          session.orbsShotDown++;
          session.bursts.push({ x: o.x, y: o.y, z: o.z, t: 0, col: [0.42, 0.98, 1.0], scale: 1.9 });
          if (hooks.onHit) hooks.onHit(true, "ORB DEFLECTED!", o.x, o.y, o.z);
          consumed = true;
          break;
        }
      }
      if (consumed) break;

      // 2. Phase 2 Orbiting Cursed Soul-Lanterns!
      for (const lt of session.lanterns) {
        if (!lt.alive) continue;
        if (segHitsSphere(px, py, pz, a.x, a.y, a.z, lt.x, lt.y, lt.z, 1.95)) {
          lt.alive = false;
          session.bursts.push({ x: lt.x, y: lt.y, z: lt.z, t: 0, col: [0.95, 0.42, 1.0], scale: 2.4 });
          const left = session.lanterns.filter((x) => x.alive).length;
          if (hooks.onHit) hooks.onHit(true, left > 0 ? `SOUL-LANTERN SHATTERED (${3 - left}/3)` : "BARRIER BROKEN — STUNNED!", lt.x, lt.y, lt.z);
          if (left === 0) {
            b.shielded = false;
            b.stunTimer = 5.0;
            b.hitFlash = 1.0;
            if (hooks.onToast) hooks.onToast("★ BARRIER SHATTERED! Malvex is STUNNED — unload into its Soul-Core!");
          }
          consumed = true;
          break;
        }
      }
      if (consumed) break;

      // 3. Boss Head / Heart-Core (CRIT!) & Spectral Body
      const headHit = segHitsSphere(px, py, pz, a.x, a.y, a.z, b.x, b.y + 2.35, b.z, 1.75);
      const heartHit = !headHit && segHitsSphere(px, py, pz, a.x, a.y, a.z, b.x, b.y + 0.35, b.z, 1.45);
      const bodyHit = !headHit && !heartHit && segHitsSphere(px, py, pz, a.x, a.y, a.z, b.x, b.y + 0.2, b.z, 3.25);

      if (headHit || heartHit || bodyHit) {
        if (b.shielded) {
          b.hitFlash = 0.6;
          if (hooks.onShieldBlock) hooks.onShieldBlock("SHIELDED! SHOOT SOUL-LANTERNS!", b.x, b.y + 2.5, b.z);
        } else {
          const isCrit = headHit || heartHit;
          const stunMult = b.stunTimer > 0 ? 1.35 : 1.0;
          const blastBonus = a.explosive ? 65 : 0;
          const dmg = Math.max(12, Math.round(a.damage * (isCrit ? bowStats.critMult : 1.0) * stunMult) + blastBonus);
          b.hp = Math.max(0, b.hp - dmg);
          b.hitFlash = 1.0;
          session.bursts.push({ x: a.x, y: a.y, z: a.z, t: 0, col: a.explosive ? [1.0, 0.45, 0.14] : isCrit ? [1.0, 0.88, 0.34] : [1.0, 0.32, 0.45], scale: a.explosive ? 3.8 : isCrit ? 2.4 : 1.6 });
          if (a.explosive && hooks.onExplode) hooks.onExplode(a.x, a.y, a.z);
          if (hooks.onHit) hooks.onHit(isCrit || a.explosive, a.explosive ? `💥 BOOM -${dmg}!` : isCrit ? `CRIT -${dmg}!` : `-${dmg}`, a.x, a.y + 0.8, a.z);
          if (b.hp <= 0) {
            // Trigger 2.8-second disintegration particle animation before Victory Modal!
            session.disintegrating = true;
            session.disintegrateT = 0;
            session.orbs = [];
            session.lanterns = [];
            session.arrows = [];
            b.shielded = false;
            b.hitFlash = 1.0;
            session.bursts.push({ x: b.x, y: b.y + 0.8, z: b.z, t: 0, col: [0.42, 0.98, 1.0], scale: 5.5 });
            session.bursts.push({ x: b.x, y: b.y + 1.4, z: b.z, t: 0, col: [1.0, 0.88, 0.36], scale: 4.2 });
            const palette = [
              [1.0, 0.88, 0.38], [0.36, 0.96, 1.0], [0.96, 0.24, 0.48], [0.76, 0.32, 1.0], [1.0, 0.98, 0.92],
            ];
            session.disintegrateParticles = [];
            for (let k = 0; k < 120; k++) {
              const a = (k / 120) * Math.PI * 2 * 5 + (k % 7) * 0.3;
              const elev = ((k % 13) - 6) * 0.85;
              const rOff = (k % 5) * 0.65;
              const spd = 5.5 + (k % 9) * 2.2;
              session.disintegrateParticles.push({
                x: b.x + Math.cos(a) * rOff,
                y: b.y + elev,
                z: b.z + Math.sin(a) * rOff,
                vx: Math.cos(a) * spd,
                vy: ((k % 11) - 3) * 1.65,
                vz: Math.sin(a) * spd,
                swirl: (k % 2 ? 1 : -1) * (1.2 + (k % 4) * 0.4),
                size: 0.28 + (k % 5) * 0.14,
                col: palette[k % palette.length],
                rot: a,
                rotSpd: 3.5 + (k % 5) * 1.1,
                delay: k < 40 ? 0.0 : k < 85 ? 0.28 : 0.55,
                age: 0,
              });
            }
            if (hooks.onBossDisintegrate) hooks.onBossDisintegrate(session);
          }
        }
        consumed = true;
        break;
      }
    }
    if (consumed || a.age > 4.5 || Math.hypot(a.x, a.y, a.z) > 220) {
      session.arrows.splice(i, 1);
    }
  }

  // Update Bursts
  for (let i = session.bursts.length - 1; i >= 0; i--) {
    session.bursts[i].t += rawDt;
    if (session.bursts[i].t > 0.6) session.bursts.splice(i, 1);
  }
}

// ---------------------------------------------------------------------------
// 3D Meshes — Haunted Ethereal Abyss Arena + Floating Demon Spirit Boss!
// ---------------------------------------------------------------------------
export function buildDemonBossMeshes(dyn, session, nowSec) {
  const b = session.boss;
  const rage = b.phase === 3;
  const accent = rage ? [1.0, 0.56, 0.16] : [0.88, 0.20, 0.42];
  const auraCol = rage ? [1.0, 0.84, 0.30] : [0.68, 0.24, 1.0];

  // 1. Floating Obsidian Sanctuary Combat Platform (r = 8.4m — plenty of room to strafe & dodge!)
  dyn.addDisc(0, 0, 0, 8.4, 8.4, 10, [0.11, 0.08, 0.16], 0.25);
  dyn.addDisc(0, 0.05, 0, 8.6, 8.6, 10, accent, 0.95);
  dyn.addDisc(0, 0.09, 0, 7.6, 7.6, 10, [0.10, 0.08, 0.14], 0.18);
  // 5 Low Glowing Rune Braziers around perimeter
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const bx = Math.cos(a) * 7.5, bz = Math.sin(a) * 7.5;
    dyn.addBox(bx, 0.55, bz, 0.55, 1.1, 0.55, [0.18, 0.12, 0.22], 0.25);
    dyn.addPyramid(bx, 1.15 + Math.sin(nowSec * 4 + i) * 0.14, bz, 0.30, 0.72, 4, accent, 1.65);
  }

  // 2. Haunted Abyss Backdrop: Ring of Floating Shattered Cyan-Crimson Monoliths!
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + nowSec * 0.025;
    const r = 68 + (i % 3) * 14;
    const mx = Math.cos(a) * r, mz = Math.sin(a) * r;
    const my = 4 + Math.sin(nowSec * 0.8 + i) * 3.5;
    dyn.addBox(mx, my, mz, 3.2, 22 + (i % 3) * 7, 3.2, [0.14, 0.10, 0.22], 0.22, a);
    dyn.addBox(mx, my + 4, mz, 3.45, 1.6, 3.45, i % 2 ? [0.24, 0.90, 0.95] : accent, 1.45, a);
  }

  // 3. MALVEX — THE FLOATING DEMON SPIRIT! (Shudders & dissolves during initial 0.65s of disintegration!)
  const showBossMesh = b.hp > 0 || (session.disintegrating && session.disintegrateT < 0.65);
  if (showBossMesh) {
    const disU = session.disintegrating ? session.disintegrateT / 0.65 : 0;
    const jx = session.disintegrating ? Math.sin(nowSec * 65) * 0.65 * disU : 0;
    const jy = session.disintegrating ? Math.cos(nowSec * 52) * 0.45 * disU : 0;
    const bx0 = b.x + jx, by0 = b.y + jy, bz0 = b.z;
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
    const toW = (lx, ly, lz) => [bx0 + lx * c + lz * s, by0 + ly, bz0 - lx * s + lz * c];
    const em = (b.hitFlash > 0 || session.disintegrating) ? 2.0 : 1.3;
    const bodyCol = session.disintegrating
      ? [1.0, 0.92 - disU * 0.2, 0.85 + disU * 0.15]
      : b.hitFlash > 0 ? [1.0, 0.95, 0.85] : b.stunTimer > 0 ? [0.46, 0.64, 0.95] : [0.16, 0.07, 0.22];
    const coreCol = session.disintegrating ? [0.42, 0.98, 1.0] : rage ? [1.0, 0.86, 0.28] : [1.0, 0.24, 0.44];

    // Tapered Spectral Floating Torso & Wispy Tail (no legs — ghostly floating demon!)
    dyn.addPyramid(bx0, by0 - 0.2, bz0, 2.2 * (1 - disU * 0.3), 3.2 * (1 - disU * 0.25), 6, bodyCol, session.disintegrating ? 2.0 : 0.55);
    dyn.addPyramid(bx0, by0 - 0.2, bz0, 2.0 * (1 - disU * 0.4), -4.4 + Math.sin(nowSec * 5) * 0.4, 6, session.disintegrating ? [0.42, 0.98, 1.0] : [0.28, 0.08, 0.34], session.disintegrating ? 2.0 : 0.95);

    // Blazing Exposed Soul-Core Heart (CRIT Weak-Point!)
    const heart = toW(0, 0.45, 1.25);
    const hpPulse = 1 + Math.sin(nowSec * 8) * 0.16;
    dyn.addSphere(heart[0], heart[1], heart[2], 0.92 * hpPulse, 1.05 * hpPulse, 0.82 * hpPulse, coreCol, 2.0);

    // Towering Horned Demon Skull / Mask + Blazing Eyes!
    const head = toW(0, 2.55, 0.35);
    dyn.addSphere(head[0], head[1], head[2], 1.25, 1.45, 1.25, b.hitFlash > 0 ? [1.0, 0.92, 0.8] : [0.24, 0.10, 0.26], 0.85);
    for (const side of [-1, 1]) {
      // Blazing fiery demon eyes
      const eye = toW(side * 0.48, 2.75, 1.42);
      dyn.addSphere(eye[0], eye[1], eye[2], 0.26, 0.18, 0.22, [1.0, 0.92, 0.36], 2.0);
      // Giant curved demon horns!
      const h1 = toW(side * 1.15, 3.55, 0.1);
      dyn.addBox(h1[0], h1[1], h1[2], 0.48, 1.65, 0.48, [0.95, 0.32, 0.24], 1.4, -b.yaw + side * 0.45);
      const h2 = toW(side * 1.95, 4.65, -0.2);
      dyn.addPyramid(h2[0], h2[1], h2[2], 0.36, 1.45, 5, [1.0, 0.78, 0.30], 1.75);

      // Rippling Spectral Demon Wings (sweeping wide & eerie!)
      const wFlap = Math.sin(nowSec * (rage ? 6.5 : 3.8) + side * 0.3) * 1.3;
      const w1 = toW(side * 2.8, 1.5 + wFlap * 0.5, -0.8);
      dyn.addBox(w1[0], w1[1], w1[2], 3.2, 0.24, 1.9, accent, em, -b.yaw);
      const w2 = toW(side * 5.2, 2.1 + wFlap, -1.4);
      dyn.addBox(w2[0], w2[1], w2[2], 2.8, 0.18, 1.4, auraCol, em + 0.2, -b.yaw);

      // Floating Spectral Claw Hands (rise when casting Spirit Orbs!)
      const castLift = b.castAnim * 1.8;
      const hand = toW(side * 2.6, 0.3 + castLift + Math.sin(nowSec * 3.5 + side) * 0.4, 1.6);
      dyn.addSphere(hand[0], hand[1], hand[2], 0.58, 0.58, 0.58, coreCol, 1.8);
    }

    // Phase 2 Protective Violet Soul-Barrier Shell
    if (b.shielded) {
      for (let k = 0; k < 10; k++) {
        const ra = nowSec * 1.8 + (k / 10) * Math.PI * 2;
        dyn.addBox(b.x + Math.cos(ra) * 4.2, b.y + 0.8 + Math.sin(ra * 2) * 1.6, b.z + Math.sin(ra) * 4.2, 0.9, 1.8, 0.3, [0.76, 0.38, 1.0], 1.7, ra);
      }
    }
  }

  // 4. Phase 2 Orbiting Cursed Soul-Lanterns, Orbs, Player Arrows & Shatter Bursts (hidden once finished!)
  if (!session.finished) {
    for (const lt of session.lanterns) {
      if (!lt.alive) continue;
      dyn.addSphere(lt.x, lt.y, lt.z, 1.15, 1.15, 1.15, [0.92, 0.36, 1.0], 1.95);
      dyn.addPyramid(lt.x, lt.y + 1.0, lt.z, 0.65, 1.1, 4, [1.0, 0.86, 0.36], 1.7);
      dyn.addPyramid(lt.x, lt.y - 1.0, lt.z, 0.65, -1.1, 4, [1.0, 0.86, 0.36], 1.7);
    }

    // 5. Incoming Fiery Spirit Orbs
    for (const o of session.orbs) {
      const p = 1 + Math.sin(nowSec * 18) * 0.14;
      dyn.addSphere(o.x, o.y, o.z, o.r * p, o.r * p, o.r * p, [1.0, 0.22, 0.28], 2.0);
      dyn.addSphere(o.x, o.y, o.z, o.r * 0.55, o.r * 0.55, o.r * 0.55, [1.0, 0.94, 0.58], 2.0);
    }

    // 6. Player Arrows & Shatter Bursts (sleek arrow shafts so they never clip near-plane!)
    for (const a of session.arrows) {
      const yaw = Math.atan2(a.vx, a.vz);
      dyn.addBox(a.x, a.y, a.z, 0.048, 0.048, 1.12, [1.0, 0.92, 0.52], 1.65, -yaw);
    }
    for (const bu of session.bursts) {
      const u = bu.t / 0.6;
      if (u >= 1) continue;
      const spread = u * 4.8 * bu.scale;
      const sz = Math.max(0.06, (1 - u) * 0.58 * bu.scale);
      for (let k = 0; k < 8; k++) {
        const ka = (k / 8) * Math.PI * 2 + u * 2.2;
        const ky = ((k % 3) - 1) * spread * 0.6;
        dyn.addBox(bu.x + Math.cos(ka) * spread, bu.y + ky, bu.z + Math.sin(ka) * spread, sz, sz, sz, bu.col, 1.9);
      }
    }
  }

  // 7. Boss Disintegration Victory Animation (Shockwave Rings + 120 Spiraling Spirit Shards!)
  if (session.disintegrating) {
    const u = Math.min(1, session.disintegrateT / session.disintegrateDuration);
    if (u < 0.75) {
      const rRing = 2.0 + u * 36.0;
      const ringSz = Math.max(0.14, (1 - u / 0.75) * 0.95);
      for (let k = 0; k < 18; k++) {
        const ra = (k / 18) * Math.PI * 2 + u * 3.5;
        dyn.addBox(b.x + Math.cos(ra) * rRing, b.y + 0.8 + Math.sin(ra * 3) * 1.4, b.z + Math.sin(ra) * rRing, ringSz, ringSz * 0.5, ringSz * 2.2, k % 2 ? [0.42, 0.98, 1.0] : [1.0, 0.88, 0.36], 2.0, -ra);
      }
    }
    for (const p of session.disintegrateParticles) {
      if (session.disintegrateT < p.delay) continue;
      const lifeRatio = Math.min(1, p.age / Math.max(0.4, session.disintegrateDuration - p.delay));
      const sz = Math.max(0.04, p.size * (1 - lifeRatio * 0.92));
      if (sz <= 0.05) continue;
      dyn.addPyramid(p.x, p.y, p.z, sz, sz * 1.8, 4, p.col, 2.0);
    }
  }
}
