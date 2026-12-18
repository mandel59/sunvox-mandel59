# MVレシピの管理

「潮待ち線」と「二度見」の試写と配信に使うソース。楽曲の制作記録は [#115](https://github.com/mandel59/sunvox-mandel59/issues/115) と [#111](https://github.com/mandel59/sunvox-mandel59/issues/111) を参照。プレイヤーの画面と再生リストは [video/](../../../video/) で管理する。[試写手順](../../../video/README.md#試写) はリポジトリのルートで実行する。

| 作品 | レシピと入力 | 出力の照合 |
| --- | --- | --- |
| 潮待ち線 | [recipe.mjs](tidewire/recipe.mjs) が [MV用編集](tidewire/portal-mix.mjs) と [Web版ビルド](tidewire/web-mv/build.mjs) を実行する。配布版の `tidewire.sunvox` とリポジトリ内の `Sea.ogg` を使用する。 | [tidewire.json](../../manifests/video/tidewire.json) |
| 二度見 | [recipe.mjs](double-take/recipe.mjs) が [film.json](double-take/film.json)、[2D](double-take/flat.mjs) と [3D](double-take/cats.mjs) の描画コード、[共通音源](double-take/audio.mjs)とワーカーを用意する。サイトの `double-take-15s.sunvox` と SunVox Lib を共用する。2D のサムネイルには [ジャケット](../../../src/double-take.jpg)、3D には 0.23 秒の舞台を使う。 | [double-take.json](../../manifests/video/double-take.json) |

「潮待ち線」の関連楽曲へのリンクは配布版を指す。映像に同期する音源は別の `portal.sunvox` で、マニフェストの `assets` に含む。映像は [C++](tidewire/web-mv/scene.cpp) と [シェーダー](tidewire/print.frag) を使う。[Web版の個別検査](tidewire/web-mv/README.md#ソースからの再現) と [旧版の映像書き出し](tidewire/README.md#再現) も参照。

「二度見」の [legacy/poster.cjs](double-take/legacy/poster.cjs) は旧MP4版とジャケットの制作時の原本。改行も含めて保存した。元の実行環境、Windowsフォント、`@napi-rs/canvas`、`var/double-take/release/Double-Take-15s.wav` などに依存する。Web版の生成には使わない。

## 映像内の文字

Web版は描画に必要な輪郭だけを読み込む。「潮待ち線」は HTML に、「二度見」は `atlas.js` にパスを埋め込み、起動時に `Path2D` でテクスチャに描く。通常の試写やビルドにはフォントのインストールも外部通信も不要。

| 部分 | 書体 | データ |
| --- | --- | --- |
| 潮待ち線の和文タイトル | [しっぽり明朝B1 ExtraBold](https://fonts.google.com/specimen/Shippori+Mincho+B1) | [和文タイトルと看板](lettering/tidewire.json) |
| 潮待駅の駅名標、柱と潮待隧道の銘板 | [しっぽりアンチックB1](https://fonts.google.com/specimen/Shippori+Antique+B1) | 同上 |
| DOUBLE TAKE | [Bowlby One](https://fonts.google.com/specimen/Bowlby+One) | [英字と和文のロゴ](lettering/double-take.json) |
| 二度見の和文ラベル | [Zen Maru Gothic Black](https://fonts.google.com/specimen/Zen+Maru+Gothic) | 同上 |

TIDEWIRE の英字は引き続き [図形で描く](tidewire/coast.h)。旧書き出し版と既存ジャケットは対象外。書体の[著作権表示とライセンス](lettering/OFL.txt)は各作品の「使用素材」から読める。

字形を変更するときだけ、FontTools 4.60.1 を入れた Python 3.10 以降で `python generated/recipes/video/lettering/outline.py` を実行する。スクリプトは [Google Fonts の固定リビジョン](https://github.com/google/fonts/tree/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl) から必要な TTF を `var/mv-fonts/` にキャッシュし、SHA-256 を検証する。出力は上記の JSON 2点。書体を変更した場合はクレジットも確認する。

## 環境

検証環境は Windows、Node.js 24.24.0、FFmpeg 9.1（rubberband、libvorbis）、Clang と LLD 23.1.1、Playwright 1.60.0、Edge 159.0.4402.55。静止画の生成には SwiftShader を使い、再生時は各ブラウザーの WebGL 2 で描画する。

`clang` と `wasm-ld` を PATH から呼び出せない場合は、環境変数または Git 管理外の `var/video-tools.env` に実行ファイルの場所を指定する。後者は `npm run video:prepare` が読む。汎用の `lld` を指定すると wasm モードを使う。

```dotenv
TIDEWIRE_CLANG=C:/path/to/bin/clang.exe
TIDEWIRE_LD=C:/path/to/bin/wasm-ld.exe
```

## 照合と更新

1. `npm run video:prepare` で全作品、または `npm run video:prepare -- --only tidewire` で1作品を生成する。既存の試写素材へのコピーは対象の全作品が検証に通った後に始まる。
2. 差が出たらレシピ、素材、ツールのバージョンを確認する。ブラウザーや描画エンジンの違いで WebP が変わる場合もある。意図しない差分はマニフェストに取り込まない。
3. 変更を確認した作品だけ `npm run video:prepare -- --only tidewire --update-manifest` で再生成して記録を更新する。`npm run video:verify` と `npm run video:build` を実行し、試写と `npm run video:check` で確認する。
4. レシピと JSON の差分を一緒にレビューする。マニフェストの `project` は関連楽曲、`assets` は配信用ファイルの一覧。各項目にパス、SHA-256、バイト数を記録する。通常の `generated:build` とサイトの楽曲用マニフェストは独立している。

## 作品の追加

[カタログ](../../../video/catalog.mjs) の `review` に登録し、`generated/recipes/video/<slug>/recipe.mjs` に `prepare({ video, output, work, page, save })` を実装する。作業用ファイルは `work`、[必須ファイル](../../../tools/video-pages.mjs) は `output` に置く。`page` は作品ごとに分離した Playwright ページで、`save` は WebP のデータURLを保存する。初回は `--only <slug> --update-manifest` で検証記録を作る。

生成物は `var/` に置き、コミットしない。静的サイトのビルドではレシピとマニフェストのソースディレクトリを除外する。試写用の登録、公開用の選定、本番へのデプロイはそれぞれ別に扱う。
