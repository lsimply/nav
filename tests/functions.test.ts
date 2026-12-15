Deno.env.set("SITE_ORIGIN", "https://example.org");
Deno.env.set("SUPABASE_URL", "https://db.invalid");
Deno.env.set("NOTION_TOKEN", "test");
Deno.env.set("NOTION_DATA_SOURCE_ID", "demo");
Deno.env.set("TELEGRAM_BOT_TOKEN", "test");
const { handler } = await import("../supabase/functions/_shared/edge.ts");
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
