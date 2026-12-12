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

## 一つの鍵盤で、いくつもの音を鳴らす

笛、蝉、鬼、琴、月。五つの役に、それぞれ専用のSunSynthを作った。
どれも中を開くと、小さなSunVoxプロジェクトが丸ごと入っている。これが `MetaModule` だ。

たとえば琴の鍵盤を一つ押すと、入り口の `MultiSynth` が同じ音符を弦と爪の二つの音源に送る。
弦の音量は **Strings**、爪の音量は **Pluck**。中の配線を開かずに演奏しながら触れるよう、楽器の表に二つのつまみを出した。
ほかの楽器にも同じようにつまみを付けた。曲の中では、鬼の口の開き方や蝉の羽音の粗さを、譜面に書いたコントローラーの値で動かしている。

## 笛のひと言を、琴が先にばらす

[本編 0:00](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=0) の笛は「レ、ミ♭、レ」と三音だけ。掛け声に続いて、琴がその先を弾く。
[本編 0:05](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=5.33) で笛がもう一度入ると、今度は「レ、レ、ミ♭、レ」。
二度目のレを短く切って、半音上のミ♭に引っかけた。どんなに拍子を崩しても、ここで行列に戻れる。

この笛は **Foxfire Reed**。`Analog generator` の矩形波に息のノイズを足し、吹き始めに高い倍音が立つようにFMを重ねた。
音の揺れは `Vibrato`、左右の広がりは左11ミリ秒、右18ミリ秒の短い `Delay` で作った。

笛の吹き方は譜面に書き込んだ。`01 Gate / Reed` の49行目で `Portamento down` をかけて、最初の三音の終わりを少し垂らす。
同じパターンの300行目と324行目では、逆に `Portamento up` で音をしゃくり上げる。

主旋律の合間で、急に電子音が鳴き出す。こちらは **Glitch Cicada**。
細いパルス波とFMの音を `Distortion` で一緒に6ビットまで粗くした。**Crush** を下げると、さらにザラザラした羽音になる。

[本編 0:16](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=16) では、その蝉が琴を追いかける。
琴と蝉の音を、パンニング用のLFO `Lantern orbit` にまとめて通し、左右に振った。
その先のEcho `3 against 4` は、付点8分音符に当たる18ティックで返す。16分音符を三つ数えると、さっき弾いた音が横から割り込んでくる。

## 鬼の指と口を別々に動かす

[本編 0:31](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=31.33) でスネアが2拍目と4拍目から、3拍目の一発に変わる。
180 BPMのまま、足取りだけが半分の速さになる。ここが **Oni Throat** の出番だ。

最初に弾いてみると、鬼の声が自分の低音に埋もれてしまった。
そこで正弦波はそのまま低音の土台に残した。もう一方の経路で鋸歯状波とFMを混ぜ、`Distortion` で歪ませてから `Vocal filter` で母音を作る。
最後に `Filter Pro` で声の高域を整え、元の低音と合流させた。
これで低いソを伸ばしたまま、上の響きだけで「あ、え、い、お、う」と口を動かせる。

タイムラインで `07 Oni / Oni` と `07 Oni / Mouth` を見比べると、指が同じ音を押さえている間にも、口のほうは32分音符ごとに動いている。
この曲では16分音符が6行。譜面の先頭を0行目と数えると、0、3、6、9行目と、3行おきに **Vowel** の値が並ぶ。
単体で弾くときは、G1を押さえたまま **Vowel** を端から端まで動かすとわかりやすい。

鬼が低い声を出している最中も、キックの一発目ははっきり聴かせたい。そこでキックの信号を二手に分けた。
片方はそのまま鳴らし、もう片方は `Compressor` のサイドチェイン入力へ送る。キックが鳴るたびに、鬼の声と後ろの和音が少しだけ引っ込む。
大太鼓をひときわ大きく響かせたいところには、`Kicker` で作った低い一撃も重ねた。

## 川向こうに祭りが遠ざかる

[本編 0:47](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=47.33) で、細かく走っていた太鼓を引っ込めた。
さっきまで笛の隙間を埋めていた **Wire Koto** が、ここでゆっくり歌う。

弦の響きはFMXの五つのオペレーターで作った。弾いた瞬間の「チッ」という爪の音は、短く切ったバイオレットノイズ。
その奥で **Paper Moon** の和音が広がる。左右で少しずつ音程をずらした鋸歯状波に、中央の三角波を重ねた。
**Tide** でフィルターを開き、**Swirl** でフランジャーのかかり具合を変えると、同じ和音のまま光が揺れるような響きになる。
琴の音が消えかけたところで、ちょうど和音が膨らんでくる。二つの音が入れ替わるところを聴いてほしい。

