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

### AI 生成音源を使うときの注意

たとえば、AI が学習した曲をもとにサビの特徴的なメロディーを再現した場合、**元の曲の著作権**が関係します。

AI が市販の音源からギターソロの録音そのものを複製した場合は、**演奏者やレコード製作者の著作隣接権**も関係します。

こうした部分を動画の BGM に使ったり、サンプルとして再配布したりするには、別途許諾が必要な場合があります。必要な許諾を得ていないと、権利者から公開や配布の停止を求められることがあります。

### Rights in AI-generated audio

[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) applies only to copyright and related rights held by Ryusei Yamaguchi, if any, in the project and these five recordings. Third-party rights are unaffected.

If AI reproduces a distinctive chorus melody from a song in its training data, the copyright in that song may apply. If AI copies the actual recording of a guitar solo from a commercial release, the performers and the producer of the recording may also have rights in that recording. Using those parts in a video or redistributing them as samples may require separate permission. Without it, rights holders may ask you to take down the video or stop distributing the samples.
