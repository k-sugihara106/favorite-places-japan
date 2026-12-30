// Cloudflare Worker: Webで登録したテキストを、非公開GitHubリポジトリへ自動保存する。
// 必要なSecret（Cloudflare側にだけ置く。コードやWebには書かない）:
//   GITHUB_TOKEN  … 非公開リポジトリだけに Contents: Read and write を許可した fine-grained token
// 必要な変数:
//   GITHUB_OWNER  … 例: k-sugihara106
//   GITHUB_REPO   … 例: favorite-places-knowledge
//   ALLOWED_ORIGIN … 例: https://k-sugihara106.github.io

const FILE_PATH = "knowledge.txt";

function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

function json(env, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(env) },
  });
}

const toBase64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders(env) });
    if (request.method !== "GET" && request.method !== "POST") return json(env, { error: "method not allowed" }, 405);
    if (request.headers.get("Origin") !== env.ALLOWED_ORIGIN) {
      return json(env, { error: "origin not allowed" }, 403);
    }

    const api = `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${FILE_PATH}`;
    const headers = {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "favorite-places-knowledge-worker",
      "Content-Type": "application/json",
    };

    // ナレッジを読み取ってWebサイトへ返す
    if (request.method === "GET") {
      const current = await fetch(api, { headers });
      if (current.status === 404) return json(env, { text: "" });
      if (!current.ok) return json(env, { error: "GitHubの確認に失敗しました" }, 502);
      const data = await current.json();
      const bytes = Uint8Array.from(atob((data.content || "").replace(/\n/g, "")), (c) => c.charCodeAt(0));
      return json(env, { text: new TextDecoder().decode(bytes) });
    }

    const { text } = await request.json().catch(() => ({}));
    if (typeof text !== "string" || text.length > 500000) {
      return json(env, { error: "text is required" }, 400);
    }

    // 既存ファイルがあればSHAを取得する（更新に必要）
    let sha;
    const current = await fetch(api, { headers });
    if (current.ok) sha = (await current.json()).sha;
    else if (current.status !== 404) return json(env, { error: "GitHubの確認に失敗しました" }, 502);

    const saved = await fetch(api, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: "Update knowledge.txt from the website",
        content: toBase64(text),
        ...(sha ? { sha } : {}),
      }),
    });
    if (!saved.ok) return json(env, { error: "GitHubへの保存に失敗しました" }, 502);
    return json(env, { ok: true });
  },
};
