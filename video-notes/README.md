# 映像制作ノート

- [潮待ち線 / TIDEWIRE　まばたきをするのは誰か](tidewire.md)
- [二度見 / DOUBLE TAKE　先に目を閉じるのは白猫](double-take.md)

[動画カタログ](../video/catalog.mjs)の `slug` と同名の Markdown ファイルをここに置く。1行目の `#` が記事のタイトル、`##` が小見出しになる。本文と小見出しに書いた `` `0:08.8` `` のような時刻は、ビルド時にその映像の該当箇所へのリンクになる。秒は2桁で、小数も使える。時刻は映像の長さ未満にする。

プレイヤー上で時刻を押すと、再生中は再生を続け、一時停止中はその場面で止まる。ノートを開いた状態で案内するには動画URLの末尾に `#notes` を付ける。作品ごとにノートは任意で、ビルド対象の作品に対応する記事だけを取り込む。

本文を修正したら `node --test test/video-notes.test.mjs` で確かめ、[試写手順](../video/README.md#試写)に沿ってプレビューを作り直す。

## 使用素材・ツール・エージェント

作品ごとに `video-notes/<slug>.credits.json` を編集する。記入例は[潮待ち線](tidewire.credits.json)と[二度見](double-take.credits.json)。本文の Markdown がない作品でも単独で登録できる。

```json
{
  "materials": [
    {
      "name": "しっぽりアンチックB1",
      "role": "駅名標と隧道の銘板",
      "time": "0:08.8",
      "source": "The Shippori Antique Project Authors",
      "url": "https://fonts.google.com/specimen/Shippori+Antique+B1",
      "license": "SIL Open Font License 1.1",
      "files": ["generated/recipes/video/lettering/tidewire.json"]
    }
  ],
  "tools": [
    { "name": "FontTools", "version": "4.60.1", "role": "字形の抽出" }
  ],
  "agents": [
    { "name": "Codex", "model": "GPT-6.3 Astra xhigh", "role": "映像の構成と実装" }
  ]
}
```

各項目の `name`（名称）と `role`（用途や担当工程）を記載する。カテゴリは省略でき、空のカテゴリは目次にも表示しない。各カテゴリの中では記入順に並ぶ。

| 対象 | 任意の項目 |
| --- | --- |
| 素材 `materials` | `source` に作者や出典、`license` にその素材に限った利用条件、`time` に見返せる場面を本文と同じ形式で書く |
| ツール `tools` | `version` に使用したバージョンを書く |
| エージェント `agents` | `model` にモデル名や推論設定を記録する。同じエージェントでモデルが異なる場合は工程ごとに分けられる |
| 全項目 | `url` は HTTPS の出典リンクか、その作品の関連楽曲の `/play/` URL。`files` はリポジトリのルートからの相対パスの配列 |

素材と制作工程は実際に使用した版に合わせる。利用条件は楽曲、書体など個々の素材について確認できた範囲を明記する。モデル名やバージョンが不明な場合は省略する。

`files` はビルド時に実在を確認し、プレイヤーには渡さない。生成物は Git で管理しているレシピやマニフェストを参照できる。素材のコピーや外部サイトからの取得は行わない。その他の記載は該当作品を含むサイトの画面に表示される。

作品URLの末尾に `#materials`、`#tools`、`#agents` を付けると各欄を直接開ける。追記後は `node --test test/video-notes.test.mjs` と試写ビルドで確認する。
