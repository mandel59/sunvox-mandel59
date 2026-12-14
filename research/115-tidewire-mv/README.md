# 潮待ち線 / TIDEWIRE　映像制作ノート

[制作記録 #115](https://github.com/mandel59/sunvox-mandel59/issues/115) の楽曲に合わせて作った、1分56秒のローカル版MV。曲の素材と映像のソースは分けて保管している。

## 雨粒がベルに聞こえるまで

最初の四秒と最後に戻ってくる四秒を、同じ窓から見た夜と朝にした。列車が方向を変えても、窓に残った一粒だけは同じ場所にいる。トンネルの中でその粒が弦を弾き、海に出ると波紋は星座になってクジラの背中に移る。

プレイヤーの `src/Art.jsx` にある `generated/music/tidewire.sunvox` の図柄は、ピンク #FF99C9 の地に紫 #7A2787 と黄 #FFE793 の光線が交互に14本。車輪、トンネルの照明、朝日、最後のレコードに繰り返した。空、海、建物には同じ色を重ねたときの濃淡を使った。

| 曲の位置 | 映像 |
| --- | --- |
| 0:00 | 夜の車窓。雨粒に街の灯が映り込む |
| 0:08 | 潮待ち駅。鉄柱の向こうから列車が来る |
| 0:16 | 鉄橋の上を横から追い、0:24 に線路へ視点を移す |
| 0:32 | 14本の光線が回る車輪。0:40 から鉄橋が一回転する |
| 0:48 | 一滴が弦に落ちて、波紋がトンネルの明かりに変わる |
| 1:04 | ベルと低音に合わせて海が開け、星座を背負うクジラと列車がすれ違う |
| 1:20 | 鉄橋のビートが戻る。後方から列車を追う |
| 1:36 | クジラの胸びれと列車が近くですれ違う |
| 1:44 | 同じ窓に朝が来る。1:46 のベルで雨粒が星に変わる |
| 1:48 | ジャケットのレコードから星一つを残して、残響とともに消える |

## 描画と音源

- `main.cpp` と `engine.h` が描画と書き出しを担当する。PCM から毎秒200回、低域、中域、高域の強さを読み取り、火花、弦、光などを動かす。音源への編集や効果音の追加はない。
- `scenes.h` はカット割りと色、`coast.h` は街と窓と題字、`rail.h` と `crossing.h` は車両と橋、`echo.h` は間奏と終幕、`cetacean.h` はクジラの動き、`print.frag` は空、水面、ガラス、印刷の粒子を定義する。
- 音源は公開用 Vorbis Q7 版プロジェクトと同じ SHA-256 を持つ SunVox ファイルから書き出してあった `var/116/vorbis-7/tidewire.wav`。44.1 kHz、24 bit、ステレオ、116秒。WAV の SHA-256 は `aa5c21946f0a014918dddfcd5bf712999bd43fb85eaa0cf0c6c133bb538f852b`。ソース一式には音声ファイルを含めていない。
- 参照したファイルは `music-notes/tidewire.md`、`generated/recipes/music-lib/tidewire.mjs`、`generated/promotions/tidewire.md`。MV とポスターはローカル確認用。楽曲の配布記録は [#116](https://github.com/mandel59/sunvox-mandel59/issues/116) にある。

## 再現手順

Windows、MinGW-w64 g++ 13、OpenGL 3.3 以上、NVIDIA NVENC に対応する FFmpeg、游明朝・游ゴシックを使用した。入力は上記の WAV。PowerShell でソースのディレクトリに移動して実行する。出力先に同名の動画がある場合は上書きするため、再確認用の別フォルダーを指定する。

```powershell
$root = Join-Path $HOME 'ws\sunvox-mandel59'
$master = Join-Path $root 'var\116\vorbis-7\tidewire.wav'
$dest = Join-Path $root 'var\tidewire-mv-review'
New-Item -ItemType Directory -Path $dest -Force | Out-Null
$exe = Join-Path $dest 'film.exe'
g++ -std=c++17 -O3 -ffast-math -Wno-narrowing -Wall -static -o $exe main.cpp -lopengl32 -lgdi32 -luser32
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
& $exe $master $dest proof 2560 -1
& $exe $master $dest film 1920
Push-Location $dest
ffmpeg -y -loglevel error -i at-1.bmp -frames:v 1 -q:v 1 -pix_fmt yuvj444p TIDEWIRE-poster.jpg
ffmpeg -hide_banner -loglevel error -y -hwaccel cuda -i TIDEWIRE.mp4 -vf "scale=1280:720:flags=lanczos,format=yuv420p" -c:v h264_nvenc -tune hq -preset p7 -rc vbr -b:v 5500k -maxrate 7800k -bufsize 12M -multipass fullres -rc-lookahead 32 -spatial-aq 1 -aq-strength 7 -bf 3 -g 120 -colorspace bt709 -color_trc bt709 -color_primaries bt709 -c:a copy -movflags +faststart TIDEWIRE-720p.mp4
ffmpeg -v error -xerror -i TIDEWIRE.mp4 -f null -
ffmpeg -v error -xerror -i TIDEWIRE-720p.mp4 -f null -
Pop-Location
```

`proof 1280 5 48.5 74.5 106.4` を指定すると、選んだ時刻の静止画だけを確認できる。`proof` の時刻 −1 はポスター専用の構図。高速カットの短い残像は `film` でのみ加える。

## 2026年12月14日の確認

いずれも H.264、60 fps、6,960フレーム、AAC ステレオ 44.1 kHz。音声と映像は0秒から116秒まで。全編のデコードに成功し、2版のデコード音声は一致した。元の WAV と照合した 0、16、48、64、80、104、110 秒付近の7区間で相互相関が最大になったずれは全て0サンプル。実機やエンコーダー設定によってファイルのハッシュは変わり得る。

| 成果物 | SHA-256 |
| --- | --- |
| TIDEWIRE.mp4 | `91428a487cc593f8ab54e964c8ac64095c46f87df1d63ac3b03a5fdd8cb504dc` |
| TIDEWIRE-720p.mp4 | `a9d38ba350abdfd69abc8bd85368f789b8d1f5cb4e7b1fbdf5cba96deff2cf62` |
| TIDEWIRE-poster.jpg | `0a3c6735bb68c5d6513555db936bfb29e35144d0d3771abdc1e39bab83da03f7` |

