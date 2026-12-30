# SPARROW — Complete Game Design & Systems Document

> **Handover Note for Future Agents / Developers:** This document describes the exact implemented state of **SPARROW** (`/Users/paulmiddleton/Documents/Sparrow`). Every rule, coordinate, formula, and rendering detail below reflects the live codebase (`src/main.js`, `src/state.js`, `src/combat.js`, `src/glbLoader.js`, `src/shopUI.js`, `src/conduitWaves.js`, `src/demonBoss.js`).

---

## 1. Core Concept & Game Loop

- **Protagonist:** Sparrow, a young male archer-for-hire starting deep in the woods (`dx: 58, dz: 100`) with a crooked **Homemade Willow Bow** (infinite arrows, pinpoint aim, steep trajectory arc based on slow arrow speed).
- **Economy:** Missions reward **Coin only** (no free gear drops). All 12 core bow upgrades, 3 super-expensive **⚡ Special Powerups** (`1000–3000 Coin`), and Healing Tonics are purchased at **Archery Shop Huts** located in villages.
- **Progression Arc:**
  1. **Intro (On-Rails Boar Hunt):** Isolated glade (only tutorial boar + Tanner Hal spawn until title reveal finishes). 3 steps: Look around to spot boar → Hold Right-Click to charge → Release to one-shot kill. Tanner Hal sprints in from out of frame, buys the meat for **45 Coin**, and points Sparrow toward Oakhaven's Archery Shop. Followed by a sweeping full-map zoom-out cutscene with the floating bird-integrated **`SPARROW`** logo.
  2. **Early Exploration Hook:** The first Named NPC Sparrow talks to in Oakhaven offers **`Shrines of the Five Hearths`** (visit & attune all 5 biome Sanctuary Shrines for 160 Coin).
  3. **Open-World Contracts & Village Drying-Up:** Background villagers offer up to `VILLAGE_SIDE_JOB_CAP = 2` side-contracts per village before work dries up and they direct Sparrow to other biomes. Named NPCs offer 1 signature contract each; ~15% require returning to the giver (`returnToGiver: true`), one-way courier/escort/find jobs pay immediately at the destination, and field combat/hunt jobs trigger a sprinting local runner cutscene to pay Sparrow on-site.
  4. **Center Conduit Ethereal Trials (30 Waves):** Interacting with the Stonehenge Portal at `(0, 0)` warps Sparrow into an ethereal archery range spanning 6 cosmic realms & 30 escalating waves (with Moving Astral Platforms on Waves 10, 20, and 30). Harder waves gate behind specific Shop upgrades; Wave 30 requires all 12 core upgrades.
  5. **Point of No Return (3/4 Crossroads):** Triggered automatically upon completing **`POINT_OF_NO_RETURN_COUNT = 10`** core contracts (or clearing Wave 30). Sparrow chooses **Good Path** (*Sunfeather Greatbow ★*, locked if `alignment <= -45`) or **Evil Path** (*10s Shadow Cloak `[Q]`*).
  6. **Act IV Climax (4 Missions) & Grand Finale:** Finale missions I → II → III auto-chain upon completion. The **Grand Showdown** (*Siege of the Conduit* on Good / *The Crimson Coronation* on Evil) requires **all 30 Conduit Waves cleared** and auto-launches once criteria are met, culminating in the Victory Epilogue.

---

## 2. World Geography & Coordinate System

- **World Dimensions:** `700m × 700m` (`WORLD_SIZE = 700`, `HALF = 350`), mapped from diorama coordinates `[-160, +160]` via `DIORAMA_SCALE = 320 / 700`, `toWorld(dx, dz) = [dx / DIORAMA_SCALE, dz / DIORAMA_SCALE]`, `HEIGHT_SCALE = 1.45`.
- **Map-Edge Abyss Fall-Off:** Players can walk past `±350m` (`isOffMapEdge`) and plunge to their death (`y < -62`), respawning safely at the nearest friendly village (`YOU FELL OFF THE EDGE OF THE WORLD`). All NPCs, wild animals, and Lost Children are safely clamped on-map (`clampActorToMap`).
- **No Fast Travel:** Fast travel was intentionally removed so walking across the biomes drives exploration and prevents breaking escort/mission states. Clicking any landmark in the Pause Menu Map sets a **`♠` Compass Waypoint**.

### Biomes, Settlements & Key Landmarks (`dx, dz` Diorama Coordinates)

