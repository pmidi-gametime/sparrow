// Pure-WebGL GLB 2.0 Loader with Multi-Frame Skeletal & Procedural Limb Animation
// Bakes lightweight GPU vertex buffers (idle, walk, run, attack, aim) sharing one color/emissive buffer per model.

const COMP_SIZES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_COUNTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const WEAPON_MESH_NAMES = new Set(["Pistol", "Revolver", "Revolver_Small", "GrenadeLauncher", "Sword", "Shotgun", "Rifle"]);

function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function mat4FromTRS(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
  const [x, y, z, w] = q;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  const sx = s[0], sy = s[1], sz = s[2];
  return new Float32Array([
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    t[0], t[1], t[2], 1,
  ]);
}

function readAccessor(gltf, bin, accIdx) {
  const acc = gltf.accessors[accIdx];
  const bv = gltf.bufferViews[acc.bufferView];
  const nComp = TYPE_COUNTS[acc.type];
  const compSize = COMP_SIZES[acc.componentType];
  const stride = bv.byteStride || nComp * compSize;
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const out = new Float32Array(acc.count * nComp);
  const norm = !!acc.normalized;

  for (let i = 0; i < acc.count; i++) {
    const off = base + i * stride;
    for (let k = 0; k < nComp; k++) {
      const p = off + k * compSize;
      let v = 0;
      if (acc.componentType === 5126) v = dv.getFloat32(p, true);
      else if (acc.componentType === 5123) v = norm ? dv.getUint16(p, true) / 65535 : dv.getUint16(p, true);
      else if (acc.componentType === 5125) v = dv.getUint32(p, true);
      else if (acc.componentType === 5121) v = norm ? dv.getUint8(p) / 255 : dv.getUint8(p);
      else if (acc.componentType === 5122) v = norm ? Math.max(-1, dv.getInt16(p, true) / 32767) : dv.getInt16(p, true);
      else if (acc.componentType === 5120) v = norm ? Math.max(-1, dv.getInt8(p) / 127) : dv.getInt8(p);
      out[i * nComp + k] = v;
    }
  }
  return { data: out, nComp, count: acc.count };
}

async function decodeImages(gltf, bin) {
  const imgs = gltf.images || [];
  const results = [];
  for (const imgDef of imgs) {
    if (imgDef.bufferView === undefined) { results.push(null); continue; }
    const bv = gltf.bufferViews[imgDef.bufferView];
    const bytes = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
    const blob = new Blob([bytes], { type: imgDef.mimeType || "image/png" });
    const bmp = await createImageBitmap(blob);
    const c = document.createElement("canvas");
    c.width = bmp.width; c.height = bmp.height;
    const ctx = c.getContext("2d");
    ctx.drawImage(bmp, 0, 0);
    results.push(ctx.getImageData(0, 0, bmp.width, bmp.height));
  }
  return results;
}

function sampleImage(imgData, u, v) {
  const w = imgData.width, h = imgData.height;
  const x = Math.min(w - 1, Math.max(0, Math.floor(((u % 1) + 1) % 1 * w)));
  const y = Math.min(h - 1, Math.max(0, Math.floor(((v % 1) + 1) % 1 * h)));
  const idx = (y * w + x) * 4;
  return [imgData.data[idx] / 255, imgData.data[idx + 1] / 255, imgData.data[idx + 2] / 255];
}

function findAnim(anims, patterns) {
  if (!anims || !anims.length) return null;
  for (const re of patterns) {
    const found = anims.find((a) => re.test(a.name || ""));
    if (found) return found;
  }
  return null;
}

function pickStandingAnimation(anims) {
  if (!anims || !anims.length) return null;
  const idle = anims.find((a) => /(?:^|[|_])idle(?:_neutral)?$/i.test(a.name || "")) ||
    anims.find((a) => /idle/i.test(a.name || "") && !/attack|death|die|hit|gun|sword|weapon/i.test(a.name || ""));
  if (idle) return idle;
  const walk = anims.find((a) => /walk|run/i.test(a.name || ""));
  if (walk) return walk;
  return anims.find((a) => !/death|die|duck|roll|sit/i.test(a.name || "")) || anims[0];
}

