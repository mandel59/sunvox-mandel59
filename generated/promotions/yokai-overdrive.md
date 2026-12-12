# 百鬼爆走 / YOKAI OVERDRIVE

[Source and promotion issue #112](https://github.com/mandel59/sunvox-mandel59/issues/112) covers the full track and five standalone SunSynth instruments.
On 2026-12-13 JST the owner approved all six files for CC0 1.0 distribution. The listening review passed.
See the [production note](../../music-notes/yokai-overdrive.md) and [arrangement and performance guide](../recipes/music-lib/yokai-overdrive/README.md).

| Output | Recipe | ID |
| --- | --- | --- |
| [`generated/music/yokai-overdrive.sunvox`](../manifests/music/yokai-overdrive.json) | [music](../recipes/music/yokai-overdrive.mjs) | full |
| [`generated/instruments/Wire Koto.sunsynth`](../manifests/instruments/Wire%20Koto.json) | [sunvox-edit](../recipes/sunvox-edit/yokai-overdrive.mjs) | koto |
| [`generated/instruments/Paper Moon.sunsynth`](../manifests/instruments/Paper%20Moon.json) | [sunvox-edit](../recipes/sunvox-edit/yokai-overdrive.mjs) | pad |
| [`generated/instruments/Oni Throat.sunsynth`](../manifests/instruments/Oni%20Throat.json) | [sunvox-edit](../recipes/sunvox-edit/yokai-overdrive.mjs) | oni |
| [`generated/instruments/Glitch Cicada.sunsynth`](../manifests/instruments/Glitch%20Cicada.json) | [sunvox-edit](../recipes/sunvox-edit/yokai-overdrive.mjs) | chip |
| [`generated/instruments/Foxfire Reed.sunsynth`](../manifests/instruments/Foxfire%20Reed.json) | [sunvox-edit](../recipes/sunvox-edit/yokai-overdrive.mjs) | fox |

Run `npm run generated:build` to generate the instruments before the song and verify every size and SHA-256 against the manifest entries.
The full project lasts 110.667 seconds including the decay. Require non-silent audio, zero clipped samples and at most 0.02 seconds of leading silence.
