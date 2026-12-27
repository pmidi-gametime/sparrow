# SPARROW — Complete NPC Roster, Missions & Dialogue Sheet

This sheet catalogs all **34 Named NPCs** (`data/npcs.json`), all **39 Handcrafted Missions** (`data/missions.json`), and every **Dynamic / System Dialogue** implemented in `src/main.js`.

---

## 1. Named NPC Roster (34 NPCs)

### Oakhaven Plains (9 NPCs)
| ID | Name | Role | Model | Weapon | Align | `(dx, dz)` | Contract |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `hal` | **Tanner Hal** | Valley Hunter & Butcher | `farmer` | Bow | Neutral | `(52, 95)` | `tut_boar` |
| `maren` | **Elder Maren** | Village Steward | `hooded_stranger` | Staff | Good | `(0, 84)` | `oak_wolves`, `shrines_five_hearths`, `fin_good_2`, `fin_good_4` |
| `miller_ben` | **Miller Ben** | Windmill Keeper | `wizard` | Fists | Good | `(-15, 74)` | `oak_flour` |
| `mira` | **Herbalist Mira** | Apothecary | `adventurer` | Fists | Good | `(16, 82)` | `oak_escort` |
| `finn` | **Watchman Finn** | Town Bailiff | `soldier` | Sword | Good | `(-9, 86)` | `oak_pouches` |
| `carter` | **Merchant Tobias** | Caravan Trader | `manaos_soldier` | Sword | Good | `(-22, 78)` | `oak_robbers` |
| `inspector_vale` | **Inspector Vale** | Private Investigator | `pm_wizard` | Fists | Neutral | `(6, 91)` | `pi_smuggler` |
| `courier_pip` | **Postmaster Pip** | Dispatch Runner | `hotdog_man` | Fists | Neutral | `(-4, 74)` | `courier_frost` |
| `rowan_archer` | **Rowan Quickdraw** | Traveling Marksman | `hooded_adventurer` | Bow | Neutral | `(24, 78)` | `duel_longshot` |
| `orin_watch` | **Watchman Orin** | Night Lantern Scout | `soldier` | Sword | Good | `(12, 96)` | `night_smugglers` |

### Frostspire Mountains (5 NPCs)
| ID | Name | Role | Model | Weapon | Align | `(dx, dz)` | Contract |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `kael` | **Captain Kael** | Pass Garrison Commander | `viking` | Sword | Good | `(0, -116)` | `frost_brigands`, `fin_good_1` |
| `freya` | **Tracker Freya** | Alpine Huntress | `witch` | Bow | Neutral | `(-18, -104)` | `frost_stag` |
| `scout_tor` | **Lookout Tor** | Ridge Scout | `swat` | Bow | Good | `(12, -104)` | `scout_pass` |
| `silus_broker` | **Bounty Broker Silus** | Neutral Contract Broker | `hooded_stranger` | Sword | Neutral | `(-10, -108)` | `ambush_courier` |
| `borin_gate` | **Sergeant Borin** | Gate Defender | `viking` | Sword | Good | `(12, -114)` | `village_siege` |

### Sunreach Desert & New Settlements (8 NPCs)
| ID | Name | Location | Role | Model | Weapon | Align | `(dx, dz)` | Contract |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `nadia` | **Nadia** | Sunreach | Oasis Warden | `mask_woman` | Bow | Good | `(-110, 4)` | `sun_bandits`, `fin_good_3` |
| `zahir` | **Magistrate Zahir** | Sunreach | Cistern Overseer | `eye_cleric` | Staff | Neutral | `(-118, -18)` | `pi_taxman` |
| `amina` | **Amina** | Sunreach | Desert Guide | `scifi_char` | Fists | Good | `(-104, -24)` | `sun_boars` |
| `lina` | **Scholar Darius** | Sunreach | Expedition Lead | `wizardus_maximus` | Staff | Neutral | `(-116, -4)` | `find_explorer` |
| `hollis_guild` | **Guildmaster Hollis** | Sunreach | Rival Caravan Broker | `pm_wizard` | Staff | Neutral | `(-106, -6)` | `sabotage_wheel` |
| `tariq_outpost` | **Caravan Master Tariq** | Red-Dune Outpost | Outpost Warden | `tariq_templar` | Sword | Good | `(-100, -84)` | `desert_caravan` |
| `soraya_ruins` | **Scholar Soraya** | Sun-Spire Ruins | Archaeologist | `eye_summoner` | Staff | Good | `(-123, -47)` | `desert_relic_hunt` |
| `kessa_ridge` | **Dune-Hunter Kessa** | Scorpion Ridge | Ridge Marksman | `hooded_adventurer` | Bow | Neutral | `(-96, 72)` | `desert_windbells` |