| Region / Landmark | Biome | `(dx, dz)` | Key Features |
| --- | --- | --- | --- |
| **Deep Woods Boar Glade** | Verdant Edge | `(58, 100)` | Game start, on-rails boar hunt, circling sparrows & dawn sun-motes |
| **Oakhaven Village** | Plains (South) | `(0, 84)` | Tavern, Windmill, Well, Campfire, Archery Shop `(12, 77)`, Sanctuary Shrine `(6, 98)`, 8 Villagers |
| **Frostspire Keep** | Mountains (North) | `(0, -116)` | Iron Castle, 3 Watchtowers, Forge, Campfire, Archery Shop `(14, -115)`, Sanctuary Shrine `(-4, -108)`, 6 Villagers |
| **Sunreach Cisterns** | Desert (West) | `(-112, -14)` | Main Oasis `(-122, 4)`, Desert Houses, Bazaar, Archery Shop `(-100, -16)`, Sanctuary Shrine `(-106, -8)`, 6 Villagers |
| **Red-Dune Outpost** | Desert (NW) | `(-102, -86)` | Frontier desert settlement, Watchtower, Mirage Spring `(-114, -94)` + palms, Campfire, Tariq, 4 Settlers |
| **Sunken Sun-Spire Ruins** | Desert (Far-W) | `(-132, -54)` | 3-tier stepped sandstone temple, 10-step grand staircase, fluted colonnade, solar gate, Scholar Soraya camp |
| **Whispering Arch & Mirage Oasis** | Desert (Deep SW) | `(-128, 46)` | 11-segment curved natural sandstone arch over Emerald Mirage Pool + 34 desert palms, Shrine & Gold Nugget |
| **Scorpion Ridge Trading Post** | Desert (SW) | `(-98, 74)` | Southern desert settlement, Forge, Campfire, **2nd Desert Archery Shop `(-91, 78)`**, Kessa, 4 Settlers |
| **Sand-Rock Outlaw Hollow** | Desert (Deep SW) | `(-125, 96)` | Rural outlaw desert camp (Jackal Broker Malik) |
| **Mirehollow Bog** | Swamp (East) | `(98, -20)` | Timber-railed lantern Boardwalk `(64..116, -20)`, Swamp Huts, Archery Shop `(108, -20)`, Sanctuary Shrine `(102, -24)`, 5 Villagers |
| **Mirehollow Monolith** | Swamp (NE) | `(126, -58)` | Gothic Obelisk: **Crimson Red** before defeating Malvex → permanently **Serene Cyan** 30s-cooldown Health/Shield Shrine after (no rematch) |
| **Verdant Canopy** | Forest (SE) | `(114, 102)` | Ancient Mother-Tree, Treehouses, Watchtower, Archery Shop `(104, 103)`, Sanctuary Shrine `(96, 98)`, 6 Villagers |
| **Great Conduit Crater** | Center | `(0, 0)` | Smooth circular crater, carved Stonehenge monoliths, curved Ethereal Portal (30 Waves + Act IV Grand Finale) |
| **Hollow Pines Outlaw Coven** | Rural NW of Oakhaven | `(-37.5, 62)` | Broker Corvus & The Red Crow; `coven_dilemma` site |
| **Red-Rock Syndicate Coven** | Rural Desert/Frost | `(-60, -48)` | Vex the Pale & Raze the Jackal |
| **Black-Water Bog Coven** | Rural South Marsh | `(72, 14)` | Nightshade |
| **Rural Target Duel Meadow** | SW Open Meadow | `(-74, 108)` | Tree-free, NPC-free range where Rowan's duel transports players |
| **Outlaw Ridge Camp** | Rural Central-East | `(46, 36)` | Safe respawn camp if exiled from nearby towns |

### Outer-Map Exploration Content
- **4 Lost Children (`LOST_CHILDREN`):** Found near the far map corners (`Little Pip (-104,-112) → Oakhaven`, `Young Maya (-134,78) → Canopy`, `Little Tomas (128,-114) → Sunreach`, `Young Wren (136,118) → Frostspire`). Follow at exact player speed; reuniting with parent pays 140–155 Coin + `+15 Good`.
- **14 Wild Gold Nuggets (`GOLD_NUGGETS`):** Gleaming rotating gold crystals in desolate outer crags and desert ruins. Picking one up assigns a random non-exiled NPC/villager in the closest village (`🪙` compass marker) who buys each nugget for **65 Coin**.