function prepareAnimData(gltf, bin, anim) {
  if (!anim || !anim.channels) return null;
  let duration = 0;
  const channels = [];
  for (const ch of anim.channels) {
    const ni = ch.target?.node;
    const path = ch.target?.path;
    if (ni === undefined || !path) continue;
    const samp = anim.samplers[ch.sampler];
    if (!samp || samp.input === undefined || samp.output === undefined) continue;
    const times = readAccessor(gltf, bin, samp.input).data;
    const values = readAccessor(gltf, bin, samp.output);
    if (times.length < 1 || values.count < 1) continue;
    const lastT = times[times.length - 1];
    if (lastT > duration) duration = lastT;
    channels.push({ ni, path, times, values });
  }
  return channels.length ? { duration: duration || 1.0, channels } : null;
}

function sampleAnimChannel(ch, tSec) {
  const { times, values, path } = ch;
  const n = times.length;
  const nComp = values.nComp;
  const data = values.data;
  if (n === 1 || tSec <= times[0]) {
    return Array.from(data.subarray(0, nComp));
  }
  if (tSec >= times[n - 1]) {
    return Array.from(data.subarray((n - 1) * nComp, n * nComp));
  }
  let idx = 0;
  for (let i = 0; i < n - 1; i++) {
    if (tSec >= times[i] && tSec <= times[i + 1]) { idx = i; break; }
  }
  const t0 = times[idx], t1 = times[idx + 1];
  const f = t1 > t0 ? (tSec - t0) / (t1 - t0) : 0;
  const o0 = idx * nComp, o1 = (idx + 1) * nComp;

  if (path === "rotation" && nComp === 4) {
    let x0 = data[o0], y0 = data[o0 + 1], z0 = data[o0 + 2], w0 = data[o0 + 3];
    let x1 = data[o1], y1 = data[o1 + 1], z1 = data[o1 + 2], w1 = data[o1 + 3];
    if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) {
      x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1;
    }
    let rx = x0 + (x1 - x0) * f;
    let ry = y0 + (y1 - y0) * f;
    let rz = z0 + (z1 - z0) * f;
    let rw = w0 + (w1 - w0) * f;
    const len = Math.hypot(rx, ry, rz, rw) || 1;
    return [rx / len, ry / len, rz / len, rw / len];
  }
  const out = new Array(nComp);
  for (let k = 0; k < nComp; k++) {
    out[k] = data[o0 + k] + (data[o1 + k] - data[o0 + k]) * f;
  }
  return out;
}

