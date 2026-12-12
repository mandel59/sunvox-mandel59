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

今はリポジトリで読むための原稿です。サイトのビルドには本文を含めません。
将来はサイトのデータ生成時に [readMusicNotes](../tools/music-notes.mjs) を呼び出し、曲ごとに記事を参照できます。

```js
const notes = await readMusicNotes();
const note = notes.get(project.path); // ノートがない曲は undefined
```

`note.path` はリポジトリ内の原稿のパス、`note.title` は曲名、`note.markdown` は曲名の見出しを含む本文です。
制作ノートの追加で楽曲のレシピ、配布マニフェスト、公開状態が変わることはありません。