---

## 3. Archery, Focus Meter, Upgrades & Combat

### Bow Mechanics
- **Proportional Partial-Draw Firing:** Outside the opening tutorial (`tutorialStep === 2`), releasing at any draw level fires an arrow with `drawPower = Math.max(0.11, charge)`:
  - `speed = bowStats.speed * drawPower` (quick mash flops close to feet; half draw = 50% velocity; full draw = 100%).
  - `damage = Math.max(3, Math.round(bowStats.damage * drawPower))` (half draw = 50% power; full draw = 100%).
  - **Pinpoint Aim:** Zero random spread or hand sway (`spreadDeg = 0`, `swayAmp = 0`, trajectory drop guide always visible); players aim cleanly by adjusting elevation for gravity trajectory arc based on arrow speed.
- **Base Homemade Willow Bow:** `18 dmg`, `18 melee`, `34 m/s`, `18.5 gravity`, `0.92s drawTime`, pinpoint aim (`0°` spread), `2.0× crit`, `0.78× slowMo`, `1.15× zoom`, `5.0s Focus Meter`.
- **Slow-Mo Focus Meter:** Drains continuously while bow is drawn (`combat.bow.drawing`). When depleted, the bow remains drawn at normal speed & FOV (slow-mo & zoom pause). Refills automatically whenever the bow is not drawn—**empty to full in 5.0 seconds for all tiers**.
  - Base: **5s** (`0.78×` speed, `1.15×` zoom)
  - Tier 1 (`focus_breath`): **8s** (`0.62×` speed, `1.35×` zoom)
  - Tier 2 (`focus_hawkeye`): **12s** (`0.42×` speed, `1.75×` zoom)
  - Tier 3 (`focus_trance`): **16s** (`0.24×` speed, `2.25×` zoom)
- **Sequential Tier Locks (`isUpgradeLocked`):** Each of the 4 core shop categories has Tiers 1 → 2 → 3 (locked cards display a padlock overlay until the prior tier is owned). The **`⚡ SPECIAL` Powerups** category has **no tier locks** — any of the 3 super-expensive powerups can be bought in any order once you have the coin!

### Shop Upgrade Catalog (`data/upgrades.json`)

| Category | Tier 1 | Tier 2 | Tier 3 |
| --- | --- | --- | --- |
| **Bow Frames** | Hunter's Ash Bow (50c) | Ranger's Recurve Bow (185c) | Composite Warbow (415c) |
| **Arrow Flight** | Goose-Feather Fletching (45c) | Bodkin Flight Shafts (160c) | Wind-Piercer Quiver (355c) |
| **Archer's Focus** | Hunter's Breath (75c, 8s) | Hawk-Eye Focus (205c, 12s) | Still-World Trance (390c, 16s) |
| **Attack Power** | Iron Broadheads (60c) | Barbed Steel Heads (180c) | Serrated Tempered Heads (380c) |
| **⚡ Special Powerups** *(No tier lock)* | **Double Arrows** (1000c — 2 paired arrows per shot) | **Power Surge `[F]`** (2000c — 15m-diameter 360° shockwave launching animals & NPCs sky-high 50–75m through the air, 0 dmg, 30s recharge; map-edge clamped & NPCs jog back home) | **Explosive Arrows** (3000c — fiery AoE explosion on hit) |
| **Consumable** | Fletcher's Healing Tonic (35c, +65 HP) | — | — |

- **Good Path Special Unlock — Sunfeather Greatbow ★:** `≥128 dmg`, `≥52 melee`, `≥128 m/s`, `≤3.2 gravity`, `0.29s draw`, pinpoint aim, `2.6× crit`.
- **Evil Path Special Unlock — Shadow Cloak `[Q]`:** 10 seconds completely invisible to all enemies and vigilantes even while shooting (`20s` cooldown).

### Health, Shield & Shrines
- **No passive HP regen.** Heal via `[H]` (Meat `+35 HP` from wild game, Tonics `+65 HP`), resting at village Campfires (100% HP), or interacting with **Village Sanctuary Shrines** (100% HP + `+50 Shield` bar, **30s recharge cooldown** per shrine to prevent infinite-life abuse).

---

## 4. Morality, Evil Path Balance & Village Defense Rules

