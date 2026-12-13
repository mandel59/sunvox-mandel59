# 楽曲制作ノート

曲が生まれたきっかけや、音を聴いて決めたことを、曲ごとにMarkdownで残します。
[『二度見 / DOUBLE TAKE』の制作ノート](double-take.md) は、フル版と15秒版で一つの記事を共有する例です。

## 新しいノートを書く

1. [TEMPLATE.md](TEMPLATE.md) をこのフォルダにコピーし、曲を識別できる名前を付けます。例は `double-take.md` です。
2. 先頭の `projects` に対象曲を1行ずつ書きます。各行は半角スペース2個と `- ` で始め、リポジトリのルートからのパスを `/` 区切りで書きます。
3. `#` の見出しに曲名を書き、本文を埋めます。小見出しや順番は自由です。制作時の迷いや、直した前後を聴き比べられる時刻があると、曲を聴きながら読めます。
4. リポジトリのルートで `node --test test/music-notes.test.mjs` を実行し、曲との対応を確認します。

## 曲との対応

手作業で作った曲は [music/](../music/) にあるファイルのパスを使います。

```yaml
---
projects:
  - music/2022-04-17.sunvox
---
```

生成曲は [配布マニフェスト](../generated/manifests/music/) の `path` を使います。
複数の版について一緒に書くときは、同じノートにすべてのパスを並べます。

```yaml
---
projects:
  - generated/music/double-take.sunvox
  - generated/music/double-take-15s.sunvox
---
```

`---` で囲んだ部分には `projects:` と引用符なしのパスのリストだけを書きます。
このフォルダ直下の `.md` ファイルのうち、`README.md` と `TEMPLATE.md` を除くすべてが読み込み対象です。
各プロジェクトに対応するノートは0件または1件です。
タイトルやファイル名が似ていても、別の場所にある曲は別々に扱います。
生成曲のバイナリはGitに含まれないため、本文からはレシピや譜面、Issueへのリンクを使えます。

## サイトとの関係

サイトのデータ生成時に [readMusicNotes](../tools/music-notes.mjs) が対象曲を照合し、タイトルとレンダリング済みの本文を曲のデータに加えます。対象曲を開くと「制作ノート」が表示されます。ノートのない曲にはこのタブは出ません。

本文は Markdown で書きます。リンクは別タブで開き、相対リンクは GitHub の main 上で原稿からの相対位置をたどります。生の HTML と画像埋め込みは無効です。公開してよい内容だけを置いてください。

`npm run dev` で対象曲を選び、本文とリンクを確認できます。楽曲のレシピや配布マニフェストには変更が要りません。

### 聴きどころにリンクする

曲と秒数を組にして指定します。同じ記事を別の版で読んでも、同じ演奏箇所を聴けます。

```md
[フル版 0:30](https://sunvox-projects.ryusei.dev/#file=generated/music/double-take.sunvox&t=30)
[15秒版 0:00](https://sunvox-projects.ryusei.dev/#file=generated/music/double-take-15s.sunvox&t=0)
```

`file` は先頭の `projects` にあるパス、`t` は曲頭からの秒数です。リンクの表示にも版と時刻を含めてください。プレイヤー内では押すとその曲の指定位置から再生します。URLを直接開いたときは再生ボタンを押すまで音は出ません。通常の時刻表記や太字は操作になりません。

## 生成・制作ツール

[tools.json](tools.json) に、曲のファイルパスごとにツールを表示順に記載します。
`music/` と `generated/music/` の曲が対象です。制作ノートがない曲でも登録できます。
ツール名の `name` は必須で、担当工程の `role` と公式サイトへの HTTPS リンク `url` は任意です。

```json
{
  "generated/music/double-take.sunvox": [
    { "name": "Codex", "role": "作曲と SunVox レシピの作成", "url": "https://openai.com/codex/" }
  ]
}
```

登録した曲では「基本情報」と制作ノートの末尾に表示されます。記録がない曲は登録を省略します。
同じ記事を共有する複数の版も個別に登録します。実際に使ったことを確認できるツールだけを挙げてください。
