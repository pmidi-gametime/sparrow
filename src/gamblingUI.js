// SPARROW — Roadside Gambling Parlor UI
// 3 Interactive Games of Chance & Skill:
//  1) Three-Card Monte (Animated fair card-shuffling — Track the Golden Sparrow!)
//  2) Crown & Anchor (Classic 3-Dice Tavern Roller — 2x / 3x / 5x Payouts)
//  3) High-Low Draw (Press-Your-Luck Card Streak — Up to 10x Pot!)

const WAGERS = [5, 10, 25, 50, 100];

const DICE_FACES = [
  { id: "sparrow", icon: "🐦", label: "Sparrow" },
  { id: "bow",     icon: "🏹", label: "Bow" },
  { id: "crown",   icon: "👑", label: "Crown" },
  { id: "sun",     icon: "☀️", label: "Sun" },
  { id: "gem",     icon: "💎", label: "Gem" },
  { id: "skull",   icon: "💀", label: "Skull" },
];

const SUITS = [
  { sym: "♠", red: false },
  { sym: "♥", red: true },
  { sym: "♦", red: true },
  { sym: "♣", red: false },
];
const RANKS = [
  { val: 2, lbl: "2" }, { val: 3, lbl: "3" }, { val: 4, lbl: "4" },
  { val: 5, lbl: "5" }, { val: 6, lbl: "6" }, { val: 7, lbl: "7" },
  { val: 8, lbl: "8" }, { val: 9, lbl: "9" }, { val: 10, lbl: "10" },
  { val: 11, lbl: "J" }, { val: 12, lbl: "Q" }, { val: 13, lbl: "K" },
  { val: 14, lbl: "A" },
];
const HL_MULTS = [1.0, 1.6, 2.5, 4.0, 6.5, 10.0];

