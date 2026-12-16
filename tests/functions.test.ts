Deno.env.set("SITE_ORIGIN", "https://example.org");
Deno.env.set(
  "SITE_ORIGINS",
  "https://nav.lyhub.de,https://lsimply.github.io,https://example.org",
);
Deno.env.set("SUPABASE_URL", "https://db.invalid");
Deno.env.set("NOTION_TOKEN", "test");
Deno.env.set("NOTION_DATA_SOURCE_ID", "demo");
Deno.env.set("TELEGRAM_BOT_TOKEN", "test");
const { handler } = await import("../supabase/functions/_shared/edge.ts");
Deno.test("公开目录允许两个站点匿名读取并正确返回 CORS 来源", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (input) => {
    if (String(input).endsWith("/rpc/admit")) return Response.json(true);
    return Response.json({ results: [], has_more: false });
  };
  try {
    for (const origin of [
      "https://nav.lyhub.de",
      "https://lsimply.github.io",
    ]) {
      const response = await handler("sites")(
        new Request("https://backend.invalid/functions/v1/sites", {
          headers: { origin },
        }),
      );
      if (response.status !== 200) throw Error(`匿名目录请求失败：${origin}`);
      if (response.headers.get("Access-Control-Allow-Origin") !== origin)
        throw Error(`CORS 来源不匹配：${origin}`);
      if (response.headers.get("Vary") !== "Origin")
        throw Error("缺少按 Origin 缓存区分");
    }
    const rejected = await handler("sites")(
      new Request("https://backend.invalid/functions/v1/sites", {
        headers: { origin: "https://other.example" },
      }),
    );
    if (rejected.status !== 403) throw Error("未授权来源应被拒绝");
  } finally {
    globalThis.fetch = original;
  }
});
Deno.test("投稿强制待审核、拒绝无效输入、转发反馈并处理限流", async () => {
  let sent = "",
    allowed = true;
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).endsWith("admit")) return Response.json(allowed);
    sent = String(init?.body);
    return Response.json({ ok: true });
  };
  async function request(
    name: "submit" | "feedback",
    fields: Record<string, string>,
    status: number,
  ) {
    const data = new FormData();
    for (const [k, v] of Object.entries(fields)) data.set(k, v);
    const response = await handler(name)(
      new Request("https://example.org", {
        method: "POST",
        headers: { origin: "https://example.org", "content-length": "1024" },
        body: data,
      }),
    );
    if (response.status !== status) throw Error(String(response.status));
  }
  try {
    await request(
      "submit",
      { name: "测试", url: "example.org", Status: "已发布" },
      200,
    );
    if (!sent.includes("待审核") || sent.includes("已发布"))
      throw Error("审核");
    await request("submit", { name: "测试", url: " " }, 400);
    await request(
      "feedback",
      {
        type: "问题",
        description: "界面",
        page_url: "https://example.org",
        user_agent: "web",
        screen_size: "375",
      },
      200,
    );
    if (!sent.includes("screen_size")) throw Error("上下文");
    allowed = false;
    await request("submit", {}, 429);
  } finally {
    globalThis.fetch = original;
  }
});
