# 潮待ち線 / TIDEWIRE　潮待隧道・前方視点版

[楽曲制作 #115](https://github.com/mandel59/sunvox-mandel59/issues/115) のMVのローカル編集版。夜の山腹からトンネルを走り抜けるまでを、前を向いたまま一度だけ見せる。全編は116秒、変更部分を含む抜粋は0:40〜1:12の32秒。原版のプロジェクトと動画は別に残してある。

## 夜の鉄橋から朝の海まで

| 本編 | 抜粋 | 映像と音 |
| --- | --- | --- |
| 0:40 | 0:00 | 鉄橋の上で視界が一回転する |
| 0:44 | 0:04 | 運転席の視点で山に向かう。正面に「潮待隧道」の扁額が見える |
| 0:46 | 0:06 | 運転席から入口に近づく。信号、石積み、壁の灯りが手前に流れる |
| 0:48 | 0:08 | アーチをくぐる。弦の終止を外し、直前の車輪の録音だけを小さく繰り返す |
| 0:50 | 0:10 | ベルの録音が入る。ひと粒のしずくが線路に落ち、アーチを光が上る |
| 0:56 | 0:16 | 出口が遠くに見え始める。ベルと低音が次第に前へ出る |
| 1:04 | 0:24 | 壁が両側に消え、朝日の下に海上の線路が見える |
| 1:06 | 0:26 | 海上橋が右に曲がる。視点は海に向き、線路が右端から抜ける |
| 1:08 | 0:28 | 同じ朝日と海がそのまま続き、やがてクジラが現れる |

ジャケットのピンク #FF99C9、紫 #7A2787、淡い黄 #FFE793 を軸にした。坑内のアーチは4 m 間隔、視点の速度は毎秒8 m。120 BPM の1拍ごとに柱が両側を通る。入口と出口は同じ断面で投影し、0:44から1:08までを一続きの3Dカットにした。

## 既存録音の編集

`portal-mix.mjs` は公開用 Vorbis Q7 版と、同一の内容を持つ Sea バンクを読み込み、別のプロジェクトに保存する。新しい音符の作曲や音楽モデルの呼び出しは行っていない。

- Rain の End は最後の1:48に残し、0:48の再生とその停止だけを取り除いた。
- 0:44〜0:48の Wheels を2回ループ。4つのクリップのフェーダーを元の73%、48%、40%、28%に設定した。
- 0:52から鳴っていた Sea の Glass を0:50から鳴らす。4秒の録音を同じ音程で6秒に伸ばし、`Glass x1.5` としてプロジェクトに埋め込んだ。別の場所で鳴る同じ録音は変更していない。
- Daylight の既存のフェーダーを調整した。Air の録音、配置、残響設定と、1:04以降の再生指示は原版のまま。
- `passage.h` は坑口、坑内と海上の線路を描く。`scenes.h` がカットと光を決め、`main.cpp` と `engine.h` が音声の帯域別の強さを読んで描画する。

## 再現

Windows、Node.js、MinGW-w64 g++、OpenGL、游明朝・游ゴシック、libvorbis・rubberband・NVENC 対応 FFmpeg を使用。ZIP に録音や実行ファイルは含まれない。音声ファイルを埋め込んだ編集用の SunVox プロジェクトは単体で再生できる。

PowerShell でこのディレクトリから実行する。入力の参照先は元の `generated/music/tidewire.sunvox` と `recipes/samples/tidewire/Sea.ogg` があるリポジトリ。試作に使用する出力先を新しく指定する。

```powershell
$root = Join-Path $HOME 'ws\sunvox-mandel59'
$dest = Join-Path $root 'var\tidewire-mv\portal-cab-review'
node portal-mix.mjs $root $dest
if ($LASTEXITCODE -ne 0) { throw 'Mix failed' }
$master = Join-Path $dest 'TIDEWIRE-Portal.wav'
$exe = Join-Path $dest 'portal.exe'
g++ -std=c++17 -O3 -ffast-math -Wno-narrowing -Wall -static -o $exe main.cpp -lopengl32 -lgdi32 -luser32
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
& $exe $master $dest proof 1280 45.8 46.2 47.65 49.35 51.4 60.4 63.65 64.5 67.1
& $exe $master $dest film 1920
Push-Location $dest
ffmpeg -nostdin -v error -n -hwaccel cuda -i TIDEWIRE-Portal.mp4 -vf "scale=1280:720:flags=lanczos,format=yuv420p" -c:v h264_nvenc -tune hq -preset p7 -rc vbr -b:v 5500k -maxrate 7800k -bufsize 12M -multipass fullres -rc-lookahead 32 -spatial-aq 1 -aq-strength 7 -bf 3 -g 120 -colorspace bt709 -color_trc bt709 -color_primaries bt709 -c:a copy -movflags +faststart TIDEWIRE-Portal-720p.mp4
ffmpeg -nostdin -v error -n -ss 40 -i TIDEWIRE-Portal.mp4 -ss 40 -i TIDEWIRE-Portal.wav -t 32 -map 0:v:0 -map 1:a:0 -vf "scale=1280:720:flags=lanczos,format=yuv420p" -c:v h264_nvenc -tune hq -preset p6 -rc vbr -b:v 6300k -maxrate 9200k -bufsize 12M -bf 3 -g 120 -colorspace bt709 -color_trc bt709 -color_primaries bt709 -c:a aac -b:a 320k -movflags +faststart TIDEWIRE-Portal-clip.mp4
Pop-Location
```

## フレームアウトと視点の確認

`passage.h` では壁の区画を切り詰める前に、くぼみ、灯り、目地の位置を決める。各部品の端が視野を通り過ぎるまで描く。運転席の連続ショット内は2秒境界でも同じシャッター処理を使う。

`check-passage.py` は Python 3 と FFmpeg を使用する。0:46、1:06、1:08前後のフレームを比較してカットの混入を調べる。さらに左右8組のくぼみが端を通過する間、上のピンクの帯が見える位置を投影し、書き出した映像の明るさと照合する。抜粋の第2引数は開始時刻の秒数。

```powershell
python3.13 check-passage.py "$dest/TIDEWIRE-Portal.mp4"
python3.13 check-passage.py "$dest/TIDEWIRE-Portal-720p.mp4"
python3.13 check-passage.py "$dest/TIDEWIRE-Portal-clip.mp4" 40
```

## 2026年12月14日の確認

SunVox の検証と再エンコード照合を通過。ステレオ PCM は44.1 kHz、24 bit、ピーク0.839399、クリップ0。最初の48秒と最後の20秒の PCM は原版と一致。2種類の全編は60 fps、6,960フレーム、抜粋は60 fps、1,920フレーム。3ファイルとも音声と映像を全編デコードした。音声ストリームの SHA-256 はそれぞれ前版と一致。前版で44、48、50、52、56、60、64、66、68秒付近の9地点を編集用 WAV と照合した際、時間差はなかった。くぼみの左右計206点の検査は、前版の720pで126点が欠落し、修正版は3ファイルとも欠落0点だった。

- 編集版 SunVox の SHA-256 は `4b9862a9232cfea27140eb99c956903a2fbc2e42fb36f7165faa7cf28ef5a1ce`。
- 編集版 WAV の SHA-256 は `5acfaa07215337269567380174ad91277887e6e4c4aa532df52e4934204488f8`。再実行時はエンコーダーのバージョンやコンテナの識別子によってハッシュが変わることがある。

配布用の原版については [#116](https://github.com/mandel59/sunvox-mandel59/issues/116) を参照。このMVと編集用音源はローカルで保管している。
