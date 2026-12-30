# SPARROW — 3D Open-World Archery RPG

Zero-dependency pure-WebGL first-person archery RPG built on the MYMA 3D Shattered Ring framework. Play as **Sparrow**, a young archer-for-hire starting deep in the woods with a bent homemade willow bow—earning coin through hunting, protection, escort, investigation, trick-shot, ambush, and duel contracts across five biomes, upgrading your bow at village Archery Shop Huts, conquering the 30-wave Center Conduit Ethereal Trials, and choosing between the **Good Path** (*Sunfeather Greatbow ★*) or **Evil Path** (*10s Shadow Cloak*).

- **Repository:** `https://github.com/pmidi-gametime/sparrow.git` (`main` branch)
- **Live Site:** `https://arcadegrenade.com/sparrow/` (embedded from Render static site `https://sparrow-nzly.onrender.com`, which auto-redirects direct visits to `arcadegrenade.com/sparrow/` without affecting iframe embeds or `localhost`)
- **Workspace Path:** `/Users/paulmiddleton/Documents/Sparrow` *(Never modify `/Users/paulmiddleton/Documents/Myma`—Sparrow is an independent repo.)*

---

## Run Locally & Deploy

```bash
# Run locally
cd /Users/paulmiddleton/Documents/Sparrow
python3 -m http.server 8092
# Open http://localhost:8092/ in Chrome

# Push updates to GitHub & auto-deploy Render
cd /Users/paulmiddleton/Documents/Sparrow
git add -A
git commit -m "Describe update"
git push origin main
```

---

## Default Controls (All Rebindable in Settings)

| Action | Default Input | Notes |
| --- | --- | --- |
| Move / Strafe | `W` `A` `S` `D` | Rebindable |
| Look / Aim | Mouse (Pointer Lock) or Arrow Keys | Sensitivity & Invert-Y in Settings |
| Sprint / Jump | `Shift` / `Space` | Rebindable |
| Draw & Shoot Bow | Hold `Right-Click` → Release | Infinite arrows; partial draw fires with proportional velocity & power; engages Slow-Mo & Zoom while Focus Meter has charge |
| Melee Bow Bash | `Left-Click` | Fast close-range swing with knockback |
| Cancel Bow Draw | `C` | Relax bowstring without firing |
| Talk / Shop / Shrine / Portal | `E` (or Click on Shop/Shrine/Monolith/Portal) | Interact with NPCs, Archery Shop Huts, Campfires, Sanctuary Shrines, Conduit Portal, Monolith, Lost Children & Gold Nuggets |
| Heal (Meat / Tonic) | `H` | No auto-regen! Meat heals +35 HP; Fletcher's Tonic heals +65 HP |
| Shadow Cloak (Evil Path) | `Q` | 10s completely unseen (even while shooting), 20s cooldown |
| Power Surge (Special Powerup) | `F` | 15m-diameter 360° shockwave launching animals & NPCs sky-high 50–75m through the air (0 damage — never aggros villages; 30s cooldown) |
| Quick-Draw Telescope | Hold `R` + Mouse Wheel | Live distance rangefinder & Raider Camp scout scanner |
| Lantern / Day-Night | `L` / `T` | Toggle lantern light & manual Day/Night swap (auto 15-min cycle also active) |
| Pause / Map / Missions / Pack | `Esc` / `M` / `J` / `I` | 6-Tab Pause Menu (3D Map + Compass Waypoints, Missions, Reputation & NPCs, Bow & Pack, Conduit Waves, Settings) |

---

## Project Architecture & File Map