### Mirehollow Swamp (4 NPCs)
| ID | Name | Role | Model | Weapon | Align | `(dx, dz)` | Contract |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `tamsin` | **Healer Tamsin** | Bog Physician | `hooded_adventurer` | Staff | Good | `(84, -16)` | `mire_escort` |
| `vespera` | **Matriarch Vespera** | Marsh Elder | `eye_summoner` | Staff | Good | `(118, -26)` | `mire_gators`, `mire_demon_monolith` |
| `reed` | **Ferryman Reed** | Swamp Runner | `tribal_man` | Fists | Neutral | `(98, -24)` | `mire_nests` |
| `garrick_wood` | **Woodsman Garrick** | Timber Guide | `farmer` | Fists | Good | `(88, -12)` | `rope_rescue` |

### Verdant Canopy (3 NPCs)
| ID | Name | Role | Model | Weapon | Align | `(dx, dz)` | Contract |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `yara` | **Elder Yara** | Canopy Matriarch | `eye_cleric` | Staff | Good | `(116, 102)` | `canopy_lanterns` |
| `bryn` | **Herbalist Bryn** | Trail Botanist | `adventurer` | Fists | Neutral | `(94, 88)` | `courier_tea` |
| `lyra_falcon` | **Falconer Lyra** | Sky-Tracker | `mask_woman` | Bow | Neutral | `(92, 94)` | `hawk_intercept` |

### Rural Wandering & Outlaw Coven NPCs (6 NPCs — Outside Good Villages)
| ID | Name | Location | Model | Weapon | Align | `(dx, dz)` | Contract |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `gideon_ranger` | **Ranger Gideon** | Ring Road (`isRural`) | `soldier` | Bow | Good | `(28, 48)` | `coven_dilemma` |
| `corvus` | **Broker Corvus** | Hollow Pines Coven | `evil_wizard` | Sword | Evil | `(-36, 64)` | `evil_witness`, `fin_evil_2`, `fin_evil_4` |
| `shade` | **The Red Crow** | Hollow Pines Coven | `cloaked_assassin` | Bow | Evil | `(-39, 60)` | `evil_elder`, `fin_evil_3` |
| `vex` | **Vex the Pale** | Red-Rock Coven | `ghoul` | Sword | Evil | `(-58, -46)` | `evil_captain`, `fin_evil_1` |
| `malakor` | **Raze the Jackal** | Red-Rock Coven | `eye_fighter` | Sword | Evil | `(-62, -50)` | `evil_relief` |
| `sable_bog` | **Nightshade** | Black-Water Coven | `cloaked_assassin` | Bow | Evil | `(72, 14)` | `evil_herbalist` |
| `malik_jackal` | **Jackal Broker Malik** | Sand-Rock Hollow (`isRural`) | `pyresorcerer` | Staff | Evil | `(-125, 96)` | `evil_mirage_toll` |

---

## 2. All 39 Missions & Dialogue Lines (`data/missions.json`)

### Opening & Exploration
- **`tut_boar` — The Boar Hunt** *(Tanner Hal, 45 Coin, Neutral)*
  - **Pitch:** *"Keep your knees loose and aim a little high—that homemade bow drops fast. Drop that boar and I'll buy the meat off you."*
  - **Post-Kill Dialogue (Tanner Hal):** *"Nice shot! One clean arrow right through the woods—and with a homemade bow! Tell you what: I'll buy that boar meat off you right now for 45 Coin."* → Option `[TAKE 45 COIN] "Deal! Here's the boar meat."` → Triggers Full-Map `SPARROW` Title Zoom-Out Cutscene.
- **`shrines_five_hearths` — Shrines of the Five Hearths** *(Elder Maren / First Oakhaven NPC, 160 Coin, +5 Good)*
  - **Pitch:** *"Before you chase contracts far and wide, Sparrow, seek out the glowing cyan Sanctuary Shrines in all five villages—Oakhaven, Verdant Canopy, Sunreach, Mirehollow, and Frostspire. Each shrine restores your strength and grants a +50 Shield! Attune all five for 160 Coin."*
  - **Complete:** *"Every Sanctuary Shrine across the Five Hearths now shines in your honor! Here is your 160 Coin explorer bounty!"*

