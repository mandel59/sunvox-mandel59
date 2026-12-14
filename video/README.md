# Ryusei Video

[制作 #115](https://github.com/mandel59/sunvox-mandel59/issues/115) のローカル試写版。楽曲プレイヤーは `/`、動画プレイヤーは `/video/`。どの個別URLでも同一のReactアプリを読み込む。再生リストは通常のリンクなので、別タブで開く操作、URLのコピー、戻る・進むに対応する。

## プレイヤー情報

ヘッダー右上の「ⓘ プレイヤー情報」を押すと、再生画面にクレジットとソフトウェアライセンスを表示する。スマートフォンではⓘだけを表示する。項目名で原文を展開し、右上の×またはEscキーでプレイヤーに戻れる。動画の再生と一時停止の状態は変わらない。

SunVox Libと同梱ライブラリの原文は `sunvox_lib/sunvox_lib/docs/license/` から、画面表示に使うライブラリの原文はインストール済みのパッケージからビルド時に取り込む。`npm run video:check` で各原文とダイアログの表示を照合する。

## リピート再生

再生バーの繰り返し矢印を押すか、キーボードの `R` を押すと、オフ → 全体ループ → 単曲ループ → オフの順に切り替わる。

- 全体ループでは再生リストの順に進み、最後の動画が終わると先頭に戻る。自動で切り替わるときは現在の履歴を更新し、全画面表示も維持する。
- 単曲ループでは再生中の動画を先頭から繰り返す。別の動画を手動で選ぶと、選んだ動画を繰り返す。「二度見」はWeb Audioのループ機能で音声を連続させる。「潮待ち線」は演奏済みの音声を使って冒頭から再開する。
- ループ中は再生リストの上に現在のモードを表示する。×で解除すると元の連続再生設定に戻る。ページを読み直すと初期状態のオフに戻る。

## 試写

リポジトリのルートで通常の依存関係とブラウザーテスト用の依存関係を準備する。ChromiumはWindowsのEdge、PlaywrightのChromium、または `TEST_BROWSER` で指定した実行ファイルを使う。

```sh
npm ci
npm run browser:debug:install
npm run generated:build
npm run video:prepare -- /path/to/workspace/var
npm run video:build
npm run video:preview -- --port 43115 --strictPort
```

引数を省略した場合は現在のリポジトリの `var/` が入力。以下のローカル素材が必要になる。

- `tidewire-mv/portal/sunvox-continuous/` の単体HTMLと `player/`。映像、SunVox Lib、音源は既存の分割版から取得。静止画は単体版のWebGL描画から取り出す。
- [二度見](../generated/recipes/video/double-take/) はサイトの `generated/music/double-take-15s.sunvox` と `sunvox_lib/sunvox_lib/js/lib/` を共用する。試写版には音源のコピーや動画ファイルを追加しない。ポスターは実際のWebGL描画の1.3秒地点、サムネイルは既存の `src/double-take.jpg` から生成する。

試写用素材は `var/video-preview/public/video-media/`、試写サイトは `var/video-preview/dist/` に置く。これらを本番サイトへ転送しない。開発中は `npm run video:dev` でコード変更を確認できる。映像コードを更新したときは試写用素材の準備も再実行する。

- [動画プレイヤー](http://127.0.0.1:43115/video/)
- [潮待ち線](http://127.0.0.1:43115/video/tidewire/) ・ [まばたきの直前](http://127.0.0.1:43115/video/tidewire/?t=102.6)
- [二度見](http://127.0.0.1:43115/video/double-take/)

同じPCの別のターミナルで `npm run video:check -- http://127.0.0.1:43115` を実行すると、再生、シーク、画質、動画の切り替え、テーマの補間、履歴、連続再生、全体・単曲ループ、画面幅、全画面解除後の余白の色などを確認する。スクリーンショットは `var/video-preview/checks/` に保存する。URLとカタログは `node --test test/video-pages.test.mjs` で単独検査できる。

## 二度見の再生と検証

[元の書き出し](https://github.com/mandel59/sunvox-mandel59/issues/111) と同じく、再生を押すとワーカー内のSunVox Libが48 kHzのステレオで2周演奏する。残響がなじんだ2周目を1本のAudioBufferに保持する。シークやリプレイの際は同じバッファを参照する。レベル表示はこの音声から1秒あたり30回の実効値を計算する。

描画時にWeb Audioの出力位置を32拍の振り付けに換算する。目、手足、しっぽ、ロゴを独立して動かし、床と網点はWebGL 2のシェーダーで描く。固定の輪郭と文字は起動時に一度だけテクスチャにする。元の30 fpsに対し、再生時は毎秒最大60コマで描画する。画質の自動設定は端末のピクセル比に追従し、1080pは1080×1920になる。

```sh
node tools/browser-debug/check-double-take.mjs http://127.0.0.1:43115 /path/to/workspace/var/double-take
```

第2引数のフォルダーにある `double-take-15s.f32` と出力デバイスに渡す前のPCMをSHA-256で照合する。また、`shot0.png`、`shot34.png`、`shot132.png`、`shot191.png`、`shot439.png` と同じ時刻を描画し、360×640でRGBの平均絶対差を測定する。元データを持たない環境では第2引数を省略し、通し再生と描画だけを検査できる。

## 動画の追加

[カタログ](catalog.mjs) の `review` に、重複しない英小文字・数字・ハイフンの `slug`、和英タイトル、作者、関連楽曲のパス、秒数、形式、テーマ4色、秒数と名前の組で表したチャプターを登録する。縦長の動画には `portrait: true` を付ける。空のチャプター配列も使える。全作品に `poster.webp` と `thumb.webp` を用意する。縦動画では余白用に `backdrop.webp` も用意する。「二度見」では全画面解除時にぼかしが消えるのを防ぐため、ポスターと同じフレームからぼかした背景を事前に生成する。

- `mp4` は `movie.mp4` をHTMLのvideo要素で再生する。
- `sunvox` は同一オリジンのWebGLプレイヤーを読み込み、`window.movie` を介して音声時計、再生、シーク、音量、画質、後片付けを親アプリに公開する。TIDEWIREの[アダプター](../generated/recipes/video/tidewire/adapter.js)と「二度見」の[実装](../generated/recipes/video/double-take/player.js)がこの契約を使う。映像の必須ファイルは `files` で指定し、省略時はTIDEWIREの分割形式を想定する。

動画ごとのHTMLを手で書く必要はない。[Viteプラグイン](../tools/video-pages.mjs) が静的な `/video/<slug>/index.html` を生成する。既定の `npm run build` は `published` のみ参照する。公開作品がないときは音楽側から動画への導線も非表示になる。

## 公開の境界

楽曲とMVは公開判断が別。現在の2本は試写用である。公開対象が決まった時点で、許可されたファイルだけを `public/video-media/<slug>/` に用意し、`published` に登録する。Viteは `public/` 全体をコピーするため未公開の素材を置かない。サイトの本番反映は [AGENTS.md](../AGENTS.md) の承認手順に従う。
