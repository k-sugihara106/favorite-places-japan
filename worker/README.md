# 自動保存の仕組み

Webで登録したテキストはWeb上には表示せず、非公開リポジトリの `knowledge.txt` に自動保存します。

```text
Web (GitHub Pages)
  → Cloudflare Worker（合言葉を確認。GitHubの鍵はここにだけ置く）
    → 非公開リポジトリ favorite-places-knowledge / knowledge.txt
```

公開WebのJavaScriptにGitHubの鍵を置くと誰でも見えてしまうため、鍵はCloudflare WorkerのSecretにだけ置きます。

## 必要なもの

1. 非公開リポジトリ `favorite-places-knowledge`
2. そのリポジトリだけに `Contents: Read and write` を許可した fine-grained token
3. Cloudflareアカウント（無料）とWorker
4. WorkerのSecret: `GITHUB_TOKEN`、`ACCESS_CODE`（Webで入力する合言葉）
5. Workerの変数: `GITHUB_OWNER`、`GITHUB_REPO`、`ALLOWED_ORIGIN`
6. Web側 `app.js` の `KNOWLEDGE_API_URL` にWorkerのURLを設定