## 掛け声がつまずき、太鼓がまねる

[本編 0:58](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=58) からの盛り上がりで、掛け声と太鼓が順番に引っかかる。
太鼓、鉦、拍子木、掛け声、風など、JavaScriptで合成した短い音は全部で19個。これを5台の `Sampler` に分けて入れた。
反復は、鳴った音をその場でつかまえる2台の `Loop` が担当する。

`12 Fuse / Machines` の240行目で、声の **Stolen voice** が声の断片を順方向に繰り返す。
263行目で声の反復を止め、すぐ次の264行目で太鼓の **Broken drum** を動かす。こちらは順再生と逆再生を交互に繰り返す。
声がつっかえた拍子に、太鼓まで巻き込まれたように聴こえる。

太鼓の音はここから二手に分かれる。片方はリバーブ **Shrine steps** で響かせ、もう片方は **Broken radio** で10ビットに潰した。
最後にEQの **Snap** で二つを混ぜると、太鼓の余韻を残したまま、バチの先にだけざらつきが加わった。

## 二度目は残響ごと落とす

通して聴くと、二度目の鬼の登場が一度目とよく似ていた。
そこで [本編 1:19](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=79.33) からは、笛と掛け声が一音ずつ交代しながら階段を駆け下り、途中で足場が抜けるようにした。

普段は4/4拍子で、1小節に96行使う。63小節目は84行で切り上げて7/8拍子に、次は60行で5/8拍子にした。
2小節合わせて48行、ちょうど四分音符二つ分だけ早く、次のサビがやってくる。

ここで効いたのが、2台の `Pitch shifter` を置く場所の違いだ。

- **Mirror voice** は掛け声のすぐ後ろ。1オクターブ下げた声を原音に薄く重ねる。すぐ隣で鳴る笛の音程は変わらない。
- **Tape brake** は曲全体が合流した後ろ。太鼓の残響も、笛や琴にかけたリバーブ **Paper sky** も、ここを通る。

`16 Trap Door / Machines` には、曲全体の高域を絞る `Filter Pro` の **Portal** のカットオフ周波数と、**Tape brake** の音程の変化を書いた。
63小節目の途中から音程を2オクターブ落とすと、もう叩き終わった太鼓の残響までぐにゃっと沈んだ。

空いたところに「ヨイ、ハイ」。一人分の声を24本の倍音から合成し、声の高さと口の動きが少しずつ違う三人を重ねた。
[本編 1:24](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=84) で、あの「レ、レ、ミ♭、レ」が帰ってくる。

## 最後のひと息

[本編 1:35](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=94.66) では、笛の長い音を原音、五度上、オクターブ上へと高速で切り替えた。
譜面の `19 Overclock / Reed` を見ると、96行目で鳴らしたファに、101行目から `Arpeggio` をかけている。
指定した音程差は7半音と12半音。ファを一つ押さえたまま、ファ、ド、高いファと跳ねる。
中盤の `11 Paper Moon / Reed` では、同じ笛の長い音に譜面から `Vibrato` をかけて、ゆったりと揺らしていた。今度は一息の中に何音も詰め込む。

[本編 1:45](https://sunvox-projects.ryusei.dev/#file=generated/music/yokai-overdrive.sunvox&t=105.33) で、最後にもう一度だけ「レ、ミ♭、レ」。
笛がソまで駆け下りる間、琴は着地点のソをずっと連打している。全員で「ハッ」と切ったあと、祭りの響きだけが残る。

## 制作の記録

2026年12月13日、Codex（**GPT-6.3 Astra xhigh**）で制作。曲と5つのSunSynthの制作にかかった時間は **20分28秒**。
曲本体には出力を含めて **30モジュール**。タイムラインは12段で、**239パターン、10,033イベント** を使った。
イベント数には音符のほかに、音を止める指示や、つまみを動かす指示も含まれる。
5つの楽器はそれぞれ単体で弾ける。曲の中にも同じ音色を埋め込んだので、曲だけを開いても全員がそろう。

[譜面](../generated/recipes/music-lib/yokai-overdrive/score.mjs) · [打楽器と掛け声](../generated/recipes/music-lib/yokai-overdrive/festival.mjs) · [5つのSunSynth](../generated/recipes/sunvox-edit/yokai-overdrive.mjs) · [モジュールの配線](../generated/recipes/music/yokai-overdrive.mjs) · [制作・配布記録 #112](https://github.com/mandel59/sunvox-mandel59/issues/112)

本ノートの執筆にもCodexを使用。
