---
projects:
  - generated/music/tidewire.sunvox
---
# 潮待ち線 / TIDEWIRE

夜のホームから鉄橋を渡り、朝の海へ向かう。窓に残った雨粒が、途中からベルの音に聞こえてくる。

## 行きと帰りで、同じ四秒

[曲頭 0:00](https://sunvox-projects.ryusei.dev/#file=generated/music/tidewire.sunvox&t=0) で弦が跳ね、その音の隙間にぼんやりとした響きが広がる。
[1:44](https://sunvox-projects.ryusei.dev/#file=generated/music/tidewire.sunvox&t=104) まで進めると、まったく同じ弦がもう一度聞こえる。
違うのはその後ろにある音。帰ってきたときは余韻を逆向きに流し、ベルが二秒遅れて入る。

## 鉄橋の下で

[0:16](https://sunvox-projects.ryusei.dev/#file=generated/music/tidewire.sunvox&t=16) で低音が前に出る。跳ねるビートと、乾いたドラムは別々の録音だ。
ドラムの一小節は約2.062秒。少しだけ回転を速めて二秒に合わせると、スネアの細かな連打を残しながら下のビートに重ねられる。

[0:48](https://sunvox-projects.ryusei.dev/#file=generated/music/tidewire.sunvox&t=48) で列車がトンネルに入る。タムが鳴り終わると、弦と薄い残響だけが残る。
[1:04](https://sunvox-projects.ryusei.dev/#file=generated/music/tidewire.sunvox&t=64) からはベルの録音に元から入っていた低音がそのまま走り出す。
[1:20](https://sunvox-projects.ryusei.dev/#file=generated/music/tidewire.sunvox&t=80) で鉄橋のビートが戻る。

## SunVox で切り替える

素材は [ACE Music](https://acemusic.ai/) V1 Flash をローカルで使って生成した「雨のホーム」「鉄橋」「夜明けの海」「車輪」の4曲。この4曲から55個の断片を切り出し、SunVox のタイムラインで組み合わせた。

- **Rain** は弦、**Sea** はベル、**Bridge** はビートと低音、**Wheels** はドラム、**Air** は「夜明けの海」から取り出した残響。
- 5台の Vorbis player に録音をまとめている。パターンのエフェクト `09` の値が再生開始位置を決める。先頭は `0000`、二つ目は `0300`、三つ目は `0600`。別の場所で同じ音を鳴らすときは、音符とエフェクトを一緒にコピーする。
- 低音の違いを聴くなら、まず **Bridge** をミュートしてみる。海に出た後も、別の録音の低音が残る。

[切り出しと配置](../generated/recipes/music-lib/tidewire.mjs) · [制作記録 #115](https://github.com/mandel59/sunvox-mandel59/issues/115)
