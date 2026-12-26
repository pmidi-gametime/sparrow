// SPARROW — Visual, Big-Font Tabbed Archery Shop & Fletcher Workshop UI
import { computeBowStats, isUpgradeLocked } from "./state.js";

function renderBigArtSvg(svgType, owned, legendary = false) {
  const accent = legendary ? "#ffe478" : owned ? "#7dffb0" : "#f3d286";
  const bg = legendary ? "#241d0e" : owned ? "#10281e" : "#111a2a";
  const glow = legendary ? "#ffe066" : accent;
  switch (svgType) {
    case "bow_willow":
      return `<svg viewBox="0 0 180 112" class="shop-big-svg">
        <rect width="180" height="112" rx="10" fill="${bg}"/>
        <path d="M36,88 Q62,56 90,26 Q118,54 144,88" fill="none" stroke="#9e7a48" stroke-width="8" stroke-linecap="round"/>
        <line x1="36" y1="88" x2="144" y2="88" stroke="#cbbda4" stroke-width="2"/>
        <line x1="90" y1="90" x2="90" y2="26" stroke="#d8c096" stroke-width="3"/>
        <polygon points="90,18 83,30 97,30" fill="#a8b0bc"/>
      </svg>`;
    case "bow_ash":
      return `<svg viewBox="0 0 180 112" class="shop-big-svg">
        <rect width="180" height="112" rx="10" fill="${bg}"/>
        <path d="M32,90 Q90,10 148,90" fill="none" stroke="#cf9954" stroke-width="9" stroke-linecap="round"/>
        <path d="M80,50 L100,50" stroke="#523218" stroke-width="10" stroke-linecap="round"/>
        <line x1="32" y1="90" x2="148" y2="90" stroke="#e4dcc8" stroke-width="2.2"/>
        <line x1="90" y1="92" x2="90" y2="20" stroke="#f0d9a8" stroke-width="3.5"/>
        <polygon points="90,11 82,25 98,25" fill="${accent}"/>
        <path d="M90,90 L80,82 M90,90 L100,82" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    case "bow_recurve":
      return `<svg viewBox="0 0 180 112" class="shop-big-svg">
        <rect width="180" height="112" rx="10" fill="${bg}"/>
        <path d="M24,74 Q42,92 60,54 Q90,10 120,54 Q138,92 156,74" fill="none" stroke="#8f5024" stroke-width="10" stroke-linecap="round"/>
        <path d="M24,74 L33,80 M156,74 L147,80" stroke="#f5e6c4" stroke-width="6" stroke-linecap="round"/>
        <line x1="26" y1="76" x2="154" y2="76" stroke="#efe8d8" stroke-width="2.2"/>
        <line x1="90" y1="84" x2="90" y2="16" stroke="#7ae6ff" stroke-width="3.8"/>
        <polygon points="90,7 81,23 99,23" fill="${accent}"/>
        <path d="M90,82 L78,72 M90,82 L102,72" stroke="#7ae6ff" stroke-width="3.2" stroke-linecap="round"/>
      </svg>`;
    case "bow_warbow":
      return `<svg viewBox="0 0 180 112" class="shop-big-svg">
        <rect width="180" height="112" rx="10" fill="${bg}"/>
        <path d="M18,78 Q40,98 62,50 Q90,8 118,50 Q140,98 162,78" fill="none" stroke="${legendary ? "#f2c94c" : "#445064"}" stroke-width="11" stroke-linecap="round"/>
        <path d="M68,40 Q90,22 112,40" fill="none" stroke="${glow}" stroke-width="6" stroke-linecap="round"/>
        <line x1="20" y1="80" x2="160" y2="80" stroke="#9be8ff" stroke-width="2.6"/>
        <line x1="90" y1="88" x2="90" y2="14" stroke="#ffe07d" stroke-width="4.2"/>
        <polygon points="90,5 79,23 101,23" fill="${legendary ? "#7ae6ff" : "#ff8e4d"}"/>
        <path d="M90,86 L77,74 M90,86 L103,74" stroke="${legendary ? "#ffe478" : "#ff5a4d"}" stroke-width="3.6" stroke-linecap="round"/>
      </svg>`;
    case "flight_1":
    case "flight_2":
    case "flight_3": {
      const col = svgType === "flight_3" ? "#7ae6ff" : svgType === "flight_2" ? "#ffe07d" : "#9ce6b8";
      const trailY = svgType === "flight_3" ? 42 : svgType === "flight_2" ? 54 : 68;
      return `<svg viewBox="0 0 180 112" class="shop-big-svg">
        <rect width="180" height="112" rx="10" fill="${bg}"/>
        <path d="M16,86 Q86,${trailY - 26} 158,28" fill="none" stroke="${col}" stroke-width="3.5" stroke-dasharray="7 5" opacity="0.7"/>
        <line x1="28" y1="80" x2="148" y2="32" stroke="#f0e2c0" stroke-width="5.5" stroke-linecap="round"/>
        <polygon points="164,25 140,24 147,43" fill="${col}"/>
        <path d="M32,78 L18,68 M42,74 L28,64 M32,78 L26,93 M42,74 L37,89" stroke="${col}" stroke-width="4" stroke-linecap="round"/>
      </svg>`;
    }
    case "acc_1":
    case "acc_2":
    case "acc_3": {
      const col = svgType === "acc_3" ? "#ffe07d" : svgType === "acc_2" ? "#7ae6ff" : "#d9b878";
      return `<svg viewBox="0 0 180 112" class="shop-big-svg">
        <rect width="180" height="112" rx="10" fill="${bg}"/>
        <circle cx="90" cy="56" r="40" fill="none" stroke="${col}" stroke-width="3.5" opacity="0.5"/>
        <circle cx="90" cy="56" r="24" fill="none" stroke="${col}" stroke-width="3.5" opacity="0.85"/>
        <circle cx="90" cy="56" r="8" fill="#ff5a4d"/>
        <line x1="90" y1="8" x2="90" y2="104" stroke="${col}" stroke-width="2.5"/>
        <line x1="42" y1="56" x2="138" y2="56" stroke="${col}" stroke-width="2.5"/>
      </svg>`;
    }
    case "focus_1":
    case "focus_2":
    case "focus_3": {
      const col = svgType === "focus_3" ? "#d49cff" : svgType === "focus_2" ? "#7ae6ff" : "#7dffb0";
      return `<svg viewBox="0 0 180 112" class="shop-big-svg">
        <rect width="180" height="112" rx="10" fill="${bg}"/>
        <path d="M22,56 Q90,8 158,56 Q90,104 22,56 Z" fill="none" stroke="${col}" stroke-width="5"/>
        <circle cx="90" cy="56" r="21" fill="none" stroke="${col}" stroke-width="4"/>
        <circle cx="90" cy="56" r="9" fill="${col}"/>
        <circle cx="90" cy="56" r="3.5" fill="#fff"/>
      </svg>`;
    }
    case "tonic":
      return `<svg viewBox="0 0 180 112" class="shop-big-svg">
        <rect width="180" height="112" rx="10" fill="#18121e"/>
        <rect x="78" y="16" width="24" height="16" rx="4" fill="#c9a45c"/>
        <path d="M76,32 L104,32 L124,78 Q126,96 90,96 Q54,96 56,78 Z" fill="#d93232" stroke="#ff9c8a" stroke-width="3.5"/>
        <path d="M68,68 Q90,58 112,68" fill="none" stroke="#ffd2c8" stroke-width="3" opacity="0.7"/>
      </svg>`;
    case "meat":
      return `<svg viewBox="0 0 180 112" class="shop-big-svg">
        <rect width="180" height="112" rx="10" fill="#1b1510"/>
        <ellipse cx="96" cy="56" rx="42" ry="30" fill="#a84428" stroke="#f0b684" stroke-width="3.5"/>
        <rect x="34" y="49" width="28" height="14" rx="5" fill="#f5eedc"/>
        <circle cx="34" cy="49" r="8" fill="#f5eedc"/><circle cx="34" cy="63" r="8" fill="#f5eedc"/>
      </svg>`;
    default: {
      const col = svgType === "pow_3" ? "#ff5c44" : svgType === "pow_2" ? "#ffb84d" : "#c8d8e8";
      return `<svg viewBox="0 0 180 112" class="shop-big-svg">
        <rect width="180" height="112" rx="10" fill="${bg}"/>
        <line x1="24" y1="56" x2="96" y2="56" stroke="#c89e64" stroke-width="8" stroke-linecap="round"/>
        <polygon points="154,56 82,22 100,56 82,90" fill="${col}" stroke="#fff1cc" stroke-width="3"/>
      </svg>`;
    }
  }
}

function statBarHtml(label, pct, valText, color) {
  const clamped = Math.max(6, Math.min(100, Math.round(pct)));
  return `<div class="bow-stat-row">
    <div class="bow-stat-top"><span>${label}</span><strong>${valText}</strong></div>
    <div class="bow-stat-track"><div class="bow-stat-fill" style="width:${clamped}%;background:${color};"></div></div>
  </div>`;
}

// Compact visual stat chips instead of paragraphs!
function visualChipsForUpgrade(u) {
  const e = u.effects || {};
  const chips = [];
  if (e.damage) chips.push(`<span class="vchip pow">⚔ +${e.damage} Power</span>`);
  if (e.speed) chips.push(`<span class="vchip spd">💨 +${e.speed} Speed</span>`);
  if (e.gravityMult) chips.push(`<span class="vchip spd">📏 -${Math.round((1 - e.gravityMult) * 100)}% Drop</span>`);
  if (e.drawSpeed) chips.push(`<span class="vchip bow">⚡ Faster Draw</span>`);
  if (e.spreadMult && u.category === "accuracy") chips.push(`<span class="vchip acc">🎯 -${Math.round((1 - e.spreadMult) * 100)}% Sway</span>`);
  if (e.dropGuide) chips.push(`<span class="vchip acc">📐 Drop Ticks</span>`);
  if (e.critBonus) chips.push(`<span class="vchip pow">★ +${Math.round(e.critBonus * 100)}% Crit</span>`);
  if (e.slowMo) chips.push(`<span class="vchip foc">⏱ ${Math.round(e.slowMo * 100)}% Time</span>`);
  if (e.focusMax) chips.push(`<span class="vchip foc">⚡ ${e.focusMax}s Meter</span>`);
  if (e.drawZoom) chips.push(`<span class="vchip foc">👁 ${e.drawZoom.toFixed(2)}× Zoom</span>`);
  if (e.meleeDamage) chips.push(`<span class="vchip pow">💥 +${e.meleeDamage} Melee</span>`);
  return chips.join("");
}

let activeShopTab = "bow";

export function renderArcheryShopModal({
  npc,
  state,
  upgradesData,
  container,
  onBuyUpgrade,
  onBuyTonic,
  onSellMeat,
  onClose,
}) {
  const stats = computeBowStats(state, upgradesData);
  const owned = new Set(state.upgrades || []);
  const tonic = upgradesData.consumables[0];

  const tabs = [
    { id: "bow",      label: "🏹 BOWS" },
    { id: "flight",   label: "💨 SPEED" },
    { id: "accuracy", label: "🎯 AIM" },
    { id: "focus",    label: "👁 SLOW-MO" },
    { id: "power",    label: "⚔ POWER" },
    { id: "supplies", label: "🧪 SUPPLIES" },
  ];

  const tabsHtml = tabs.map((t) => {
    const isAct = activeShopTab === t.id;
    return `<button class="shop-tab-btn${isAct ? " active" : ""}" data-shop-tab="${t.id}">${t.label}</button>`;
  }).join("");

  let bodyCardsHtml = "";
  if (activeShopTab === "supplies") {
    bodyCardsHtml = `
      <div class="shop-big-grid two-col">
        <div class="big-upgrade-card ${state.player.coins >= tonic.price ? "affordable" : ""}">
          ${renderBigArtSvg("tonic", false)}
          <div class="big-u-name">${tonic.name}</div>
          <div class="vchip-row">
            <span class="vchip acc">❤ +${tonic.heal} HP</span>
            <span class="vchip bow">In Pack: ${state.player.tonics}</span>
          </div>
          <button id="shopBuyTonicBtn" class="shop-big-buy" ${state.player.coins < tonic.price ? "disabled" : ""}>
            🪙 Buy — ${tonic.price} Coin
          </button>
        </div>
        <div class="big-upgrade-card ${state.player.meat > 0 ? "affordable" : ""}">
          ${renderBigArtSvg("meat", state.player.meat > 0)}
          <div class="big-u-name">Sell Hunted Meat</div>
          <div class="vchip-row">
            <span class="vchip pow">🍖 In Pack: ${state.player.meat}</span>
            <span class="vchip bow">🪙 18 Coin Each</span>
          </div>
          <button id="shopSellMeatBtn" class="shop-big-buy" ${state.player.meat <= 0 ? "disabled" : ""}>
            Sell All (+${state.player.meat * 18} Coin)
          </button>
        </div>
      </div>`;
  } else {
    const items = upgradesData.upgrades.filter((u) => u.category === activeShopTab);
    bodyCardsHtml = `<div class="shop-big-grid">` + items.map((u) => {
      const isOwned = owned.has(u.id);
      const isLocked = !isOwned && isUpgradeLocked(state, u, upgradesData);
      const canAfford = !isLocked && state.player.coins >= u.price;
      return `<div class="big-upgrade-card ${isOwned ? "owned" : ""} ${isLocked ? "locked" : ""} ${!isOwned && canAfford ? "affordable" : ""}">
        <div class="big-u-tier">TIER ${u.tier}${isLocked ? " • LOCKED" : ""}</div>
        <div class="shop-art-wrap">
          ${renderBigArtSvg(u.svgType, isOwned)}
          ${isLocked ? `<div class="shop-lock-overlay"><div class="lock-icon">🔒</div><div class="lock-req">BUY TIER ${u.tier - 1} FIRST</div></div>` : ""}
        </div>
        <div class="big-u-name">${u.name}</div>
        <div class="vchip-row">${visualChipsForUpgrade(u)}</div>
        <button class="shop-big-buy" data-upgrade-id="${u.id}" ${isOwned || isLocked || !canAfford ? "disabled" : ""}>
          ${isOwned ? "✓ OWNED" : isLocked ? `🔒 LOCKED — TIER ${u.tier - 1} REQ` : canAfford ? `🪙 BUY — ${u.price}` : `🪙 ${u.price} COIN`}
        </button>
      </div>`;
    }).join("") + `</div>`;
  }

  const bowSvgKey =
    stats.bowTier === 4 ? "bow_warbow" :
    stats.bowTier === 3 ? "bow_warbow" :
    stats.bowTier === 2 ? "bow_recurve" :
    stats.bowTier === 1 ? "bow_ash" : "bow_willow";

  container.innerHTML = `
    <div class="shop-shell">
      <div class="shop-banner">
        <div>
          <div class="shop-eyebrow">${npc.village.toUpperCase()} ARCHERY HUT &bull; UNLOCK TIER 1 &rarr; 2 &rarr; 3</div>
          <h2 class="shop-title">${npc.name}</h2>
        </div>
        <div class="shop-purse-row">
          <div class="purse-big">🪙 ${state.player.coins}</div>
          <button id="shopCloseBtnTop" class="start-btn" style="padding:10px 20px;font-size:16px;">Leave [Esc]</button>
        </div>
      </div>

      <div class="shop-hero-bar">
        <div class="hero-bow-box">
          ${renderBigArtSvg(bowSvgKey, true, stats.bowTier === 4)}
          <div class="hero-bow-name">${stats.bowName}</div>
        </div>
        <div class="hero-stats-grid">
          ${statBarHtml("⚔ POWER", (stats.damage / 135) * 100, `${stats.damage} dmg`, "#ff7a52")}
          ${statBarHtml("💨 RANGE / SPEED", (stats.speed / 130) * 100, `${stats.speed} m/s`, "#7ae6ff")}
          ${statBarHtml("🎯 ACCURACY", ((3.6 - stats.spreadDeg) / 3.55) * 100, stats.spreadDeg <= 0.25 ? "MAX" : `${Math.round(((3.6 - stats.spreadDeg) / 3.55) * 100)}%`, "#7dffb0")}
          ${statBarHtml("👁 SLOW-MO", ((1 - stats.slowMo) / 0.78) * 100, `${Math.round(stats.slowMo * 100)}% • ${stats.focusMax}s`, "#d49cff")}
        </div>
      </div>

      <div class="shop-tabs-bar">${tabsHtml}</div>

      <div class="shop-stage">
        ${bodyCardsHtml}
      </div>
    </div>
  `;

  container.querySelector("#shopCloseBtnTop")?.addEventListener("click", onClose);
  container.querySelector("#shopBuyTonicBtn")?.addEventListener("click", () => onBuyTonic(tonic));
  container.querySelector("#shopSellMeatBtn")?.addEventListener("click", () => onSellMeat());
  container.querySelectorAll("[data-shop-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeShopTab = btn.dataset.shopTab;
      renderArcheryShopModal({ npc, state, upgradesData, container, onBuyUpgrade, onBuyTonic, onSellMeat, onClose });
    });
  });
  container.querySelectorAll("[data-upgrade-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const u = upgradesData.upgrades.find((x) => x.id === btn.dataset.upgradeId);
      if (u) onBuyUpgrade(u);
    });
  });
}
