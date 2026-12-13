# 潮待ち線 / TIDEWIRE のサンプル音源

[公開プロジェクト](https://sunvox-projects.ryusei.dev/#file=generated/music/tidewire.sunvox) に埋め込んだ Ogg Vorbis ファイルです。
[ACE Music V1 Flash](https://huggingface.co/ACE-Music/ACE-Music-V1-Flash) でローカル生成した4曲から、FFmpeg で55区間を切り出しました。
[レシピ](../../../generated/recipes/music/tidewire.mjs) で同じプロジェクトを再生成できます。

| ファイル | 素材 | 区間数 |
| --- | --- | ---: |
| Rain.ogg | 雨のホームの弦 | 15 |
| Sea.ogg | 夜明けの海のベルと低音 | 13 |
| Bridge.ogg | 鉄橋のビートとベース | 14 |
| Wheels.ogg | 車輪のドラム | 9 |
| Air.ogg | 夜明けの海から切り出した余韻と逆再生音 | 4 |

各区間は44.1 kHzステレオで、196,608フレームごとに始まります。[対応表と再生位置](../../../generated/recipes/music-lib/tidewire.mjs) は各バンクの `cuts` 順です。

## 権利の範囲

この5音源とプロジェクトについて、Ryusei Yamaguchi が保有する著作権・著作隣接権に限り [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/legalcode.ja) を適用します。
第三者の権利はこの宣言の対象外です。

楽曲の「基本情報」に記載した[生成・制作ツール](../../../music-notes/tools.json)とその利用規約をご確認のうえ、ご自身の判断でご利用ください。

[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) applies only to copyright and related rights held by Ryusei Yamaguchi, if any, in the project and these five recordings. Third-party rights are unaffected.

Please review the [tools used for TIDEWIRE](../../../music-notes/tools.json) and their terms of use, then decide for yourself whether to use the samples.