```text
/Users/paulmiddleton/Documents/Sparrow/
├── index.html                # Main game shell, HUD, modals, 6-tab Pause Menu, Test Bench
├── styles.css                # Full UI theme, HUD, shop cards, mission popups, scrollable Test Bench
├── render.yaml               # Render static site config
├── README.md                 # Setup, controls, architecture & Test Bench guide (this file)
├── DESIGN.md                 # Full Game Design Document & technical systems reference
├── DIALOGUE_SHEET.md         # Complete roster of 34 NPCs, 39 missions & all in-game dialogue
├── CONDUIT_WAVES.md          # Complete spec for all 30 Ethereal Range waves & Malvex Demon Boss
├── data/
│   ├── upgrades.json         # 4 sequential categories (12 core upgrades) + 3 Special Powerups ($1000–$3000) + Tonic
│   ├── npcs.json             # 34 Named NPCs across 5 villages, 4 new desert POIs & rural covens
│   └── missions.json         # 39 handcrafted missions (core, specialty, desert, Act IV Good/Evil)
├── diorama/
│   ├── index.html            # Embedded 3D Shattered Ring Pause Menu Map iframe
│   ├── main.js               # Smooth 220×220 3D map renderer, desert landmarks, waypoint click-to-set
│   └── styles.css            # Diorama pin & overlay styles
├── src/
│   ├── main.js               # Core WebGL1 engine, terrain, walkable swamp pier, sky/clouds, missions, AI, HUD, audio
│   ├── state.js              # 3-slot versioned auto-save, bow stat calculator, morality/rumor/vigilante rules
│   ├── combat.js             # Bow viewmodel, arrows, animals, tree targets, weapon meshes, sphere-ray hit math
│   ├── glbLoader.js          # GLB 2.0 loader with skeletal clip baking, A/T-pose shoulder lowering & procedural limb animation
│   ├── shopUI.js             # Visual tabbed Archery Shop modal with SVG art, live stat bars & tier locks
│   ├── gamblingUI.js         # Roadside Casino Parlor UI (Head-to-Head Blackjack w/ Double & Split, Crown & Anchor 3-Dice, High-Low)
│   ├── conduitWaves.js       # Center Conduit 30-wave ethereal shooter + 3 moving Astral Drift platforms + Thunderbird boss
│   └── demonBoss.js          # Mirehollow Monolith 3-phase boss fight vs. Malvex + 2.8s particle disintegration
└── assets/
    ├── sparrow_portrait.jpg  # Title screen hero portrait
    ├── sparrow_title_logo.png# Bird-integrated floating title reveal logo
    ├── audio/                # Audio: 1.mp3 & 2.mp3 (overworld), 3.mp3 (Conduit), boss_monolith.mp3 (Malvex), wolf_attack.mp3
    ├── models/*.glb          # 27 character GLBs (11 skeletal rigged + 16 procedurally animated)
    └── structures/*.glb      # 17 structure/prop GLBs (houses, tavern, windmill, castle, huts, tents, stalls, etc.)
```

---

## Active Cache-Busting Query Versions

Whenever editing JS, CSS, JSON, or diorama files, bump the corresponding `?v=` query parameter in `index.html`, `src/main.js`, or `diorama/index.html` so Render/browser caches always pull fresh code:

| File | Imported From | Current Version |
| --- | --- | --- |
| `styles.css` | `index.html` | `?v=21` |
| `diorama/index.html` | `index.html` | `?embed=1&v=8` |
| `diorama/main.js` | `diorama/index.html` | `?v=8` |
| `src/main.js` | `index.html` | `?v=70` |
| `src/state.js` | `src/main.js` | `?v=27` |
| `src/glbLoader.js` | `src/main.js` | `?v=51` |
| `src/combat.js` | `src/main.js` | `?v=27` |
| `src/shopUI.js` | `src/main.js` | `?v=25` |
| `src/gamblingUI.js` | `src/main.js` | `?v=2` |
| `src/conduitWaves.js` | `src/main.js` | `?v=22` |
| `src/demonBoss.js` | `src/main.js` | `?v=23` |
| `data/upgrades.json` | `src/main.js` | `?v=27` |
| `data/npcs.json` | `src/main.js` | `?v=30` |
| `data/missions.json` | `src/main.js` | `?v=30` |

---

## Secret Developer Test Mode (Hidden from Public Version)

The **Public Version** hides all test buttons, cheat tools, and Conduit wave auto-equip toggles. To enter **Developer Test Mode** (which protects your real save slots with `isTestBenchMode = true`):

- **Hold `T` + `E`** while clicking **`Start New Game ▸`** (or **`Continue ▸`**) on the Main Menu.
- Opens the **`🛠 Test Suite`** Pause Menu tab (also accessible anytime via the bottom-left **`🛠 TEST SUITE`** button) featuring:
  - **`+🪙 5,000 Coin`** & **`🪙 Drop to $0`** instant funds buttons, Full HP + 50 Shield, Unlock 30 Waves, Calm Villages, Open Shop Anywhere, and 3/4 Crossroads triggers.
  - **Weapons & Powers Lab:** 1-click switch between all 5 bow frames (including **Sunfeather Greatbow ★**), toggle **Double Arrows**, **Power Surge `[F]`**, **Explosive Arrows**, **Shadow Cloak `[Q]`**, and all core upgrades, or **Equip ALL / Reset to Starter**.
  - **Test ALL 39 Missions:** Filterable 1-click **Warp & Start** launcher for every single mission in `data/missions.json` (auto-configures Path, Nighttime, and 30-wave gates).
  - **29 Curated Test Scenarios** + full **30 Conduit Waves** instant launcher (with auto-equip toggle):

