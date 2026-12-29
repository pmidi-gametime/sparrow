// SPARROW — Roadside Gambling Parlor UI
// 3 Interactive Games of Chance & Skill:
//  1) Head-to-Head Blackjack (Hit, Stand, Double Down & Split — 3:2 Natural Blackjack!)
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

function cardBjVal(card) {
  if (!card) return 0;
  if (card.val === 14) return 11;
  return card.val >= 10 ? 10 : card.val;
}

function scoreBjHand(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.val === 14) { total += 11; aces += 1; }
    else total += c.val >= 10 ? 10 : c.val;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return {
    total,
    soft: aces > 0,
    isBust: total > 21,
    isBlackjack: cards.length === 2 && total === 21,
  };
}

function createShuffledDeck() {
  const deck = [];
  for (const s of SUITS) {
    for (const r of RANKS) {
      deck.push({ val: r.val, lbl: r.lbl, sym: s.sym, red: s.red });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function renderGamblingModal(container, gambler, state, { onCoinChange, onClose, SoundFX }) {
  let activeGame = "blackjack"; // "blackjack" | "dice" | "highlow"
  let wager = state.player.coins >= 25 ? 25 : state.player.coins >= 10 ? 10 : 5;
  let quoteText = gambler.greeting;
  let timers = [];
  let closed = false;

  // Game 1: Head-to-Head Blackjack state
  const bj = {
    deck: createShuffledDeck(),
    phase: "idle", // "idle" | "player" | "dealer" | "result"
    dealerCards: [],
    dealerReveal: false,
    hands: [],     // [{ cards, bet, doubled, fromSplit, done, outcome, outcomeText }]
    activeHand: 0,
    resultMsg: "",
    outcomeCls: "", // "" | "win" | "lose"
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

  function drawBjCard() {
    if (bj.deck.length < 14) bj.deck = createShuffledDeck();
    return bj.deck.pop();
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
    return bj.phase === "player" || bj.phase === "dealer" || dice.rolling || hl.active;
  }

  function pickValidWager() {
    if (state.player.coins < wager) {
      const affordable = WAGERS.filter((w) => w <= state.player.coins);
      if (affordable.length) wager = affordable[affordable.length - 1];
    }
  }

  // ---------------- GAME 1: HEAD-TO-HEAD BLACKJACK ----------------
  function startBlackjack() {
    if (bj.phase === "player" || bj.phase === "dealer" || state.player.coins < wager) return;
    clearTimers();
    adjustCoins(-wager);
    SoundFX.chime(520, 0.14);

    bj.dealerCards = [drawBjCard(), drawBjCard()];
    bj.dealerReveal = false;
    bj.hands = [{
      cards: [drawBjCard(), drawBjCard()],
      bet: wager,
      doubled: false,
      fromSplit: false,
      done: false,
      outcome: "",
      outcomeText: "",
    }];
    bj.activeHand = 0;
    bj.outcomeCls = "";

    const pScore = scoreBjHand(bj.hands[0].cards);
    const dScore = scoreBjHand(bj.dealerCards);

    if (pScore.isBlackjack || dScore.isBlackjack) {
      bj.dealerReveal = true;
      bj.phase = "result";
      const h = bj.hands[0];
      h.done = true;
      if (pScore.isBlackjack && dScore.isBlackjack) {
        adjustCoins(h.bet);
        h.outcome = "push";
        h.outcomeText = "PUSH (Refund)";
        bj.resultMsg = `PUSH! Both hands hit Natural 21 — ${h.bet} Coin returned.`;
        quoteText = "Both of us struck 21 on the deal! Keep your silver, archer.";
        SoundFX.tick(520);
      } else if (pScore.isBlackjack) {
        const payout = Math.round(h.bet * 2.5);
        adjustCoins(payout);
        h.outcome = "win";
        h.outcomeText = `★ BLACKJACK +${payout}c`;
        bj.outcomeCls = "win";
        bj.resultMsg = `★ NATURAL BLACKJACK (3:2)! Won +${payout} Coin (+${payout - h.bet} net)!`;
        quoteText = gambler.winLine;
        SoundFX.killChord();
      } else {
        h.outcome = "lose";
        h.outcomeText = "✕ DEALER 21";
        bj.outcomeCls = "lose";
        bj.resultMsg = `Dealer flipped Natural Blackjack (21)! Lost ${h.bet} Coin.`;
        quoteText = gambler.loseLine;
        SoundFX.decoyBuzz();
      }
      pickValidWager();
      render();
      return;
    }

    bj.phase = "player";
    bj.resultMsg = `Your hand is ${pScore.soft ? "Soft " : ""}${pScore.total} vs Dealer showing ${bj.dealerCards[0].lbl}${bj.dealerCards[0].sym}. Hit, Stand, Double, or Split!`;
    quoteText = "Cards are out! What's your play, Sparrow?";
    render();
  }

  function canDoubleCurrentHand() {
    if (bj.phase !== "player") return false;
    const h = bj.hands[bj.activeHand];
    return Boolean(h && !h.done && h.cards.length === 2 && !h.doubled && state.player.coins >= h.bet);
  }

  function canSplitCurrentHand() {
    if (bj.phase !== "player") return false;
    const h = bj.hands[bj.activeHand];
    if (!h || h.done || bj.hands.length >= 2 || h.cards.length !== 2) return false;
    return cardBjVal(h.cards[0]) === cardBjVal(h.cards[1]) && state.player.coins >= h.bet;
  }

  function advanceBjTurn() {
    // Move to next unfinished split hand if available
    const nextIdx = bj.hands.findIndex((h, idx) => idx > bj.activeHand && !h.done);
    if (nextIdx !== -1) {
      bj.activeHand = nextIdx;
      const nh = bj.hands[nextIdx];
      const sc = scoreBjHand(nh.cards);
      if (sc.total === 21) {
        nh.done = true;
        SoundFX.chime(720, 0.16);
        advanceBjTurn();
        return;
      }
      bj.resultMsg = `Now playing Split Hand #${nextIdx + 1} (${sc.soft ? "Soft " : ""}${sc.total})!`;
      SoundFX.tick(480);
      render();
      return;
    }
    runDealerTurn();
  }

  function bjHit() {
    if (bj.phase !== "player") return;
    const h = bj.hands[bj.activeHand];
    if (!h || h.done) return;
    h.cards.push(drawBjCard());
    const sc = scoreBjHand(h.cards);
    SoundFX.tick(500);
    if (sc.isBust) {
      h.done = true;
      h.outcome = "lose";
      h.outcomeText = `✕ BUST (${sc.total})`;
      SoundFX.decoyBuzz();
      advanceBjTurn();
      return;
    }
    if (sc.total === 21) {
      h.done = true;
      SoundFX.chime(700, 0.16);
      advanceBjTurn();
      return;
    }
    bj.resultMsg = `${bj.hands.length > 1 ? `Hand #${bj.activeHand + 1}` : "Your hand"}: ${sc.soft ? "Soft " : ""}${sc.total}. Hit or Stand?`;
    render();
  }

  function bjStand() {
    if (bj.phase !== "player") return;
    const h = bj.hands[bj.activeHand];
    if (!h || h.done) return;
    h.done = true;
    SoundFX.tick(400);
    advanceBjTurn();
  }

  function bjDoubleDown() {
    if (!canDoubleCurrentHand()) return;
    const h = bj.hands[bj.activeHand];
    adjustCoins(-h.bet);
    h.bet *= 2;
    h.doubled = true;
    h.cards.push(drawBjCard());
    h.done = true;
    const sc = scoreBjHand(h.cards);
    SoundFX.chime(640, 0.18);
    if (sc.isBust) {
      h.outcome = "lose";
      h.outcomeText = `✕ BUST (${sc.total})`;
      SoundFX.decoyBuzz();
    }
    advanceBjTurn();
  }

  function bjSplit() {
    if (!canSplitCurrentHand()) return;
    const h = bj.hands[0];
    adjustCoins(-h.bet);
    const c1 = h.cards[0];
    const c2 = h.cards[1];
    bj.hands = [
      { cards: [c1, drawBjCard()], bet: h.bet, doubled: false, fromSplit: true, done: false, outcome: "", outcomeText: "" },
      { cards: [c2, drawBjCard()], bet: h.bet, doubled: false, fromSplit: true, done: false, outcome: "", outcomeText: "" },
    ];
    bj.activeHand = 0;
    SoundFX.chime(620, 0.18);
    quoteText = "Splitting the pair! Double the tension, double the glory!";
    const sc1 = scoreBjHand(bj.hands[0].cards);
    if (sc1.total === 21) {
      bj.hands[0].done = true;
      advanceBjTurn();
      return;
    }
    bj.resultMsg = `Split into 2 hands! Playing Hand #1 (${sc1.soft ? "Soft " : ""}${sc1.total}) first.`;
    render();
  }

  function runDealerTurn() {
    bj.phase = "dealer";
    bj.dealerReveal = true;
    const anyLiveHand = bj.hands.some((h) => !scoreBjHand(h.cards).isBust);
    if (!anyLiveHand) {
      settleBlackjack();
      return;
    }
    const dScore = scoreBjHand(bj.dealerCards);
    bj.resultMsg = `Dealer reveals ${dScore.total}...`;
    render();

    function dealerStep() {
      const ds = scoreBjHand(bj.dealerCards);
      if (ds.total < 17) {
        bj.dealerCards.push(drawBjCard());
        SoundFX.tick(420);
        const nextDs = scoreBjHand(bj.dealerCards);
        bj.resultMsg = nextDs.isBust ? `Dealer draws and BUSTS (${nextDs.total})!` : `Dealer draws to ${nextDs.total}...`;
        render();
        addTimer(dealerStep, 390);
      } else {
        addTimer(settleBlackjack, 280);
      }
    }
    addTimer(dealerStep, 360);
  }

  function settleBlackjack() {
    bj.phase = "result";
    const ds = scoreBjHand(bj.dealerCards);
    let totalBet = 0;
    let totalReturn = 0;

    for (const h of bj.hands) {
      totalBet += h.bet;
      const ps = scoreBjHand(h.cards);
      if (ps.isBust) {
        h.outcome = "lose";
        h.outcomeText = `✕ BUST (-${h.bet}c)`;
      } else if (ds.isBust || ps.total > ds.total) {
        const pay = h.bet * 2;
        totalReturn += pay;
        h.outcome = "win";
        h.outcomeText = `★ WIN +${pay}c`;
      } else if (ps.total === ds.total) {
        totalReturn += h.bet;
        h.outcome = "push";
        h.outcomeText = `PUSH (+${h.bet}c)`;
      } else {
        h.outcome = "lose";
        h.outcomeText = `✕ LOSE (-${h.bet}c)`;
      }
    }

    if (totalReturn > 0) adjustCoins(totalReturn);
    const net = totalReturn - totalBet;

    if (net > 0) {
      bj.outcomeCls = "win";
      bj.resultMsg = ds.isBust
        ? `★ DEALER BUSTS (${ds.total})! Paid +${totalReturn} Coin (+${net} net)!`
        : `★ YOU WIN! Paid +${totalReturn} Coin (+${net} net profit)!`;
      quoteText = gambler.winLine;
      SoundFX.killChord();
    } else if (net === 0) {
      bj.outcomeCls = "";
      bj.resultMsg = `PUSH (${ds.total} vs ${ds.total}) — Wager of ${totalBet} Coin returned.`;
      quoteText = "Dead even! Nobody loses silver on a push.";
      SoundFX.tick(520);
    } else {
      bj.outcomeCls = "lose";
      bj.resultMsg = totalReturn > 0
        ? `Split settled: Returned ${totalReturn} Coin (${net} net).`
        : `Dealer wins with ${ds.total}. Lost ${totalBet} Coin.`;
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
  function renderBjCardHtml(card, hidden = false) {
    if (hidden) {
      return `<div class="bj-card back"><div class="bj-back-orn">❖</div></div>`;
    }
    return `<div class="bj-card ${card.red ? "red" : "black"}">
      <div class="bj-tl">${card.lbl}<span>${card.sym}</span></div>
      <div class="bj-mid">${card.sym}</div>
      <div class="bj-br">${card.lbl}<span>${card.sym}</span></div>
    </div>`;
  }

  function render() {
    const locked = isGameLocked();
    const canAfford = state.player.coins >= wager;
    const broke = state.player.coins < WAGERS[0];

    let gameBodyHtml = "";

    if (activeGame === "blackjack") {
      const dealerHtml = bj.dealerCards.length
        ? bj.dealerCards.map((c, idx) => renderBjCardHtml(c, !bj.dealerReveal && idx === 1)).join("")
        : `<div class="bj-card back"><div class="bj-back-orn">❖</div></div><div class="bj-card back"><div class="bj-back-orn">❖</div></div>`;
      const dealerTotalTxt = !bj.dealerCards.length
        ? "—"
        : bj.dealerReveal
          ? `${scoreBjHand(bj.dealerCards).total}${scoreBjHand(bj.dealerCards).isBust ? " BUST" : ""}`
          : `${cardBjVal(bj.dealerCards[0])} + ?`;

      const playerHandsHtml = bj.hands.length
        ? bj.hands.map((h, idx) => {
            const sc = scoreBjHand(h.cards);
            const isAct = bj.phase === "player" && idx === bj.activeHand;
            const label = bj.hands.length > 1 ? `HAND #${idx + 1}` : "SPARROW'S HAND";
            const scoreStr = `${sc.soft && sc.total <= 21 ? "Soft " : ""}${sc.total}`;
            const badge = h.outcomeText
              ? `<span class="bj-outcome ${h.outcome}">${h.outcomeText}</span>`
              : isAct
                ? `<span class="bj-outcome turn">YOUR TURN</span>`
                : "";
            return `
              <div class="bj-hand-box ${isAct ? "active" : ""} ${h.outcome}">
                <div class="bj-hand-hdr">
                  <span>${label} &bull; <strong>${scoreStr}</strong>${h.doubled ? " (2×)" : ""}</span>
                  <span class="bj-bet-tag">🪙 ${h.bet}</span>
                  ${badge}
                </div>
                <div class="bj-cards-row">${h.cards.map((c) => renderBjCardHtml(c, false)).join("")}</div>
              </div>`;
          }).join("")
        : `<div class="bj-hand-box">
             <div class="bj-hand-hdr"><span>SPARROW'S HAND &bull; <strong>—</strong></span><span class="bj-bet-tag">🪙 ${wager}</span></div>
             <div class="bj-cards-row"><div class="bj-card back"><div class="bj-back-orn">❖</div></div><div class="bj-card back"><div class="bj-back-orn">❖</div></div></div>
           </div>`;

      const canDbl = canDoubleCurrentHand();
      const canSpl = canSplitCurrentHand();
      const curBet = bj.hands[bj.activeHand]?.bet || wager;

      gameBodyHtml = `
        <div class="gamble-game-desc">
          Beat the dealer to <strong>21</strong> without busting! Natural Blackjack pays <strong>3:2</strong> &bull; Dealer stands on <strong>17</strong> &bull; <strong>Double Down</strong> &amp; <strong>Split</strong> supported!
        </div>
        <div class="bj-table">
          <div class="bj-dealer-row">
            <div class="bj-hand-hdr"><span>${gambler.name.toUpperCase()} (DEALER) &bull; <strong>${dealerTotalTxt}</strong></span></div>
            <div class="bj-cards-row">${dealerHtml}</div>
          </div>
          <div class="bj-hands-grid ${bj.hands.length > 1 ? "split" : ""}">${playerHandsHtml}</div>
        </div>
        <div class="gamble-result ${bj.outcomeCls}">
          ${bj.resultMsg || "Choose your wager below and click Deal Hand!"}
        </div>
        <div class="gamble-action-row">
          ${bj.phase === "player"
            ? `<button id="bjHitBtn" class="start-btn gamble-main-btn">🃏 HIT</button>
               <button id="bjStandBtn" class="hud-btn gamble-cash-btn">✋ STAND</button>
               <button id="bjDoubleBtn" class="start-btn gamble-main-btn bj-double-btn" ${canDbl ? "" : "disabled"}>⚡ DOUBLE DOWN (+${curBet}c)</button>
               ${canSpl ? `<button id="bjSplitBtn" class="start-btn gamble-main-btn bj-split-btn">✂ SPLIT PAIR (+${curBet}c)</button>` : ""}`
            : bj.phase === "dealer"
              ? `<button class="hud-btn gamble-main-btn" disabled>Dealer drawing...</button>`
              : `<button id="bjDealBtn" class="start-btn gamble-main-btn" ${!canAfford ? "disabled" : ""}>🃏 ${bj.phase === "result" ? "Deal New Hand" : "Deal Hand"} (${wager} Coin)</button>`
          }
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
          <div class="gamble-eyebrow">ROADSIDE CASINO TABLE &bull; ${gambler.roadLabel.toUpperCase()}</div>
          <h2 class="gamble-title">🃏 ${gambler.name}</h2>
        </div>
        <div class="gamble-hdr-right">
          <div class="gamble-coin-pill">🪙 <strong>${state.player.coins}</strong> Coin</div>
          <button id="closeGambleBtn" class="hud-btn">&times; Leave Table [Esc]</button>
        </div>
      </div>

      <div class="gamble-quote">“${quoteText}”</div>

      <div class="gamble-tabs">
        <button class="gamble-tab ${activeGame === "blackjack" ? "active" : ""}" data-game="blackjack" ${locked ? "disabled" : ""}>🃏 Blackjack (21)</button>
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

    if (activeGame === "blackjack") {
      container.querySelector("#bjDealBtn")?.addEventListener("click", startBlackjack);
      container.querySelector("#bjHitBtn")?.addEventListener("click", bjHit);
      container.querySelector("#bjStandBtn")?.addEventListener("click", bjStand);
      container.querySelector("#bjDoubleBtn")?.addEventListener("click", bjDoubleDown);
      container.querySelector("#bjSplitBtn")?.addEventListener("click", bjSplit);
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