### Oakhaven & Central Contracts
| ID | Title | Giver | Type | Pay | Align | Notes / Pitch → Complete |
| --- | --- | --- | --- | --- | --- | --- |
| `oak_flour` | Heavy Flour Sacks | Miller Ben | `deliver` | 35c | +8 | *"My back's shot and the tavern needs these flour sacks before supper."* → *"Bless your strong shoulders, Sparrow!"* |
| `oak_wolves` | Wolves in the Far Foothills | Elder Maren | `hunt` (3 wolves) | 80c | +14 | *"Three timber wolves set up a den way out in the southeastern foothills."* → *"The far pastures are safe tonight thanks to your bow."* |
| `oak_pouches` | Loot in the Western Oaks | Watchman Finn | `tree_shoot` (4) | 95c | +14 | `returnToGiver: true`. *"Bandits fled northwest... strung four stolen coin pouches high in the tall oaks."* → *"Four clean cuts from the branches!"* |
| `oak_robbers` | Roadside Ambush | Merchant Tobias | `protect` (Eli) | 105c | +16 | *"Four armed robbers cornered my cousin Eli's wagon... save Eli for 105 Coin!"* → *"You saved Eli's life and the whole cargo!"* |
| `oak_escort` | Safe Passage to the Border Shrine | Herbalist Mira | `escort` (2 waves) | 125c | +16 | *"Walk beside me to the far border shrine and keep them off me—125 Coin."* → *"We made it alive! Best protector in the valley."* |
| `pi_smuggler` | PI: Tail the Smuggler | Inspector Vale | `tail` | 120c | +6 | `returnToGiver: true`. *"Stay 12–48m back all the way out to the crater rim..."* → *"Clean surveillance work, Sparrow."* |
| `courier_frost` | Courier: Frostspire Express | Postmaster Pip | `deliver` | 185c | 0 | Cross-biome (~405m) to Frostspire Keep; paid on arrival. |
| `duel_longshot` | Duel of the Marksmen | Rowan Quickdraw | `duel_shoot` | 145c | 0 | Transports to open rural meadow; matched bow & distance; 1 shot each. |
| `night_smugglers` | Night-Signal Smugglers | Watchman Orin | `night_signal` | 150c | +14 | Night only (`[T]`); follow 4 blinking blue lanterns to 2 smugglers. |
| `coven_dilemma` | The Hollow Pact | Ranger Gideon | `coven_choice` | 135c / 265c | +18 / -30 | **Branching Auto-Popup at Hollow Pines Coven:** Evil cultist offers 265c to kill Gideon instead: *"Hold your bowstring, Sparrow! ... Turn around, put an arrow through Gideon out on the Ring Road instead, and our Coven will pay you 265 Coin—nearly DOUBLE!"* |
| `evil_witness` | Silence the Witness | Broker Corvus | `assassinate` (1) | 180c | -22 | *"A nosy woodcutter camped out west past the valley pond saw my boys unload stolen silver."* → *"Dead men tell no tales."* |

### Frostspire Contracts
| ID | Title | Giver | Type | Pay | Align | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `frost_brigands` | Ambush at the Southern Pass | Captain Kael | `protect` (Brinn) | 125c | +16 | Save Traveler Brinn from 5 mountain brigands. |
| `frost_stag` | The White Stag of Frostspire | Tracker Freya | `hunt` (1 stag) | 140c | 0 | `returnToGiver: true`. Requires `bow_ash` + `flight_goose`. |
| `scout_pass` | Scout the Crater Border Camps | Lookout Tor | `scout` (3 camps) | 120c | +12 | `returnToGiver: true`. Telescope `[Z]` scan 3 Raider Camps. |
| `ambush_courier` | The Long Wait | Bounty Broker Silus | `ambush_wait` | 155c | 0 | Wait 45–160s in rocky pass overlook for neutral Rival Mercenary. |
| `village_siege` | Defend the Frostspire Gate | Sergeant Borin | `village_siege` | 195c | +22 | 3-wave gate siege alongside friendly-fire-immune militia. |
| `evil_captain` | Blood on the Eastern Ridge | Vex the Pale | `assassinate` (2) | 200c | -25 | Assassinate Watch Lieutenant & escort. |

