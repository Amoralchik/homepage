# Homepage Themes

Passes designed through the theme-creator 3-stage process (2026-10-01).

1. **Reading Lamp** — the Lamp background mode.

---

# 1. Lamp Theme — "Reading Lamp"

The redo of the **Lamp** background mode.

## Qualities

**Cozy + Quiet** (from the color-psychology interview). A lamp on a start page
is about evening comfort; it's glanced at for seconds, so calm beats spectacle.

## Core decision: the lamp follows the clock, not the theme

`drawLamp` no longer tints its warm color through `tintRGB(THEMES[themeKey])`.
Like a real lamp, its light is independent of the theme picker and keyed to the
day/night cycle instead. `DayCycle.palette()` now also returns `next` and `k`,
and `DayCycle` exports `lerpColor`, so the lamp blends into the next phase the
same way the sky does (last 25% of each phase).

## Palette (phase-keyed, in `LAMP_PHASES`)

| Phase   | Cone color          | Intensity | Reads as                          |
|---------|---------------------|-----------|-----------------------------------|
| morning | `#FFD9A6`           | 35%       | faint afterglow, someone left it on |
| day     | `#FFE2B0`           | 8%        | effectively off                   |
| evening | `#FFBC72`           | 75%       | switching on through dusk         |
| night   | `#FFC584`, core `#FFF3D9` | 100% | the hero — full Reading Lamp amber |

## Beyond color

- **Soft beam** — the cone is pre-rendered once per palette change to an
  offscreen canvas with `blur(26px)` (stacked semi-transparent polygons band
  visibly; per-frame blur would cost). Rebuilt on mode switch, resize, and
  `setPalette` (30s cadence).
- **Gentle flicker** — ±2.5% at slow periods (was ±6% fast): a bulb settles,
  it doesn't sputter. Disabled under `prefers-reduced-motion`, which also
  skips the dust motes (the lamp renders as a static glow).
