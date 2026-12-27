# Game Design Document — Lantern Drift (灯籠流し)

## 1. Vision & Emotional Pillar
**Lantern Drift** transforms the serene beauty of lantern festivals into an interactive **tactile sanctuary** built around three pillars:
- **Warmth in Community:** A lantern alone flickers out in cold mist; lanterns brought together share heat, harmonize acoustically, and ascend into the sky.
- **Zero-Friction Expression:** Players paint currents on water, drag a taper candle to light wishes, ring pentatonic wind chimes, and decorate their own shrine balcony.
- **Calm Tension:** Every stage stays soothing to look at and listen to while offering meaningful spatial risk/reward (split Shrine Gates, Sanctuary multipliers, resource cadence).

## 2. Cultural Festival Inspiration
| Tradition | Origin | Design Expression |
| :--- | :--- | :--- |
| **Tōrō Nagashi** | Japan | Wooden-tray paper lanterns drifting along a dark river toward vermilion Torii gates, accompanied by mossy stone lanterns (*ishi-dōrō*). |
| **Yi Peng** | Thailand | Clusters of 3+ lanterns rise skyward on arrival; in **Sky Wishes**, players write personal wishes and float them permanently into a starry sky. |
| **Fūrin** | Japan | Glass wind chimes hanging above water, brought to life in **Star Chimes** and clickable inside **Lantern Atelier**. |

## 3. Core Gameplay Loop (River Drift)
1. **Observe:** Identify incoming lantern types (Wish, Elder Hearth, Jade Lotus), cold mist drifts, telegraphed wind squalls, and vortex pull zones.
2. **Sculpt:** Drag to paint smooth golden current ribbons on the water surface (spending regenerating **Current Ink**).
3. **Harmonize:** Herd 2+ lanterns within **148 px** resonance range to ignite silk light-threads that share warmth and play pentatonic notes.
4. **Protect:** Trigger a **Golden Ripple** (`Shift` / `Space` / Right-Click / Double-Tap) to warm lanterns, disperse cold mist, and calm shadow vortices.
5. **Deliver & Ascend:** Guide clusters through Torii Shrine Gates to earn multiplied Wish Scores, trigger Yi Peng **Wish Ascents**, and collect **Festival Petals**.

## 4. Lantern Archetypes
| Type | Role | Gameplay Trait |
| :--- | :--- | :--- |
| **Wish Lantern** (Amber) | Balanced core | Standard mobility, steady flame drain, warm amber halo. |
| **Elder Hearth** (Crimson) | Moving campfire | Heavier in current, higher max warmth (`128`), radiates `+6.2/s` warmth to tethered neighbors. |
| **Jade Lotus** (Teal) | Reward catalyst | Nimble & fragile; arrival restores `+36` Current Ink and warms *every* remaining lantern on the river. |

## 5. Stage Progression (Journey Mode)
| Stage | Title | Goal | Hazards Introduced |
| :---: | :--- | :---: | :--- |
| **I** | Dawnbreak Stream (`曙の川`) | 8 guided | Gentle river rocks, core current & resonance intro |
| **II** | Whispering Mist (`囁く霧`) | 12 guided | Drifting Cold Mist Banks, dual Shrine Gates |
| **III** | Monsoon Crosswinds (`風の渡し`) | 15 guided | Telegraphed crosswind squalls, Jade Sanctuary bonus gate |
| **IV** | Moonlit Confluence (`月影の合流`) | 18 guided | Shadow Vortices, central moss island, oscillating Celestial Gate |

**Endless River (`永遠の川`)** cycles dynamically through 6 **Moon Phases** every 32 seconds with smooth difficulty scaling.

## 6. Visual & Audio Direction
- **Palette:** Deep indigo-slate night water (`#060c18` → `#122d46`) contrasted against warm candlelight (`#ffbe55`, `#eb5340`, `#ffeec6`) and jewel-toned lotus jade (`#5ee6c5`) / sakura (`#ff9ec7`).
- **Typography:** *Cormorant Garamond* (poetic glowing serif display & wish calligraphy) paired with *Plus Jakarta Sans* (crisp legible UI & metrics).
- **Soundscape:** All audio synthesized via Web Audio API in the **Japanese Yo pentatonic scale** (`D E G A B`) so every player gesture sounds naturally consonant.

## 7. Accessibility & Polish
- Full keyboard shortcuts (`Shift`/`Space`, `Esc`/`P`, `R`, `M`, `A–G` / `1–5`).
- Touch-friendly pointer events across every page (including double-tap Golden Ripple).
- High-contrast diegetic warmth rings appear automatically when a lantern drops below 68% flame.
- Reduced-friction design: all 4 Journey stages are directly selectable from the title screen.