export function renderGamblingModal(container, gambler, state, { onCoinChange, onClose, SoundFX }) {
  let activeGame = "monte"; // "monte" | "dice" | "highlow"
  let wager = state.player.coins >= 25 ? 25 : state.player.coins >= 10 ? 10 : 5;
  let quoteText = gambler.greeting;
  let timers = [];
  let closed = false;

  // Game 1: Three-Card Monte state
  const monte = {
    phase: "idle", // "idle" | "preview" | "shuffling" | "pick" | "result"
    // cardSlots[cardId] = visual slot 0, 1, or 2; cardId 1 is ALWAYS the Golden Sparrow Queen!
    cardSlots: [0, 1, 2],
    faceUp: true,
    pickedCardId: null,
    resultMsg: "",
    won: false,
    busy: false,
  };

  // Game 2: Crown & Anchor (3-Dice) state
  const dice = {
    pick: "sparrow",
    rolling: false,
    faces: [DICE_FACES[0], DICE_FACES[1], DICE_FACES[2]],
    resultMsg: "",
    won: false,
  };

  // Game 3: High-Low Draw state
  const hl = {
    active: false,
    bet: 0,
    streak: 0,
    pot: 0,
    curCard: null,
    prevCard: null,
    resultMsg: "",
    won: false,
  };

  function addTimer(fn, ms) {
    const id = setTimeout(() => {
      timers = timers.filter((t) => t !== id);
      if (!closed) fn();
    }, ms);
    timers.push(id);
    return id;
  }
  function clearTimers() {
    for (const id of timers) clearTimeout(id);
    timers = [];
  }

  function adjustCoins(delta) {
    state.player.coins = Math.max(0, (state.player.coins || 0) + delta);
    if (onCoinChange) onCoinChange(delta);
  }

  function cleanupAndClose() {
    if (closed) return;
    // If player leaves mid-High-Low streak with uncollected winnings, cash them out safely!
    if (hl.active && hl.streak > 0 && hl.pot > 0) {
      adjustCoins(hl.pot);
      hl.active = false;
    }
    closed = true;
    clearTimers();
    if (onClose) onClose();
  }

  function drawRandomCard(excludeCard = null) {
    for (let tries = 0; tries < 20; tries++) {
      const r = RANKS[Math.floor(Math.random() * RANKS.length)];
      const s = SUITS[Math.floor(Math.random() * SUITS.length)];
      if (!excludeCard || excludeCard.val !== r.val || excludeCard.sym !== s.sym) {
        return { val: r.val, lbl: r.lbl, sym: s.sym, red: s.red };
      }
    }
    return { val: 7, lbl: "7", sym: "♠", red: false };
  }

  function isGameLocked() {
    return monte.phase === "preview" || monte.phase === "shuffling" || monte.phase === "pick" || dice.rolling || hl.active;
  }

  function pickValidWager() {
    if (state.player.coins < wager) {
      const affordable = WAGERS.filter((w) => w <= state.player.coins);
      if (affordable.length) wager = affordable[affordable.length - 1];
    }
  }

  // ---------------- GAME 1: THREE-CARD MONTE ----------------
  function startMonte() {
    if (monte.busy || state.player.coins < wager) return;
    clearTimers();
    adjustCoins(-wager);
    SoundFX.chime(520, 0.16);
    monte.busy = true;
    monte.phase = "preview";
    monte.pickedCardId = null;
    monte.won = false;
    // Start with Golden Sparrow (card 1) in a random slot so it's fresh every round
    const perm = [0, 1, 2];
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [perm[i], perm[j]] = [perm[j], perm[i]];
    }
    monte.cardSlots = perm;
    monte.faceUp = true;
    monte.resultMsg = "Watch closely — spot the Golden Sparrow!";
    quoteText = "Eyes sharp now! Here she is — the Golden Sparrow...";
    render();

    addTimer(() => {
      monte.faceUp = false;
      monte.phase = "shuffling";
      monte.resultMsg = "Shuffling...";
      SoundFX.tick(460);
      render();

      const totalSwaps = wager >= 100 ? 10 : wager >= 50 ? 8 : wager >= 25 ? 7 : 6;
      const swapMs = wager >= 100 ? 255 : wager >= 50 ? 295 : wager >= 25 ? 345 : 410;
      let step = 0;
      let lastPair = "";

      function doNextSwap() {
        if (step >= totalSwaps) {
          monte.phase = "pick";
          monte.resultMsg = "Where's the Golden Sparrow? Click a card!";
          quoteText = "Pick your card, archer — double your wager if your eyes held true!";
          SoundFX.chime(600, 0.14);
          render();
          return;
        }
        // Pick two distinct visual slots to swap (avoid repeating exact same pair twice in a row)
        const pairs = [[0, 1], [1, 2], [0, 2]];
        const valid = pairs.filter((p) => `${p[0]}${p[1]}` !== lastPair);
        const [sA, sB] = valid[Math.floor(Math.random() * valid.length)];
        lastPair = `${sA}${sB}`;

        const cA = monte.cardSlots.indexOf(sA);
        const cB = monte.cardSlots.indexOf(sB);
        monte.cardSlots[cA] = sB;
        monte.cardSlots[cB] = sA;

        // Animate card positions smoothly without destroying DOM nodes!
        const stage = container.querySelector("#monteStage");
        if (stage) {
          stage.querySelectorAll(".monte-card").forEach((el) => {
            const cid = parseInt(el.dataset.cardId, 10);
            const slot = monte.cardSlots[cid];
            const isMoving = cid === cA || cid === cB;
            el.style.transition = `left ${Math.round(swapMs * 0.86)}ms cubic-bezier(0.38, 0, 0.22, 1), transform ${Math.round(swapMs * 0.86)}ms ease`;
            el.style.left = `${10 + slot * 30}%`;
            el.style.zIndex = cid === cA ? "5" : cid === cB ? "3" : "2";
            el.classList.toggle("arc-up", cid === cA);
            el.classList.toggle("arc-down", cid === cB);
            if (!isMoving) { el.classList.remove("arc-up", "arc-down"); }
          });
        }
        SoundFX.tick(340 + (step % 3) * 55);
        step++;
        addTimer(doNextSwap, swapMs);
      }

      addTimer(doNextSwap, 340);
    }, 1150);
  }

  function pickMonteCard(cardId) {
    if (monte.phase !== "pick") return;
    monte.phase = "result";
    monte.pickedCardId = cardId;
    monte.faceUp = true;
    monte.busy = false;
    if (cardId === 1) {
      const payout = wager * 2;
      adjustCoins(payout);
      monte.won = true;
      monte.resultMsg = `★ SHARP EYES! You found the Golden Sparrow — Won +${payout} Coin! (+${wager} net)`;
      quoteText = gambler.winLine;
      SoundFX.killChord();
    } else {
      monte.won = false;
      monte.resultMsg = `♣ Iron Crow! The Golden Sparrow was in Slot #${monte.cardSlots[1] + 1}. (-${wager} Coin)`;
      quoteText = gambler.loseLine;
      SoundFX.decoyBuzz();
    }
    pickValidWager();
    render();
  }

  // ---------------- GAME 2: CROWN & ANCHOR (3-DICE) ----------------
  function rollDice() {
    if (dice.rolling || state.player.coins < wager) return;
    clearTimers();
    adjustCoins(-wager);
    dice.rolling = true;
    dice.won = false;
    dice.resultMsg = "Rolling the three tavern dice...";
    quoteText = "Bones in the air! Let's see what fate drops on the felt...";
    render();

    let ticks = 0;
    const totalTicks = 9;
    function spinStep() {
      dice.faces = [
        DICE_FACES[Math.floor(Math.random() * 6)],
        DICE_FACES[Math.floor(Math.random() * 6)],
        DICE_FACES[Math.floor(Math.random() * 6)],
      ];
      SoundFX.tick(300 + ticks * 32);
      ticks++;
      if (ticks < totalTicks) {
        render();
        addTimer(spinStep, 75 + ticks * 12);
      } else {
        dice.rolling = false;
        const matches = dice.faces.filter((f) => f.id === dice.pick).length;
        if (matches > 0) {
          const mult = matches === 3 ? 5 : matches === 2 ? 3 : 2;
          const payout = wager * mult;
          adjustCoins(payout);
          dice.won = true;
          dice.resultMsg = matches === 3
            ? `★ TRIPLE JACKPOT! 3 matches (${mult}×) — Won +${payout} Coin!`
            : `★ ${matches} ${matches === 1 ? "MATCH" : "MATCHES"} (${mult}×) — Won +${payout} Coin!`;
          quoteText = gambler.winLine;
          SoundFX.killChord();
        } else {
          dice.won = false;
          dice.resultMsg = `No matches this toss. (-${wager} Coin)`;
          quoteText = gambler.loseLine;
          SoundFX.decoyBuzz();
        }
        pickValidWager();
        render();
      }
    }
    spinStep();
  }

  // ---------------- GAME 3: HIGH-LOW DRAW ----------------
  function startHighLow() {
    if (hl.active || state.player.coins < wager) return;
    adjustCoins(-wager);
    hl.active = true;
    hl.bet = wager;
    hl.streak = 0;
    hl.pot = wager;
    hl.prevCard = null;
    hl.curCard = drawRandomCard();
    hl.won = false;
    hl.resultMsg = `Opening card is ${hl.curCard.lbl}${hl.curCard.sym}. Call Higher or Lower!`;
    quoteText = "Press your luck — each right call multiplies the pot, or cash out anytime!";
    SoundFX.chime(540, 0.16);
    render();
  }

  function guessHighLow(dir) {
    if (!hl.active) return;
    const prev = hl.curCard;
    const next = drawRandomCard(prev);
    hl.prevCard = prev;
    hl.curCard = next;

    if (next.val === prev.val) {
      SoundFX.tick(520);
      hl.resultMsg = `PUSH! ${next.lbl}${next.sym} ties ${prev.lbl}${prev.sym} — Streak safe! Call Higher or Lower again.`;
      render();
      return;
    }

    const correct = (dir === "high" && next.val > prev.val) || (dir === "low" && next.val < prev.val);
    if (correct) {
      hl.streak++;
      const mult = HL_MULTS[Math.min(hl.streak, HL_MULTS.length - 1)];
      hl.pot = Math.round(hl.bet * mult);
      hl.won = true;
      if (hl.streak >= HL_MULTS.length - 1) {
        adjustCoins(hl.pot);
        hl.active = false;
        hl.resultMsg = `★ 5-STREAK LEGEND! Max 10× Jackpot — Cashed out +${hl.pot} Coin!`;
        quoteText = gambler.winLine;
        SoundFX.killChord();
      } else {
        hl.resultMsg = `✓ RIGHT CALL! ${next.lbl}${next.sym} (${mult}× Pot = ${hl.pot} Coin) — Cash Out or Risk Next Card?`;
        quoteText = "Bold call! Take the silver now or tempt fate one more time?";
        SoundFX.chime(620 + hl.streak * 75, 0.2);
      }
    } else {
      hl.active = false;
      hl.won = false;
      hl.resultMsg = `✕ BUST! Drew ${next.lbl}${next.sym} after ${prev.lbl}${prev.sym}. Lost ${hl.bet} Coin.`;
      quoteText = gambler.loseLine;
      SoundFX.decoyBuzz();
    }
    pickValidWager();
    render();
  }

  function cashOutHighLow() {
    if (!hl.active || hl.streak <= 0) return;
    const payout = hl.pot;
    adjustCoins(payout);
    hl.active = false;
    hl.won = true;
    hl.resultMsg = `💰 CASHED OUT! Pocketed +${payout} Coin (+${payout - hl.bet} net profit)!`;
    quoteText = gambler.winLine;
    SoundFX.killChord();
    pickValidWager();
    render();
  }

  // ---------------- RENDER ----------------
  function render() {
    const locked = isGameLocked();
    const canAfford = state.player.coins >= wager;
    const broke = state.player.coins < WAGERS[0];

    let gameBodyHtml = "";

    if (activeGame === "monte") {
      const cardsHtml = [0, 1, 2].map((cid) => {
        const slot = monte.cardSlots[cid];
        const isQueen = cid === 1;
        const picked = monte.pickedCardId === cid;
        const clickable = monte.phase === "pick";
        const cls = [
          "monte-card",
          monte.faceUp ? "face-up" : "face-down",
          isQueen && monte.faceUp ? "queen" : "",
          clickable ? "pickable" : "",
          picked ? "picked" : "",
        ].filter(Boolean).join(" ");
        return `
          <button class="${cls}" data-card-id="${cid}" style="left:${10 + slot * 30}%;">
            ${monte.faceUp
              ? (isQueen
                ? `<div class="mc-corner">★</div><div class="mc-art">🐦</div><div class="mc-label">GOLDEN<br/>SPARROW</div>`
                : `<div class="mc-corner">♣</div><div class="mc-art crow">🪶</div><div class="mc-label crow">IRON<br/>CROW</div>`)
              : `<div class="mc-back-orn">❖</div><div class="mc-back-sub">SPARROW</div>`
            }
          </button>`;
      }).join("");

      gameBodyHtml = `
        <div class="gamble-game-desc">
          Track the <strong>🐦 Golden Sparrow</strong> as the cards shuffle across the felt. Pick right to win <strong>2× your wager</strong>!
        </div>
        <div id="monteStage" class="monte-stage">${cardsHtml}</div>
        <div class="gamble-result ${monte.phase === "result" ? (monte.won ? "win" : "lose") : ""}">
          ${monte.resultMsg || "Choose your wager below and click Deal & Shuffle!"}
        </div>
        <div class="gamble-action-row">
          <button id="monteDealBtn" class="start-btn gamble-main-btn" ${monte.busy || !canAfford ? "disabled" : ""}>
            🃏 ${monte.phase === "result" ? "Play Again" : "Deal & Shuffle"} (${wager} Coin → Win ${wager * 2})
          </button>
        </div>`;
    } else if (activeGame === "dice") {
      const picksHtml = DICE_FACES.map((f) => `
        <button class="dice-pick-btn ${dice.pick === f.id ? "active" : ""}" data-face="${f.id}" ${dice.rolling ? "disabled" : ""}>
          <span class="dp-icon">${f.icon}</span>
          <span class="dp-lbl">${f.label}</span>
        </button>`).join("");
      const rolledHtml = dice.faces.map((f) => {
        const hit = !dice.rolling && dice.resultMsg && f.id === dice.pick;
        return `<div class="tavern-die ${dice.rolling ? "rolling" : ""} ${hit ? "match" : ""}">
          <div class="die-icon">${f.icon}</div>
          <div class="die-lbl">${f.label}</div>
        </div>`;
      }).join("");

      gameBodyHtml = `
        <div class="gamble-game-desc">
          Pick a symbol and roll <strong>3 Ivory Dice</strong>: <strong>1 match = 2×</strong> &bull; <strong>2 matches = 3×</strong> &bull; <strong>3 matches = 5× Jackpot!</strong>
        </div>
        <div class="dice-picks-grid">${picksHtml}</div>
        <div class="dice-tray">${rolledHtml}</div>
        <div class="gamble-result ${!dice.rolling && dice.resultMsg ? (dice.won ? "win" : "lose") : ""}">
          ${dice.resultMsg || "Select your lucky symbol and roll the dice!"}
        </div>
        <div class="gamble-action-row">
          <button id="diceRollBtn" class="start-btn gamble-main-btn" ${dice.rolling || !canAfford ? "disabled" : ""}>
            🎲 Roll 3 Dice (${wager} Coin)
          </button>
        </div>`;
    } else {
      const ladderHtml = HL_MULTS.slice(1).map((m, idx) => {
        const step = idx + 1;
        const done = hl.streak >= step;
        const next = hl.active && hl.streak + 1 === step;
        return `<span class="hl-rung ${done ? "done" : ""} ${next ? "next" : ""}">${step}: ${m}×</span>`;
      }).join("");

      const cardBox = hl.curCard
        ? `<div class="hl-card ${hl.curCard.red ? "red" : "black"}">
             <div class="hl-tl">${hl.curCard.lbl}<br/>${hl.curCard.sym}</div>
             <div class="hl-mid">${hl.curCard.sym}</div>
             <div class="hl-br">${hl.curCard.lbl}<br/>${hl.curCard.sym}</div>
           </div>`
        : `<div class="hl-card back"><div class="mc-back-orn">❖</div><div class="mc-back-sub">HIGH-LOW</div></div>`;

      const prevNote = hl.prevCard
        ? `<div class="hl-prev-note">Previous: <strong class="${hl.prevCard.red ? "red-txt" : ""}">${hl.prevCard.lbl}${hl.prevCard.sym}</strong></div>`
        : `<div class="hl-prev-note">Aces are HIGH (14) &bull; Ties are a free PUSH!</div>`;

      gameBodyHtml = `
        <div class="gamble-game-desc">
          Guess whether the next card is <strong>Higher</strong> or <strong>Lower</strong>. Stack wins up to <strong>10×</strong> or <strong>Cash Out</strong> anytime!
        </div>
        <div class="hl-ladder">${ladderHtml}</div>
        <div class="hl-stage">
          ${cardBox}
          ${prevNote}
        </div>
        <div class="gamble-result ${!hl.active && hl.resultMsg ? (hl.won ? "win" : "lose") : (hl.won ? "win" : "")}">
          ${hl.resultMsg || "Place your wager to flip the opening card!"}
        </div>
        <div class="gamble-action-row">
          ${hl.active
            ? `<button id="hlHighBtn" class="start-btn gamble-main-btn">⬆ HIGHER</button>
               <button id="hlLowBtn" class="start-btn gamble-main-btn hl-low">⬇ LOWER</button>
               ${hl.streak > 0 ? `<button id="hlCashBtn" class="hud-btn gamble-cash-btn">💰 Cash Out (+${hl.pot} Coin)</button>` : ""}`
            : `<button id="hlStartBtn" class="start-btn gamble-main-btn" ${!canAfford ? "disabled" : ""}>🪙 Deal Opening Card (${wager} Coin)</button>`
          }
        </div>`;
    }

    const wagersHtml = WAGERS.map((w) => `
      <button class="wager-chip ${wager === w ? "active" : ""}" data-wager="${w}" ${locked || state.player.coins < w ? "disabled" : ""}>
        🪙 ${w}
      </button>`).join("");

    container.innerHTML = `
      <div class="gamble-header">
        <div>
          <div class="gamble-eyebrow">ROADSIDE GAMBLING TABLE &bull; ${gambler.roadLabel.toUpperCase()}</div>
          <h2 class="gamble-title">🃏 ${gambler.name}</h2>
        </div>
        <div class="gamble-hdr-right">
          <div class="gamble-coin-pill">🪙 <strong>${state.player.coins}</strong> Coin</div>
          <button id="closeGambleBtn" class="hud-btn">&times; Leave Table [Esc]</button>
        </div>
      </div>

      <div class="gamble-quote">“${quoteText}”</div>

      <div class="gamble-tabs">
        <button class="gamble-tab ${activeGame === "monte" ? "active" : ""}" data-game="monte" ${locked ? "disabled" : ""}>🃏 3-Card Monte</button>
        <button class="gamble-tab ${activeGame === "dice" ? "active" : ""}" data-game="dice" ${locked ? "disabled" : ""}>🎲 Crown &amp; Anchor</button>
        <button class="gamble-tab ${activeGame === "highlow" ? "active" : ""}" data-game="highlow" ${locked ? "disabled" : ""}>🪙 High-Low Draw</button>
      </div>

      <div class="wager-bar">
        <span class="wager-label">WAGER:</span>
        <div class="wager-chips">${wagersHtml}</div>
        ${broke && !locked ? `<span class="wager-broke">Need at least 5 Coin — finish a contract to earn silver!</span>` : ""}
      </div>

      <div class="gamble-stage-wrap">${gameBodyHtml}</div>
    `;

    // Bind events
    container.querySelector("#closeGambleBtn")?.addEventListener("click", cleanupAndClose);
    container.querySelectorAll(".gamble-tab").forEach((b) => {
      b.addEventListener("click", () => {
        if (isGameLocked()) return;
        activeGame = b.dataset.game;
        SoundFX.tick(460);
        render();
      });
    });
    container.querySelectorAll(".wager-chip").forEach((b) => {
      b.addEventListener("click", () => {
        if (isGameLocked()) return;
        wager = parseInt(b.dataset.wager, 10);
        SoundFX.tick(520);
        render();
      });
    });

    if (activeGame === "monte") {
      container.querySelector("#monteDealBtn")?.addEventListener("click", startMonte);
      container.querySelectorAll(".monte-card.pickable").forEach((el) => {
        el.addEventListener("click", () => pickMonteCard(parseInt(el.dataset.cardId, 10)));
      });
    } else if (activeGame === "dice") {
      container.querySelectorAll(".dice-pick-btn").forEach((b) => {
        b.addEventListener("click", () => {
          if (dice.rolling) return;
          dice.pick = b.dataset.face;
          SoundFX.tick(480);
          render();
        });
      });
      container.querySelector("#diceRollBtn")?.addEventListener("click", rollDice);
    } else {
      container.querySelector("#hlStartBtn")?.addEventListener("click", startHighLow);
      container.querySelector("#hlHighBtn")?.addEventListener("click", () => guessHighLow("high"));
      container.querySelector("#hlLowBtn")?.addEventListener("click", () => guessHighLow("low"));
      container.querySelector("#hlCashBtn")?.addEventListener("click", cashOutHighLow);
    }
  }

  render();
  return { close: cleanupAndClose };
}
