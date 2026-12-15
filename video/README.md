# Ryusei Video

[潮待ち線](https://sunvox-projects.ryusei.dev/video/tidewire/) と [二度見](https://sunvox-projects.ryusei.dev/video/double-take/) を再生するためのWebアプリ。楽曲プレイヤーは `/play/`、動画プレイヤーは `/video/`。どの個別URLでも同一のReactアプリを読み込む。再生リストは通常のリンクなので、別タブで開く操作、URLのコピー、戻る・進むに対応する。

## 制作クレジットとチャプター

作品名の下から「使用素材」「ツール」「エージェント」を個別に開ける。素材の時刻を押すと再生・一時停止の状態を保ってその場面に移動する。「使用素材に戻る」で選んだ素材に戻れる。[映像の書体](../generated/recipes/video/README.md#映像内の文字)の著作権表示と原文は、各書体のライセンス名から開ける。

[制作ノートの原稿とクレジットの登録方法](../video-notes/README.md)はリポジトリで管理する。アプリには各作品のクレジットだけを取り込む。

「潮待ち線」のチャプターは楽曲版とMV版に共通する14セクションの開始位置に合わせている。最初の13区間は各8秒、最後は1:44から終了までの12秒。チャプター一覧とシークバーは同じカタログを参照する。

## シークバー

ドラッグ中は音を止め、中央の再生ボタンを隠したまま選択位置の映像を表示する。再生中にドラッグした場合は離した位置から再生を続け、一時停止中ならその位置で止まる。

画面更新ごとに最新の位置だけを描く。描画処理が更新間隔の半分を超えたら次の描画まで間隔を空け、処理が軽くなれば毎回の更新に戻る。離した位置は待たずに反映する。

## プレイヤー情報

ヘッダー右上の「ⓘ プレイヤー情報」を押すと、プレイヤーの紹介とソフトウェアライセンスを表示する。スマートフォンではⓘだけを表示する。項目名で原文を展開し、右上の×またはEscキーでプレイヤーに戻れる。動画の再生と一時停止の状態は変わらない。

SunVox Libと同梱ライブラリの原文は `sunvox_lib/sunvox_lib/docs/license/` から、画面表示に使うライブラリの原文はインストール済みのパッケージからビルド時に取り込む。`npm run video:check` で各原文とダイアログの表示を照合する。

## 再生中の自動消灯

対応ブラウザーでは、動画を表示して再生している間、全画面表示にしなくても画面の自動消灯を防ぐ。一時停止や再生終了、別のタブへの移動で解除し、再生中にタブに戻ると再び有効にする。

[Screen Wake Lock API](https://developer.mozilla.org/ja/docs/Web/API/Screen_Wake_Lock_API) を使うため、スマートフォンからのアクセスには HTTPS が必要になる。省電力モードなどで端末が要求を拒否・解除した場合や、ブラウザーが未対応の場合もプレイヤーの操作は変わらない。

## 別のタブで作業する場合

再生中に別タブへ移ると、音声を流したまま映像の連続描画を休止する。戻ったときは Web Audio の再生位置に合わせて描画を再開する。一時停止したままタブを移った場合は再生を始めない。連続再生とループも選んだ設定に従う。OS やブラウザーがタブ自体を休止・破棄した場合は再生が続かないことがある。

## テーマカラーの切り替え

動画の読み込みは選択時に始め、映像の準備ができた時点でテーマカラーを切り替える。Firefox で WebGL の初期化中にアニメーションが終わるのを防ぐ。通信に時間がかかった場合は 700 ms を目安に先に色を変える。試写サーバーに対して `node tools/browser-debug/check-video-theme.mjs http://127.0.0.1:4173 --firefox` を実行すると、往復の中間色と視差効果を減らす設定での即時切り替えを検査できる。`--firefox` を省くと Chromium で実行する。

## リピート再生

再生バーの繰り返し矢印を押すか、キーボードの `R` を押すと、オフ → 全体ループ → 単曲ループ → オフの順に切り替わる。

- 全体ループでは再生リストの順に進み、最後の動画が終わると先頭に戻る。自動で切り替わるときは現在の履歴を更新し、全画面表示も維持する。
- 単曲ループでは再生中の動画を先頭から繰り返す。別の動画を手動で選ぶと、選んだ動画を繰り返す。「二度見」はWeb Audioのループ機能で音声を連続させる。「潮待ち線」は演奏済みの音声を使って冒頭から再開する。
- ループ中は再生リストの上に現在のモードを表示する。×で解除すると元の連続再生設定に戻る。ページを読み直すと初期状態のオフに戻る。

## 試写

Node.js 24、WebGL 2 が使える Chromium 系のブラウザーを用意する。Windows では Edge を優先し、`TEST_BROWSER` で実行ファイルを指定できる。ほかの環境では Playwright の Chromium を利用する。「潮待ち線」には FFmpeg（rubberband と libvorbis 対応）と wasm32 対応の Clang、wasm-ld も必要になる。[ツールの設定と検証環境](../generated/recipes/video/README.md) を参照。

リポジトリのルートで実行する。過去の試写版や MP4 は不要。

```sh
npm ci
npm ci --prefix tools/browser-debug
npm run video:prepare
npm run video:verify
npm run video:build
npm run video:preview -- --port 43115 --strictPort
```

- `video:prepare` は楽曲・楽器を検証し、不足分を生成する。続いて各作品のレシピを `var/video-build/` 内の一時ディレクトリで実行し、検証後に試写素材を `var/video-preview/public/video-media/` へコピーする。
- `video:verify` は現在の試写素材と関連楽曲を[作品別マニフェスト](../generated/manifests/video/)と照合する。コンパイラーやブラウザーは使わない。
- `video:build` は照合を再実行し、試写サイトを `var/video-preview/dist/` に出力する。開発中は `npm run video:dev` でプレイヤーの変更を確認できる。

映像の変更後は `npm run video:prepare -- --only double-take` のように作品単位で再生成できる。初回の試写サイト作成には全作品が必要。意図した差分を確認した後の更新方法は[レシピ管理手順](../generated/recipes/video/README.md)にまとめた。

- [動画プレイヤー](http://127.0.0.1:43115/video/)
- [潮待ち線](http://127.0.0.1:43115/video/tidewire/) ・ [まばたきの直前](http://127.0.0.1:43115/video/tidewire/?t=102.6)
- [二度見](http://127.0.0.1:43115/video/double-take/)

同じPCの別のターミナルで `npm run video:check -- http://127.0.0.1:43115` を実行すると、再生、シーク、画質、動画の切り替え、テーマの補間、履歴、連続再生、全体・単曲ループ、画面幅、全画面解除後の余白の色などを確認する。スクリーンショットは `var/video-preview/checks/` に保存する。URLとカタログは `node --test test/video-pages.test.mjs` で単独検査できる。

別タブでの再生は試写サーバーの起動中に `npm run video:check:background -- http://127.0.0.1:43115` で確認できる。専用の一時プロファイルで Chromium のタブを切り替えて、親ページと映像フレームが非表示になったこと、音声信号、経過時間、復帰、一時停止、曲の切り替え、ループを検査する。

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
- `sunvox` は同一オリジンのWebGLプレイヤーを読み込み、`window.movie` を介して音声時計、再生、シーク、音量、画質、後片付けを親アプリに公開する。TIDEWIREの[アダプター](../generated/recipes/video/tidewire/adapter.js)と「二度見」の[実装](../generated/recipes/video/double-take/player.js)がこの契約を使う。`index.html` と画像以外の必須ファイルを `files` に列挙する。

[レシピ](../generated/recipes/video/) と検証用のマニフェストを作品ごとに追加する。動画ページのHTMLは自動で生成される。[Viteプラグイン](../tools/video-pages.mjs) が静的な `/video/<slug>/index.html` を生成する。既定の `npm run build` は `published` のみ参照する。公開作品がないときは音楽側から動画への導線も非表示になる。

## 公開の境界

楽曲とMVの公開判断は別に行う。新作を `review` に追加しても、本番用の一覧には含まれない。

初回は上記の `npm run video:prepare` で素材を用意する。`npm run build` は `published` に明記した作品の配信用ファイルだけを `dist/video-media/` に書き出す。その前に、関連楽曲を含めてサイズとSHA-256を照合する。ファイルが欠けていたり、記録と一致しなかったりした場合はビルドを停止する。

公開済みの版を別の環境で検証するときは、`npm run build -- --published-media-from-site` で本番サイトから同じ配信用ファイルを取得して照合できる。ローカルの試写素材は変更しない。未公開の変更を検証する場合はレシピから生成する。本番反映は [AGENTS.md](../AGENTS.md) の承認手順に従う。
