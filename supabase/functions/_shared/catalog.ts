export type Site = {
  name: string;
  url: string;
  category: string;
  description: string;
  tags: string[];
  featured?: boolean;
  icon?: string;
};
export function iconOf(value: unknown): string {
  if (typeof value !== "string") return "";
  const icon = value.trim();
  if (/^https:\/\//i.test(icon)) {
    try {
      const u = new URL(icon);
      return !u.username && !u.password && icon.length <= 1900 ? u.href : "";
    } catch {
      return "";
    }
  }
  if (/[:/<>]/.test(icon)) return "";
  return icon.slice(0, 24);
}
export function urlOf(value: string) {
  const raw = value.trim();
  if (!raw || /\s/.test(raw)) throw Error("请填写有效网址");
  let u: URL;
  try {
    u = new URL(/^[a-z][\w+.-]*:/i.test(raw) ? raw : "https://" + raw);
  } catch {
    throw Error("请填写有效网址");
  }
  if (
    !["http:", "https:"].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.href.length > 1900
  )
    throw Error("仅支持 HTTP 或 HTTPS 网址");
  return u.href;
}
export function merge(a: Site[], b: Site[]) {
  const seen = new Set<string>();
  return [...a, ...b].filter((s) => !seen.has(s.url) && seen.add(s.url));
}
export async function notion(token: string, path: string, body?: unknown) {
  if (!token) throw Error("Not configured");
  for (let attempt = 0; ; attempt++) {
    const r = await fetch("https://api.notion.com/v1/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Notion-Version": "2025-09-03",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    if (r.status === 429 && attempt < 2) {
      const delay = Math.min(
        15,
        Math.max(1, Number(r.headers.get("retry-after")) || 1),
      );
      await r.body?.cancel();
      await new Promise((resolve) => setTimeout(resolve, delay * 1000));
      continue;
    }
    if (!r.ok) {
      const reason: Record<number, string> = {
        400: "请核对字段和视图参数",
        401: "请核对集成密钥",
        403: "请检查集成的读写权限",
        404: "请检查页面或数据源 ID，并将页面连接到集成",
        429: "请求频繁，请稍后重试",
      };
      throw Error(
        "Notion " +
          r.status +
          " (" +
          path.split(/[/?]/)[0] +
          ") " +
          (reason[r.status] || "请求失败"),
      );
    }
    return r.json();
  }
}
export async function catalog(token: string, id: string) {
  const items: Site[] = [];
  let start_cursor: string | undefined;
  do {
    const data = await notion(token, "data_sources/" + id + "/query", {
      filter: { property: "Status", select: { equals: "已发布" } },
      sorts: [{ property: "Order", direction: "ascending" }],
      start_cursor,
      page_size: 100,
    });
    for (const { properties: p, icon: pageIcon } of data.results) {
      if (p.Status?.select?.name !== "已发布") continue;
      const name = p.Name?.title
        ?.map((t: { plain_text: string }) => t.plain_text)
        .join("")
        .trim();
      if (!name) continue;
      let url;
      try {
        url = urlOf(p.URL.url);
      } catch {
        continue;
      }
      const customIcon = p.Icon || p["图标"];
      const icon =
        iconOf(
          customIcon?.url ||
            customIcon?.rich_text
              ?.map((t: { plain_text: string }) => t.plain_text)
              .join(""),
        ) || iconOf(pageIcon?.emoji || pageIcon?.external?.url);
      items.push({
        name,
        url,
        category: p.Category?.select?.name || "其他",
        description:
          p.Description?.rich_text
            ?.map((t: { plain_text: string }) => t.plain_text)
            .join("") || "",
        tags: p.Tags?.multi_select?.map((t: { name: string }) => t.name) || [],
        featured: !!p.Featured?.checkbox,
        ...(icon ? { icon } : {}),
      });
    }
    start_cursor = data.has_more ? data.next_cursor : undefined;
    if (start_cursor) await new Promise((r) => setTimeout(r, 360));
  } while (start_cursor);
  return merge([], items);
}