- **Alignment Scale (`-100` to `+100`):**
  - `+55..+100`: `☀ HERO` (Folk Hero)
  - `+20..+54`: `✦ GOOD` (Honest Archer)
  - `-19..+19`: `◈ NEUTRAL` (Freelance Bow)
  - `-44..-20`: `⚠ SHADY` (Shady Mercenary)
  - `-64..-45`: `☠ OUTLAW` (Wanted Outlaw)
  - `-100..-65`: `☠ VILLAIN (VIGILANTES)` (Notorious Villain)
- **Evil Missions NEVER Cause Village Mobbing:**
  - `isTownsHostile(state)` always returns `false`; `isVillageHot(state, vKey)` only triggers on physical exile (`villageOffenses >= 2`).
  - Completing an Evil contract adds `+25` **local rumor distrust** (`state.villageHeat[vKey]`) to the nearest village (`isVillageRumored` at `≥25`). That village becomes **upset**: its Good NPCs and background villagers refuse to offer Good contracts/side-jobs, pushing Sparrow to visit farther villages—while the village stays calm and Archery Shops/Shrines stay open.
  - At `chosenPath === "evil"` or `alignment <= -60` (`isVigilanteHunted`), roving **2-man Good Vigilante squads** (*Oathsworn Vigilante* + *Ring Vigilante Ranger*, 30 Coin each) periodically ambush Sparrow outside towns (every ~58–80s, max 1 squad alive)—fair fights that reward archery skill or **Shadow Cloak `[Q]`**.
- **Physical Assault Against Villagers (Anti-Murderhobo Protection):**
  - Attacking a Good/Neutral NPC **inside a village (`76m` radius)** rallies that village's strong armed militia (`170–220 HP`, swords/bows/staffs) to converge fast.
  - **1st Offense (Subdued):** Respawns outside town; village becomes **Wary (`villageOffenses = 1`)**—villagers stand down but distrust Sparrow until redeemed by completing an honest contract there.
  - **2nd Offense (Exiled):** Village kills Sparrow and **Exiles (`villageOffenses = 2`)** them to a different village; the exiled town attacks on sight permanently.
  - **Rural / Wandering NPCs:** Attacking an NPC outside village bounds (`isRural` or outside `76m`) ONLY aggros that single NPC.
  - **Evil Coven NPCs:** Attacking Evil NPCs rallies nearby Evil allies only—Good villagers never defend Evil NPCs.
- **Village Animal Defense & Friendly-Fire Immunity:**
  - If a wild animal attacks inside a village, nearby villagers converge to slay it. During any active animal attack or village siege—plus a **`+1.0s` grace window** after the animal dies—villagers are **100% immune** to accidental player arrows/melee (`ALLY SAFE`, zero retaliation).
  - During Target-Shooting Duels (`isDuelActive()`), all NPCs/villagers are also 100% immune to stray arrows.

---

## 5. Special Mission Mechanics