### Sunreach & Expanded Desert Contracts
| ID | Title | Giver | Type | Pay | Align | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `sun_bandits` | Mesa Water-Carrier Ambush | Nadia | `protect` (Farah) | 125c | +16 | Save Water-Carrier Farah from 5 desert raiders. |
| `sun_boars` | Dune Boar Stampede | Amina | `hunt` (3 boars) | 100c | +10 | Clear 3 sand-boars in NE dunes. |
| `pi_taxman` | PI: The Crooked Scribe | Magistrate Zahir | `tail` | 125c | +6 | Tail Scribe Hamil 12–48m back to NE mesa stash. |
| `find_explorer` | Investigation: The Lost Cartographer | Scholar Darius | `investigate` | 160c | +14 | `returnToGiver: true`. **3-Lead Chain:** (1) Caravan Scout Joren `(-78,-6)` → *"Try asking Old Shepherd Bram down by the southern plains fork..."* (2) Old Shepherd Bram `(-42,34)` → *"She said she'd light a signal campfire on the rocky canyon shelf..."* (3) Cartographer Elena `(-64,56)` → *"Tell Darius I'm safe!"* |
| `sabotage_wheel` | Silent Sabotage | Guildmaster Hollis | `sabotage` (2) | 135c | -4 | Shoot covered wagon wheel spoke & lantern without hurting either guard. |
| `desert_caravan` | Red-Dune Spice Escort | Caravan Master Tariq | `escort` (2 waves) | 135c | +16 | Escort Tariq south along northern desert trail from Red-Dune Outpost to Sunreach Gate. |
| `desert_relic_hunt` | Raiders of the Sun-Spire | Scholar Soraya | `hunt` (5 raiders) | 145c | +18 | Clear 5 Desert Tomb-Raiders looting the stepped Sun-Spire Pyramid. |
| `desert_windbells` | Bells of the Whispering Arch | Dune-Hunter Kessa | `tree_shoot` (5) | 125c | +6 | `returnToGiver: true`. Shoot 5 brass wind-bells at Whispering Arch & Mirage Oasis. |
| `evil_relief` | Ashes of the Relief Cart | Raze the Jackal | `assassinate` (2) | 195c | -24 | Eliminate 2 relief cart drivers on Ring Road. |
| `evil_mirage_toll` | Seize the Mirage Spring | Jackal Broker Malik | `hunt` (4 wardens) | 215c | -26 | Eliminate 4 Sunreach Oasis Wardens guarding Mirage Pool. |

### Mirehollow & Verdant Canopy Contracts
| ID | Title | Giver | Type | Pay | Align | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `mire_gators` | Jaws in the Deep Marsh | Matriarch Vespera | `hunt` (4 gators) | 130c | +14 | Cull 4 giant marsh alligators NW of Mirehollow. |
| `mire_nests` | Toxic Spore Nests | Ferryman Reed | `tree_shoot` (4) | 125c | +12 | Shoot 4 glowing spore-nests in northern mangroves. |
| `mire_escort` | The Fever Medicine Run | Healer Tamsin | `escort` (2 waves) | 135c | +18 | Escort Tamsin to northern marsh shrine. |
| `mire_demon_monolith` | The Mirehollow Monolith: Banish Malvex | Matriarch Vespera | `monolith_boss` | 220c | +18 | Touch Crimson Monolith `(126,-58)` → 3-phase Demon Spirit boss (non-repeatable; becomes Cyan Shrine). |
| `rope_rescue` | The Rope-Cut Rescue | Woodsman Garrick | `rope_cut` | 145c | +16 | Requires `bow_ash` + `flight_goose`. Snipe single rope above hanging iron cage. |
| `evil_herbalist` | Stolen Formula | Nightshade | `assassinate` (1) | 210c | -24 | Silence bog herbalist at southern canopy border. |
| `canopy_lanterns` | Poacher Signal Lanterns | Elder Yara | `tree_shoot` (5) | 125c | +16 | Shatter 5 poacher lanterns along NW canopy ridge. |
| `courier_tea` | Courier: Rare Spore-Tea | Herbalist Bryn | `deliver` | 130c | 0 | Cross-valley (~195m) to Oakhaven Well; paid on arrival. |
| `hawk_intercept` | Intercept the Message-Hawk | Falconer Lyra | `bird_courier` | 165c | 0 | Requires `bow_recurve` + `flight_bodkin`. ~500m valley flight to Sunreach Gate. |
| `evil_elder` | The Elder's Bounty | The Red Crow | `assassinate` (2) | 240c | -28 | Assassinate Canopy Peacekeeper & guard. |

