# 潮待ち線 / TIDEWIRE　SunVox MVデモ

研究 [#115](https://github.com/mandel59/sunvox-mandel59/issues/115) のローカル試写用。全編1分56秒。映像と音源の基準は「瞳に映る列車」の車体ラベルを外した版。

## すぐ見る

単体HTMLの `TIDEWIRE-SunVox.html` をWebGL 2とWeb Audioに対応したブラウザーで開く。「MVを再生」を押すと音が出る。必要な音源、SunVox Lib、映像用Wasm、シェーダーはすべてこのファイルに入っている。

- 画面下の時刻を押すと指定の場面へ移る。再生中はそのまま続き、停止中はその場面の静止画を表示する。
- Spaceで再生・一時停止、左右キーで5秒移動、Mでミュート、Fで全画面。スライダーやボタンにフォーカスがあるときはその操作を優先する。別のタブへ移ると一時停止する。
- 「自動」は実際の表示サイズと端末のピクセル比に追従する。1080p、720p、540pの固定も選べる。動きが重いときは解像度を下げてみる。
- 準備中の案内は、待ち時間が0.7秒を超えた場合にだけ表示する。映像と音声の処理はすぐに始め、準備完了、一時停止、シークのやり直しで表示予約を取り消す。エラーはすぐに知らせる。
- シーク先の音がまだないときは、そこまでSunVoxの演奏を進めてから再開する。原曲とMV版の音の違いが分かりやすいのは0:44のトンネル前後。1:37でクジラの瞳へ近づく。

## 埋め込みの試験

単体HTMLが手元にある場合、同じ場所に置いた `TIDEWIRE-iframe.html` を開いて確認できる。分割版ZIPでは以下の方法でHTTP配信を試せる。

1. ZIPを展開し、`preview.mjs` のあるディレクトリで `node preview.mjs` を実行する。Node.js以外のインストールは不要。
2. 表示された「iframe」のURLを開く。子ページだけを開くときは「player」のURLを使う。親子は127.0.0.1の別ポートで、ローカルマシンだけからアクセスできる。
3. 試験が終わったら端末でCtrl+Cを押す。

```html
<iframe src="./player/index.html?t=44"
  title="潮待ち線 / TIDEWIRE" allow="fullscreen"
  style="display:block;width:100%;aspect-ratio:16/9;border:0">
</iframe>
```

`t` は開始秒。初期画面は静止状態で、フレーム内の操作で再生を始める。別のサーバーでは `player/` の5ファイルを同じディレクトリに置き、Wasmに `application/wasm`、WorkerにJavaScriptのMIMEタイプを設定する。分割版はHTTP経由で使う。付属の試験用サーバーは許可した親だけを `frame-ancestors` に指定する。

## 再生の仕組み

- `sound.js` はWeb WorkerでSunVox Libに `portal.sunvox` を読み込ませる。44.1 kHz・ステレオ、128フレーム単位で生成し、通常は1.28秒分ずつ渡す。128フレーム未満の端数も保持する。音声出力先に組み込んだAACやWAVはない。
- 取得済みの音はAudioBufferに保持する。曲末まで聴いたときのPCMは約41 MB。初回の早送りでも途中のサンプルや残響が途切れないよう、同じ演奏を曲頭から順番に生成する。
- `app.js` は絶対サンプル番号に基づき音声を予約する。表示に使う時刻は出力時刻の推定値から求める。1秒あたり200回の強度データを実際の音声から計算する。音量操作はこの処理より後なので、ミュート中も光は同じように動く。
- `scene.cpp` は既存のC++のシーンをWasmに接続して三角形を生成する。`render.js` がWebGL 2で背景、水面、前景、印刷の質感を合成する。瞳の反射では横幅が最大の辺から分割する。最大60 fpsで、遅れた場合は音声の再生位置に追いつく。
- ブラウザー版は端末の日本語フォントを使用する。描画は1時刻あたり1サンプルで、対応GPUのフルHD以下では輪郭にマルチサンプリングを使う。書き出し版とは字形や動きの残像に違いがある。

## 音声の継ぎ目

前版では、44.1 kHzの演奏を48 kHzや96 kHzの出力に変換すると、1.28秒ごとに分けた音声の境界で前後の信号が1サンプルだけ重なる場合があった。演奏の開始を出力サンプル単位にそろえ、各区間の終了時刻を明示した。さらに次の2サンプルを補間専用に先読みし、演奏・光の強度・再生位置の計算には重複して含めない。

全90か所の継ぎ目の前後8サンプルを含む17点ずつを、同じPCMの連続再生と比較した。48 kHz、96 kHzで絶対差0.001を超えた継ぎ目はそれぞれ88か所から0か所になった。48 kHzの最大差は0.496944から0.000037に減った。映像付き実時間再生でも先頭10か所をAudioWorkletで測定した。スピーカーやOSの出力は測定範囲に含まない。

## 検証記録

2026年12月14日、WindowsのEdge 159のヘッドレス環境で確認した。実機のスピーカーやモバイル端末での出力遅延は未計測。

- 116秒の連続再生と再スタートが完了。全91個の音声バッファの予約時刻を照合し、バッファ待ちによる中断は0回。音量調整後のWeb Audio出力にも信号があることを確認。
- ブラウザー内で演奏した5,115,600ステレオフレームを24 bitに量子化。マスターWAVのPCMと同一のSHA-256になった。サウンドデバイスによる再標本化や音量変更の前の比較。
- PCM SHA-256 は `7f0d81c9e57a28a0c5e500ceee882eb02a7fdea42f1e1a65b0f199fe3b77e6b4`。
- 単体HTML、ローカルの埋め込み、HTTPの別オリジン埋め込みを検証。16場面を描き、シーク、停止、ミュート、1080p、全画面、360px幅・ピクセル比2倍のタッチ操作を確認。
- 表示調整後のテストでは、準備中の案内は初回再生（176 ms）と短いシークでは出ず、1:39へのシークでは723 ms後に表示された。意図的に読み込みを留保した試験では一時停止で表示予約を取り消し、再開時は701 ms後に案内が出た。時間は試験環境での一例。
- 単体HTMLは6,868,832 B。分割版のプレイヤー5ファイルは合計5,162,702 B、個別にgzipレベル9で圧縮した合計は4,545,435 B。配信サーバーの実測転送量は設定によって異なる。

## ソースからの再現

研究用ワークスペースの `research/115-tidewire-mv` またはZIP内の `source` から実行する。Node.js、wasm32対応のClangとwasm-ld、SunVox Lib 2.1.4dの入ったリポジトリを使う。実行ファイルがPATHにない場合は `TIDEWIRE_CLANG` と `TIDEWIRE_LD` で指定できる。テストには同リポジトリのPlaywrightとEdgeを使用。ブラウザーは `TEST_BROWSER` でも指定できる。

```powershell
$root = Join-Path $HOME 'ws/sunvox-mandel59'
$mv = Join-Path $root 'var/tidewire-mv/portal'
$dest = Join-Path $mv 'sunvox-web-rebuild'
node web-mv/build.mjs $root "$mv/TIDEWIRE-Portal.sunvox" $dest
node web-mv/verify.mjs $dest "$root/tools/browser-debug" "$mv/TIDEWIRE-Portal.wav"
node web-mv/check-joins.mjs $dest "$root/tools/browser-debug"
```

ZIPから再現する場合は第2引数のプロジェクトに `../player/portal.sunvox` を使える。検査用WAVを省くと、116秒の通し再生と音声ハッシュの検査を省略する。ビルドにはWAVやMP4を使用しない。

## クレジット

Powered by SunVox (modular synth & tracker)
Copyright (c) 2008 - 2026, Alexander Zolotov <nightradio@gmail.com>, WarmPlace.ru

SunVox Libのライセンス一式はプレイヤーの「SunVox Lib」に収録。試験用ZIPには `licenses` にも同じテキストを収めた。このMV編集版はローカルの試作用。サイトや他の配布物は更新していない。