| Mission `type` | Behavior & Completion Rules |
| --- | --- |
| `hunt` / `moving_hunt` / `sniper_targets` | Clears stray ambient animals within 82m of pack hunts, tags mission animals `★`, checks exact dead count + 450ms beat before completion. |
| `protect` | Ambushers specifically target the protectee; mission fails immediately if protectee HP reaches 0. Engages when player enters 72m. |
| `escort` | Escortee walks toward destination when player is within 24m, spawning 2 ambush waves; fails if escortee dies; pays immediately on arrival. |
| `tree_shoot` | Spawns elevated hanging/swaying targets (pouches, nests, lanterns, wind-bells, moving beacons). |
| `deliver` / `find` | One-way destination delivery (banded cargo pallet) or missing person search; pays on arrival. |
| `tail` | Private Investigator surveillance: stay 12–48m behind suspect until destination; suspicion meter resets attempt at 100%. |
| `scout` | Use Telescope `[Z]` (up to 280m) or close look (<55m) to scan 3 Raider Camps. |
| `duel_shoot` | Transports Sparrow & Rowan to open SW rural meadow `(-74, 108)` aiming West; distance scales to bow tier (`24m / 36m / 52m / 70m / 90m`); Rowan uses Sparrow's exact `bowStats` with 4-step iterative ballistic solver. |
| `coven_choice` | Wandering Ranger Gideon sends you to Hollow Pines Coven; approaching auto-pops an Evil betrayal counter-offer (stay loyal for 135c / +18 Good OR betray Gideon for 265c / -30 Evil). |
| `investigate` | Multi-lead chain (`Joren → Bram → Elena → Scholar Darius`). |
| `ambush_wait` | Wait inside rocky pass overlook ring for 45–160s until neutral Rival Mercenary walks through; drop before escape. |
| `rope_cut` | Snipe single glowing rope above hanging barred iron cage to instantly free captive and scatter guards. |
| `night_signal` | Blinking blue wrought-iron lanterns ignite only at Night (`[T]` or auto-night); follow chain to smugglers. |
| `sabotage` | Shoot both covered wagon Wheel Spoke and Hanging Lantern without hurting either patrolling guard (hurting a guard fails mission). |
| `bird_courier` | Requires `bow_recurve` + `flight_bodkin`; ~500m high-sky valley flight from Verdant Canopy to Sunreach Gate. |
| `village_siege` | 3-wave defense of Frostspire Gate alongside friendly-fire-immune village militia. |
| `monolith_boss` | Mirehollow Monolith → 3-phase Ethereal Abyss battle vs. **Malvex, the Floating Demon Spirit** (460 HP, shootable Spirit Orbs, Phase 2 Soul-Lantern shields, 2.8s 120-shard particle disintegration victory animation). Non-repeatable; Monolith turns Cyan Health/Shield Shrine permanently afterward. |
| `shrines` | Attune all 5 biome Village Sanctuary Shrines. |
| `boss_finale` | Act IV Grand Showdown at Great Conduit Crater `(0, 0)` (requires 30/30 Conduit Waves). Stepping into the crater triggers an over-the-wall ambush from out of sight behind the rim (`r = 76–88m`) with blazing-fast enemies (`13.4–15.6 m/s`) and looped `boss_monolith.mp3` at **35%** volume; winning launches a full-map 360° spinning zoom-out cutscene with the floating `SPARROW` logo and returns seamlessly to Sparrow for free-roam exploration. |

---

## 6. Graphics, Animation & Audio Engineering

- **Smooth Terrain (`240×240` world / `220×220` diorama):** Per-vertex smooth normals, colors, and emissives (`pushTriSmooth`), adaptive diagonal quad splitting, continuous `smoothstep` transitions on the Great Conduit Crater rim, Catmull-Rom spline roads, sculpted sandstone mesas, and 5-biome blends.
- **Vibrant Sky & Water Stability:**
  - Daytime renders a cerulean-to-sky-blue gradient sky dome (`buildDaySkyDomeMesh`) + golden sun + 56 drifting multi-puff 3D cumulus clouds (`buildCloudMesh`), with world lighting zeroed during the sky pass to prevent 2× overexposure. Nighttime preserves the dark navy sky and 260 stars.
  - Water Pass uses `gl.POLYGON_OFFSET_FILL` (`-1.5, -2.0`), deepened Mirehollow swamp basin (`-1.15`), and dynamic near-plane elevation (`3.5` during high-altitude intro zoom-out cutscene) for zero Z-fighting.
- **Detailed Procedural Architecture (`MeshBuilder.addCylinder` & `addOctahedron`):** Octagonal Sanctuary Shrines, Gothic Mirehollow Monolith, carved Great Conduit Stonehenge & curved Portal Archway, 10-step Sun-Spire Pyramid & colonnade, 11-segment parabolic Whispering Sandstone Arch, timber-piling lantern boardwalk, 3-tier pine trees, curved 6-frond desert palms, round woven-straw archery targets & stave barrels, barred iron cages, 4-wheeled covered sabotage wagons, wrought-iron lamp-posts, and peaked war tents.
- **Multi-Frame GLB Character Animation (`src/glbLoader.js`):**
  - Parallel batched loading (`BATCH = 6`, Named NPCs first, 2-attempt retry + mesh fallback).
  - **11 Skeletal Rigged GLBs** (`adventurer`, `farmer`, `hooded_adventurer`, `man_long_sleeves`, `manaos_soldier`, `pm_wizard`, `scifi_char`, `soldier`, `swat`, `witch`, `wizard`) bake GPU vertex clips (`idle[4]`, `walk[8]`, `run[8]`, `attack[5]`, `aim[1]`) sharing one color/emissive buffer per model.
  - **16 Unrigged/Static GLBs** apply universal deltoid shoulder-hinge lowering (detecting core torso half-width `< 0.20H` and shoulder band `≤ 0.785H`, lowering both T-pose and steep A-pose arms like `mask_woman` & `wizardus_maximus` to a natural `~79°` hang by the sides while protecting wide hat brims) followed by `deformStaticLimbs` procedural walk/run/attack/aim animation.
