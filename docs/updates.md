# Updates

`/updates/` はプロジェクトのリリースやサイトの変更を短く残す更新ログ．記事を書くほどではない変更をここに追記する．最新 5 件はホームにも表示される．

データは `content/updates/updates.toml` に `[[update]]` を 1 件ずつ追記する．表示時に日付の新しい順に並べ替えるので，追記する位置は問わない．

```toml
[[update]]
date = "2026-12-11"
title = "babyrite v1.5.0"
link = "https://github.com/m1sk9/babyrite/releases/tag/v1.5.0"
body = "引用の展開を **スレッド** にも対応した．"
```

| キー | 必須 | 説明 |
| --- | --- | --- |
| `date` | ✓ | `"YYYY-MM-DD"` 形式の**文字列**．TOML の日付型にすると並べ替えが文字列比較にならないため，必ず引用符で囲む |
| `title` | ✓ | 一覧に出るタイトル |
| `link` | — | タイトルのリンク先．サイト内パス（`/posts/<slug>/`）または `http` 始まりの URL．外部 URL には `rel="noreferrer noopener"` が付く |
| `body` | — | タイトルの下に出す補足．Markdown を書ける（`/updates/` でのみ表示） |

追加したら `zola serve` で `/updates/` とホームの Updates 節を確認する．
