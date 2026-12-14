# SunVox Video

[制作 #115](https://github.com/mandel59/sunvox-mandel59/issues/115) のローカル試写版。楽曲プレイヤーは `/`、動画プレイヤーは `/video/`。どの個別URLでも同一のReactアプリを読み込む。再生リストは通常のリンクなので、別タブで開く操作、URLのコピー、戻る・進むに対応する。

## 試写

リポジトリのルートで通常の依存関係とブラウザーテスト用の依存関係を準備する。ChromiumはWindowsのEdge、PlaywrightのChromium、または `TEST_BROWSER` で指定した実行ファイルを使う。

```sh
npm ci
npm run browser:debug:install
npm run video:prepare -- /path/to/workspace/var
npm run video:build
npm run video:preview -- --port 43115 --strictPort
```

引数を省略した場合は現在のリポジトリの `var/` が入力。以下のローカル素材が必要になる。

- `tidewire-mv/portal/sunvox-continuous/` の単体HTMLと `player/`。映像、SunVox Lib、音源は既存の分割版から取得。静止画は単体版のWebGL描画から取り出す。
- `double-take/release/Double-Take-15s.mp4`。縦動画をそのまま使用し、サムネイルは既存の `src/double-take.jpg` から取り出す。

試写用素材は `var/video-preview/public/video-media/`、試写サイトは `var/video-preview/dist/` に置く。これらを本番サイトへ転送しない。開発中は `npm run video:dev` でコード変更を確認できる。楽曲側の生成ファイルがまだない場合は先に `npm run generated:build` を実行する。

- [動画プレイヤー](http://127.0.0.1:43115/video/)
- [潮待ち線](http://127.0.0.1:43115/video/tidewire/) ・ [まばたきの直前](http://127.0.0.1:43115/video/tidewire/?t=102.6)
- [二度見](http://127.0.0.1:43115/video/double-take/)

同じPCの別のターミナルで `npm run video:check -- http://127.0.0.1:43115` を実行すると、再生、シーク、画質、動画の切り替え、テーマの補間、履歴、連続再生、画面幅などを確認する。スクリーンショットは `var/video-preview/checks/` に保存する。URLとカタログは `node --test test/video-pages.test.mjs` で単独検査できる。

## 動画の追加

[カタログ](catalog.mjs) の `review` に、重複しない英小文字・数字・ハイフンの `slug`、和英タイトル、作者、関連楽曲のパス、秒数、形式、テーマ4色、秒数と名前の組で表したチャプターを登録する。縦長の動画には `portrait: true` を付ける。空のチャプター配列も使える。全作品に `poster.webp` と `thumb.webp` を用意する。

- `mp4` は `movie.mp4` をHTMLのvideo要素で再生する。
- `sunvox` は同一オリジンに置いた信頼できるWebGLプレイヤーを読み込む。[アダプター](tidewire-adapter.js) は音声時計、再生、シーク、音量、画質、後片付けを親アプリに公開する。作品を切り替えると前の再生処理を終了する。

動画ごとのHTMLを手で書く必要はない。[Viteプラグイン](../tools/video-pages.mjs) が静的な `/video/<slug>/index.html` を生成する。既定の `npm run build` は `published` のみ参照する。公開作品がないときは音楽側から動画への導線も非表示になる。

## 公開の境界

楽曲とMVは公開判断が別。現在の2本は試写用である。公開対象が決まった時点で、許可されたファイルだけを `public/video-media/<slug>/` に用意し、`published` に登録する。Viteは `public/` 全体をコピーするため未公開の素材を置かない。サイトの本番反映は [AGENTS.md](../AGENTS.md) の承認手順に従う。
