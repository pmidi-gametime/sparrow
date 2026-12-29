# SPARROW — Center Conduit 30-Wave Ethereal Range & Mirehollow Demon Boss

Reference sheet for `src/conduitWaves.js` (30 Ethereal Waves across 6 Cosmic Realms) and `src/demonBoss.js` (Mirehollow Cursed Monolith Boss).

---

## 1. Center Conduit Portal Rules (`(0, 0)`)

- **Portal Entry:** Stepping into the Great Conduit Stonehenge Portal plays the MYMA-style Space Warp Portal transition only when transitioning from the Overworld into the Ethereal Realm (advancing/replaying between waves inside the realm is instant).
- **Immediate Completion:** Waves end the instant the player reaches `passQuota` hits (and fells the Thunderbird on Wave 30).
- **Fail / Replay Flow:** Failing a wave cleanly offers `↻ Replay Wave N`, `✦ Return to Overworld`, or `⚡ Choose Wave (1–30)`.
- **Pause Menu Wave Tester:** The `⚡ Conduit Waves` tab lets you jump straight into any wave 1–30, with an optional *"Auto-equip required upgrades for testing"* toggle (restores your real inventory upon returning to the overworld).
- **Campaign Integration:** Clearing all 30 Waves shatters the Conduit Seal, unlocking (and auto-launching) the Act IV Grand Finale (*Siege of the Conduit* or *The Crimson Coronation*).
- **Coin Rewards:** First clear pays full `coinReward`; replays pay 35%.

---

## 2. Complete 30-Wave Progression Table

### Realm I — Starlight Dawn Void (Waves 1–5)
| Wave | Title | Dur | Targets | Goal | Coin | Required Upgrades | Twist / Dynamics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1** | Awakening of the Bow | 38s | 10 | 7 | 25c | Starter Bow OK | Stationary pop-up golden targets on floating Starlight Platform |
| **2** | Stepping Stones of Light | 35s | 9 | 7 | 25c | Starter Bow OK | Staggered near/mid/high elevations (18–38m) to learn arrow arc |
| **3** | The Swaying Lanterns | 35s | 10 | 7 | 30c | Starter Bow OK | Swinging pendulum amber lanterns + 2 crossing holographic sparrows |
| **4** | First Flock of Dawn | 38s | 10 | 8 | 35c | Ash Bow | 6 banking translucent holographic Sparrows + hovering dawn rings |
| **5** | The Two-Tiers Dance | 40s | 12 | 9 | 40c | Ash Bow | Counter-scrolling low & high target lanes |

### Realm II — Emerald Aurora Spire (Waves 6–10)
| Wave | Title | Dur | Targets | Goal | Coin | Required Upgrades | Twist / Dynamics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **6** | Crimson Deceit | 35s | 10 | 8 | 45c | Goose-Feather | Avoid jagged Crimson Decoy Orbs (-1 pt penalty if hit) |
| **7** | Distant Spire Marks | 38s | 10 | 8 | 45c | Goose-Feather | 50–72m floating obelisk diamonds + 2 circling Aurora Owls |
| **8** | Flanking Shadows | 40s | 12 | 9 | 50c | Iron Broadheads | 200° wide left/right flanking rings + weaving red decoys |
| **9** | Crystal Carapace | 40s | 9 | 7 | 55c | Iron Broadheads | 2-HP Armored Crystal Orbs (1-shot crit on glowing center) + 4 Falcons |
| **10** | **✦ ASTRAL DRIFT I: Aurora Crossing** | 45s | 14 | 10 | 75c | All Tier 1 (4) | **Moving Floating Platform (`28 m/s`)** gliding through aurora arches + Slow-Mo I |

### Realm III — Solar Prism Sanctum (Waves 11–15)
| Wave | Title | Dur | Targets | Goal | Coin | Required Upgrades | Twist / Dynamics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **11** | Sunburst Pop-Ups | 35s | 12 | 9 | 60c | Tier 1 + Recurve | Overlapping rapid 3.5–4.2s golden sun-disc bloom windows |
| **12** | Solar Geysers | 38s | 12 | 9 | 65c | Tier 1 + Recurve | Vertical skeet-arc orbs hanging at apex + 2 Sun-Cranes |
| **13** | Twin-Link Seals | 42s | 12 | 10 | 70c | Tier 1 + Recurve + Bodkin | Shoot tethered Key-Ring first to break beam & expose core |
| **14** | Astrolabe Owls | 40s | 10 | 7 | 75c | Tier 1 + Recurve + Bodkin | 10 giant Solar Owls flying wide figure-8s + center red decoys |
| **15** | Horizon Totems | 42s | 11 | 9 | 80c | + Bodkin | 70–95m long-range trajectory sniping + 3 high kestrels |

