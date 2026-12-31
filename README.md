<div align="center">

# Home

**A pixel-art new tab page for Chrome — a living sky that follows your clock, wrapped around a fast, keyboard-first search box.**

[![Live demo](https://img.shields.io/badge/demo-live-6c8cff?style=flat-square&logo=githubpages&logoColor=white)](https://amoralchik.github.io/homepage/) [![Manifest V3](https://img.shields.io/badge/chrome-manifest%20v3-4285F4?style=flat-square&logo=googlechrome&logoColor=white)](manifest.json) [![Version](https://img.shields.io/badge/version-1.5.0-f0a830?style=flat-square)](manifest.json) [![No build step](https://img.shields.io/badge/build-none%20·%20vanilla%20JS-2fa869?style=flat-square)](#project-structure) [![License: MIT](https://img.shields.io/badge/license-MIT-e05a94?style=flat-square)](LICENSE)

[**Live demo**](https://amoralchik.github.io/homepage/) · [Install](#installation) · [Features](#features) · [Shortcuts](#keyboard-shortcuts) · [Customize](#customizing) · [Contributing](CONTRIBUTING.md)

<br>

<img src="docs/screenshots/hero.png" alt="Home new tab page at night: a pixel moon over a flickering star grid with a centred search box" width="900">

</div>

<br>

## Highlights

- **A sky that keeps time** — morning, day, evening and night palettes blend with the local clock; the pixel sun and moon arc across the screen.
- **9 UI styles** — Amochi (the default, after [amochi.dev](https://amochi.dev)), Cloud, Pixel, Terminal, Editorial, Paper, Desktop, Blood (after [blood-lang.org](https://blood-lang.org)) and Plate. Each one restyles the page and redraws the sky in its own look: squares, round dots, chunky pixels, ASCII, halftone or engraved lines.
- **24 backgrounds × 19 themes** — Scene, Aurora, Retro, Lamp, Dither, Halftone (mono or colour), Particles, Solid and more, every one theme- and phase-aware — plus **your own colour themes** and your own **photos and videos** with blur / brightness controls.
- **An omnibox, not just a box** — autocomplete, bangs (`!yt`, `!gh`, …), recent searches, URL detection, an instant calculator, and your open tabs and bookmarks — bring your own engine with a `{q}` URL template.
- **Live weather** — temperature in the pill (click it for the day hour by hour, feels-like, humidity, wind, sun times and the week) and rain, snow, fog or storms drawn into the scenery, via [Open-Meteo](https://open-meteo.com) with no API key.
- **Widgets that work** — a greeting that knows your name, a quote of the day, Markdown-lite notes and to-dos, a pomodoro timer with focus mode and a tab-title countdown — pin any widget to the page and drag it wherever you like, snapping to a grid and to guide lines for the page centre and other widgets.
- **Your links, your page** — a custom quick-links bar with folders and drag-reorder, `Alt`+`1`–`9` to open, a right-click menu on the page, custom CSS / fonts, and settings you can export, import and share.
- **Private by design** — no accounts, no telemetry; everything lives in `localStorage` / IndexedDB on your machine.
- **Zero dependencies** — plain HTML, CSS and JavaScript. No bundler, no framework, nothing to build.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/morning.png" alt="Morning phase"></td>
    <td width="50%"><img src="docs/screenshots/day.png" alt="Day phase"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Morning</b> · 06–11</sub></td>
    <td align="center"><sub><b>Day</b> · 11–17</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/evening.png" alt="Evening phase"></td>
    <td width="50%"><img src="docs/screenshots/night.png" alt="Night phase"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Evening</b> · 17–21</sub></td>
    <td align="center"><sub><b>Night</b> · 21–06</sub></td>
  </tr>
</table>

### Backgrounds & themes

<table>
  <tr>
    <td width="25%"><img src="docs/screenshots/bg-retro.png" alt="Retro background, Cyberpunk theme"></td>
    <td width="25%"><img src="docs/screenshots/bg-aurora.png" alt="Aurora background, Teal theme"></td>
    <td width="25%"><img src="docs/screenshots/bg-lamp.png" alt="Lamp background at night"></td>
    <td width="25%"><img src="docs/screenshots/bg-dither.png" alt="Dither background"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Retro</b> · Cyberpunk</sub></td>
    <td align="center"><sub><b>Aurora</b> · Teal</sub></td>
    <td align="center"><sub><b>Lamp</b> · night</sub></td>
    <td align="center"><sub><b>Dither</b> · Classic</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/bg-halftone.png" alt="Halftone background, Violet theme"></td>
    <td><img src="docs/screenshots/bg-particles.png" alt="Particles background, Rose theme"></td>
    <td><img src="docs/screenshots/bg-shooting.png" alt="Shooting stars background, Blue theme"></td>
    <td><img src="docs/screenshots/bg-grain.png" alt="Grain background, Amber theme"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Halftone</b> · Violet</sub></td>
    <td align="center"><sub><b>Particles</b> · Rose</sub></td>
    <td align="center"><sub><b>Shooting</b> · Blue</sub></td>
    <td align="center"><sub><b>Grain</b> · Amber</sub></td>
  </tr>
</table>

### In use

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/feat-suggest.png" alt="Autocomplete suggestions dropping down under the search box"></td>
    <td width="50%"><img src="docs/screenshots/feat-bangs.png" alt="Bang list shown after typing an exclamation mark"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Autocomplete</b> — debounced, cached, keyboard-driven</sub></td>
    <td align="center"><sub><b>Bangs</b> — type <code>!</code> to search another site</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/feat-calc.png" alt="Instant calculator card showing 15% of 80 = 12"></td>
    <td><img src="docs/screenshots/feat-settings.png" alt="Settings panel open on the Look tab"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Instant calculator</b> — <code>Enter</code> copies the answer</sub></td>
    <td align="center"><sub><b>Settings</b> — theme, phase, background, motion</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/feat-palette.png" alt="Command palette listing themes after typing &gt;theme"></td>
    <td><img src="docs/screenshots/feat-convert.png" alt="Conversion card showing 50 USD in EUR with the rate date"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Command palette</b> — type <code>&gt;</code> for themes, timer, to-dos, settings</sub></td>
    <td align="center"><sub><b>Conversions</b> — money, units and time zones</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/feat-forecast.png" alt="Weather details with the next hours and a 7-day forecast"></td>
    <td><img src="docs/screenshots/feat-widgets.png" alt="Calendar, countdown, notes, world clocks, habits and pomodoro widgets pinned around the search box"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Weather</b> — click the pill for the 7-day forecast</sub></td>
    <td align="center"><sub><b>Widgets</b> — press <kbd>W</kbd>, pin and drag them anywhere, or add your own via <a href="#personal-mods-local-only"><code>mods.js</code></a></sub></td>
  </tr>
</table>

## Installation

> [!TIP]
> Just want a look? The [**live demo**](https://amoralchik.github.io/homepage/) runs the same page in any browser — no install needed.
> Outside the extension the quick bar is hidden and autocomplete falls back to Google's JSONP endpoint; everything else is identical.

### As the New Tab page (recommended)

1. Clone or [download](https://github.com/Amoralchik/homepage/archive/refs/heads/main.zip) this repository.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the project folder.
4. Open a new tab — done.

### As the Home / startup page

- **Home button:** `chrome://settings/appearance` → enable *Show home button* → enter the `file:///` URL of `index.html`.
- **On startup:** `chrome://settings/onStartup` → *Open a specific page* → add the same `file:///` URL.

> [!NOTE]
> Chrome doesn't let a plain settings URL replace the new-tab page — the unpacked extension is the only way to get a true new-tab override.

### Local development

```bash
python serve.py   # http://localhost:8419 — serves the folder with no-cache headers
```

Append `?phase=morning` / `day` / `evening` / `night` to preview a phase without waiting for the clock.

## Features

<details open>
<summary><b>Search</b> — providers, bangs, history, autocomplete</summary>

<br>

- **Providers:** Google · DuckDuckGo · Perplexity. The choice is remembered; <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd> switches engine without leaving the box.
- **Site search:** type the start of a site's name, key or address (`yout`, `yt`, `github.com`) and press <kbd>Tab</kbd>: the site becomes a pill in the box, and what you type next goes straight to its results page. <kbd>Enter</kbd> with nothing typed opens the site, <kbd>Backspace</kbd> at the start of the box (or a click on the pill) goes back to web search. Works for every bang below, your own included.
- **Bangs:** start (or end) a query with a bang to search elsewhere — `!yt lofi beats`, `rust lifetimes !so`. Press space after it and it turns into the same pill. Typing `!` lists them (<kbd>Tab</kbd> picks one) and a bang alone (`!gh`) opens the site. The chip on the left follows the active bang.

  | Bang | Site | Bang | Site | Bang | Site |
  |---|---|---|---|---|---|
  | `!g` | Google | `!yt` | YouTube | `!so` | Stack Overflow |
  | `!d` | DuckDuckGo | `!w` | Wikipedia | `!mdn` | MDN |
  | `!p` | Perplexity | `!gh` | GitHub | `!npm` | npm |
  | `!b` | Bing | `!r` | Reddit | `!a` | Amazon |
  | `!m` | Maps | `!i` | Images | `!tr` | Translate |
  | `!x` | X | `!sp` | Spotify | | |

- **Your own bangs:** add them in **Settings → Search → Bangs** with a key, a name and a URL where `{q}` marks the search term, e.g. `!jira` → `https://example.atlassian.net/issues/?jql=text~"{q}"`. A bang with a built-in's key replaces it. Searches with your own bangs never ask for autocomplete, so terms for a private site aren't sent to Google.
- **Command palette:** type `>` (or press it anywhere on the page) to run a command: `>cyber` switches theme, `>todo buy milk` adds a to-do to Notes, `>pomodoro` starts the timer, `>settings` jumps to a settings tab. `>` alone lists everything.
- **Recent searches:** kept locally (never synced). Click into the empty box or press <kbd>↓</kbd> to see them; matching ones float to the top with a clock icon. Remove one with <kbd>×</kbd> or <kbd>Shift</kbd>+<kbd>Delete</kbd>.
- **Autocomplete:** suggestions after two characters, Google-style. Google and DuckDuckGo use their own APIs, the rest fall back to Google's. Requests are debounced, cached and aborted when superseded; offline, typing still works.
- **Omnibox behaviour:** URL-shaped input (`github.com`, `localhost:3000`) shows an **OPEN LINK** row — `https://` is added for you.
- **Instant calculator:** `4+4`, `2^10`, `sqrt(16)`, `15% of 80`, `sin(pi/2)`, `log2(1024)`, `3x4`, `2pi`… A small hand-written parser — nothing is ever `eval`'d.
- **Conversions:** units (`10 km in mi`, `100 f in c`), currency (`50 usd in eur`, `$20 to £`) and time (`3pm est in cet`, `15:00 in tokyo`, `time in new york`). <kbd>Enter</kbd> copies the result. Exchange rates come from [Frankfurter](https://frankfurter.dev), refreshed at most twice a day; only the rate table is requested, never your amounts.
- **Tabs & bookmarks** *(extension only)*: matches open tabs (**SWITCH TO TAB**) and bookmarks (**BOOKMARK**), like Chrome's omnibox.
- **Animated placeholder:** cycles through hint phrases while the box is empty (static under **Look → Motion** with the animation off or `prefers-reduced-motion`).

</details>

<details>
<summary><b>Day / night cycle</b> — phases, sun and moon</summary>

<br>

| Phase | Hours | Sky |
|---|---|---|
| Morning | 06–11 | warm and sunny |
| Day | 11–17 | clear blue |
| Evening | 17–21 | dusky orange |
| Night | 21–06 | starry, with the moon |

The sun (06–21) and moon (21–06) travel left → right, arcing high at mid-phase. Panel, text and accents adapt per phase and blend near boundaries; phases re-evaluate every 30 seconds, so a tab left open rolls over on its own. Freeze a phase in **Settings → Look → Fine-tune → Time of day**, or preview with `?phase=…` / `CONFIG.forcePhase`.

</details>

<details>
<summary><b>UI styles</b> — Amochi, Cloud, Pixel, Terminal, Editorial, Paper, Desktop, Blood, Plate</summary>

<br>

Pick one in **Settings → Look → Style**. Every theme works with every style.

| Style | Look |
|---|---|
| **Amochi** *(default)* | Ink-black panels with hard offset shadows, acid-lime highlights, a `SEARCH // 001` tab and a condensed big clock |
| **Cloud** | The original soft look: rounded glass panels, big radii, heavy blur |
| **Pixel** | Notched pixel-art borders, key-cap buttons, Silkscreen labels and a blinking clock colon |
| **Terminal** | A TUI: left-bar slabs, a block cursor, mono type and a two-tone pixel clock |
| **Editorial** | Newspaper rules, a dateline pill and a ruled greeting in Fraunces |
| **Paper** | The first Editorial, kept: hairline borders on paper, with a soft halo on focus |
| **Desktop** | A 2017 desktop: flat windows with title bars, a black taskbar and a tray clock |
| **Blood** | After [blood-lang.org](https://blood-lang.org): frameless slabs, mono type, rough-edged ink stamps and a big clock like a worn wordmark |
| **Plate** | A printed specimen sheet: one plain typeface, a large clock set flush left with the greeting in ink under it, drawn outlines and round paper labels |

- **Borders** (**Look → Fine-tune**): *Auto*, *White*, *Black* or *Accent* recolours the borders of the search box, panels, widgets and buttons in any style.
- **Background look:** the canvas follows the style by default: crisp squares (Amochi), round dots (Cloud), chunky pixels at ⅓ resolution (Pixel), ASCII characters with CRT scanlines (Terminal), halftone circles with paper grain (Editorial), engraved lines with grain (Paper), a fine stipple (Blood) or fine dashes (Plate). Weather follows it too. You get falling `| / '` rain in Terminal, line-art clouds in Editorial and hatched fog in Paper. To keep one look whatever the style, set **Look → Fine-tune → Background drawn as**.

</details>

<details>
<summary><b>Backgrounds</b> — 24 styles</summary>

<br>

| Style | Description |
|---|---|
| **Scene** | The default pixel world — flickering grid, twinkling stars, sun and moon |
| **Aurora** | Three folding curtains of light |
| **Grid** | Clean graph paper that drifts slowly, with glowing intersections |
| **Lamp** | A warm light cone that follows the clock, with dust motes in the beam |
| **Noise** | Film grain over a slowly breathing light |
| **Particles** | Floating dust linking into faint constellations |
| **Retro** | Synthwave floor with a striped sun sinking into the horizon |
| **Shooting** | Dense starfield with occasional meteors |
| **Grain** | Vivid gradient with film grain |
| **Halftone** | Your wallpaper as glowing dot-matrix art, tinted by the theme |
| **Halftone — colour** | The same, with every dot in its own wallpaper colour |
| **Dither** | Bayer-dithered pixel art of your wallpaper, fading out behind the search |
| **Photo** | Your wallpaper as-is — image or muted looping video — with a slow drift and a phase-tinted veil |
| **Ruins** | An old temple in the woods, printed in dots of one theme-coloured ink. *Picture → My wallpaper* prints your own image the same way |
| **Bay** | A lighthouse over the water in five colours that move from dawn to night. Your live weather brings its clouds, rain, snow, fog and storms. *Colour → Theme* tints it |
| **Blood** | Liquid circling the search box, merging and pulling apart, simulated live and printed in three tones, in honour of the fluid on [blood-lang.org](https://blood-lang.org). It leans towards the cursor and a click splashes it. *Colour → Theme* takes your theme's colour |
| **Underpass** | Under a road bridge, dithered in four colours: shade is red, concrete teal, daylight bone. It darkens at night, clouds and traffic pass outside, and the cursor is a torch. *Picture → My wallpaper* prints your own image the same way. *Colour → Theme* tints it |
| **Courbes** | A height map of mountains seen from space, drifting slowly by: contour lines every 100 m, bolder and numbered every 500 m, over soft shading. The cursor reads the height under it and picks out the line there. *Picture → My wallpaper* maps your own image instead, dark as high. *Colour → Theme* prints it in your theme's colour |
| **Gravure** | The same mountains in low sunlight, engraved: only the thickness of the lines makes light and shadow. The cursor moves the sun. Takes your own image too |
| **Aquarelle** | Your own image painted in watercolour, in its own colours or your theme's. The wet edges keep moving slowly |
| **Overload** | A desktop at dusk with far too many windows open, where a window that hangs breaks the picture around it and now and then everything breaks for a second, then one quiet note. *Ending → Never stops* keeps this one and Overload Hell going without the pause. The effects in both can be switched off, in the warning or under the background picker. Asks before it runs |
| **Overload Hell** | The same desktop cut up like a fast, broken video edit: RGB split, inversion, datamosh, static, dropped frames and freezes, a new cut every round, then the quiet note. Asks separately, and is not for anyone with photosensitive epilepsy |
| **Solid** | A two-color gradient of your choosing, stars still twinkle |

Every background is theme- and phase-aware — except the Lamp, which ignores the theme picker like a real lamp would, and Bay, Blood, Underpass and the three prints, which keep their own colours unless you ask for the theme's.
**Pointer effects:** grids, dots, dither pixels and particles light up around the cursor and clicks send a ripple through the scene (off under **Look → Motion** or with `prefers-reduced-motion`).

**The page is part of the scene:** rain breaks on the search box, pill and widgets, runs down their faces and leaves the space below them dry. Snow piles up on their edges until you click into the search box, move a widget or brush it off with the cursor. The Lamp lights the panels and throws their shadows, and the sun, moon, aurora, meteors, lightning and your cursor catch their edges. Turn it off under **Look → Motion**.

**Music:** turn on **Look → Motion → Move to the music** (or type `>music`) and the background moves to whatever your computer is playing, from any app. Dots rise like an equaliser in every background, and most add something of their own: the aurora stretches, Retro's road speeds up, Blood jumps on the beat. The browser asks what to share; pick *Entire screen* and turn on *Also share system audio*. Only the sound is used, it is measured on your machine and never recorded or sent. In the extension it keeps going across tabs until you switch it off or close the browser. In both **Overloads** the music runs the show: every beat cuts the picture and throws windows open, the bass shoves them apart and tears the colours, the charts plot the song, the crowd dances, and it goes on until the song stops. Nothing moves with `prefers-reduced-motion`.

</details>

<details>
<summary><b>Themes & wallpaper</b></summary>

<br>

- **Themes:** Amochi (the default), Normal (plain white and gray, blue accent), Classic, Dark, Bright, Cyberpunk, Violet, Red, Amber, Green, Teal, Blue, Rose, Dusk, Blood (near-black, white and one red ink), Amethyst, Jasper, Turquoise (one ink on warm paper) — each recolours the planet, glow, sky, grid, stars and the whole interface while the day cycle keeps running. Dark and Blood stay dark and Bright and the three paper themes stay light in every phase.
- **Custom themes:** **+ New** opens a colour editor with accent, second accent, sky, surface and text. Changes show live. You can name, copy or delete each theme, and save as many as you like. Tick *Use my surface & text colours* to override the phase colours for the panels too.
- **Image theme:** samples your wallpaper's dominant colour (accent, planet) and a second distinct hue (sun, borders); mostly-gray pictures give a neutral monochrome theme.
- **Wallpapers:** save up to 5 — pick files (images **and videos**), drag & drop or paste a URL — stored locally in IndexedDB, never synced. Used by **Photo**, **Halftone** and **Dither**; the Look tab adds **blur** and **brightness** sliders.
  - **Shuffle:** a random one shows on every new tab (never the same twice in a row), or set it to change every 1 / 5 / 15 / 60 minutes with a crossfade.
  - **Schedule:** daily rules like *from 18:00 show #3*; rules take priority over shuffling, and clicking a thumbnail overrides them until the next rule starts.

</details>

<details>
<summary><b>Weather</b></summary>

<br>

A pixel icon and temperature in the time pill, powered by [Open-Meteo](https://open-meteo.com) (free, no key, no account).

- **Location:** *Auto* uses browser geolocation and silently falls back to a coarse IP city lookup; *Pick…* searches Open-Meteo's city index.
- **In the scenery:** rain streaks with wind, drifting snow, pixel clouds, fog banks and lightning — on every background.
- **Freeze it:** pin the condition (Clear, Clouds, Rain, Snow, Storm, Fog) and temperature, just like freezing the phase.
- **Click it** for today hour by hour. Drag the bars or the background itself (or use the arrow keys) and the whole page moves through the day: sky, light and forecast weather, on every background. Close it and the page returns to now. Below the bars is a 7-day forecast with highs, lows and the chance of rain.
- Refreshes every 10 minutes while visible; the last reading is cached so the pill fills in instantly. Works on the hosted demo too.

</details>

<details>
<summary><b>Quick bar</b> <i>(extension only)</i></summary>

<br>

A line of shortcuts pinned to the top of the page:

- **Recent** — the tabs you had open last, across windows; click to focus that exact tab.
- **Most used** — your top sites, ranked by a tiny background tracker of tab activations and page loads.
- **Bookmarks** — mirrors your bookmarks bar, with real folder nesting, item counts and **Open all**.
- **My links** — your own links, managed in **Settings → Links**: add with label, URL and an emoji/letter icon; drag a row onto the top or bottom edge of another to reorder, onto its middle to fold both into a folder (or into an existing folder). `Alt`+`1`–`9` opens the first ones, right-click a chip to edit or remove it.

Overflow tucks into a "··· more" chip, favicons come from Chrome's cache, and the bar is fully keyboard-navigable (<kbd>←</kbd>/<kbd>→</kbd> between chips, <kbd>↓</kbd> opens a menu, <kbd>Esc</kbd> closes).

</details>

<details>
<summary><b>Widgets & personal touches</b> — greeting, quotes, notes, pomodoro</summary>

<br>

Open the panel with <kbd>W</kbd> (or switch widgets on in **Settings → Widgets**), and press a widget's **pin** to put it on the page — drag its header to move it anywhere (it keeps its place when the window resizes). While you drag a widget or the alert stack, it snaps to a grid and to **guide lines**. The lines mark the page centre (pink) and the edges and centres of your other pinned widgets (blue). Pick the grid in **Settings → Widgets → Placement and alerts**: Off, Fine (8px, the default), Grid (24px) or Wide (48px). Switch **Alignment guides** off to stop aligning, or hold <kbd>Alt</kbd> while dragging to place freely. Anything dropped at the page centre stays centred at every window size. Pinned widgets stay when the side panel is closed; unpin, double-click the header or drop it back over the panel to dock it. Happy with the layout? **Lock widgets and alerts in place** (Settings → Widgets → Placement and alerts, or right-click the page) and stray drags or double-clicks won't move them.

- **Greeting** — a phase-aware line above the search ("Good evening, Ada"); type your name in **Settings → Layout → Greeting** and it switches on (toggle it under **Layout → Show on the page**).
- **Quote** — a quote of the day from the built-in set plus your own (`Author, quote` per line, right under the Quote switch in **Settings → Widgets**); click the card or pick "Next quote" in the right-click menu for another.
- **Notes** — Markdown-lite: `#`/`##`/`###` headings, `-` bullets and `- [ ]`/`- [x]` checkboxes you can tick straight in the card. <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+`1`–`5` prefix the current line while editing. Notes save as you type and stay in step across open tabs.
- **Pomodoro** — work / short / long sessions (durations in settings), an alarm when a session ends, a **focus mode** that hides the noisy chrome, a countdown in the browser tab's title, and it keeps running across closed tabs. In the extension Chrome also **notifies you** when a session ends, even with no Home tab open (switch it off under the Pomodoro widget's settings).
- **Countdown** — days until (or since) your dates, once or every year.
- **World clocks** — the time in other cities; type a city, country or abbreviation.
- **Habits** — tick off the last seven days and keep a streak.
- **Calendar** — your next events from an ICS link (Google Calendar, Outlook, iCloud, Nextcloud…), including recurring ones, refreshed every 30 minutes. Chrome asks for access to that one site when you connect. Most calendars only work in the installed extension, because they don't let websites read them.

**Clock:** keep it **small** in the info bar or make it **big** above the search — the big one can be a pixel **digital** clock or an **analog** face, with an optional seconds display. Tick **Show another time zone** to run the clock in any zone (the info bar names it). The **More** tab adds a custom browser-**tab title** with a `{time}` placeholder and an **emoji favicon**.

</details>

<details>
<summary><b>Own the page</b> — context menu, custom CSS, import/export</summary>

<br>

- **Right-click the page** — add/manage links, next wallpaper, next quote, toggle widgets, settings, help. Right-clicking one of *your* links edits or removes it.
- **Fonts & custom CSS** — a font picker for the whole page: a curated **Bold** set (Archivo Black, Unbounded, Syne, Anton, Dela Gothic One, Abril Fatface and more, each at its best weight), plus pixel, sans, mono, serif and handwritten families from Google Fonts, your system font, or **any installed font** (Chrome can list them for you). Wide faces are shrunk automatically so labels never get cut. There's also a **Bold text everywhere** switch, an option to keep the pixel font for small labels, and a **Custom CSS** box under **More**.
- **Custom search engine** (**Search → Your own engine**) — any site with a `{q}` URL template joins Google / DuckDuckGo / Perplexity everywhere: the dropdown, <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd> and providers.
- **Presets & backup** (**More** tab) — **save your current setup as a named preset** and switch back to it any time (presets leave your notes, links and quotes alone), three starter presets (Midnight, Sunrise, Paper), and a full backup: download / copy every `home:*` key as JSON and import it from a file or pasted text.
- **Sync** *(extension only, off by default)* — **More → Sync** carries your settings, notes, links and widget data to your other computers through your Chrome profile. Wallpapers, search history and the calendar link stay local. Chrome allows about 100 KB in total. If notes changed on two computers at once, both versions are kept. An unpacked extension needs the same ID on every computer to share data (see [Syncing an unpacked copy](#syncing-an-unpacked-copy)).
- **Help overlay** — <kbd>?</kbd> lists every shortcut.

</details>

<details>
<summary><b>Settings & layout</b></summary>

<br>

The gear in the bottom-right opens a panel with six tabs. Everyday choices are on top; the rest sits in groups that show their current value and open one at a time.

- **Look** — UI style, theme (and your own themes), background with only the knobs that matter for it. *Fine-tune*: time of day, borders, how the background is drawn. *Font*. *Motion*: animation, pointer glow, weather and light on the panels.
- **Layout** — *Clock* (size, face, format, scale, time zone), *Greeting*, *Quick bar* (extension only), *Show on the page*.
- **Links** — your own quick links, with folders and drag-reorder.
- **Search** — default engine, where results open, suggestions, recent searches. *Your own engine*, *Bangs*.
- **Widgets** — switch each widget on or off, pin it to the page, its settings. *Placement and alerts*, *Weather*.
- **More** — *Presets*, *Backup*, *Sync* (extension only), *Browser tab*, *Keyboard*, *Custom CSS*, and reset.

**Show on the page** toggles the clock, greeting, search box, info bar, widgets, planet, stars, hints and the pulsing search border — for a completely minimal (or maximal) layout. **Reset all settings…** (under **More**) wipes everything.

</details>

## Keyboard shortcuts

| Keys | Action |
|---|---|
| <kbd>/</kbd> or <kbd>Ctrl</kbd>+<kbd>K</kbd> | Focus the search box |
| <kbd>Enter</kbd> | Search / open link / copy calculator result |
| <kbd>Ctrl</kbd>+<kbd>Enter</kbd> or <kbd>Alt</kbd>+<kbd>Enter</kbd> | Open in a new tab |
| <kbd>Shift</kbd>+<kbd>Enter</kbd> | Open in a background tab |
| <kbd>Alt</kbd>+<kbd>↑</kbd> / <kbd>↓</kbd> | Switch search engine |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Move through suggestions |
| <kbd>Tab</kbd> | Search the suggested site (`youtube` <kbd>Tab</kbd>) |
| <kbd>Backspace</kbd> at the start | Leave site search |
| <kbd>></kbd> | Command palette |
| <kbd>Shift</kbd>+<kbd>Delete</kbd> | Remove a recent search |
| <kbd>Esc</kbd> | Dismiss suggestions / close panels |
| <kbd>W</kbd> | Toggle the widget layer |
| <kbd>Alt</kbd>+<kbd>1</kbd>–<kbd>9</kbd> | Open one of the first quick-bar links |
| <kbd>?</kbd> or <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>?</kbd> | Help overlay with every shortcut |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>1</kbd>–<kbd>5</kbd> (in Notes) | Heading / bullet / to-do prefix |

The shortcuts that are a single key (<kbd>/</kbd>, <kbd>></kbd>, <kbd>W</kbd>, <kbd>?</kbd>) can be switched off under **More → Keyboard**, for example if voice typing sets them off.

**Small or zoomed windows:** where the widget panel would lie over the search box it starts closed; <kbd>W</kbd> or the corner button still opens it.

**Without dragging:** a pinned widget has a move button: pick a place from its menu, or press the arrow keys to nudge it by the snap grid (<kbd>Shift</kbd>: 1 px). In **Settings → Links** the handle of each row does the same: click it for *Move up / down* and folder options, or press <kbd>↑</kbd>/<kbd>↓</kbd>. **Settings → Widgets → Placement and alerts → Place alerts…** positions the alerts.

## Privacy & permissions

No accounts and no telemetry. All settings, history and wallpapers stay on your machine, unless you switch on **Sync**, which stores a copy of your settings and notes in your Chrome profile.

| Permission | Why |
|---|---|
| `tabs` | Quick bar *Recent* mode and "switch to tab" (Chrome labels this *Read your browsing activity*) |
| `bookmarks` | Quick bar *Bookmarks* mode and bookmark matches in the search box |
| `favicon` | Reads Chrome's local favicon cache |
| `storage` | Keeps the local tab/site counts behind *Most used* |
| `alarms`, `notifications` | Tell you when a pomodoro session ends |
| Access to one site *(asked when needed)* | Only when you connect a calendar: the site its ICS link is on |
| `geolocation` | Only when weather location is set to *Auto* — decline and it falls back to an IP city lookup |

The only network calls are Google Fonts, search suggestions, Open-Meteo (forecast and city search), [ipwho.is](https://ipwho.is) (IP fallback), Frankfurter (exchange rates, once you type a currency conversion) and your own calendar link if you connect one.

<details>
<summary>Autocomplete outside the extension</summary>

<br>

As an installed extension, suggestions load via `fetch` using the manifest's `host_permissions`. Opened as a plain `file://` or served page those fetches are CORS-blocked, so the page falls back to Google's JSONP suggest endpoint — same suggestions, no install needed.

</details>

### Syncing an unpacked copy

Chrome ties synced data to the extension's ID, and an unpacked extension gets its ID from its folder path. To share data, load it from the same path on each computer, or give every copy the same [`key` in `manifest.json`](https://developer.chrome.com/docs/extensions/reference/manifest/key).

## Customizing

| What | Where |
|---|---|
| Search providers | `PROVIDERS` array in `app.js` (name, letter chip, URL template) |
| Bangs | **Settings → Search**, or the built-in `BANGS` array in `app.js` |
| Placeholder hints | `PLACEHOLDERS` array in `app.js` |
| Widgets | `WIDGETS` registry in `app.js` — `name`, `blurb`, `mount(body)` returning an optional cleanup |
| Grid look | `PITCH` / `SIZE` (spacing), `DIM` / `BRIGHT` (colours) in `app.js` |
| Theme palettes | `THEMES` in `app.js` (design notes in [THEME.md](THEME.md)) |
| UI styles | `STYLES` in `app.js` and `body[data-style="…"]` blocks in `style.css` |
| How each style draws the canvas | `BG_STYLES` in `app.js` (mark shape, pitch, size, scanlines / grain) |

### Personal mods (local only)

Want a private widget that never lands in the repo? Create `mods.js` next to `index.html` — it's gitignored and loaded automatically if present:

```js
HOME_MODS.register('my-widget', {
  name: 'My widget',
  blurb: 'shows up in the layer’s + menu',
  mount(body) {
    // draw into body; return a cleanup function (optional)
  },
});
```

Need a pop-up? Create an element with the `mod-alert` class (toggle `show` to display it) and append it to `HOME_MODS.alertHost`. All widget alerts share that dock: the visible ones stack without gaps, and you can drag the stack anywhere (double-click an alert to put it back).

<details>
<summary>Example: a live De Lijn bus tracker</summary>

<br>

The default example tracks a specific stop with **real-time arrivals** from the official [De Lijn Open Data API](https://data.delijn.be) (free key from [developer.delijn.be](https://developer.delijn.be), kept in the gitignored `mods.js` / `.env`). It shows a green LIVE tag on real-time passages, pops a small alert when the next bus is within 30 minutes, and falls back to an editable timetable if the API is unreachable.

</details>

## Project structure

```
.
├── index.html       # page markup
├── style.css        # layout, search box, dropdown, pill, settings
├── lib.js           # conversions, time zones and the ICS reader (no DOM)
├── bay.js           # the lighthouse bay background
├── blood.js         # the liquid background
├── underpass.js     # the dithered road bridge background
├── prints.js        # Courbes, Gravure and Aquarelle: the shaders, and the heights on the map
├── terrain.js       # the mountains behind the first two, made by tools/make-terrain.js
├── hell.js          # the shader behind Overload Hell
├── music.js         # listens to the computer's sound; music.html holds it in the extension
├── app.js           # backgrounds, day cycle, search, settings, widgets
├── background.js    # service worker — "Most used" counts, pomodoro notifications
├── icons/           # extension icons
├── tests/           # tests for lib.js, bay.js, blood.js, underpass.js, prints.js, hell.js and music.js — run with: node --test
├── manifest.json    # Manifest V3 — makes the folder a load-unpacked extension
├── serve.py         # optional dev server with no-cache headers
├── THEME.md         # design notes for themes, styles and backgrounds
└── docs/screenshots # images used in this README
```

## Contributing

Issues and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for local setup and guidelines.

## License

Released under the [MIT License](LICENSE).

<div align="center">
<br>
<sub>Built with plain HTML, CSS & JavaScript · inspired by the opencode launcher, Velora UI and amochi.dev</sub>
</div>