- **Dust motes** (signature moment) — 40 tiny bright squares drifting down the
  beam with sway and twinkle, seeded in `buildModeExtras` (mode switch/resize
  only, so palette rebuilds don't reset them mid-drift). Alpha scales with
  phase intensity: none by day.

## Rules for future changes

- Keep large surfaces calm; saturation lives in the cone and accents.
- Nothing in lamp mode may fight the UI for attention — panels and text keep
  their own backgrounds; verify legibility at all four phases when tuning.
- Canvas work in this file favors pre-render + blit over per-frame effects
  once an effect involves more than two gradient fills.

## Considered and deferred

- **Search-focus warmth** (lamp brightens ~15% while the search box is
  focused) — designed, not implemented; add a `setBoost()` on `bgApi` plus
  `focusin`/`focusout` listeners if wanted.
- Lamp fixture silhouette, floor light pool, cursor-warm glow — proposed in
  the stage-2 interview, not selected.

## Files

- `app.js` — `DayCycle.palette`/`lerpColor`, `LAMP_PHASES`, `lampNow`,
  `buildLamp`, `drawLamp`, `buildModeExtras` lamp branch, `setPalette` hook.
- `README.md` — background list describes the new Lamp behavior.

---

# 2. Themed Surfaces — UI chrome accord

**Problem:** the 9 themes only recolored accents (borders, glow, selection,
submit button) while every surface stayed phase-fixed blue-navy glass — under
Green or Cyberpunk the themed canvas sat behind blue UI panels.

**Decision (interview):** subtle tint (~12% of the theme hue) on the glass
surfaces, in **every phase** — night, morning/day and evening alike. Text
colors stay phase-fixed to preserve contrast; only glass takes the hue.

**Architecture** (style.css): each phase block keeps its neutral glass twice —
as the working variable (`--panel`) and as `--panel-base` (same for
`suggest-bg`, `pill-bg`, `key-bg`, `edge`, `hover`, `chip-bg`). One derivation
block after the theme overrides recomputes the working variables for all
non-Classic themes:

    --panel: color-mix(in srgb, var(--panel-base) 88%, var(--accent));

Because custom properties resolve per element, one rule covers every phase —
no per-theme-per-phase tables. `--accent` is the tint source, so any future
theme needs only an accent to get full surface accord. The low-alpha washes
(`--hover`, `--chip-bg`) use relative-color syntax to keep their alpha from
rising when mixed; browsers without `color-mix`/relative-color simply fall
back to the neutral phase palettes. Classic is untouched by definition.

**Verified:** Cyberpunk×night (plum-black glass), Green×evening (forest-dusk),
Rose×morning and Violet×day (blush/lavender white glass) — legible throughout.

**Deferred:** theme-switch cross-fade transitions on panels (currently only
body background fades), and per-background-mode UI accents.

---

# 3. Theme Hue Audit (2026-10-01)

**Report:** "red becomes green at evening" — chromatic themes drifted far off
their expected color depending on time of day.

**Root cause:** `tintRGB` *rotated* every base color by a fixed hue delta
(`h + t.hue`). The deltas were calibrated on the night palette's navy
(~224°), so they only worked there. The evening sunset is orange (~21°):
under Red (+135°) it landed at 156° — mint green. Every chromatic theme had
warm-phase offenders:

| Theme  | Evening sunset was | Now  |
|--------|--------------------|------|
| red    | `#4effb9` mint     | `#ff4e6c` |
| green  | `#da60ff` purple   | `#60ff60` |
| violet | `#e3ff67` chartreuse | `#a667ff` |
| cyberpunk | `#aaff72` light green | `#e772ff` |
| rose   | `#75ff83` green    | `#ff75d1` |
| blue   | `#ffde72` gold     | `#7272ff` |

**Fix:** chromatic themes (`hue != 0`) now *anchor* every tinted color on the
theme's own hue — `HUE_REF (215°) + t.hue` — instead of rotating further away
from it. `hue: 0` themes (classic/dark/bright) pass hues through unchanged, so
their look is bit-identical. Saturation/lightness multipliers are untouched:
phases keep differing by brightness and vividness, and each theme's absolute
`sunRamp`/`moonRamp` colors (already hand-picked per theme) confirm the
anchor is the original design intent.

**Verified:** red×evening (crimson world), green×evening (green dusk, was
purple), classic×evening (regression: unchanged orange sunset).

**Knob:** chromatic themes keep their existing `sat` multipliers, so Green's
evening is loud (100% base saturation × 1.1). If a theme ever feels neon,
tune its `sat` — hue is now guaranteed on-theme.

---

# 4. Monochrome Pair — Dark & Bright (2026-10-01)

**Ask:** "redo bright and dark, to a white and black." Both were desaturated
*blue* (hue pass-through + sat 0.45/0.9 on the navy base, blue sun/moon ramps,
blue-gray UI accents) — muted navy, not black/white.

**Change:**
- `THEMES.dark` → sat 0.1, lum 0.65, gray `moonRamp`/`sunRamp`, gray glow.
- `THEMES.bright` → sat 0.08, lum 1.2, gray ramps, white glow.
- style.css dark/bright accent blocks → neutral grays (borders, glow, sel,
  chips, keys, submit).
- New rule: dark/bright additionally **desaturate the phase glass itself** —
  `hsl(from var(--panel-base) h 0% l / alpha)` zeroes saturation while keeping
  each surface's own lightness and alpha, so night glass stays near-black and
  morning glass stays white (a first attempt mixing toward mid-gray lightened
  dark panels and was reverted).

**Verified:** dark×night (grayscale moon, neutral black glass), bright×day
(white world, white glass), dark×evening (computed search bg = pure `#1f1f1f`
at 82% alpha; remaining warmth is the phase-fixed text, by design).

**Bright refinement (same day):** night/evening under Bright were still too
dark for a "white" theme — the night palette is so dark (5–12% luminance)
that a multiplier can't lift it without blowing out morning/day. Bright now
has `liftByPhase` (night 0.38, evening 0.32, morning 0.08, day 0.05):
`tintRGB` pulls luminance toward white by that fraction (`l += (100-l)*lift`),
and `tintPalette` blends the lift across phase edges with the same `k` used
for colors. Multipliers stay at lum 1.2.

---

# 5. Weather Pill Segment (2026-10-27)

**Feature:** current-conditions readout inside the clock pill
(`home / 22:45 · Tue 27 · ☀ 12°`), fetched from Open-Meteo with auto
(browser GPS → IP city) or hand-picked location.

**Theming decision:** the segment owns no colors of its own. Its glass,
border and text come from the existing `--pill-bg/-border/-text` variables,
and the condition icon is a pixel bitmap rendered as a single SVG path in
`currentColor` — so all 9 themes × 4 phases style it automatically, and any
future theme gets it for free just by defining an accent (§2 surface accord).

**Icons:** ten hand-drawn 11×11 bitmaps (`WX_ICONS` in `app.js` — sun, moon,
cloud-sun, cloud-moon, cloud, fog, drizzle, rain, snow, thunder) drawn with
`shape-rendering="crispEdges"` to sit next to Silkscreen text. The day/night
variant follows Open-Meteo's `is_day` *at the location*, not the viewer's
clock — the icon shows what that sky looks like. The one exception: pinned
weather (the Sky row) follows the *page phase* instead, so a frozen Night
phase pins the moon — the display override matches how the celestial body
behaves.

**Background layer:** the same condition also renders over *every* background
mode — one `drawWeather()` pass after the mode's draw, tinted by `pal.star`
so themes recolor it for free (rain/snow/fog), white pixel-cloud sprites, and
a white flash overlay for storms. Particles reseed only on effect/viewport
change (`buildWeather`, called from `resize` and `bgApi.setWeather`) and
advance in the frame loop; under `prefers-reduced-motion` they rest at their
seeded positions. The ui side owns the mapping (`wxEffect()`: Wx Off → none,
pinned cond → its own key, live → `wxEffectFromCode`) and pushes it through
`bgApi.setWeather` whenever the pill repaints.

**Known limitation:** the Show → Time toggle hides the whole pill, weather
included — the segment rides along rather than owning its own Show entry.

---

# 6. Project-wide pass (2026-11-05)

**Themes:** two new chromatic themes, **Amber** (`hue 183` → ~38°) and **Teal**
(`hue 320` → ~175°), both with toned-down `sat` (0.95 / 0.82) after Teal at midday
read as neon. The themed-surfaces block now targets
`body[data-theme]:not([data-theme="classic"])`, so any future theme gets surface
accord with just an accent block. On light phases, non-Classic themes derive
`--chip-fg`/`--key-fg` from `color-mix(accent, black)` — the bright accents were tuned
for dark glass and washed out on white. Theme buttons carry a swatch (`--sw`).

**Contrast:** the dimmest tokens (`--text-3`, `--hint`, `--pill-dim`, night
`--key-fg`) were raised in every phase; the footer hint at night was ~2.2:1.

**Pulse vs focus:** the breathing border animation overrode the focus shadow, so the
focused box looked unfocused. Focus now pauses the pulse.

**Backgrounds:** pointer glow + click ripples (Scene cells, Grid spotlight stroked
with a radial-gradient `strokeStyle`, Halftone dot swell, Particle tethers), all
eased via `pointer.k` and skipped under reduced motion; the deferred §1 lamp
"search-focus warmth" is implemented as `bgApi.setFocus`. New **Photo** mode: the
wallpaper pre-rendered once at 1.06× for a Ken Burns drift, under a phase-keyed veil
(`PHOTO_VEIL`) tinted with the sky colors plus a vignette for UI legibility. Retro gets
a striped synthwave sun from the theme's `sunRamp` (`moonRamp` at night).

---

# 7. Image Theme — colors from the wallpaper (2026-11-06)

**Feature:** an **Image** theme button whose palette is sampled from the
wallpaper (the same image Photo/Halftone/Dither use).

**Extraction** (`extractImagePalette` in `app.js`): the image is drawn at ~64px,
chromatic pixels (s ≥ 15, 10 < l < 92) are binned by hue into 24 × 15° bins,
weighted by saturation × closeness to mid-lightness, and smoothed with their
neighbours. The top bin is the **primary**; the strongest bin ≥ 60° away with
≥ 6% of its score is the **secondary** (low enough that a small vivid sun in a
landscape counts). Under 8% chromatic pixels or avg saturation < 10 → `mono`.

**Mapping** (`buildImageTheme`): `hue` anchors the canvas on the primary
(`primary − HUE_REF`, never 0 since 0 means pass-through), `sat` follows the
image's average saturation (0.6–1.25), `moonRamp` is built from the primary,
`sunRamp` from the secondary. UI accents are normalised to s 40–85 / l 60–64
so any picture yields legible chips. Mono images theme like Dark/Bright: sat
0.12 and the `data-img-mono` attribute joins the glass-desaturation rule.

**CSS:** `setImageTheme` only sets `--img-accent` / `--img-accent-2` on body;
`body[data-theme="image"]` derives every accent token from them with
relative-color/`color-mix`, and surface accord (§2) applies as for any theme.

**Lifecycle:** re-extracted whenever a wallpaper loads (including on start);
the last result is cached in `home:imgtheme` so the first frame is already
themed. Clearing the wallpaper resets to classic-like defaults. Cross-origin
images without CORS can't be sampled and keep the previous palette.

---

# 8. Amochi — style + colors, the amochi.dev look (2026-12-09)

**Ask:** bring the start page closer to amochi.dev, keeping every existing
theme. The look is split in two independent choices (Settings → Look):

- **Style** (`home:style`, `body[data-style]`): **Amochi** (default) or
  **Cloud** (the original rounded glass + Silkscreen; called Pixel in v1).
  Shapes and type only. See §9–10 for Terminal, Editorial and Pixel.
- **Theme**: the existing color themes plus a new **Amochi** palette, now the
  default for anyone who never picked one (`activeTheme()` fallback).

Any style works with any theme: 2 styles × 13 themes.

**Amochi style:** square corners everywhere, no glass blur and no breathing
glow, solid (96% opaque) panels with a hard `6px 6px 0` shadow; the search box
gets a 2px `--text` border and a hard shadow in `--hit` that lifts on focus;
round buttons get the site's `.btn` hover (translate −3px + hard shadow).
Archivo for text, JetBrains Mono for labels (uppercase) — skipped when the user
chose a font (`html[style*="--font-text"]`); big clock in Archivo 900.
`--hit` is the theme's `--accent`, overridden to acid lime by the Amochi colors
(on light phases its accent is ink, but the shadow should stay lime).
The style is applied at the top of `app.js` so the first paint has it.

**Amochi colors (from amochi.dev's `site.css`):** acid `#c8ec2c` on ink
`#0c0c0e`; dark scheme paper `#0d0d10` / ink `#f0f0ea` / line `#2a2a31` (night,
evening), light scheme paper `#fff` / line `#d9d9d4` (morning, day).
`THEMES.amochi` anchors the canvas hue on lime (`hue 217` → 72°) with low `sat`
(0.3), so the grid reads as near-neutral ink and only the moon/sun carry the
acid; `liftByPhase` pulls morning/day toward white paper.

**Files:** `style.css` (Amochi colors + Amochi style blocks at the end),
`app.js` (`STYLES`/`activeStyle`, style switcher, `THEMES.amochi`, default
theme), `index.html` (Style row, theme button, Archivo + JetBrains Mono fonts).

---

# 9. More styles + Custom themes (2026-12-09)

**Styles** (Settings → Look → Style) — now four, each works with every theme:

- **Terminal** — JetBrains Mono everywhere, hairline rules in `--border-strong`,
  no shadows; a `>` prompt in the search box (`.search::before`, query and
  `.vanish-ph` shifted to 42px), bracketed pill, lowercase labels, `# ` before
  the greeting, inverted accent fill on hover, a faint accent glow on focus.
- **Editorial** — Fraunces serif for text (italic search, light 300 clock,
  italic greeting), tracked Inter caps for labels, 2px corners, hairline
  borders and long soft "paper" shadows; active options fill with `--text`.

All styles but Cloud turn off the backdrop blur and make the search box/menu/
pill ~96% opaque, since without blur the light-phase glass shows the canvas.

**Custom themes** — "+ New" in the theme row creates a theme (forked from the
accent on screen, or a copy of the active custom theme) and opens the editor:
name, Copy, Delete, and five pickers — Accent, Second, Sky, Panels, Text.

- Storage: `home:customThemes` (list, max 24); key `c-<id>` in `home:theme`.
  Kept out of presets (`PRESET_SKIP`): a preset must never delete them.
- Canvas: `buildCustomTheme` → the Sky color sets hue (anchored via
  `HUE_REF`), `sat` (s/55), `lum` (0.55 + l/100) and a uniform `lift` for pale
  skies; moon/sun ramps come from Accent/Second like the Image theme.
- UI: `applyCustomVars` sets `--cu-accent/-accent2/-surface/-text` and
  `data-custom` on body; style.css derives every accent token from them.
  With **My own panel & text colors** on (`data-custom-own`), panels, text,
  keys and pill use the picked colors in every phase; off, they follow the
  phase like any theme. Pickers repaint once per frame while dragging.

**Footer hint:** it sits on the bare canvas, so with own text colors (fixed)
over a phase-darkened sky it could vanish; under `data-custom-own` it gets the
pill's backing (fit-content, border, 94% `--pill-bg`).

---

# 10. Cloud + a real Pixel style (2026-12-09)

**Rename:** the original rounded-glass look is now the **Cloud** style. A
saved `home:style = 'pixel'` from before is migrated once to `'cloud'`
(guarded by `home:styleV = '2'`), since `'pixel'` now names a new style.

**Pixel style** — a pixel-art UI that matches the canvas world:

- **Notched pixel borders:** four box-shadows offset by `--px` (3px; 4px on
  the search box) in `--pxc`. Outer shadows paint only outside the border box,
  so the corners stay open and translucent colors don't double up. A fifth
  hard shadow (`2px × 3px` steps of `--px`) gives the blocky drop.
- **Search box:** text-colored frame, accent while focused.
- **Buttons:** 2px notched frames; hover hops up 2px, press drops 2px and
  loses the drop shadow; no easing anywhere (`transition: none`, the rise
  animation runs in `steps(6)`).
- **Type:** Pixelify Sans for text, Silkscreen for labels, pill, settings
  names and the big clock (with a hard pixel text-shadow); the greeting ends
  in a blinking `_` cursor (static under reduced motion).
- Active options fill with the accent; focus rings are 2px dashed accent;
  font smoothing off and pixelated image rendering.

---

# 11. Terminal → TUI, and each style gets a signature (2026-12-09)

**Ask:** Terminal "more like opencode", and more difference between styles.

**Terminal, rebuilt as a TUI:** frameless opaque slabs with a 2px bar down
the left edge (accent on the search box, `--border-strong` elsewhere), no
shadows; a block cursor parked on the placeholder's first letter
(`#query:placeholder-shown ~ .vanish-ph::first-letter`, native caret hidden
while empty, `caret-shape: block` when typing); provider as a plain accent
word (icon hidden); the pill drops its chip and sits right-aligned under the
box as plain text with a bold time; hints are bold keys + dim labels with no
key boxes; options are words (active = bold accent); big clock in Silkscreen
700, two-tone like a TUI wordmark (hours + colon dimmed).

**Big clock markup:** `tick()` now wraps the digits as `.bd-h`, `.bd-sep`,
`.bd-m` spans so styles can treat hours, colon and minutes separately.

**Signatures** (`--on-hit` = black or white text for the `--hit` color via an
oklch lightness flip, for anything filled with the accent):

| Style | Signature |
|---|---|
| Amochi | ink "SEARCH // 001" tab on the search box, acid key caps in the hint, pill as a bordered tag with a hard shadow, condensed (wdth 72) giant clock with an acid colon, `// ` greeting, acid widget header |
| Cloud | 30px search / 22px panel radii, pill-shaped controls and keys, heavier frosted blur (22px + saturate), glowing clock |
| Pixel | raised notched key caps, blinking clock colon |
| Terminal | see above |
| Editorial | search framed by a top rule and a double bottom rule, dateline pill between rules in italic, italic hint with underlined small-caps keys, greeting between two hairlines, italic clock, double-ruled widget header |

---

# 12. Paper — the first Editorial, kept (2026-12-09)

The Editorial style as it was before §11's signatures is its own style again,
**Paper** (`data-style="paper"`): serif text in boxed hairline panels with
soft paper shadows, an upright light clock, tracked-caps labels and plain key
boxes. It shares the Editorial base block — those rules now select
`body:is([data-style="editorial"], [data-style="paper"])` — and simply doesn't
get the newspaper signature (rules around the search, dateline pill, ruled
greeting, italic clock), which stays `editorial`-only.

---

# 13. Pixel frame color (2026-12-09)

Settings → Look → **Frame** (shown only while the Pixel style is on):
Auto / White / Black / Accent, stored in `home:pxFrame`, applied as
`body[data-px-frame]` at the top of `app.js` (no attribute = Auto).

The Pixel rules read `--pxc: var(--pxf, <default>)`, so `--pxf` (set per
choice: `#f4f4f0`, `#0c0c0e`, `var(--accent)`) recolors every notched frame
at once — panels, pill, search box and the round buttons — and Auto falls
back to the old per-element defaults (`--border-strong` for panels, `--text`
for the search box and buttons). The search box still lights up in the
accent on focus; with an Accent frame it flips to the text color instead.
Hover on buttons stays accent. Key caps in the hint keep their dim frame.

---

# 14. Bold text (2026-12-09)

Settings → Look → Font → **Bold text everywhere** (`home:fontBold`, body class
`bold-text`, applied at the top of `app.js`). Sets every text weight to 700
in any style and font — SVG icons excluded — except the Amochi big clock,
which stays 900. Inter's 700 was added to the Google Fonts request; the other
fonts already load a 700.

**Bold font group (same day):** Settings → Look → Font gets a **Bold** group
of heavy display faces, each pinned to the weight it looks best at
(`BOLD_FONTS` in `app.js`): Archivo Black, Unbounded 700, Bricolage Grotesque
800, Syne 800, Epilogue 800, Big Shoulders Display 800, Anton, Dela Gothic
One, Martian Mono 700, Abril Fatface. Only that weight is requested from
Google (none for single-weight faces). While one is the font, `.heavy-font`
+ `--font-w` set every text weight — big clock included — to it, winning
over Bold text so single-weight faces are never faux-bolded. The font list's
first entry now reads "Default — the style's own fonts" (it was "Inter +
pixel labels", untrue since styles bring their own fonts).

---

# 15. Frame color in every style (2026-12-09)

§13's Pixel-only Frame setting now works in all six styles and is always
shown under Style. Storage moved from `home:pxFrame` to `home:frame` (an old
value is carried over once) and the body attribute from `data-px-frame` to
`data-frame`.

`body[data-frame]` sets `--frame` (`#f4f4f0` / `#0c0c0e` / `var(--accent)`).
Pixel reads it through `--pxf: var(--frame)` — undefined under Auto, so its
per-element fallbacks apply as before. Every other style gets one rule:
`border-color: var(--frame) !important` on the search box, panels, menus,
widgets, alerts, pill, round buttons and submit, plus the widget header
divider. Because it only sets the color, each style keeps its own border
*shape* — Amochi's 2px ink borders, Cloud's rims, Terminal's left bars,
Editorial's top rule + double bottom rule, Paper's hairlines. `!important`
also beats Cloud's breathing border animation and hover/focus border swaps,
so the chosen frame stays fixed; focus is still shown by each style's
shadow, caret or outline.

**Focus in Paper/Editorial (same day):** with a fixed frame color the border
can't change on focus, so the focused search box now gets a soft halo — a
4px ring at 16% plus a 26px glow at 20%, in `--frame` (or `--text-2` under
Auto) — and a deeper paper lift. Shared rule, so Editorial gains it too.

---

# 16. Background + weather follow the style (2026-12-09)

The canvas used to be the same pixel world under every style. Now
`bgApi.setStyle(style)` (called at startup from `activeStyle()` and by the
style switcher) picks a profile from `BG_STYLES`, and every mode and the
weather draw their marks in that style's own hand:

| Style | Marks | Moon / sun | Lines & rain | Finish |
|---|---|---|---|---|
| Amochi | crisp 6px squares on a 12px pitch (unchanged) | pixel disc | 1px | — |
| Cloud | crisp round dots with a faint halo, 14px pitch | disc of round pixels | round-capped drops, solid puffy clouds | — |
| Pixel | chunky 15px cells, canvas rendered at 1/3 res + `image-rendering: pixelated` | big crisp pixel disc | 3px lines, blocky rain | every mode, photo included, turns to pixel art |
| Terminal | ASCII characters by brightness (` .·:-=+*#%@`), `+ - |` stars, `~` sparkles | the disc in `. + # @` | dotted lines, falling `| / '`, `░▒▓` clouds, `~` fog | CRT scanlines + vignette |
| Editorial | halftone circles sized by brightness | halftone-dot disc | hairlines, line-art outlined clouds, hatched fog | paper grain (overlay 7%) |
| Paper | engraved dashes | dash-engraved disc | ruled-notebook grid with a margin rule, slanted hairline rain, hatched clouds | paper grain (overlay 10%) |

How it works: `markSprite()` pre-renders one cell per brightness level
(`gridSprites`, rebuilt in `buildColorCache`), `blot()` draws a free mark
(particles, snow, motes, shooting-star field) and `renderDisc()` turns the
moon/sun level map into the style's disc. Square styles keep the old
`fillRect` fast path. Halftone draws squares / characters / dashes / circles
per style; the grid mode is graph paper (Amochi, Pixel), dotted (Terminal),
soft (Cloud), columns (Editorial) or ruled lines (Paper). Terminal sprites
rebuild once the mono font has loaded.

**Follow-up (same day):**
- *Look preset.* Settings → Background → **Look** (`home:bgLook`) pins one
  rendering regardless of the UI style: Match the UI style (default),
  Squares, Round dots, Chunky pixels, ASCII + scanlines, Halftone + grain,
  Engraved lines. `bgApi.setStyle()` resolves the pin before the style.
- *Halftone speed.* Terminal halftone drew one character sprite per cell
  per frame and rebuilt a cache key for every cell. The dots are now baked
  into one image (rebuilt only when the wallpaper sample, palette, dot size,
  look or viewport changes) and blitted; the cursor glow and ripples repaint
  just the cells they touch, sky first. Full frame rate in every look.
- *Cloud de-blurred.* No more blur filters: round dots with a faint halo,
  a moon of touching round pixels, solid puffs for weather clouds.
- *Cloud shapes.* Puffs now overlap (radius ≈ 0.62 × spacing) and the sprite
  canvas is padded, so the edge puffs and the flat base are no longer
  clipped into straight edges (Cloud, Editorial and Paper clouds).

---

# 17. Colour halftone + fitting wide fonts (2026-12-09)

**Halftone — colour** (`halftone-color`, under "From your wallpaper"): the
same halftone, but each dot takes its own wallpaper pixel's colour, lifted
to a bright version of that hue (the same lift Dither uses), instead of the
theme tint. With no wallpaper it halftones the Dither fallback mountains in
colour. It uses the Dots slider, follows the Background Look (squares, round
dots, ASCII in per-cell colours, dashes…) and shares the baked-image path,
so it costs the same as plain halftone.

**Wide fonts.** Faces like Syne 800, Unbounded or Dela Gothic are far wider
than Inter at the same px size, so labels, tabs and the hint bar were cut off.
`fitFont()` waits for the Google stylesheet, measures the face against
Inter at its own weight and, if it is wider, registers `"<name> Fit"`: the
same font files with `@font-face size-adjust` (k^0.55, at least 80%, so the
letters don't get tiny). `--font-text` becomes `"<name> Fit", "<name>", …`.
If the face is still over 12% wider than Inter after that, the body gets
`.wide-font`: tracking goes to 0, settings labels size to their text, the
settings tabs wrap to 3 × 2 and single-line names end in an ellipsis. The key-hint
footer now keeps 64px clear of the corner buttons and wraps, for every font.

---

# 13. One tone in, whole chrome out (2026-12-22)

**Audit:** every style × theme × phase (288 looks) was rendered and ten text
elements measured in each. 1215 of 2880 pairs were under 4.5:1 and 230 under 3:1
(the footer hint reached 1.0:1 on evening skies). Causes: themes only recolored
accents, so text stayed navy/maroon on tinted glass; and the Dark/Bright glass
rule of §4 had lost to the §2 surface rule on specificity, leaving Dark navy.

**Chrome** (supersedes §2 and the per-theme accent tables): a theme is now one
line, `--tone`. Two blocks, dark glass and light glass, derive every token from
it with `oklch(from var(--tone) L min(c, cap) h)`. Lightness steps are fixed, so
contrast doesn't depend on hue; grays stay gray because `min(c, …)` of 0 is 0.
`--accent` is the tone pushed to a readable lightness (≥ .72 on dark, ≤ .5 on
light); `--tone` itself is for fills such as Amochi's hard shadow (`--hit`).
Image and custom themes only set `--tone`. The `--*-base` variables are gone.

**Dark and Bright hold all day:** Dark uses dark glass and a dark sky in every
phase, Bright the light ones. Phases still move the sky's brightness.

**Skies:** each built-in theme has authored `skies` (top, horizon, optional grid
colors, per phase) instead of one hue rotated over Classic's sky, so they have a
second color at the horizon and none goes neon. Themes without `skies` (Classic,
Image, custom) tint the base sky. `tintRGB` works in OKLCH with chroma capped
and tapered near white. Blue moved to a true azure (it rendered periwinkle).

**`pal.light`** marks a light sky. Terminal's scanlines and vignette, Noise's
vignette, Aurora/Grain blending and Particles/Shooting marks all check it: black
overlays read as dirt there and additive light bleaches to white.

**Marks:** Paper's moon and sun carry tone by line weight, and both Paper and
Terminal put a 30% wash behind the disc. Aurora is three folding curtains of
rays instead of three blobs.

**Footer hint:** always backed by pill glass, since the canvas under it can be
any brightness; hidden under 620px. Terminal's pill sits on a slab for the same
reason.

**Adding a theme:** a `THEMES` entry with `skies`, a `--tone` line in style.css,
and a button in index.html.

---

# 14. Normal, and quieter schemes (2026-12-22)

**Normal** is the theme without a costume: white and gray surfaces, one blue
accent, a pale gray-blue sky, a warm sun and a stone-gray moon. It adds an
optional `--base`: when set, surfaces and text derive from it instead of
`--tone`, so a theme can have neutral glass and a colored accent.

**The colored schemes** were still loud across whole surfaces. Authored skies
lost about 40% of their chroma by day and 25-32% after dusk, and glass and text
tints were cut by 35-50%. Color now sits in the accent, sun and moon. The sun no
longer uses its darkest ramp step, which showed as stray specks on the rim.

---

# 15. Softer mornings and days (2026-12-22)

Morning and day glared next to evening and night. Every theme except Bright now
uses mid-tone daytime skies (OKLCH lightness .72 to .82 in the morning, .66 to
.78 at midday; they reached .98) and soft gray glass (`--lt: 0.885`, was near
white), with text darkened to keep contrast. Bright sets its own `--lt`: it is
the theme for people who want white. Evening and night are unchanged.

---

# 16. Keeping the canvas cheap (2026-12-22)

The Scene grid is ~11,000 cells on a 1440p window. Repainting them all cost
20-29 ms a frame in Cloud, Terminal, Editorial and Paper. The rules since:

- **The grid is a layer.** `updateGridLayer` repaints only cells whose
  brightness step changed. A palette change sweeps through over ~16 frames.
- **Finishes are baked.** Scanlines and paper grain are built once per size and
  palette (`drawFinish`), then drawn in one call.
- **The canvas targets ~60 fps.** Fast screens draw every 2nd-4th refresh. The
  page itself still runs at the full rate.
- **`step()` runs only when the grid is visible.**
- **Cloud's border pulse is stepped** to ~20 updates a second, because each one
  repaints a large blurred shadow.

---

# 17. Desktop at dusk (2026-12-24)

After the "hurts to let go" fan MV: a cluttered 2017-2019 desktop with a sunset
behind it. Three independent parts, and a starter (Settings → More) that sets
them together at the evening phase.

- **Desktop** (style): flat windows, a title bar on the search box in the
  theme's color, the same on pinned widgets, and a black taskbar. Start is the widgets button, the action
  center is settings, the pill is the tray clock. Help is a system-blue prompt.
- **Dusk** (theme): neutral `--base`, system blue `--tone`, authored `skies`
  from ink blue to peach. Warmth stays in the sky, never in the windows.
- **Dusk** (background): poles, wires, tree line and town lights. Silhouettes
  are baked per size and palette from a fixed seed; lights and the white blob
  are the only things redrawn.

The video strobes. This does not, on purpose: lights drift by a quarter of their
brightness over many seconds, and reduced motion holds everything still.

**Overload** (background, and a starter) is the video's other half: windows of
charts, logs and trivia piling up over Dusk for 42 s, then a quiet one. A
blue prompt asks first and "Don't run" falls back to Dusk. The answer lives in
`overload:ok3`, outside the synced `home:` keys, so every device asks. Clutter
and motion carry it; do not add strobing, inversion or full-screen flashes
beyond the two below. When a window hangs and drags copies of itself, the picture breaks around it
through `hell.js` (section 23): `hang()` in app.js picks the window, `Hell.glitch`
gives two or three hits of a fraction of a second, one of them frozen. At least
8 s apart, and one last, wider hang brings the pile down. Never fade a glitch in
or lay it over the whole page: that was tried, and reads as a filter. The
exception is `Hell.burst`: every 8 to 13 s about one second of Hell, hard cuts and
all, over the whole picture. It keeps clear of the hangs, so the two together
stay under three flashes a second.

**Switches.** `home:ovGlitch`, `home:ovBurst` and `home:ovHell` turn off what
breaks the picture. The warning offers the same as "Run without effects", stored
as `calm` instead of `1`: turning an effect on after that asks again, and so does
an imported setup that has one on. Any new effect needs a switch in `OV_FX`.

**Ending** (`home:ovEnd`, both Overloads): `note` by default, or `never`, which
skips the quiet part. Hell then cuts a new round straight onto the last one.

Its windows read their colors and font from the page (`readOvPalette`), and
only the front one gets the colored bar, like the search box. `OV_LOOKS` draws
the frame per look: title bars, spec sheets, soft cards, notched pixels, TUI
panes, newspaper clippings, index cards. A new UI style needs an entry there.

Some windows nod to the song (`charm`, `wall`, `luck`, `lock`, and a few
dialogs, mails and log lines). They are our own words: the repo is public, so
keep the actual lyrics out of it.

**Behind** (`home:ovBack`) swaps Overload's Dusk for the user's wallpaper, held
still. Without a wallpaper it falls back to Dusk.

**The last window.** After the pile closes, one Notepad types a short line
(`OV_NOTES`) for ~13 s while the blob sits beside it, then closes unsaved. It is
the point of the scene: keep it slow, kind and alone on screen.

---

# 18. Ruins (2026-12-24)

A background (`ruins`) and a starter, "Ruins at night" (red, night): a temple in
the woods as an ordered-dither print, one ink on a 4 px grid of separate dots.
Dither is the full-colour, wallpaper-only cousin; this one is about the empty
space between dots.

- `paintRuins` paints the scene small, in grayscale, from a fixed seed. No image
  ships with it. Red is tone, green marks foliage, blue marks "not air".
- **Ink** is the theme's `glow`, lifted to full brightness on dark skies and
  deepened on light ones. On a light sky the tones flip: shadow gets the ink.
- Dots are whole device pixels, so the grid stays even at any zoom.
- The clock and search sit over a soft calm patch. Leaves whose tone is close to
  their threshold fade in and out slowly; everything else is baked.
- **Picture** (`home:ruinsPic`) prints the wallpaper instead, with its levels
  stretched, because one ink cannot fall back on colour.

---

# 19. Dropdowns (2026-12-24)

Settings dropdowns are real `<select>`s drawn with `appearance: base-select`
(Chrome 135+), so the list, arrow and scrollbar are ours while keyboard,
type-ahead and screen readers stay native. Older browsers fall back to the
native list. Page selectors do not reach inside `::picker(select)`: a new UI
style sets `--dd-r`, `--dd-border` and `--dd-shadow` on `select.set-input`.

**Questions and notices** use `ask()` in app.js, never `confirm()` / `alert()`:
`if (!await ask('Delete it?', { yes: 'Delete', danger: true })) return;`.
`danger` starts on Cancel and turns the button red; `no: null` makes a notice.
One `<dialog class="ask">` serves them all. Desktop puts the title in a bar.

---

# 20. Touch: the scene acts on the page (2026-12-24)

The panels are plain rectangles to the canvas (`surfaces`, read by
`trackSurfaces` five times a second, every frame while something moves).
Things in front of the page go on `#fx`, a second canvas that takes no clicks
and is hidden when empty. `onFx(fn)` points the normal draw helpers at it.

- **Rain** lands (`surfaceHit`), splashes and sometimes runs down the face.
  About a third of the drops are `far` and fall behind the page. A drop that
  landed is `dry` until it respawns, so the space under a panel stays dry.
- **Snow** is a height per 3 px column, drawn in the look's own hand
  (`drawSnow`). Focus, moving a panel or the cursor sheds it.
- **Light**: a background that has a light source adds it to `lightsNow`. Edges
  take most of it, the face a faint wash, so text keeps its contrast.
- **Lamp** is the only scene that casts shadows (`lampBeam`).
- Panels within 90 px of the top are no roof and cast no shadow, or the tab
  strip would keep the whole page dry and dark.
- A new boxed UI element goes into `LIT` or `SOLID`. A style that draws outside
  the box (Pixel's frame, Desktop's title bar, Amochi's label) is handled in
  `trackSurfaces`.
- Reduced motion: light and a still snow cap, nothing falls or splashes.
- `home:touch` = `off` turns all of it off.

---

# 21. Bay, and dragging the day (2026-12-24)

A lighthouse over a bay (`bay.js`, background `bay`, starter "Lighthouse bay").
The idea of a small pixel world you drag through the day comes from Pixel weather
by @AadiChowdhury7 (chatcn.dev); the scene and the code here are our own.

- **Five colours at a time.** Every pixel has a tone from 0 to 1; an 8 x 8 Bayer
  dither picks one of the two nearest colours in the ramp. `RAMPS` holds one ramp
  per time of day and `sky()` blends them. Weather pulls the ramp towards grey.
- The land is drawn once per size. Sky, light and water are redrawn 12 times a
  second (16 in rain), like a printed animation.
- **Colour** (`home:bayInk`): `day` by default. The theme's tint is optional,
  because muted themes would drain what the picture is about.
- It paints its own clouds, fog and far rain; near rain and snow stay with the
  overlay, so they still land on the panels (section 20).
- **Look** only changes the near rain and the finish: the picture is pixels in
  every style.

**Dragging the day** (`wxDay` in app.js). With the weather popover open, its bars
and the empty background are both handles. The page itself is the preview, so the
popover has no picture of its own.

- `previewHour` stands in for the clock in `applyDayCycle`, so every background,
  the panels and the text follow. Closing or "now" clears it; nothing is stored.
- The sky follows the page's phases (sun 6 to 20), not the place's real sunrise,
  so text and sky always agree. Live weather is held back by `wxSky` meanwhile.
- The bars are one slider: arrows 1 h, Page Up/Down 3 h, Home/End. With reduced
  motion the page jumps to the hour instead of travelling.

---

# 22. Blood (2026-12-26)

In honour of [blood-lang.org](https://blood-lang.org): a style, a theme and a
background, and a starter ("Blood") that puts them together. Colours and ideas
come from the site; the drawings, filters, simulation and code are our own.

- **Theme**: near-black paper, warm gray slabs, white type, one red ink. The site
  has no light scheme, so it stays dark in every phase, like Dark. Three reds, on
  purpose: `#dc1f3a` is the ink, `#ff4258` is red text on a slab, `#e8324c` is
  the fill under near-black text. The plain ink misses 4.5:1 in that last role.
- **Style**: no frames. What matters is stamped: `::before` is the ink and gets
  the `#ink` filter (in index.html), so the edges are rough and the words stay
  sharp. Never put the filter on the text itself; only the big clock takes one,
  a gentler `#ink-type`. Fields and tabs get an inked line, not a border.
- **Background** (`blood.js`): soft balls on springs, summed into a field, shaded
  as one surface and stippled with blue noise in three tones. Transparent where
  there is no liquid, so the sky, phases and weather still show.
- The liquid circles the page on a rounded loop, so the clock and search box stay
  clear. Uneven masses wander along it out of step: they meet, stretch into necks
  and part. One long body under the box was tried first and read as a sausage.
- **Colour** (`home:bloodInk`): `blood` by default, or the theme's glow.
- The cursor pulls it a little and a click splashes it (both off with Pointer
  glow). It paints about 30 times a second; reduced motion holds one pose.

---

# 23. Overload Hell (2026-12-26)

A background (`overload-hell`) and a starter: Overload for people who ask for the
rest of the video. Same windows, blob and last note; more of them, and then
`hell.js` runs the finished canvas through a WebGL 2 shader.

- **Looks**: clean, bleed (RGB drift, dragged blocks), negative, split (negative
  with the channels far apart), burn (overexposed, black specks), weave (every
  other pixel inverted, tones giving out below), blue (two inks, crushed blocks),
  mosh (blocks keep moving the last frame).
- **It is an edit, not a slideshow.** Slow wipes between looks were tried first
  and felt like a screensaver. `edit()` cuts ~39 s into some 130 shots on a 170 bpm
  beat: bursts, single beats, a few longer looks, and hangs at 2.5 fps that catch
  up with a jolt. Shots also get dropped frames, torn slices, holes into another
  look, zoom punches, rolls, tiles and static. Each round is cut anew. At the
  end the pieces snap back beat by beat, then ~16 s of quiet.
- **Under the flash limit** (WCAG 2.3.1: three a second). No shot is under half a
  beat, and going between bright looks and dark ones takes a whole beat;
  `tests/hell.test.js` holds both. Measured on a 16 x 9 grid over five rounds, the
  worst second had 21.5% of the screen above three flashes, the limit being 25%.
  Measure again before making cuts, slips or `rip` any stronger.
- **Music** (`music.js`, both Overloads): `Hell.live` replaces the finished edit
  with one made on the spot. A beat cuts, a hi-hat only jolts (slices jump), a
  drop after a calm part gets everything. Looks are at least
  440 ms apart (`CUT_GAP`), and the zoom goes in on one cut and out on the next.
  Punches that ease back, as in the edit, are two changes a beat: over still,
  bright windows they put up to 46% of the screen over the limit at a drop. The rest is movement, not light: windows,
  colour split, `bands` throwing the lines aside, the crowd. When the song has been
  over for 4 s the pile falls and the last note comes.
- It has its own warning and its own answer (`overload-hell:ok`): a yes to
  Overload is not a yes to this.
- Its windows are always white, whatever the theme, so that the negative turns
  them black on a pale sky.
- The page's own text is never touched, only the canvas behind it. The big clock
  and greeting stay white on a dark halo here (`on-hell`), whatever is behind.
- Reduced motion shows one still split. Without WebGL 2 the windows and the crowd
  stay, unbroken.
- Window texts are our own words, as in Overload: no lyrics from the song.

---

# 24. Prints (2026-12-29)

After three specimen posters, "Courbes", "Gravure" and "Aquarelle". A style (Plate), three themes (Amethyst, Jasper,
Turquoise), three backgrounds, and a starter for each set.

- **One style, not three.** The posters share their type and layout and differ
  only in ink and technique, so the style is shared and the themes carry the ink.
- **Themes**: warm paper, near-black type, gray labels. Light in every phase, like
  Bright. Turquoise type is `#0f737a`, darker than the ink in the picture.
- **Highlands** (`terrain.js`), for Courbes and Gravure. The posters' stone and then
  a twisted ring came first; both prints looked alike, and neither said anything.
  Land seen from space gives the lines a meaning: height.
  - Made once by `tools/make-terrain.js`: the land rises while simulated rivers cut
    it down. Plain noise looks like clouds from above, not like mountains.
  - **Broad slopes, few valleys.** Soil creep (`CREEP`) is strong on purpose: with
    little of it the first version had hundreds of gullies, and its contours looked
    like crumpled paper. Rings should nest around a summit, as on a hiking map.
  - Its sides meet, so it can drift past forever, at 3 px a second.
  - 68 KB, and it loads only when one of the two is shown.
- **Courbes says how high.** A thin line every 100 m, every fifth a little bolder and
  numbered, over soft hill shading. No dark steps and no heavy lines: they hid the
  shape. The cursor shows a height and picks out that
  line, near itself only and never as a filled area.
- **Gravure says how steep.** No tints and no numbers: line width alone makes light
  and shade, and the cursor is the sun. Keep the two this far apart.
- **Aquarelle is for the user's picture only.** A Kuwahara filter turns it into
  strokes once; every frame then adds wandering wet edges, pigment that gathers at
  them, and paper grain. It fills the page: a ragged white border was tried, and
  taken out at the user's wish. Without a picture it shows a sample.
- **Own picture as land** (`home:printPic`): dark is high. Lines follow a blurred
  copy, tone comes from the sharp one.
- **Sample heights with `texelFetch`**: the card's own blending is too coarse and
  puts steps in the lines.
- **Crowded lines** settle into an even tone (`lines()`). Fading them out was tried,
  and left pale, crumbling patches.
- All three are quieter behind the clock, and weather clouds are left out.
- **Colour** (`home:printInk`): `own` prints on opaque paper; `theme` prints on the
  sky, and Aquarelle in one ink. On a dark sky Gravure is cut in negative.

---

# 25. Underpass (2026-12-29)

After a photo of a road bridge cut down to four colours (`underpass.js`, background
`underpass`, starter "Underpass").

- **The colours run by brightness**: maroon, red, teal, bone. That is the whole look:
  any shade turns red and any light turns bone, without colouring things one by one.
- **A place, not the photo.** Boxes seen from one spot with real sun and shade, so it
  fits any screen and the light can move. The vanishing point sits left, as in the photo.
- **Built once per size** (about 0.2 s); a frame only moves the light and dithers.
- **Texture matters more than detail.** Stains and grit in the concrete are what make
  the dither read as a photo; flat tones look like a drawing.
- **Night** bends the brightness instead of lowering it. Lowered evenly, all of it
  turned red.
- **Motion is slow**: passing clouds, now and then a lorry behind the slots. The cursor
  is a torch.
- **Own picture** (`home:underPic`): goes by how bright the four colours really are, then
  its middle is moved, or a bright photo would have no red. One already printed in
  these colours is recognised and keeps them.
- **Colour** (`home:underInk`): `own` or `theme`, tinted like Bay.