### Realm IV — Abyssal Glass Observatory (Waves 16–20)
| Wave | Title | Dur | Targets | Goal | Coin | Required Upgrades | Twist / Dynamics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **16** | Orbiting Guardians | 40s | 10 | 8 | 80c | + Barbed Steel | Thread arrows through spinning Crimson Blocker Spheres |
| **17** | Shatter Prisms | 40s | 15 | 11 | 85c | + Barbed Steel | Mirror Prisms split into 2 fast glowing shards arcing outward |
| **18** | Bullet-Time Crossing | 38s | 12 | 9 | 90c | All Tier 2 (8) | High-speed Abyssal Swallows showcasing Hawk-Eye Slow-Mo II |
| **19** | Armored Leviathan Cranes | 42s | 8 | 6 | 95c | All Tier 2 (8) | 4 colossal 3-HP Glass Cranes (chest crit = 2× dmg) + 4 orbs |
| **20** | **✦ ASTRAL DRIFT II: The Nebula Passage** | 45s | 16 | 11 | 115c | All Tier 2 (8) | **Moving Floating Platform (`40 m/s`)** + prisms + twin Golden Eagles |

### Realm V — Storm-Crown Vortex (Waves 21–25)
| Wave | Title | Dur | Targets | Goal | Coin | Required Upgrades | Twist / Dynamics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **21** | V-Formation Storm Flock | 38s | 12 | 9 | 95c | Tier 2 + Warbow | 4 tight 3-bird V-formations of crackling Storm Hawks |
| **22** | Lightning Rune Chains | 40s | 12 | 9 | 100c | Tier 2 + Warbow | Four sequential `I → II → III` constellation chains |
| **23** | Mile-High Thunderheads | 42s | 11 | 9 | 105c | + Wind-Piercer | 85–120m laser sniping + circling Storm Condors |
| **24** | Dive-Bomber Gauntlet | 40s | 12 | 9 | 110c | + Wind-Piercer | 12 incoming diving Storm Ravens + crimson lightning decoys |
| **25** | Deadeye Pinpoints | 42s | 12 | 9 | 115c | + Wind-Piercer | Compact 55–90m pinpoint medallions + 2 humming-sparrows |

### Realm VI — The Conduit Singularity (Waves 26–30)
| Wave | Title | Dur | Targets | Goal | Coin | Required Upgrades | Twist / Dynamics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **26** | Armored Constellations | 42s | 10 | 8 | 120c | + Tempered Heads | Layered armored cores + Twin-Link keys + crimson orbiters |
| **27** | Twin Phoenix Ascent | 42s | 12 | 9 | 125c | + Tempered Heads | 2 colossal rising Holographic Phoenixes shedding 10 feather-sparks |
| **28** | Still-World Lightning | 40s | 17 | 10 | 130c | **All 12 Core Upgrades** | 12 rapid astral stars + 5 comet-birds showcasing Slow-Mo III (0.24×) |
| **29** | The Proving Choir | 45s | 15 | 12 | 140c | **All 12 Core Upgrades** | 3-movement master medley combining every Conduit mechanic |
| **30** | **✦ ASTRAL DRIFT III: The Singularity Voyage** | 45s | 20 | 14 | 200c | **All 12 Core Upgrades** | **Full-Speed Moving Platform (`52 m/s`)** + Colossal 6-Part Holographic Thunderbird Boss |

---

## 3. Mirehollow Monolith Boss: Malvex, the Floating Demon Spirit (`src/demonBoss.js`)

- **Location:** Mirehollow Swamp Cursed Monolith `(dx: 126, dz: -58)`.
- **Pre-Defeat State:** Towering **Crimson Red** Gothic Obelisk with crimson orbiting shards. Clicking / pressing `[E]` warps Sparrow into the Ethereal Abyss obsidian arena.
- **Boss Stats & 3 Phases (`460 HP`):**
  - **Phase 1 (Stalk & Spirit Orbs):** Malvex orbits the obsidian arena launching fiery homing Spirit Orbs—dodge with WASD or **shoot Spirit Orbs out of the sky** mid-air!
  - **Phase 2 (~65% HP — Soul-Lantern Barrier):** Malvex raises an invulnerable barrier powered by **3 orbiting Cursed Soul-Lanterns**. Shatter all 3 lanterns to stun Malvex and expose its core.
  - **Phase 3 (~33% HP — Hellfire Rage):** Faster strafing, rapid multi-orb volleys, glowing crimson overdrive.
- **Victory Animation & Post-Defeat State:**
  - Reaching `0 HP` triggers a **2.8-second Particle Disintegration Animation** (shockwave + 120 spiraling crimson/gold/violet spirit shards ascending into stardust) before displaying the Victory Popup (`+220 Coin`, `+18 Good`).
  - **Non-Repeatable:** Upon returning to Mirehollow Swamp, the Monolith permanently shifts to **Serene Cyan** and acts as a **Health & +50 Shield Sanctuary Shrine** (30s cooldown).
