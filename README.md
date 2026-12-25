# SPARROW — 3D Open-World Archery RPG

Zero-dependency pure-WebGL first-person archery RPG built on the MYMA 3D Shattered Ring engine.

## Controls

| Action | Default Input | Notes |
| --- | --- | --- |
| Move | `W` `A` `S` `D` | Rebindable in Settings |
| Look / Aim | Mouse (Pointer Lock) or Arrow Keys | Sensitivity & Invert-Y in Settings |
| Sprint / Jump | `Shift` / `Space` | Rebindable |
| Draw & Shoot Bow | Hold `Right-Click` → Release | Rebindable in Settings; infinite arrows; slow-mo & zoom when upgraded |
| Melee Bow Bash | `Left-Click` | Rebindable in Settings; fast close-range swing & knockback |
| Cancel Bow Draw | `R` | Relax bowstring without shooting |
| Talk / Shop / Campfire | `E` | Open Archery Shop, accept missions, or heal at campfires |
| Heal (Meat / Tonic) | `H` | No auto-regen! Eat hunted meat (+35 HP) or drink tonic (+65 HP) |
| Shadow Cloak (Evil Path) | `Q` | 10 seconds unseen (even while shooting!), 20s cooldown |
| Quick-Draw Telescope | Hold `Z` + Mouse Wheel | Live rangefinder & scouting scanner |
| Lantern / Day-Night | `L` / `T` | Toggle light & time of day |
| Pause / Map / Missions | `Esc` / `M` / `J` / `I` | 3D Diorama Map, Missions, Morality Meter, Bow Stats, Settings |

## Run Locally

```bash
cd /Users/paulmiddleton/Documents/Sparrow
python3 -m http.server 8092
```

Open `http://localhost:8092/` in Chrome.
