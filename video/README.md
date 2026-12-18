# Ryusei Video

[潮待ち線](https://sunvox-projects.ryusei.dev/video/tidewire/) と [二度見](https://sunvox-projects.ryusei.dev/video/double-take/) を再生するためのWebアプリ。楽曲プレイヤーは `/play/`、動画プレイヤーは `/video/`。通常動画の作品別 URL では同じ React アプリを読み込む。[VR シアター](vr/README.md) は `/video/vr/` から独立して開ける。再生リストは通常のリンクなので、別タブで開く操作、URLのコピー、戻る・進むに対応する。

## 制作クレジットとチャプター

作品名の下から「使用素材」「ツール」「エージェント」を個別に開ける。素材の時刻を押すと再生・一時停止の状態を保ってその場面に移動する。「使用素材に戻る」で選んだ素材に戻れる。[映像の書体](../generated/recipes/video/README.md#映像内の文字)の著作権表示と原文は、各書体のライセンス名から開ける。

[制作ノートの原稿とクレジットの登録方法](../video-notes/README.md)はリポジトリで管理する。アプリには各作品のクレジットだけを取り込む。

「潮待ち線」では一覧の見出しを押すと「沿線の風景」と「楽曲の構成」を選べる。選択した目次で一覧、現在の章、シークバーの目盛りが変わり、時刻と再生状態は維持される。「楽曲の構成」は楽曲版と MV 版に共通する 14 セクション。最初の 13 区間は各 8 秒、最後は 1:44 から終了までの 12 秒。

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
- [VR シアター](http://127.0.0.1:43115/video/vr/) ・ [潮待ち線 3D のクジラ](http://127.0.0.1:43115/video/vr/?film=tidewire&view=ride&t=75.3)

同じPCの別のターミナルで `npm run video:check -- http://127.0.0.1:43115` を実行すると、再生、シーク、画質、動画の切り替え、テーマの補間、履歴、連続再生、全体・単曲ループ、画面幅、全画面解除後の余白の色などを確認する。スクリーンショットは `var/video-preview/checks/` に保存する。URLとカタログは `node --test test/video-pages.test.mjs` で単独検査できる。

別タブでの再生は試写サーバーの起動中に `npm run video:check:background -- http://127.0.0.1:43115` で確認できる。専用の一時プロファイルで Chromium のタブを切り替えて、親ページと映像フレームが非表示になったこと、音声信号、経過時間、復帰、一時停止、曲の切り替え、ループを検査する。

## 作品とプレイヤーの共通インターフェース

[作品の定義](scene-contract.ts) に沿って、各作品の `film.json` に音源、映像ごとの描画モジュール、画面比率と目次を記述する。[再生処理](scene-runtime.mjs) は選んだ映像のモジュールだけを読み込む。映像の切り替え中も音声と時計を保ち、切り替え先の準備ができるまで元の映像を表示する。

再生中に作品を替えると、通常動画も VR シアターも映像の準備と並行して先頭の音声ブロックを準備する。停止中に開いた作品は再生操作まで音源を開かない。通常動画では親ページが定義を読み、同一オリジンの iframe に定義と音源の取得方法を渡す。再生位置、音量、出力は新しい作品側で設定する。

[音源の再利用](scene-sources.mjs)は同一ページ内に限る。定義の URL と内容が一致するときに、処理済みの短い音源と、処理途中の音源の先頭部分を各1件、各8 MiBまで保持する。途中の音源は再開に必要なワーカーも最長30秒保持する。再利用時も音声と映像用の特徴量は先頭から同じ順序で読み出す。

「潮待ち線」の3D版は海、車体、クジラ、その他の材質に描画プログラムを分ける。対応環境では `KHR_parallel_shader_compile` でリンク完了を待ってから切り替える。待機中に別の作品を選択した場合は不要になったプログラムを破棄する。

[操作の定義](control-contract.ts) で映像の選択、設定、目次、アクションを宣言する。[共通の操作処理](scene-controls.ts) が現在の映像と鑑賞・試写のモードに応じて UI の項目を決める。アクションは選択中のモジュールの `resolveAction` が返す設定変更やシークを検証してから実行する。`reviewActions` は試写モードでだけ表示・実行できる。試写指定は公開対象の選定に影響しない。

型の整合性は `deno check --no-config video/scene-contract.ts video/scene-controls.ts generated/recipes/video/tidewire/controls.ts` で確認できる。

## 潮待ち線の再生と検証

3D 版では歯車の「再生設定」から場面転換を選べる。[星の絞りを選んだ状態で開く](http://127.0.0.1:43115/video/tidewire/?view=ride&t=75.3&choice.transition=iris)。候補を選んでも再生位置は変わらない。「リンクをコピー」は映像と、既定値から変更した項目を含む。選択項目もアクションもないときは歯車で画質を直接変更する。

[潮待ち線の試写モードを開く](http://127.0.0.1:43115/video/tidewire/?view=ride&t=75.3&review=1)と、3D 版の「再生設定」に「次の切替を再生」が加わる。切替の 1.6 秒前から再生し、続けて押すと次へ進む。起動時に `review=1` を URL から取り除き、作品や映像を切り替えても試写を続ける。再読み込みで通常の鑑賞に戻る。共有リンクに試写指定は含まれない。

右上の **2D / 3D** で[平面版](http://127.0.0.1:43115/video/tidewire/?t=75.3)と[空間版](http://127.0.0.1:43115/video/tidewire/?view=ride&t=75.3)を切り替える。空間版は停止中もドラッグで見回せる。「正面に戻す」で初期の向きに戻る。最初に 3D で開いた場合はクジラの場面を表示し、再生を押すと冒頭の車窓から始まる。

[作品のレシピ](../generated/recipes/video/tidewire/recipe.mjs)が両版をまとめた `film.json` を出力する。2D は [WASM と WebGL の平面描画](../generated/recipes/video/tidewire/flat.mjs)、3D は [空間描画](../generated/recipes/video/tidewire/ride.mjs)を読み込む。「沿線の風景」は両版とも[映像のカット表](../generated/recipes/video/tidewire/journey.mjs)に合わせた 13 章。0:44 の坑口手前から 1:08 の海上へのつなぎまでを一続きとし、1:48 のタイトル演出から「終着」とする。

目盛りと再生中の移動先はカットの開始時刻。停止中に章を選ぶと、2D では柱が横切る 0:08、0:24、1:28、1:36 とまばたきの 1:44 は 0.2 秒後、終幕はタイトルが読める 1:50 を表示する。3D では暗転が明ける 1 秒後を表示する。「楽曲の構成」では停止中も各区間の開始時刻に移動する。

[共通の音声処理](scene-audio.mjs)は再生操作で[音源](../generated/recipes/video/tidewire/audio.mjs)を開き、再生位置の 0.7 秒先までそろうと再生を始める。先読みの目標は約 6 秒で、既存のワーカーは 1.28 秒ずつ返す。再生済みの区間は保持する。遠くへ進めるときは残響を保つため、その位置まで順に処理する。2D と 3D を切り替えても同じ音声と時計を使う。

既存の試写素材を使って描画だけを検証する場合、環境変数 `TIDEWIRE_MEDIA` に検証済みの `video-media/tidewire` ディレクトリを指定して `npm run video:prepare` を実行できる。`portal.sunvox`、`scene.wasm`、`sunvox.wasm`、`sound-worker.js` の 4 ファイルをハッシュ照合して再利用する。これらの元ソースを変更した場合は変数を外し、通常の手順で再生成する。

## 二度見の再生と検証

通常プレイヤーでは、映像の右上で **2D / 3D** を選ぶ。[平面版](http://127.0.0.1:43115/video/double-take/?t=3.52)と[立体版](http://127.0.0.1:43115/video/double-take/?view=cats&t=3.52)は同じ再生位置・音量・ループ設定を保って切り替わる。通常画面の 3D は舞台を正面から見た単眼表示。

[film.json](../generated/recipes/video/double-take/film.json) に縦長の 2 表現と共通音源を記載した。[ホスト](scene-runtime.mjs)が選んだモジュールだけを読み、[通常版のアダプター](../generated/recipes/video/shared/player.js)が `window.movie` に `views`、`setView(id)`、`read().view` を追加する。切り替えでは iframe を作り直さない。共有リンクは 3D の選択を `?view=cats` で保持する。

[元の書き出し](https://github.com/mandel59/sunvox-mandel59/issues/111) と同じく、再生を押すとワーカー内のSunVox Libが48 kHzのステレオで2周演奏する。残響がなじんだ2周目を1本のAudioBufferに保持する。シークやリプレイの際は同じバッファを参照する。レベル表示はこの音声から1秒あたり30回の実効値を計算する。

描画時にWeb Audioの出力位置を32拍の振り付けに換算する。目、手足、しっぽ、ロゴを独立して動かし、床と網点はWebGL 2のシェーダーで描く。固定の輪郭と文字は起動時に一度だけテクスチャにする。元の30 fpsに対し、再生時は毎秒最大60コマで描画する。画質の自動設定は端末のピクセル比に追従し、1080pは1080×1920になる。

```sh
node tools/browser-debug/check-double-take.mjs http://127.0.0.1:43115 /path/to/workspace/var/double-take
```

第2引数のフォルダーにある `double-take-15s.f32` と出力デバイスに渡す前のPCMをSHA-256で照合する。また、`shot0.png`、`shot34.png`、`shot132.png`、`shot191.png`、`shot439.png` と同じ時刻を描画し、360×640でRGBの平均絶対差を測定する。元データを持たない環境では第2引数を省略し、通し再生と描画だけを検査できる。

[切替テスト](../tools/browser-debug/check-video-views.mjs) は `npm run video:check` から実行する。2D だけを開いたときのリクエスト、同時刻での往復、再生中の音声ノードの開始回数、モバイル幅での 3D 直行と復帰を検査する。

## 動画の追加

`vr` と `index` は予約済み。VR シアターにも表示する作品は `kind: "sunvox"` と `scene: "film.json"` を指定し、`files` にも `film.json` を登録する。通常動画の「VRシアター」リンクと上映作品の一覧に同じ条件を適用する。

[カタログ](catalog.mjs) の `review` に、重複しない英小文字・数字・ハイフンの `slug`、和英タイトル、作者、関連楽曲のパス、秒数、形式、テーマ4色、秒数と名前の組で表したチャプターを登録する。縦長の動画には `portrait: true` を付ける。空のチャプター配列も使える。全作品に `poster.webp` と `thumb.webp` を用意する。縦動画では余白用に `backdrop.webp` も用意する。「二度見」では全画面解除時にぼかしが消えるのを防ぐため、ポスターと同じフレームからぼかした背景を事前に生成する。

- `mp4` は `movie.mp4` をHTMLのvideo要素で再生する。
- `sunvox` は同一オリジンのWebGLプレイヤーを読み込み、`window.movie` を介して音声時計、再生、シーク、音量、画質、後片付けを親アプリに公開する。「潮待ち線」と「二度見」は[共通のホスト](../generated/recipes/video/shared/player.js)でこの契約を使う。`index.html` と画像以外の必須ファイルを `files` に列挙する。

[レシピ](../generated/recipes/video/) と検証用のマニフェストを作品ごとに追加する。動画ページのHTMLは自動で生成される。[Viteプラグイン](../tools/video-pages.mjs) が静的な `/video/<slug>/index.html` を生成する。既定の `npm run build` は `published` のみ参照する。公開作品がないときは音楽側から動画への導線も非表示になる。

## Ubuntu 24.04 での CI 検証

[GitHub Actions](../.github/workflows/ci.yml) はチェックアウトしたレシピから全作品を生成し、公開対象だけをサイトに組み込む。新しい作品や映像が本番サイトに存在しなくても検証できる。Ubuntu 24.04 x64 と Node.js 24 で次の手順を使う。

```sh
npm ci
sh scripts/install_sunvox_lib.sh
npm ci --prefix tools/browser-debug
(cd tools/browser-debug && npx playwright install --with-deps chromium)
sudo apt-get update
sudo apt-get install -y --no-install-recommends clang-18 lld-18 ffmpeg
TIDEWIRE_CLANG=clang-18 TIDEWIRE_LD=wasm-ld-18 npm run video:prepare -- --ubuntu-ci
npm run video:verify -- --ubuntu-ci
npm run build -- --ubuntu-ci
npm run licenses:check:dist
```

CI の素材は `var/video-ci/video-media/` に置く。試写素材や本番サイトからの再利用、公開用マニフェストの更新は行わない。通常の試写とデプロイでは `--ubuntu-ci` を付けず、公開用のサイズと SHA-256 を検証する。

FFmpeg による映像用音源、Clang による WASM、Chromium による WebP の一部は環境によってバイト列が変わる。[Ubuntu 用の照合値](../tools/ubuntu-video.mjs) は差が出たファイルごとに公開版と Ubuntu 版のサイズと SHA-256 を対で記録する。それ以外は楽曲を含めて公開用マニフェストと一致する必要がある。公開版の値が変わった場合も検証は止まる。変更時は両環境で再生成し、差分と再現性を確認してから該当する対を更新する。CI の出力を公開用マニフェストに転記しない。

## 公開の境界

楽曲とMVの公開判断は別に行う。新作を `review` に追加しても、本番用の一覧には含まれない。

初回は上記の `npm run video:prepare` で素材を用意する。`npm run build` は `published` に明記した作品の配信用ファイルだけを `dist/video-media/` に書き出す。その前に、関連楽曲を含めてサイズとSHA-256を照合する。ファイルが欠けていたり、記録と一致しなかったりした場合はビルドを停止する。

公開済みの版を別の環境で検証するときは、`npm run build -- --published-media-from-site` で本番サイトから同じ配信用ファイルを取得して照合できる。ローカルの試写素材は変更しない。未公開の変更を検証する場合はレシピから生成する。本番反映は [AGENTS.md](../AGENTS.md) の承認手順に従う。