1. **Opening Boar Hunt Tutorial** — Deep Woods spawn + on-rails 3-step tutorial + Tanner Hal run-in
2. **Oakhaven Archery Shop Hut (600 Coin)** — Inspect bow-covered shop hut & purchase sequential upgrades
3. **Protect Merchant Eli Ambush Test** — Ambushers attacking protectee (fail if Eli dies)
4. **PI Tail & Telescope Scout Test** — Stealth surveillance distance meter + Telescope `[Z]` scouting
5. **3/4 Point of No Return Crossroads** — Good (Sunfeather Greatbow ★) vs. Evil (10s Shadow Cloak `[Q]`)
6. **GOOD GRAND FINALE (Sunfeather Bow ★)** — Siege of the Conduit vs. Warlord Vane at `(0, 0)`
7. **EVIL PATH + Shadow Cloak `[Q]` + Good Vigilantes** — Rumor-upset Oakhaven (calm) + 2-man Good Vigilante squad
8. **Full-Map 'SPARROW' Title Cutscene** — Sweeping orbital zoom-out + bird-integrated title reveal
9. **Conduit Portal → Wave 1 (Awakening)** — Space Warp Portal transition into Starter Bow pop-up wave
10. **Conduit Wave 10 — Moving Platform I (Aurora)** — First gliding Astral Platform + Tier 1 upgrades
11. **Conduit Wave 20 — Moving Platform II (Nebula)** — High-speed platform + twin Golden Eagles
12. **Conduit Wave 30 — Singularity Voyage Boss** — All 12 core upgrades + 6-part Holographic Thunderbird boss
13. **Oakhaven Sanctuary Shrine** — Sculpted Waystone Obelisk (Full HP + 50 Shield, 30s cooldown)
14. **Mirehollow Monolith — Floating Demon Spirit Boss** — Crimson Monolith → 3-phase Malvex Abyss battle
15. **Target-Shooting Duel vs. Rowan Quickdraw** — Open SW rural range scaled to bow tier, matched ballistics
16. **Wandering Ranger vs. Evil Coven Betrayal** — Auto-popup betrayal dilemma at Hollow Pines Coven
17. **Multi-Lead Investigation (Lost Cartographer)** — Joren → Bram → Elena → Scholar Darius chain
18. **Sniper Ambush Wait (The Long Wait)** — 45–160s ambush stakeout for neutral Rival Mercenary
19. **The Rope-Cut Rescue (Trick Shot)** — Snipe single glowing rope above hanging barred iron cage
20. **Night-Signal Smugglers (Night Only)** — Blinking blue wrought-iron lanterns at Night
21. **Silent Sabotage (Zero Bloodshed)** — Snipe covered wagon wheel spoke & oil lantern without harming guards
22. **Intercept the Message-Hawk (Sky Target)** — ~500m valley flight (requires Recurve + Bodkin)
23. **Defend Frostspire Gate (3-Wave Siege)** — Friendly-fire-immune village militia 3-wave defense
24. **Outer-Map Lost Child & Wild Gold Nugget** — Escort Little Pip + wild gold exchange test
25. **Expanded Desert: Sun-Spire, Red-Dune & Scorpion Ridge** — Stepped temple, colonnade, desert trails & settlements
26. **Revamped Mirehollow Swamp Dock (Walkable Pier)** — Plank boardwalk, ramps, town pier plaza & moored swamp skiff
27. **Roadside Casino (Blackjack, Dice & High-Low)** — Gilded casino show-wagon & subtle dealer face lighting
28. **Frostspire Mountaintop Citadel & Great Hall Interior** — Fortified courtyard, vaulted Great Hall, hearths & seated King Kael
29. **Special Powerups Showcase (6,500 Coin)** — Test `⚡ SPECIAL` shop tab (Double Arrows, Power Surge `[F]`, Explosive Arrows)