### Act IV Finale Chains (Auto-Started after Crossroads)
- **Good Path (Sunfeather Greatbow ★):**
  1. `fin_good_1` — *FINALE I: Eagle's Perch* (Captain Kael, 240c, +15): Snipe 4 distant Frostspire cliff archers.
  2. `fin_good_2` — *FINALE II: Runaway Raiders* (Elder Maren, 255c, +15): Intercept 3 sprinting Warlord outriders.
  3. `fin_good_3` — *FINALE III: Cutting the Fuses* (Nadia, 270c, +15): Shoot 5 small swaying beacons under archer fire.
  4. `fin_good_4` — *FINAL SHOWDOWN: Siege of the Conduit* (Elder Maren, 425c, +25, requires 30/30 Conduit Waves): Defeat **Warlord Vane** & elite guard inside Great Conduit Crater `(0, 0)`.
- **Evil Path (10s Shadow Cloak `[Q]`):**
  1. `fin_evil_1` — *SHADOW I: Ghost in the Garrison* (Vex, 265c, -15): Assassinate 4 elite Frostspire Wardens.
  2. `fin_evil_2` — *SHADOW II: Moving Prey* (Corvus, 280c, -15): Hunt 3 sprinting Valley Envoys.
  3. `fin_evil_3` — *SHADOW III: Blackout Canopy* (Red Crow, 300c, -15): Shatter 5 tiny swaying watch-bells.
  4. `fin_evil_4` — *FINAL SHOWDOWN: The Crimson Coronation* (Corvus, 510c, -25, requires 30/30 Conduit Waves): Eliminate **High Warden Thorne** & elite guard inside Great Conduit Crater `(0, 0)`.

---

## 3. Dynamic & System Dialogues (`src/main.js`)

- **Local Rumor Refusal (Named Good NPC):** *"Rumors of your ruthless deeds reached [Village], Sparrow. We're too upset to trust you with honest work here—try your luck in a distant village like [NextVillage] where folks haven't heard yet."*
- **Global Evil Refusal (Named Good NPC, Evil Path or ≤ -50):** *"Stay back, Sparrow. Everyone across the Ring has heard about the blood you've spilled for coin. Honest folk won't hire a shadow like you!"*
- **Background Villager — Rumor/Evil Refusal:** *"Rumors of your dark deeds reached [Village], Sparrow. Folks here are too upset to hire you—try another village farther away like [NextVillage]."*
- **Background Villager — Wary (1st Assault Offense):** *"Easy with that bow, Sparrow... folks in [Village] haven't forgotten what you pulled here. Speak to the village leaders if you're looking to redeem yourself."*
- **Background Villager — Work Dried Up (`≥2` side-jobs done):** *"Things are quiet around [Village] now, Sparrow—everyone's sorted out! Word is [NextVillage] is desperate for a sharp bow."*
- **Background Villager — Side Contract Offer:** *"Hey, you're Sparrow the archer for hire! I've got a quick job nearby if you want some extra coin for bow upgrades."* (Generates pouch shoot, wolf hunt, or cross-biome campfire delivery with distance-scaled pay.)
- **Lost Child Pickup:** *"Are you an archer?! I wandered way too far from home and got completely lost out here! My parent [Parent] lives in [HomeVillage]—please, will you lead me home? I'll keep up right behind you!"*
- **Wild Gold Nugget Exchange:** *"Raw gold nuggets from the desolate wilds! You've got sharp eyes, Sparrow—I'll exchange [it/all N] right now for [Pay] Coin."*
- **Field Payoff Runner Banner:**
  - Good/Neutral: *"Great shooting, Sparrow! Here's your pay!"*
  - Evil: *"Clean kill, Sparrow. Here's your blood coin."*
- **Upgrade-Gated Contract Refusal:** *"I've got a tough contract—'[Title]'—but your current bow isn't fast or sharp enough for it yet! Upgrade at an Archery Shop to [Upgrades], then come back and it's yours for [Reward] Coin."*
- **Mission Switch Confirmation Modal:** *"You are currently working on: [Current]. Would you like to continue your current mission, or take on [New] instead?"*