// Procedural limb-pose generator for static/unrigged character GLBs:
// Swings left/right legs around hip pivot, opposite arms around shoulder pivot, and right arm during attack/aim!
function deformStaticLimbs(basePos, baseNorm, targetHeight, useZLat, poseKind, phase, shLatOpt, shYOpt) {
  const pos = new Float32Array(basePos);
  const norm = new Float32Array(baseNorm);
  const latOff = useZLat ? 2 : 0;
  const fwdOff = useZLat ? 0 : 2;
  const hipY = 0.44 * targetHeight;
  const kneeY = 0.22 * targetHeight;
  const shY = shYOpt || (0.72 * targetHeight);
  const shLat = shLatOpt || (0.105 * targetHeight);

  let legSwing = 0;
  let armSwing = 0;
  let rightArmPitch = 0;
  let leftArmPitch = 0;
  let bobY = 0;
  let torsoLean = 0;

  if (poseKind === "walk") {
    const s = Math.sin(phase);
    legSwing = s * 0.48;
    armSwing = -s * 0.42;
    bobY = Math.abs(s) * 0.085;
  } else if (poseKind === "run") {
    const s = Math.sin(phase);
    legSwing = s * 0.74;
    armSwing = -s * 0.68;
    bobY = Math.abs(s) * 0.14;
    torsoLean = 0.14;
  } else if (poseKind === "attack") {
    // 5-frame windup -> powerful forward slash -> follow-through
    const u = phase; // 0..1
    const swing = u < 0.3 ? (-0.85 * (u / 0.3)) : (-0.85 + 2.25 * Math.min(1, (u - 0.3) / 0.45));
    rightArmPitch = swing;
    leftArmPitch = -swing * 0.28;
    torsoLean = Math.max(0, swing) * 0.12;
  } else if (poseKind === "aim") {
    rightArmPitch = 1.15;
    leftArmPitch = 1.05;
  } else if (poseKind === "idle") {
    bobY = Math.sin(phase) * 0.025;
  }

  for (let i = 0; i < pos.length; i += 3) {
    let x = pos[i], y = pos[i + 1], z = pos[i + 2];
    let nx = norm[i], ny = norm[i + 1], nz = norm[i + 2];
    const lat = latOff === 0 ? x : z;
    const fwd = fwdOff === 0 ? x : z;
    const nLat = latOff === 0 ? nx : nz;
    const nFwd = fwdOff === 0 ? nx : nz;
    const signLat = lat >= 0 ? 1 : -1;
    const absLat = Math.abs(lat);

    let newFwd = fwd, newY = y, newNFwd = nFwd, newNY = ny;

    // 0. Seated Throne Pose: Bend thighs +84° forward over the cushion, drop shins/boots straight down over the front edge, rest arms forward!
    if (poseKind === "sit") {
      const thighLen = hipY - kneeY;
      if (y < hipY) {
        if (y >= kneeY) {
          // Smooth bend from pelvis into horizontal forward thighs
          const u = (hipY - y) / Math.max(0.001, thighLen);
          const ang = -1.42 * Math.min(1, u * 1.15);
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const dy = y - hipY;
          newFwd = fwd * ca - dy * sa;
          newY = hipY + fwd * sa + dy * ca;
          newNFwd = nFwd * ca - ny * sa;
          newNY = nFwd * sa + ny * ca;
        } else {
          // Lower shins & boots extend cleanly downward in front of the bent knees!
          const kneeFwd = thighLen * Math.sin(1.42);
          const kneeDrop = thighLen * (1 - Math.cos(1.42));
          newFwd = fwd + kneeFwd;
          newY = y + kneeDrop;
        }
      }
      if (fwdOff === 0) {
        pos[i] = newFwd; pos[i + 1] = newY; pos[i + 2] = lat;
        norm[i] = newNFwd; norm[i + 1] = newNY; norm[i + 2] = nLat;
      } else {
        pos[i] = lat; pos[i + 1] = newY; pos[i + 2] = newFwd;
        norm[i] = nLat; norm[i + 1] = newNY; norm[i + 2] = newNFwd;
      }
      continue;
    }

    // 1. Lower Body — Left & Right Legs swinging around hip pivot!
    if (y < hipY && legSwing !== 0) {
      const blend = Math.min(1, (hipY - y) / (0.14 * targetHeight));
      const ang = signLat * legSwing * blend;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const dy = y - hipY;
      newFwd = fwd * ca - dy * sa;
      newY = hipY + fwd * sa + dy * ca;
      newNFwd = nFwd * ca - ny * sa;
      newNY = nFwd * sa + ny * ca;

      // Natural slight knee bend on the trailing/lifted foot!
      if (y < kneeY) {
        const kBlend = Math.min(1, (kneeY - y) / (0.12 * targetHeight));
        const lift = Math.max(0, -signLat * legSwing) * 0.35 * kBlend;
        newY += lift * 0.22;
        newFwd -= lift * 0.26;
      }
    }
    // 2. Arms — Swinging opposite legs in stride, or lunging forward in attack/aim!
    // Blend by vertical drop below shoulder (with tight lateral edge) so sleeves, forearms & hands move as one rigid unit!
    else if (absLat > shLat && y >= 0.28 * targetHeight && y <= shY + 0.05 * targetHeight) {
      const latMask = Math.min(1, (absLat - shLat) / (0.018 * targetHeight));
      const dropMask = Math.min(1, Math.max(0.15, (shY + 0.03 * targetHeight - y) / (0.12 * targetHeight)));
      const aBlend = latMask * dropMask;
      let ang = 0;
      if (poseKind === "attack" || poseKind === "aim") {
        ang = (signLat > 0 ? rightArmPitch : leftArmPitch) * aBlend;
      } else if (armSwing !== 0) {
        ang = signLat * armSwing * aBlend;
      }
      if (ang !== 0) {
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const dy = y - shY;
        newFwd = fwd * ca - dy * sa;
        newY = shY + fwd * sa + dy * ca;
        newNFwd = nFwd * ca - ny * sa;
        newNY = nFwd * sa + ny * ca;
      }
    }
    // 3. Subtle upper-body lean during run/attack
    else if (torsoLean !== 0 && y > hipY) {
      const tBlend = Math.min(1, (y - hipY) / (0.35 * targetHeight));
      const ang = torsoLean * tBlend;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const dy = y - hipY;
      newFwd = fwd * ca - dy * sa;
      newY = hipY + fwd * sa + dy * ca;
      newNFwd = nFwd * ca - ny * sa;
      newNY = nFwd * sa + ny * ca;
    }

    newY += bobY;

    if (fwdOff === 0) {
      pos[i] = newFwd; pos[i + 1] = newY; pos[i + 2] = lat;
      norm[i] = newNFwd; norm[i + 1] = newNY; norm[i + 2] = nLat;
    } else {
      pos[i] = lat; pos[i + 1] = newY; pos[i + 2] = newFwd;
      norm[i] = nLat; norm[i + 1] = newNY; norm[i + 2] = newNFwd;
    }
  }
  return { pos, norm };
}

