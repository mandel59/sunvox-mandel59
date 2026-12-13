# 潮待ち線 / TIDEWIRE

[制作 #115](https://github.com/mandel59/sunvox-mandel59/issues/115) · [公開判断 #116](https://github.com/mandel59/sunvox-mandel59/issues/116) · [プレイヤー表示 #117](https://github.com/mandel59/sunvox-mandel59/issues/117)

2026年12月13日、公開者が [Vorbis Q7 版](../manifests/music/tidewire.json) と [再生成用の5音源](../../recipes/samples/tidewire/) の配布を承認した。
Ryusei Yamaguchi が保有する著作権・著作隣接権に限り [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/legalcode.ja) を適用する。第三者の権利は対象外。元の4曲、個別クリップ集、試聴用の書き出し、比較版は含まない。

- [レシピ](../recipes/music/tidewire.mjs) の出力 `full` は `generated/music/tidewire.sunvox`。5つの Ogg バンクと [編集データ](../recipes/music-lib/tidewire.mjs) を使い、`npm run generated:build` で再生成とハッシュ照合を行う。
- [制作ノート](../../music-notes/tidewire.md) に生成の経緯と再生位置の編集方法を記載。元の4曲は ACE Music V1 Flash でローカル生成した。音源とモデルは別の配布物であり、本配布物にモデルは含まない。
- 120 BPM、116秒、55区間、63パターン、122回の再生。44.1 kHz でピーク 0.839399、RMS 0.127572、非無音 5,115,555 フレーム、冒頭無音 45 フレーム、クリップ 0。必要条件は冒頭無音 20 ms 以内、無音不可、クリップ 0。
- 初版との比較試聴で、弦とベルの重なり、ドラムの連打、0:48 の切り替え、1:20 の低音の復帰と末尾の余韻を確認し、配布用に採用。曲末の2小節で残響が消える。
