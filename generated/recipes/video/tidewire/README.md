# 潮待ち線 / TIDEWIRE　瞳に映る列車

[楽曲制作 #115](https://github.com/mandel59/sunvox-mandel59/issues/115) のMVのローカル編集版。全編は1分56秒。前方視点版の音源と尺を維持し、映像レビューで挙げた11か所を直した。前版の映像と確認用の資料は別に残した。

## 駅から朝の車窓まで

| 本編 | 映像 |
| --- | --- |
| 0:00 | 雨の車窓を先に見せる。朝の車窓と同じ位置に吊り革と電柱が来る |
| 0:08 | 潮待駅（しおまち）に列車が入る。ホームの縁で台車を隠し、扉の下端を床に合わせた。車体の路線名を全車両から外し、駅名標は残した |
| 0:16 | 窓の下の帯を無地にした列車が夜の鉄橋を渡る。駅ではパンタグラフの上端に電線を通し、遠景ではパンタグラフを省略した |
| 0:32 | 車輪の径と軸を固定し、長い連結棒を外した。光の強弱に拍を移した |
| 0:40 | 車輪の回転が鉄橋を一回転させる。海の水平線を残す |
| 0:44 | 鉄橋から坑口へ切り替える。最初のフレームの露光に前のカットを含めない |
| 0:48 | 潮待隧道のアーチをくぐる。ベルに合わせてしずくが落ち、光が壁を上る |
| 1:04 | 同じ運転席のまま、朝の海へ抜ける。線路と架線柱が島の稜線へ収束する |
| 1:06 | 視点が海へ向き、やがて手前に橋が入る。クジラが跳ぶ前に橋の高さを固定する |
| 1:12 | クジラと列車がすれ違う。胸びれの下に空が見えるよう飛ぶ高さを調整した |
| 1:20 | ピンクの尾灯を追う。5両の車体をそれぞれ前後の台車の位置から投影し、曲線では連結部の角度を変える |
| 1:36 | クジラの瞳に近づくと、反転した列車が瞳の曲面を横切る。光の中心と半径を次のカットの太陽にそろえる |
| 1:44 | 朝の車窓に戻り、雨粒の位置に星が光る |

ジャケットのピンク #FF99C9、紫 #7A2787、淡い黄 #FFE793 を基調に、車輪、虹彩、朝日に14分割の光を置いた。坑内のアーチは4 m 間隔、視点の速度は毎秒8 m。120 BPM の1拍ごとに柱が通る。0:44から1:08までを一続きの3Dカットにした。

駅と車輪は `rail.h`、追走は `crossing.h`、坑口と坑内は `passage.h`、クジラは `cetacean.h`、瞳の反射は `catchlight.h` で描く。`scenes.h` で構成と照明を決め、`main.cpp` と `engine.h` で音声の帯域別の強さを読み取る。

## 音源

今回は前方視点版の `TIDEWIRE-Portal.wav` をそのまま使用した。以下は音源を一から再現する場合の手順。すでに WAV があれば、`node portal-mix.mjs` とその直後のエラー判定を省き、新しい出力ディレクトリに WAV を置いてから描画できる。

`portal-mix.mjs` は公開用 Vorbis Q7 版と、同一の内容を持つ Sea バンクを読み込み、別のプロジェクトに保存する。新しい音符の作曲や音楽モデルの呼び出しは行っていない。

- Rain の End は最後の1:48に残し、0:48の再生とその停止だけを取り除いた。
- 0:44〜0:48の Wheels を2回ループ。4つのクリップのフェーダーを元の73%、48%、40%、28%に設定した。
- 0:52から鳴っていた Sea の Glass を0:50から鳴らす。4秒の録音を同じ音程で6秒に伸ばし、`Glass x1.5` としてプロジェクトに埋め込んだ。別の場所で鳴る同じ録音は変更していない。
- Daylight の既存のフェーダーを調整した。Air の録音、配置、残響設定と、1:04以降の再生指示は原版のまま。

## 再現

Windows、Node.js、MinGW-w64 g++、OpenGL、游明朝・游ゴシック、libvorbis・rubberband・NVENC 対応 FFmpeg を使用。ZIP に録音や実行ファイルは含まれない。音声ファイルを埋め込んだ編集用の SunVox プロジェクトは単体で再生できる。

PowerShell でこのディレクトリから実行する。入力の参照先は元の `generated/music/tidewire.sunvox` と `recipes/samples/tidewire/Sea.ogg` があるリポジトリ。試作に使用する出力先を新しく指定する。

```powershell
$root = Join-Path $HOME 'ws\sunvox-mandel59'
$dest = Join-Path $root 'var\tidewire-mv\portal-plain-review'
node portal-mix.mjs $root $dest
if ($LASTEXITCODE -ne 0) { throw 'Mix failed' }
$master = Join-Path $dest 'TIDEWIRE-Portal.wav'
$exe = Join-Path $dest 'portal.exe'
g++ -std=c++17 -O3 -ffast-math -Wno-narrowing -Wall -static -o $exe main.cpp -lopengl32 -lgdi32 -luser32
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
& $exe $master $dest proof 1280 10.95 12.18 34 44 47.65 51.4 64.5 66.79 70.95 75.3 85.3 97.5 100.77 103.95 104
& $exe $master $dest film 1920
Push-Location $dest
ffmpeg -nostdin -v error -n -hwaccel cuda -i TIDEWIRE-Portal.mp4 -vf "scale=1280:720:flags=lanczos,format=yuv420p" -c:v h264_nvenc -tune hq -preset p7 -rc vbr -b:v 5500k -maxrate 7800k -bufsize 12M -multipass fullres -rc-lookahead 32 -spatial-aq 1 -aq-strength 7 -bf 3 -g 120 -colorspace bt709 -color_trc bt709 -color_primaries bt709 -c:a copy -movflags +faststart TIDEWIRE-Portal-720p.mp4
Pop-Location
```

## フレームアウトと視点の確認

`passage.h` では壁の区画を切り詰める前に、くぼみ、灯り、目地の位置を決める。各部品の端が視野を通り過ぎるまで描く。運転席の連続ショット内は2秒境界でも同じシャッター処理を使う。

`check-passage.py` は Python 3 と FFmpeg を使用する。0:44の境界では前後3コマの輝度差を使い、鉄橋の絵が残っていないかを検査する。0:46、1:06、1:08前後のフレームを比較してカットの混入を調べる。さらに左右8組のくぼみが端を通過する間、上のピンクの帯が見える位置を投影し、書き出した映像の明るさと照合する。

```powershell
python3.13 check-passage.py "$dest/TIDEWIRE-Portal.mp4"
python3.13 check-passage.py "$dest/TIDEWIRE-Portal-720p.mp4"
```

## 2026年12月14日の確認

フルHDと720pはともに60 fps、6,960フレーム。両方で映像と音声を最後までデコードした。前方視点版と改訂版で AAC ストリームの SHA-256 が一致した。

| 検査 | 前方視点版 720p | 改訂版 720p | 改訂版 1080p |
| --- | ---: | ---: | ---: |
| 0:44に入るフレームの平均輝度差 | 21.29 | 30.79 | 30.83 |
| その次のフレームの平均輝度差 | 10.29 | 1.25 | 1.42 |

出口で視点の高さを変えたため、最後のくぼみは検査側でも海に合わせて投影する。検査数は206点のまま、輝度の合格値も120のまま。両方の解像度で全点の通過を確認した。前方視点版では0:44の二重写しを検出できることも確認した。

- 元にした編集版 WAV の SHA-256 は `5acfaa07215337269567380174ad91277887e6e4c4aa532df52e4934204488f8`。
- MP4から再圧縮せず取り出した AAC の SHA-256 は `d8877ea45de9b5d144063276fce1b4c66d68e1a85efdd4ef49d0cc7708de3cf9`。

```powershell
ffmpeg -v error -i "$dest/TIDEWIRE-Portal.mp4" -map 0:a -c:a copy -f hash -hash sha256 -
```

配布用の原版については [#116](https://github.com/mandel59/sunvox-mandel59/issues/116) を参照。このMVと編集用音源はローカルで保管している。
