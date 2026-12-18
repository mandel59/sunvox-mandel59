# SunVox files

## Player links

The library lives at `/play/`. Songs use paths such as `/play/tidewire/`,
with optional cue times in seconds, for example `/play/tidewire/?t=104`.
Instrument URLs use `/play/instruments/mandel59-supersaw/`. The player
replaces old `#file=` links in browser history and preserves preview queries.
The build writes a static entry for every catalog item and rejects conflicting
paths. Downloadable files retain their original paths.

## Video player

[Ryusei Video](video/README.md) runs on `/video/` with a shared player and a stable URL per video. [MV recipes](generated/recipes/video/) and [per-video manifests](generated/manifests/video/) are tracked separately from the player. `npm run video:prepare` rebuilds the media in `var/video-preview/`. The site build selects only the files listed for [TIDEWIRE](https://sunvox-projects.ryusei.dev/video/tidewire/) and [DOUBLE TAKE](https://sunvox-projects.ryusei.dev/video/double-take/) and verifies their hashes.

## Link previews

Each song, instrument and video has a static HTML entry with Open Graph and X
metadata. The build renders 1200 × 630 JPEGs under `/cards/` from the player's
covers and video stills. The SPA updates the same metadata during navigation.
Cue times and note fragments share the work's canonical URL.

Both player headers and share images use the [same waveform](src/brand.js) and
[Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans).
The headers serve the 500 and 700 Latin WOFF2 files from the pinned Fontsource
package. The [card renderer](tools/card-type.mjs) shapes text from the same files
and draws glyph outlines. The build cache tracks the renderer and font bytes.
The OFL notice is available in both players. Use the Latin title first in
bilingual card labels, as in `TIDEWIRE / 潮待ち線`.

Use `npm run build` for the publication catalog and `npm run video:build`
for local review. Only the latter includes review-only video pages and images.
For example, inspect `/cards/play/tidewire.jpg` or `/cards/video/tidewire.jpg`
on the local video preview server. The metadata always uses the public origin.

## Music production notes

Read [二度見 / DOUBLE TAKE](music-notes/double-take.md) or use the
[writing guide and template](music-notes/README.md) to add a Markdown note
about a track. A single note can cover multiple versions of the same song.
The player shows notes alongside the track. A listening link identifies both
the project and the start time, so readers can compare versions without
losing their place. See the [player guide](research/web-player.md).

## SunVox text codec

The repository includes a reversible JSON codec for `.sunvox` and `.sunsynth`
files. It writes structured documents for `SVOX` and `SSYN` containers:
projects are grouped into `project`, `patterns`, and `modules`; synth files are
grouped into a single `module`. The normal representation uses semantic fields
such as `controllers`, `midiBindings`, `events`, `dataChunks`, and `extraChunks`
instead of retaining a full low-level chunk list in every section. Auxiliary
fields such as `_sourceName`, `_label`, `_comments`, and `_comment` are ignored
when decoding, so notes can be kept in the text file without changing the
generated binary.

The codec uses the machine-readable database under
[tools/sunvox-db](tools/sunvox-db/) to translate module controllers, enums, and
packed bitfields into editable names and to emit chunks in canonical order.
It covers all controller layouts currently detected from the bundled SunVox
source. Embedded MetaModule projects are decoded recursively; user controller
links, options, custom controller names, and user controller values become
named fields. Repeated layouts can become nested structures, such as FMX
`operators` instead of a flat controller list. Known module data chunks are
decoded into typed arrays or named option fields, including MultiCtl curves,
MultiSynth/WaveShaper/SpectraVoice/Generator/Analog generator data, Sampler
instrument/sample/option/envelope records, and Sound2Ctl options. Pattern data
is emitted as sparse `line` / `track` events, and module graph links become
editable `inputs` / `outputs` objects with `slot`, target `module`, and
optional `peerSlot`. `inputSlotCount` / `outputSlotCount` are kept only when
needed to preserve empty or trailing link slots exactly.

```sh
npm run sunvox:encode -- music/2022-04-17.sunvox var/2022-04-17.sunvox.json
npm run sunvox:decode -- var/2022-04-17.sunvox.json var/2022-04-17.sunvox
npm run sunvox:verify -- music/2022-04-17.sunvox
npm run sunvox:outline -- music/2022-04-17.sunvox
npm run sunvox:diff -- before.sunvox after.sunvox
npm run sunsynth:characterize -- instruments/mandel59\ SuperSaw.sunsynth
npm run sunvox:render-debug -- --mode both generated/instruments/Scratch\ FMX\ Tines.sunsynth
npm run sunvox:edit-recipe -- --out var/synth-lab generated/recipes/sunvox-edit/scratch-analog.mjs
npm run sunvox:music-recipe -- --help
npm run sunvox:analyze-balance -- --parts --perceptual --duration 60 --format text generated/music/aurora-pulse.sunvox
npm run sunvox:render-audio -- --bit-depth 24 --out var/render/midnight-loop-line.wav generated/music/midnight-loop-line.sunvox
npm run audio:review -- --bpm 116 --bars-per-row 4 var/render/midnight-loop-line.wav
npm run sunvox:render-audio -- --loop --duration 125 --out var/render/voltage-garden.loop.wav generated/music/voltage-garden.sunvox
npm run sunvox:api-audit
npm run sunvox:fixtures:generate
npm run sunvox:metrics
npm run sunvox:enums
npm run site:data:generate
npm run code:metrics
```

`sunvox:outline` prints a human-readable outline of a SunVox/SunSynth file:
project settings, module slots, graph links, patterns, and embedded MetaModule
containers. Link slot metadata is shown as `fromSlot` / `toSlot` so SunVox's
peer slot chunks are not mistaken for extra edges. Use `--json` for
machine-readable output, `--events <count>` to control pattern event previews,
or `--no-embedded` to keep the report shallow.

Example outline excerpt:

```text
SunVox Outline: music\2022-04-17.sunvox

Project
  Name: 2022-04-17 03-24
  BPM/Speed: 125 / 6
  Patterns: 1
  Modules: 9
  Graph: active=9 edges=10 dangling=0

Modules
  #1 SuperSaw [MetaModule] ... dataChunks=15 embedded=1 userControllers=7
  #8 MultiCtl [MultiCtl] ... dataChunks=4

Patterns
  #0 lines=32 tracks=3 events=28 pos=(0,0)
    L000 T0 note=C4 module=#2 DrumSynth
```

`sunvox:diff` compares two SunVox binaries or decoded JSON documents at the
structured text level. By default it ignores `_...` auxiliary helper fields so
the output focuses on round-trip-relevant edits. Text output groups changes by
project, named module/controller/link sections, and named pattern events; use
`--json` for machine-readable change records or `--include-aux` when helper
text should be included.

`sunvox:analyze-balance` keeps whole-project LUFS, peak, RMS, and clipping
metrics for headroom checks. Add `--parts` for musical balance evaluation: the
analyzer finds source modules, renders each one through the project's existing
effect and master routing, divides the result into four-bar windows, excludes
reverb-only windows more than 18 dB below that part's active level, and compares
each active window with the median of the other audible parts. Role-aware target
ranges keep foreground parts such as kick, bass, chords, and lead separate from
background parts such as arpeggios, pads, and transitions. Use `--window-bars`
to change the musical window length and `--format json` for per-window details.

Add `--perceptual` for the masking-aware research metric tracked by issue #64.
For every source part, the analyzer renders the full project, a leave-one-out
mix with that source muted, and a solo reference through the existing SunVox
routing. A 32-band ERB-rate frontend produces a relative
`partial-loudness-proxy`, `maskingLossDb`, `audibilityFraction`, centered
`balanceBetaDb`, and pairwise relations for each musical window. The raw
partial level and beta are diagnostic coordinates, not a verdict that a part
is loud enough: broad-band sources accumulate energy across more auditory
bands. The role-balance verdict instead uses `perceivedRelativeToMixDb`, the
solo LUFS relative to the full mix minus the masking loss, and compares that
value with an explicit role-specific EDM target. The JSON
output records `erb-partial-loudness-proxy-v1` and an explicit uncalibrated
`relative-digital` status. These values are useful for comparisons within the
same project, but they are not ISO 532 loudness, standardized sones, or a claim
of Moore-Glasberg model conformance. Whole-project LUFS and clipping remain the
separate headroom metrics.

Example diff excerpt:

```text
SunVox semantic diff
Changes: 3

Module #0 Amp [Amplifier] controllers
  ~ modules[0].controllers.volume: 256 -> 300

Module #0 Amp [Amplifier] input links
  ~ modules[0].inputs[0].module: 1 -> 2

Pattern #1 Lead events
  ~ patterns[1].events[3].note: "C4" -> "D4"
```

`sunvox:render-audio` renders a project offline through SunVox Lib to a 16-bit,
24-bit, or float WAV. It stops at the song end so the tail is effect release;
`--loop` keeps playing past the end to check loop behavior such as tempo
resets. `--mute` and `--solo` disconnect source modules by name or `#index`
for stem checks, and `--set "Module.controller=value"` overrides a controller
before rendering (for example `--set "Last Train Limiter.slope=0"` to inspect
pre-limiter peaks). `audio:review` turns a WAV into a log-frequency spectrogram
PNG with waveform and short-term loudness lanes, bar lines, and section labels,
and prints BS.1770 integrated loudness plus a per-bar table of K-weighted
loudness, peak, side/mid ratio, spectral centroid, band balance, and chroma.
Treat these as review aids alongside listening, not quality scores.

Music recipes that need more than native synths can use
[tools/sample-synth.mjs](tools/sample-synth.mjs) for seeded offline DSP
(oscillators, filters, envelopes, a small FDN room) and
[tools/sunvox-sampler-embed.mjs](tools/sunvox-sampler-embed.mjs) to load the
resulting WAV data into Sampler modules through `sv_sampler_load_from_memory`,
with note maps and base-note compensation.
[tools/sunvox-song-builder.mjs](tools/sunvox-song-builder.mjs) builds
multi-pattern projects from named modules and routes; its `Timeline` writes one
pattern per section and lane for supertracks projects, where `noNotesOff`
patterns let notes sustain across section boundaries.

For direct `buildContainer()` recipes, object-form `module.controllers` is a
semantic patch: omitted paths keep the module defaults. When a high controller
index requires preceding `CVAL` chunks, the codec fills only those preceding
indexes from the DB defaults. For example, `{ fineVolume: 32768 }` on an
Amplifier preserves `volume: 256` and `dcOffset: 128`. Explicit `0` stays `0`.
This also applies to nested FMX operator paths and MetaModule built-in
controllers. `defaultControllerValues(type)` exposes encoded defaults by index.

Positional controller arrays contain raw int32 values and must be dense;
holes, `undefined` and `null` are errors. `controllers.extra` and MetaModule
`controllers.user` supply explicit raw values. Gaps before those indexes use
known DB defaults; unknown indexes (including preceding user controllers) need
explicit values. `validateContainer()` reports unsafe gaps with the module
name/type, controller path/index and highest emitted index, and encoding rejects
them. Unknown module types can use dense raw arrays or dense `extra` indexes.
Parsed files retain their existing controller values when rebuilt; the codec
does not replace explicit zeros in existing files with defaults. See issue #37.

`sunsynth:characterize` renders `.sunsynth` files through SunVox Lib with a
fixed probe note and prints the probe parameters together with objective timbre
features grouped as `level`, `envelope`, `spectrum`, and `stereo`. The level
group includes peak/RMS loudness and crest factor. The envelope group reports
attack, decay, tail duration, note-off sensitivity, and a status-bearing
`release` object so sustain-less instruments are not forced into misleading
release timings. The spectrum group keeps transient, body, and tail snapshots
with centroid, bandwidth, rolloff, flatness, high-band energy, inharmonicity,
and dominant peaks. Coarse tags such as `dark`, `wide`, or `slow-attack` are
derived from those observations. Treat tags and diagnosis as observations, not
quality scores, and compare sounds only under matching measurement conditions.

Use `--json` for machine-readable output, `--note <note|midi>` and
`--velocity <1..129>` to change the probe, and
`--probe <note>:<velocity>:<gateSeconds>` multiple times for explicit
comparisons. By default the tool measures a generated probe pattern through the
sequencer. `--render-method event` instead uses explicit `sv_send_event()`
note-on/note-off calls, and `--render-method both` emits both paths plus a
comparison summary.

JSON output is shaped as `{ sweep, results, comparisons? }`. `sweep` records
the requested conditions. Each result includes `measurement` as the source of
truth for actual playback conditions. Pattern results include `probePattern`
metadata and events; direct-event results include `eventTimeline` with the
actual `sv_send_event()` arguments, ticks, and frame positions. `comparisons`,
when present, summarizes deltas for gate timing, level, envelope, spectrum,
stereo width, and tags. Use `--note-sweep C2,C3,C4`, `--velocity-sweep
64,96,129`, and `--gate-sweep 0.25,2` to generate a cross-product without
writing each `--probe` manually.

`sunvox:render-debug` is a lower-level SunVox Lib probe for checking whether a
`.sunsynth` renders consistently through direct events and through sequencer
patterns. In `--mode event`, it loads the synth with
`sv_load_module_from_memory`, connects it to module `0` Output, sends
`sv_send_event()` with SunVox public velocity `1..129`, and schedules
note-on/note-off timestamps explicitly with `_sv_set_event_t()` in SunVox
system ticks before offline `sv_audio_callback()` rendering. Event probes use
track `0` by default; pass `--event-track <0..31>` to reproduce browser
keyboard playback conditions such as C4 on track `28`. In `--mode pattern`, it
creates a one-track probe pattern with the same note/module/velocity values and
places note-off on the nearest line from the slot time map. `--json` includes
`eventTimeline` for direct-event passes and `probePattern.events` for pattern
passes. When both paths are rendered, `comparisons` reports deltas, ratios, and
relative differences for peak, RMS, activity counts, and leading silence.

SunVox Lib integration code shared by Node tools lives in
[tools/sunvox-node.mjs](tools/sunvox-node.mjs). It wraps the JS/WASM runtime
load, `sv_init` / slot open / cleanup lifecycle, malloc/free buffer transfer,
project and synth loading, pattern event creation, time-map lookup, and offline
Float32 rendering. Tools that need to ask SunVox Lib about runtime behavior
should use this helper rather than reimplementing slot setup, memory handling,
or probe playback. Probe rendering is pattern-based, so offline analysis
follows the sequencer path instead of relying on realtime `sv_send_event`
timestamps.

SunVox Lib API arguments must be checked against the pinned source fixture
rather than inferred from observed audio. Use `npm run sunvox:api-audit` to list
current `_sv_*` / `sv_*` calls and compare them with
`var/sunvox_lib/sunvox_lib/headers/sunvox.h` and
`var/sunvox_lib/sunvox_lib/main/sunvox_lib.cpp`. Run
`npm run sunvox:api-audit -- --check` to fail when a referenced API is missing
from either source file or when a source-backed call uses the wrong argument
count. The audit checks `module._sv_*` WASM exports against `sunvox.h`, and
browser-side `sv_*` calls against `sunvox_lib_loader.js`, so wrapper helpers
such as `sv_load_from_memory(slot, byteArray)` stay distinct from the C
signature that also takes `data_size`. The report prints each call's binding
style and `args=actual/expected`, plus reviewed argument semantics such as
units, value ranges, packed formats, and special values. High-priority APIs
also print the matching header, JS wrapper, and implementation lines. Key
boundary rules: `sv_new_pattern()` uses `clone < 0` for a fresh pattern,
`sv_audio_callback()` expects `out_time` in SunVox system ticks, and
`sv_send_event()` uses public velocity values `1..129` with `0` meaning
default.

`sunvox:edit-recipe` applies SunVox Edit Recipe files to create or edit
`.sunsynth` outputs. Recipe files describe synth creation and editing with
plain JavaScript recipe files that need no runtime imports. Recipes can still
use `apply(editor)` for procedural edits; the MVP exposes `SunSynthEditor` and
`SunVoxProjectEditor` facades backed by the existing SunSynth lab
implementation. Type inference comes from `tools/sunvox-edit-recipe.d.ts`. The
[scratch-analog Edit Recipe example](generated/recipes/sunvox-edit/scratch-analog.mjs)
shows the migrated style: `create.module` selects the SunSynth root module
type, so `module: "MetaModule"` initializes an embedded project while
`module: "FMX"` creates a direct FMX root module.
[scratch-layered-pad](generated/recipes/sunvox-edit/scratch-layered-pad.mjs),
[scratch-assorted-instruments](generated/recipes/sunvox-edit/scratch-assorted-instruments.mjs),
and [scratch-fmx](generated/recipes/sunvox-edit/scratch-fmx.mjs) cover larger
MetaModule patches and root-module FMX `.sunsynth` files.

`sunvox:music-recipe` applies SunVox Music Recipe files to create `.sunvox`
project outputs from structured documents built with the codec. Use it for
generated music and BGM workflows that should be reproducible without ad hoc
branch-local scripts. Type inference comes from
`tools/sunvox-music-recipe.d.ts`; outputs can also request a JSON summary with
the source recipe, issue/tags, generated byte size, project counts, and
validation result. Keep research outputs and summaries under `var/`; keep
human-authored research recipes under `recipes/research/`; put promoted music
recipes under `generated/recipes/music/` with reviewed outputs under
`generated/music/`. Generated site data records source recipes for generated
music projects from `generated/recipes/music/`, while generated instruments
continue to use `generated/recipes/sunvox-edit/`.

The repository uses these data locations:

- `music/`: human-authored `.sunvox` music distributed from the site.
- `instruments/`: human-authored `.sunsynth` instruments distributed from the site.
- `recipes/`: human-authored generation recipes and experiments.
- `generated/recipes/sunvox-edit/`: committed `.sunsynth` recipes.
- `generated/recipes/music/`: committed `.sunvox` music recipes.
- `generated/recipes/music-lib/`: modules imported by music recipes; not scanned
  as recipes.
- `generated/music/`: untracked `.sunvox` outputs rebuilt from the manifest.
- `generated/instruments/`: untracked `.sunsynth` outputs rebuilt from the manifest.
- `var/`: untracked temporary input/output, downloaded archives, and scratch data.

`sunvox:validate` checks DB-backed editability and runtime compatibility rules
without rebuilding the file. It reports paths into the structured document plus
the DB rule ID, source hint, and tracking issue when available. Clean samples
print `no validation issues`; warnings are used for values that can still
round-trip but may be clamped or ignored by SunVox at runtime.

`site:data:generate` builds `site-data/sunvox-projects.json` from distributed
`.sunvox` and `.sunsynth` files, including regenerated outputs. The frontend build splits this index into a small
`site-data/library.json` and on-demand per-project JSON files to show project modules, graph links, patterns, event previews, and
embedded MetaModule containers without decoding binary files in the browser.
The inspector UI is a Vite/React app under [src/](src/) while the SunVox
JS/WASM player bridge remains a small classic script under [js/](js/). Project
files with module positions also render a compact SVG module graph from the
same generated index.

For generated music, set `createdOn` to a calendar date in `YYYY-MM-DD` format
in the output's JSON file under `generated/manifests/music/`. Music under
`music/` uses the date in the original project name or filename.
The library offers both creation date orders and grouping by file path. Music
without a date appears after dated music.

Run the local quality gate before committing codec, DB, or frontend changes:

```sh
npm run quality
```

The quality gate includes SunVox Lib compatibility checks for both checked-in
sample files and small codec-edited variants, so representative text edits are
verified against the runtime API as well as byte-level round-trips. These checks
cover project, module, pattern, controller, module link, pattern note,
pattern controller, pattern effect edits, SunVox Lib save/reload compatibility,
DB-driven validation warnings, regenerated site project index data, and
code-size metrics across checked-in samples and local tooling.

### SunVox Lib Fixtures

Source-aware codec checks use files extracted from the pinned SunVox Lib
archive. For local development, run:

```sh
sh scripts/install_sunvox_lib.sh
```

The script downloads `sunvox_lib-2.1.4d.zip` into `var/`, verifies its SHA-256,
extracts runtime JS and license files under `sunvox_lib/`, and extracts the
source files used by DB inspection under `var/sunvox_lib/`.
It also extracts the public API header and implementation used by
`sunvox:api-audit` under `var/sunvox_lib/sunvox_lib/`.

CI follows the same path. GitHub Actions caches only the pinned zip archive by
version and SHA-256, then reruns the install script so extracted source files are
always regenerated from the verified archive.

## Licenses

### Web packages

The code in [sunvox-web](packages/sunvox-web/LICENSE) and
[sunvox-synth](packages/sunvox-synth/LICENSE) is distributed under the MIT License.
Copyright (c) 2026 Ryusei Yamaguchi (@mandel59).
SunVox runtime and instrument data retain the separate licenses described below.

For all CC0 notices below, the dedication covers only copyright and related
rights held by Ryusei Yamaguchi, if any. Third-party rights are unaffected.
Please review the [tools listed for each track](music-notes/tools.json)
and their terms of use, then decide for yourself whether to use the track.
See the [TIDEWIRE sample banks](recipes/samples/tidewire/) for their source.

### Human-authored instruments under [instruments/](instruments/)

Created by Ryusei Yamaguchi (@mandel59). Distributed under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

### Generated instruments under [generated/instruments/](generated/instruments/)

Built by project tooling from recipes that Codex and/or Claude Code produced under
[generated/recipes/](generated/recipes/). Distributed under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

The generated site index automatically records each generated `.sunsynth`
file's source recipe by reading checked-in recipe `variants[].fileName` values.
The site app shows that source recipe in each generated synth's detail
view instead of maintaining a hand-written list in the license notice.

### Human-authored music under [music/](music/)

Music by Ryusei Yamaguchi (@mandel59). Distributed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Some music project files use modules by Aden Cheney (ACheney). Those modules
are distributed under the
[ACheney modules MIT License](sunvox/docs/license/ACheney%20modules.txt).

### Generated music under [generated/music/](generated/music/)

The generated music files are distributed under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

### The SunVox Library

This repository contains the SunVox library.

[sunvox_lib/sunvox_lib/docs/license/LICENSE.txt](sunvox_lib/sunvox_lib/docs/license/LICENSE.txt)
This license applies to the library files under
[sunvox_lib](sunvox_lib/).

> Powered by SunVox (modular synth & tracker)  
> Copyright (c) 2008 - 2026, Alexander Zolotov \<nightradio@gmail.com>, WarmPlace.ru

The Cloudflare frontend links to the SunVox library license and the required
third-party license text files from the deployed page.

Run `npm run licenses:check` to verify that the source frontend includes the
required SunVox notice and links every TXT file under
`sunvox_lib/sunvox_lib/docs/license/`, plus the project data module license
under `sunvox/docs/license/`. After `npm run build`, run
`npm run licenses:check:dist` to verify that the Cloudflare build output keeps the
same notice and copied license files.

## Reusable web package

Browser Worker/AudioWorklet glue is available in
[packages/sunvox-web](packages/sunvox-web/) as `@mandel59/sunvox-web`.
Run `npm install` to link the workspace. The site uses the package through
[js/sunvox-player.js](js/sunvox-player.js), which privately owns an Engine and
implements the site-specific Player. `js/player.js` connects it to the page.
The package contains low-level API and audio transport only; see its README for
installation, runtime URLs and API.

## Generated assets and deployment

The site is deployed locally from reviewed `main` commits to
https://sunvox-projects.ryusei.dev/ using Cloudflare Workers static assets.
Vite uses `/` as its base path. `.github/workflows/ci.yml` runs quality checks
for pushes (including `main`), pull requests and manual dispatches.
Publication is an explicit local action: merging or pushing a commit does not
publish the site, and GitHub does not hold Cloudflare deployment credentials.

Generated binaries are not committed. Each file under `generated/manifests/`
records one selected recipe output ID, public path, SHA-256 hash and byte size.
The site build combines these records into the public `generated/manifest.json`.
`npm run generated:build` builds instruments first, then music, in a temporary
staging directory and verifies every hash before copying distributed files.
`npm test`, `npm run dev` and `npm run build` automatically restore missing
music and instrument assets and verify existing ones. A hash mismatch fails instead of silently
accepting changed music. After reviewing an intentional recipe change, run
`npm run generated:build -- --update-manifest` and review the changed records.
See [generated/README.md](generated/README.md) for the promotion process.

```sh
npm ci
sh scripts/install_sunvox_lib.sh
npm ci --prefix tools/browser-debug
npm run video:prepare # see video/README.md for browser, FFmpeg and Clang requirements
npm run cloudflare:dev # rebuild dist/ and preview it through Wrangler
```

[CI](.github/workflows/ci.yml) builds the videos from the checkout on Ubuntu
24.04, including changes that have never been deployed. The [Ubuntu checks](video/README.md#ubuntu-2404-での-ci-検証)
use separate working files and exact hashes for platform-specific outputs.
Deployment always uses local files checked against the release manifests.
To reproduce an already published version manually, `npm run build -- --published-media-from-site`
downloads the selected MV files and checks them against those release manifests.

### Local build cache

Both builds report stage timings and reuse counts. They verify generated
music, instruments and the selected video packages on every run.
Vite cleans each output directory and runs alongside library analysis.
HTML, notes, credits and the library index are refreshed every time.

Analysis results, social images and gzip output are cached per item under
`var/build-cache/`. Input bytes, relevant code and settings determine reuse.
A missing or corrupt entry is rebuilt. The default dev library and
`npm run site:data:generate` can also reuse the analysis results.
The cache stays outside the deployed site and can be discarded.

Use `npm run build -- --no-cache`, `npm run video:build -- --no-cache`
or `npm run site:data:generate -- --no-cache` to bypass this cache.
This option leaves verified music and prepared video assets in place.
Use `npm run generated:build` or `npm run video:prepare` to regenerate those.

### Compressed assets

The build writes `.sunvox.gz` and `.sunsynth.gz` siblings throughout `dist/`
when gzip is smaller. The Worker negotiates gzip at the original URLs,
sets `Content-Encoding: gzip` and `Vary: Accept-Encoding`, and returns the
original file for clients without gzip support, absent compressed siblings,
and byte-range requests (which receive the full original with status 200).
Both static and Worker responses preserve the
cross-origin isolation headers used by the audio runtime.
[Cloudflare's response API](https://developers.cloudflare.com/workers/runtime-apis/response/#the-encodebody-option)
requires `encodeBody: "manual"` for these precompressed response bodies.

Authenticate Wrangler on the machine used for deployment:

```sh
npx wrangler login
npx wrangler whoami
```

[`wrangler login`](https://developers.cloudflare.com/workers/wrangler/commands/general/#login)
uses browser-based OAuth and stores the login locally. The chosen account must
host the active `ryusei.dev` zone and allow Worker creation/deployment and
Custom Domain configuration. If the login covers multiple accounts, select
the intended account locally with `CLOUDFLARE_ACCOUNT_ID`; this value does not
need to be registered in GitHub. An API token is optional for local automation,
using `CLOUDFLARE_API_TOKEN` in the local environment.

### Review before deployment

Prepare the candidate locally and run the checks without publishing.

```sh
git rev-parse HEAD
npm run cloudflare:deploy -- --dry-run
```

Show the site URL, candidate commit, changes and test results to the owner.
Wait for explicit approval to deploy that revision to production. A decision
to release a song, a license choice, a content review or a merge does not
authorize deployment. If the candidate changes, present it for approval again.

### Deploy the approved revision

From a clean checkout of the approved `main` commit, replace the placeholder
below with the full Git SHA the owner approved.

```sh
npm run cloudflare:deploy -- --approved-commit=FULL_APPROVED_SHA
```

The command checks the SHA against both `HEAD` and local `main`, and checks
for uncommitted changes before and after the quality checks. The argument
guards against accidental releases. The person running the command is
responsible for obtaining approval.

Both modes run the local quality gate, including full generated
asset regeneration, manifest hash checks, tests, the frontend build and built
license notices. Wrangler runs only after these checks succeed, deploying the
fresh `dist/` and the Worker together. `--dry-run` checks the Worker bundle and
configuration without publishing. Remote CI status is supplementary to these
local checks; a disabled CI workflow does not block local deployment.

After deployment, confirm project playback, synth taps and downloads at
https://sunvox-projects.ryusei.dev/. Record the source commit, Wrangler Version
ID and the verification results in the deployment Issue.

The legacy URL `https://mandel59.github.io/sunvox-mandel59/` is retained as a
redirect to the Cloudflare site. GitHub Pages publishes only `main:/docs` using
its built-in branch publisher, with no custom domain configured. The HTML pages
redirect browsers directly to HTTPS. Keep the Cloudflare DNS pointing at the Worker. The Pages publisher does not build the
application or generated audio and has no Cloudflare credentials.

`docs/index.html` and `docs/404.html` provide a browser redirect
that removes the old repository prefix and keeps the query and `#file=...`.
If the destination changes, update both pages, then verify the old root, project
permalink and direct file navigation after publishing. The 404 redirect works
when a browser opens a file URL; HTTP clients such as `curl` and programmatic
`fetch` do not execute it and must use the new file URL directly. GitHub Pages
custom-domain redirects were checked but pointed to HTTP; HTTPS enforcement
requires a GitHub-issued certificate, which conflicts with keeping the destination
host served by Cloudflare.
Changes to `main:/docs` update this redirect only; Cloudflare publication still
requires the explicit local command above.