- **Walkable Frostspire Mountaintop Citadel & Grand Keep Interior (`FROST_CASTLE`):** Replaces the hollow mountain fort shell with a flattened summit citadel (`wx: -22..+22, wz: -300..-256`) featuring solid stone curtain walls & collision, 4 snow-capped conical bastion towers, an open South Gatehouse archway with raised iron portcullis, a cobblestone courtyard with sapphire compass mosaic, garrison armory & archery practice targets, stone wishing well & tactical guard table, ceremonial stairs up into a **full roofed vaulted Great Hall Keep** (exposed oak roof trusses, hanging iron chandeliers, 6 fluted nave columns with heraldic banners & live wall-sconce fires, stained-glass clerestory windows, twin interactive roaring stone hearth fireplaces with dynamic warm point lighting, royal oak banquet tables with goblets, and a walkable 3-step Sovereign's Dais with the Frostspire High Throne, giant stained-glass Rose Window, treasure chests, and 4 Royal Honor Guard Knights).
- **Walkable Mirehollow Swamp Pier & Boardwalk (`getSurfaceHeight`):** Single-source-of-truth multi-span timber causeway, central town pier plaza, west stilt-hut pier, east boatman pier, and dual sloped wooden shore ramps (`MIRE_DOCK_Y = 0.88`, dry above swamp water). Built with individual weathered planks, oak stringer beams, mossy submerged round pilings, smart open-water-only guardrails (never blocking junctions), glowing bog-lantern posts, Ferryman Reed's moored swamp skiff, and hollow wooden plank footsteps. All Mirehollow structures, shops, shrines, and NPCs stand flush on the pier.
- **Roadside Casino Show-Wagons (`ROADSIDE_GAMBLERS` + `src/gamblingUI.js`):** 4 seated dealers (**Slick Barnaby**, **Lucky Margo**, **Dice-Eye Vance**, **Three-Finger Sal**) camped right off the main Ring Roads in gilded casino show-wagons with subtle warm face lighting, felt counters, 3D cards/dice/chips, chasing marquee bulbs, and `🃏` compass markers. Clicking or pressing `[E]` opens the playable Casino Parlor with **Head-to-Head Blackjack (21)** (Hit, Stand, **Double Down**, **Split Pair**, 3:2 natural Blackjack, Dealer stands on 17), **Crown & Anchor** (3 ivory dice, 2×/3×/5×), and **High-Low Draw** (press-your-luck card streak up to 10× with Cash Out).
- **Character Model Roster:** Non-humanoid novelty models (`ghoul.glb` lantern statue and `hotdog_man.glb`) are removed from all NPCs, villagers, and encounters.
- **Background Music (`MusicManager`) & Procedural Web Audio (`SoundFX`):**
  - **Background Music (`assets/audio/`):** Plays `1.mp3` at game start, then `2.mp3`, then back to `1.mp3` in an endless loop throughout the overworld (smoothly ducking slightly during the full-map Title Reveal fanfare). Entering the Center Conduit crater wave games smoothly crossfades into looping `3.mp3`, and entering the Mirehollow Monolith Demon Spirit battle smoothly crossfades into looping `boss_monolith.mp3` boosted to **35%** default volume (automatically returning to **14%** back in the overworld). Unlocked on first user gesture, defaults to a gentle **14%** volume (~0.041 gain in normal gameplay; ~0.150 gain during Monolith boss), and has an independent **Background Music** ON/OFF toggle (`settings.music`) plus a live **Music Volume** slider (`0%–100%`, `settings.musicVolume`) in **Pause Menu → Settings**.
  - **Combat & Wildlife Audio (`SoundFX` + `wolf_attack.mp3`):** Uses single-instance `wolf_attack.mp3` for ferocious wolf attacks (never overlaps even in packs of 3, and stops immediately via `syncWolfAttackAudio()` as soon as all attacking wolves are defeated), paired with deep guttural boar gore-snorts, snapping gator jaw-claps, full-screen animated SVG claw-swipe / tusk-rip / jaw-bite hit overlays, dramatic 3D beast lunge animations with glowing eyes & bared fangs, player knockback + camera impact shake, plus procedural bow draw/twang, hit/crit chimes, melee bash, cloak swoosh, biome/wood footsteps, bird chirps, ambient wind, shrine blessing, and title fanfare.
