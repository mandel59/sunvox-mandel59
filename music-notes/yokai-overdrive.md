---
projects:
  - generated/music/yokai-overdrive.sunvox
---

# 百鬼爆走 / YOKAI OVERDRIVE

作曲を始めるときにCodexに渡した指示は、次のプロンプトだけだった。

> こんどはSunVoxの機能をゴリゴリ活用した楽曲を作ってみよう。SunSynthもいくつか作って、それを使う。ぶっ飛んだ曲がいいね

「ヨイ、ハイ」。太鼓が止まっても、掛け声だけが半歩先に出る。
そこへ笛が飛び込んでくると、さっきまでどこにあったかわからなかった一拍目が、急に全員そろう。

SunVoxで楽器から作るなら、音色同士が口喧嘩するような曲にしたかった。
舞台は夜祭り。笛の先導で進む行列に、やたら声の低い鬼が割り込んでくる。

## 笛のひと言を、琴が先にばらす

[本編 0:00](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=0) の笛は「レ、ミ♭、レ」と三音だけ。掛け声に続いて、琴がその先を弾く。
[本編 0:05](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=5.33) で笛がもう一度入ると、今度は「レ、レ、ミ♭、レ」。
二度目のレを短く切って、半音上のミ♭に引っかけた。どんなに拍子を崩しても、ここで行列に戻れる。

この笛は **Foxfire Reed**。矩形波に息のノイズを足し、吹き始めだけ高い倍音が鳴るようにFMを重ねた。
主旋律の合間で、急に電子音が鳴き出す。こちらは **Glitch Cicada**。細いパルス波とFMの音を一緒に6ビットまで粗くした。

[本編 0:16](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=16) では、その蝉が琴を追いかける。
琴と蝉の音をまとめて左右に振り、付点8分音符の長さでエコーを返した。16分音符を三つ数えると、さっき弾いた音が横から割り込んでくる。

## 鬼の指と口を別々に動かす

[本編 0:31](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=31.33) でスネアが2拍目と4拍目から、3拍目の一発に変わる。
180 BPMのまま、足取りだけが半分の速さになる。ここが **Oni Throat** の出番だ。

最初に弾いてみると、鬼の声が自分の低音に埋もれてしまった。
そこで正弦波はそのまま低音の土台に残し、鋸歯状波とFMを歪ませた音だけを `Vocal filter` に通した。
これで低いソを伸ばしたまま、上の響きだけで「あ、え、い、お、う」と口を動かせる。

タイムラインで `07 Oni / Oni` と `07 Oni / Mouth` を見比べると、指が同じ音を押さえている間にも、口のほうは32分音符ごとに動いている。
単体で弾くときは、G1を押さえたまま **Vowel** を端から端まで動かすとわかりやすい。

## 川向こうに祭りが遠ざかる

[本編 0:47](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=47.33) で、細かく走っていた太鼓を引っ込めた。
さっきまで笛の隙間を埋めていた **Wire Koto** が、ここでゆっくり歌う。

弦の響きはFMXで作った。弾いた瞬間の「チッ」という爪の音は、短く切ったノイズ。
その奥で **Paper Moon** の少しずつ音程がずれた鋸歯状波が、ゆっくり広がっていく。
琴の音が消えかけたところで、ちょうど和音が膨らんでくる。二つの音が入れ替わるところを聴いてほしい。

## 二度目は残響ごと落とす

通して聴くと、二度目の鬼の登場が一度目とよく似ていた。
そこで [本編 1:19](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=79.33) からは、笛と掛け声が一音ずつ交代しながら階段を駆け下り、途中で足場が抜けるようにした。

63小節目を7/8拍子、次を5/8拍子にした。8分音符を七つ、五つと数えると合わせて十二。4/4拍子を2小節続けたときより、ちょうど四分音符二つ分だけ短い。
さらに `16 Trap Door / Machines` で、曲全体を通した `Tape brake` の音程を2オクターブ落とした。
太鼓が鳴り終わったあとの残響まで、ぐにゃっと沈む。

空いたところに「ヨイ、ハイ」。一人分の声を24本の倍音から合成し、声の高さと口の動きが少しずつ違う三人を重ねた。
[本編 1:24](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=84) で、あの「レ、レ、ミ♭、レ」が帰ってくる。

## 最後のひと息

[本編 1:35](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=94.66) では、笛の長い音を原音、五度上、オクターブ上へと高速で切り替えた。
冒頭と同じ節回しでも、今度は一息の中に何音も詰まっている。

[本編 1:45](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=105.33) で、最後にもう一度だけ「レ、ミ♭、レ」。
笛がソまで駆け下りる間、琴は着地点のソをずっと連打している。全員で「ハッ」と切ったあと、祭りの響きだけが残る。

## 制作の記録

2026年12月13日、Codex（**GPT-6.3 Astra xhigh**）で制作。曲と5つのSunSynthの制作にかかった時間は **20分28秒**。
5つの楽器はそれぞれ単体で弾ける。曲の中にも同じ音色を埋め込んだので、曲だけを開いても全員がそろう。

[譜面](../generated/recipes/music-lib/yokai-overdrive/score.mjs) · [打楽器と掛け声](../generated/recipes/music-lib/yokai-overdrive/festival.mjs) · [5つのSunSynth](../generated/recipes/sunvox-edit/yokai-overdrive.mjs) · [モジュールの配線](../generated/recipes/music/yokai-overdrive.mjs) · [制作・配布記録 #112](https://github.com/mandel59/sunvox-mandel59/issues/112)

本ノートの執筆にもCodexを使用。