export async function loadGlbMesh(gl, url, targetHeight = 2.85, poseMode = "idle", isProp = false) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = await res.arrayBuffer();
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error(`Invalid GLB magic: ${url}`);

  let gltf = null, bin = null, offset = 12;
  while (offset < buf.byteLength) {
    const len = dv.getUint32(offset, true);
    const type = dv.getUint32(offset + 4, true);
    const slice = new Uint8Array(buf, offset + 8, len);
    if (type === 0x4E4F534A) gltf = JSON.parse(new TextDecoder().decode(slice));
    else if (type === 0x004E4942) bin = slice;
    offset += 8 + len;
  }
  if (!gltf || !bin) throw new Error(`Incomplete GLB chunks: ${url}`);

  const images = await decodeImages(gltf, bin);
  const nodes = gltf.nodes || [];
  const ID = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  const scene = gltf.scenes ? gltf.scenes[gltf.scene || 0] : null;
  const roots = scene?.nodes || [0];

  // Pre-decode primitive accessors & vertex colors ONCE so baking multiple animation frames is blazingly fast!
  const primCache = [];
  const colOut = [];
  const emOut = [];

  for (let ni = 0; ni < nodes.length; ni++) {
    const node = nodes[ni];
    if (node.mesh === undefined) continue;
    const mesh = gltf.meshes[node.mesh];
    if (WEAPON_MESH_NAMES.has(mesh.name)) continue;

    for (const prim of mesh.primitives) {
      if (prim.mode !== undefined && prim.mode !== 4) continue;
      if (prim.attributes.POSITION === undefined) continue;
      const posAcc = readAccessor(gltf, bin, prim.attributes.POSITION);
      const normAcc = prim.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, prim.attributes.NORMAL) : null;
      const uvAcc = prim.attributes.TEXCOORD_0 !== undefined ? readAccessor(gltf, bin, prim.attributes.TEXCOORD_0) : null;
      const colAcc = prim.attributes.COLOR_0 !== undefined ? readAccessor(gltf, bin, prim.attributes.COLOR_0) : null;
      const jntAcc = node.skin !== undefined && prim.attributes.JOINTS_0 !== undefined ? readAccessor(gltf, bin, prim.attributes.JOINTS_0) : null;
      const wgtAcc = node.skin !== undefined && prim.attributes.WEIGHTS_0 !== undefined ? readAccessor(gltf, bin, prim.attributes.WEIGHTS_0) : null;
      const indices = prim.indices !== undefined ? readAccessor(gltf, bin, prim.indices).data : null;
      const triCount = indices ? indices.length / 3 : posAcc.count / 3;

      const mat = prim.material !== undefined ? gltf.materials[prim.material] : null;
      const pbr = mat?.pbrMetallicRoughness || {};
      const baseCol = pbr.baseColorFactor ? pbr.baseColorFactor.slice(0, 3) : [0.82, 0.80, 0.76];
      const emFactor = mat?.emissiveFactor ? Math.max(...mat.emissiveFactor) : 0;
      let texImg = null;
      if (pbr.baseColorTexture && gltf.textures) {
        const tex = gltf.textures[pbr.baseColorTexture.index];
        if (tex && tex.source !== undefined) texImg = images[tex.source];
      }

      const vertCol = (vi) => {
        let r = baseCol[0], g = baseCol[1], b = baseCol[2];
        if (texImg && uvAcc) {
          const tc = sampleImage(texImg, uvAcc.data[vi * 2], uvAcc.data[vi * 2 + 1]);
          r *= tc[0]; g *= tc[1]; b *= tc[2];
        }
        if (colAcc) {
          r *= colAcc.data[vi * colAcc.nComp];
          g *= colAcc.data[vi * colAcc.nComp + 1];
          b *= colAcc.data[vi * colAcc.nComp + 2];
        }
        return [r, g, b];
      };

      for (let t = 0; t < triCount; t++) {
        const i0 = indices ? indices[t * 3] : t * 3;
        const i1 = indices ? indices[t * 3 + 1] : t * 3 + 1;
        const i2 = indices ? indices[t * 3 + 2] : t * 3 + 2;
        const c0 = vertCol(i0), c1 = vertCol(i1), c2 = vertCol(i2);
        colOut.push(...c0, ...c1, ...c2);
        emOut.push(emFactor, emFactor, emFactor);
      }

      primCache.push({ ni, skinIdx: node.skin, posAcc, normAcc, jntAcc, wgtAcc, indices, triCount });
    }
  }

  // Pre-decode skin inverse bind matrices ONCE
  const skinIbm = (gltf.skins || []).map((skin) => ({
    joints: skin.joints,
    invArr: skin.inverseBindMatrices !== undefined ? readAccessor(gltf, bin, skin.inverseBindMatrices).data : null,
  }));

  const isDeath = poseMode === "death";

  // Helper: evaluate raw skinned/transformed positions & normals for a given prepared anim at timestamp tSec
  function evalPoseRaw(animData, tSec) {
    const poseTRS = nodes.map((n) => ({
      t: n.translation ? [...n.translation] : [0, 0, 0],
      r: n.rotation ? [...n.rotation] : [0, 0, 0, 1],
      s: n.scale ? [...n.scale] : [1, 1, 1],
      mat: n.matrix ? new Float32Array(n.matrix) : null,
    }));

    if (animData) {
      for (const ch of animData.channels) {
        if (!poseTRS[ch.ni]) continue;
        const val = sampleAnimChannel(ch, tSec);
        if (ch.path === "translation") poseTRS[ch.ni].t = val;
        else if (ch.path === "rotation") poseTRS[ch.ni].r = val;
        else if (ch.path === "scale") poseTRS[ch.ni].s = val;
        poseTRS[ch.ni].mat = null;
      }
    }

    const nodeWorld = new Array(nodes.length).fill(ID);
    function computeWorld(ni, parentMat) {
      const tr = poseTRS[ni];
      const local = tr.mat || mat4FromTRS(tr.t, tr.r, tr.s);
      const w = mat4Mul(parentMat, local);
      nodeWorld[ni] = w;
      if (nodes[ni].children) {
        for (const ch of nodes[ni].children) computeWorld(ch, w);
      }
    }
    for (const r of roots) computeWorld(r, ID);

    const skinMats = skinIbm.map((sk) =>
      sk.joints.map((jNode, j) => {
        if (!sk.invArr) return nodeWorld[jNode];
        const ibm = sk.invArr.subarray(j * 16, j * 16 + 16);
        return mat4Mul(nodeWorld[jNode], ibm);
      })
    );

    const totalFloats = colOut.length;
    const posOut = new Float32Array(totalFloats);
    const normOut = new Float32Array(totalFloats);
    let ptr = 0;

    const m0Buf = new Float32Array(16), m1Buf = new Float32Array(16), m2Buf = new Float32Array(16);

    for (const pc of primCache) {
      const world = nodeWorld[pc.ni];
      const jointsMats = pc.skinIdx !== undefined ? skinMats[pc.skinIdx] : null;
      const hasSkin = !!(jointsMats && pc.jntAcc && pc.wgtAcc);
      const { posAcc, normAcc, jntAcc, wgtAcc, indices, triCount } = pc;

      const getMat = (vi, out) => {
        if (!hasSkin) return world;
        out.fill(0);
        let wSum = 0;
        for (let k = 0; k < 4; k++) {
          const w = wgtAcc.data[vi * 4 + k];
          if (w <= 0) continue;
          const jm = jointsMats[Math.round(jntAcc.data[vi * 4 + k])];
          if (!jm) continue;
          wSum += w;
          for (let e = 0; e < 16; e++) out[e] += jm[e] * w;
        }
        return wSum > 0.001 ? out : world;
      };
      const xformP = (vi, m) => {
        const x = posAcc.data[vi * 3], y = posAcc.data[vi * 3 + 1], z = posAcc.data[vi * 3 + 2];
        return [
          m[0] * x + m[4] * y + m[8] * z + m[12],
          m[1] * x + m[5] * y + m[9] * z + m[13],
          m[2] * x + m[6] * y + m[10] * z + m[14],
        ];
      };
      const xformN = (vi, m) => {
        const x = normAcc.data[vi * 3], y = normAcc.data[vi * 3 + 1], z = normAcc.data[vi * 3 + 2];
        const nx = m[0] * x + m[4] * y + m[8] * z;
        const ny = m[1] * x + m[5] * y + m[9] * z;
        const nz = m[2] * x + m[6] * y + m[10] * z;
        const l = Math.hypot(nx, ny, nz) || 1;
        return [nx / l, ny / l, nz / l];
      };

      for (let t = 0; t < triCount; t++) {
        const i0 = indices ? indices[t * 3] : t * 3;
        const i1 = indices ? indices[t * 3 + 1] : t * 3 + 1;
        const i2 = indices ? indices[t * 3 + 2] : t * 3 + 2;
        const m0 = getMat(i0, m0Buf), m1 = getMat(i1, m1Buf), m2 = getMat(i2, m2Buf);
        const p0 = xformP(i0, m0), p1 = xformP(i1, m1), p2 = xformP(i2, m2);
        let n0, n1, n2;
        if (normAcc) {
          n0 = xformN(i0, m0); n1 = xformN(i1, m1); n2 = xformN(i2, m2);
        } else {
          const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
          const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const l = Math.hypot(nx, ny, nz) || 1;
          n0 = n1 = n2 = [nx / l, ny / l, nz / l];
        }
        posOut[ptr] = p0[0]; posOut[ptr + 1] = p0[1]; posOut[ptr + 2] = p0[2];
        posOut[ptr + 3] = p1[0]; posOut[ptr + 4] = p1[1]; posOut[ptr + 5] = p1[2];
        posOut[ptr + 6] = p2[0]; posOut[ptr + 7] = p2[1]; posOut[ptr + 8] = p2[2];
        normOut[ptr] = n0[0]; normOut[ptr + 1] = n0[1]; normOut[ptr + 2] = n0[2];
        normOut[ptr + 3] = n1[0]; normOut[ptr + 4] = n1[1]; normOut[ptr + 5] = n1[2];
        normOut[ptr + 6] = n2[0]; normOut[ptr + 7] = n2[1]; normOut[ptr + 8] = n2[2];
        ptr += 9;
      }
    }
    return { pos: posOut, norm: normOut };
  }

  // Evaluate base/idle pose to establish consistent normalization (feet at y=0, centered X/Z, height = targetHeight)
  const anims = gltf.animations || [];
  const baseAnim = isDeath
    ? (anims.find((a) => /death/i.test(a.name || "")) || pickStandingAnimation(anims))
    : pickStandingAnimation(anims);
  const baseAnimData = prepareAnimData(gltf, bin, baseAnim);
  const baseRaw = evalPoseRaw(baseAnimData, isDeath && baseAnimData ? baseAnimData.duration : 0);

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < baseRaw.pos.length; i += 3) {
    const x = baseRaw.pos[i], y = baseRaw.pos[i + 1], z = baseRaw.pos[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const cx = (minX + maxX) * 0.5, cz = (minZ + maxZ) * 0.5;
  const span = isDeath ? Math.max(0.001, maxX - minX, maxY - minY, maxZ - minZ) : Math.max(0.001, maxY - minY);
  const normScale = targetHeight / span;

  function normalizePos(posArr) {
    for (let i = 0; i < posArr.length; i += 3) {
      posArr[i] = (posArr[i] - cx) * normScale;
      posArr[i + 1] = (posArr[i + 1] - minY) * normScale;
      posArr[i + 2] = (posArr[i + 2] - cz) * normScale;
    }
    return posArr;
  }

  normalizePos(baseRaw.pos);

  // Detect lateral axis & apply natural arms-by-side lowering for unrigged T-pose / A-pose character GLBs
  // Hinges tightly at the actual shoulder socket (never pushing elbows out) and protects wide hat brims!
  let useZLat = false;
  let limbShLat = 0.105 * targetHeight;
  let limbShY = 0.72 * targetHeight;
  if (!baseAnim && !isProp) {
    let minAX = Infinity, maxAX = -Infinity, minAZ = Infinity, maxAZ = -Infinity;
    for (let i = 0; i < baseRaw.pos.length; i += 3) {
      const y = baseRaw.pos[i + 1];
      if (y >= 0.44 * targetHeight && y <= 0.86 * targetHeight) {
        if (baseRaw.pos[i] < minAX) minAX = baseRaw.pos[i];
        if (baseRaw.pos[i] > maxAX) maxAX = baseRaw.pos[i];
        if (baseRaw.pos[i + 2] < minAZ) minAZ = baseRaw.pos[i + 2];
        if (baseRaw.pos[i + 2] > maxAZ) maxAZ = baseRaw.pos[i + 2];
      }
    }
    const spanX = maxAX - minAX, spanZ = maxAZ - minAZ;
    useZLat = spanZ > spanX;
    const armSpan = Math.max(spanX, spanZ);
    // Lower T-pose / A-pose arms cleanly down along the sides (skip ultra-wide prop-like rigs > 1.65H)
    if (armSpan > 0.52 * targetHeight && armSpan < 1.65 * targetHeight) {
      const cOff = useZLat ? 2 : 0;
      // Measure actual core torso half-width (excluding A-pose hands/arms > 0.20H!)
      const waistLats = [];
      for (let i = 0; i < baseRaw.pos.length; i += 3) {
        const y = baseRaw.pos[i + 1];
        const ac = Math.abs(baseRaw.pos[i + cOff]);
        if (y >= 0.36 * targetHeight && y <= 0.54 * targetHeight && ac < 0.20 * targetHeight) {
          waistLats.push(ac);
        }
      }
      waistLats.sort((a, b) => a - b);
      const waistHalf = waistLats.length ? waistLats[Math.floor(waistLats.length * 0.85)] : 0.095 * targetHeight;
      const shDist = Math.min(0.118 * targetHeight, Math.max(0.085 * targetHeight, waistHalf + 0.012 * targetHeight));

      // Identify outer arm vertices (forearms/hands) + upper-arm shoulder band (works for BOTH T-pose and steep A-pose!)
      const outerThresh = Math.max(0.24 * targetHeight, armSpan * 0.30);
      const tipThresh = armSpan * 0.39;
      const outerYs = [];
      let tipSumY = 0, tipSumLat = 0, tipCnt = 0;
      for (let i = 0; i < baseRaw.pos.length; i += 3) {
        const y = baseRaw.pos[i + 1];
        const ac = Math.abs(baseRaw.pos[i + cOff]);
        if (y >= 0.28 * targetHeight && y <= 0.85 * targetHeight && ac > outerThresh) {
          outerYs.push(y);
          if (ac > tipThresh) {
            tipSumY += y;
            tipSumLat += ac;
            tipCnt++;
          }
        }
      }
      if (outerYs.length > 0) {
        outerYs.sort((a, b) => a - b);
        const outerTopY = outerYs[Math.floor(outerYs.length * 0.95)];
        const outerBotY = outerYs[0];
        // Also scan shoulder/upper-arm band right outside torso so steep A-pose upper arms (e.g. mask_woman) rotate from the true deltoid!
        const shBandYs = [];
        const shBandLo = Math.max(outerBotY, 0.50 * targetHeight);
        for (let i = 0; i < baseRaw.pos.length; i += 3) {
          const y = baseRaw.pos[i + 1];
          const ac = Math.abs(baseRaw.pos[i + cOff]);
          if (ac >= shDist + 0.018 * targetHeight && ac <= shDist + 0.13 * targetHeight && y >= shBandLo && y <= 0.785 * targetHeight) {
            shBandYs.push(y);
          }
        }
        shBandYs.sort((a, b) => a - b);
        const shTopY = shBandYs.length ? shBandYs[Math.floor(shBandYs.length * 0.98)] : outerTopY;
        const armTopY = Math.max(outerTopY, Math.min(0.78 * targetHeight, shTopY));
        const armY = armTopY - 0.030 * targetHeight;
        const tipY = tipCnt > 0 ? tipSumY / tipCnt : armY;
        const tipLat = tipCnt > 0 ? tipSumLat / tipCnt : armSpan * 0.45;
        // Measure current downward angle from shoulder to hand, and rotate just enough to reach ~79° natural side hang!
        const curHang = Math.atan2(armY - tipY, Math.max(0.05 * targetHeight, tipLat - shDist));
        const targetHang = 1.38; // ~79 deg down from horizontal (natural arms by side, matching rigged characters)
        const rotAng = Math.max(0, Math.min(1.42, targetHang - curHang));
        // Tight shoulder hinge (0.028H smoothstep) bends cleanly right at the deltoid—zero chicken-wing elbows!
        const blendW = 0.028 * targetHeight;
        const yLo = Math.min(outerBotY, tipY) - 0.06 * targetHeight;
        const yHi = armTopY + 0.025 * targetHeight; // Strictly below wide wizard hat brims!

        limbShLat = Math.max(0.085 * targetHeight, shDist * 0.95);
        limbShY = armY;

        if (rotAng > 0.08) {
          for (let i = 0; i < baseRaw.pos.length; i += 3) {
            const c = baseRaw.pos[i + cOff], y = baseRaw.pos[i + 1], ac = Math.abs(c);
            if (ac > shDist && y >= yLo && y <= yHi) {
              let t = Math.min(1, (ac - shDist) / blendW);
              t = t * t * (3 - 2 * t); // Smoothstep deltoid hinge
              const sign = c < 0 ? -1 : 1;
              const ang = -sign * rotAng * t;
              const ca = Math.cos(ang), sa = Math.sin(ang);
              const pc = sign * shDist, dc = c - pc, dy = y - armY;
              baseRaw.pos[i + cOff] = pc + dc * ca - dy * sa;
              baseRaw.pos[i + 1] = armY + dc * sa + dy * ca;
              const nc = baseRaw.norm[i + cOff], ny = baseRaw.norm[i + 1];
              baseRaw.norm[i + cOff] = nc * ca - ny * sa;
              baseRaw.norm[i + 1] = nc * sa + ny * ca;
            }
          }
        }
      }
    }
  }

  const makeBuf = (arr) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, arr instanceof Float32Array ? arr : new Float32Array(arr), gl.STATIC_DRAW);
    return b;
  };

  const count = baseRaw.pos.length / 3;
  const sharedCol = makeBuf(colOut);
  const sharedEm = makeBuf(emOut);
  const wrapFrame = (posArr, normArr) => ({
    count,
    pos: makeBuf(posArr),
    norm: makeBuf(normArr),
    col: sharedCol,
    em: sharedEm,
  });

  const baseFrame = wrapFrame(baseRaw.pos, baseRaw.norm);

  // Props & buildings only need their static mesh
  if (isProp || isDeath) {
    return baseFrame;
  }

  // Bake multi-frame animation clips for ALL 27 characters!
  let clips = null;
  if (baseAnimData && anims.length > 0) {
    // True skeletal animation sampling from the GLB's embedded clips!
    const walkAnim = findAnim(anims, [/(?:^|[|_])walk$/i, /walk/i]);
    const runAnim = findAnim(anims, [/(?:^|[|_])run$/i, /run_weapon/i, /run/i]) || walkAnim;
    const atkAnim = findAnim(anims, [/sword_slash/i, /staff_attack/i, /punch_right/i, /punch/i, /idle_attacking/i, /bite_front/i, /gun_shoot/i]);
    const aimAnim = findAnim(anims, [/idle_gun_pointing/i, /idle_gun_shoot/i, /idle_weapon/i, /idle_sword/i, /gun_shoot/i]) || atkAnim;

    const bakeClip = (animObj, numFrames) => {
      const ad = prepareAnimData(gltf, bin, animObj);
      if (!ad) return [baseFrame];
      const frames = [];
      for (let i = 0; i < numFrames; i++) {
        const u = numFrames === 1 ? 0.35 : (i / numFrames);
        const raw = evalPoseRaw(ad, u * ad.duration);
        normalizePos(raw.pos);
        frames.push(wrapFrame(raw.pos, raw.norm));
      }
      return frames;
    };

    clips = {
      idle: baseAnimData.duration > 0.25 ? bakeClip(baseAnim, 4) : [baseFrame],
      walk: walkAnim ? bakeClip(walkAnim, 8) : [baseFrame],
      run: runAnim ? bakeClip(runAnim, 8) : [baseFrame],
      attack: atkAnim ? bakeClip(atkAnim, 5) : [baseFrame],
      aim: aimAnim ? bakeClip(aimAnim, 1) : [baseFrame],
    };
  } else {
    // Procedural anatomical limb animation (legs + arms + torso stride/attack) for static unrigged GLBs!
    const bakeProc = (kind, numFrames) => {
      const frames = [];
      for (let i = 0; i < numFrames; i++) {
        const phase = kind === "attack" ? (i / Math.max(1, numFrames - 1)) : (i / numFrames) * Math.PI * 2;
        const d = deformStaticLimbs(baseRaw.pos, baseRaw.norm, targetHeight, useZLat, kind, phase, limbShLat, limbShY);
        frames.push(wrapFrame(d.pos, d.norm));
      }
      return frames;
    };
    clips = {
      idle: bakeProc("idle", 4),
      walk: bakeProc("walk", 8),
      run: bakeProc("run", 8),
      attack: bakeProc("attack", 5),
      aim: bakeProc("aim", 1),
      sit: bakeProc("sit", 1),
    };
  }

  return {
    ...baseFrame,
    clips,
  };
}
