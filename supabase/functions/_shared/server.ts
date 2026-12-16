import { catalog, notion, urlOf } from "./catalog.ts";
type Route = "sites" | "feedback" | "submit";
export function createHandler(
  env: (key: string) => string,
  localAllow?: (req: Request, route: Route) => boolean,
) {
  const token = env("NOTION_TOKEN"),
    id = env("NOTION_DATA_SOURCE_ID");
  function validate(valid: unknown) {
    if (!valid) throw new RangeError();
  }
  async function allow(req: Request, route: string) {
    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-real-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      "unknown";
    const key = env("SUPABASE_SERVICE_ROLE_KEY");
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(key + route + ip),
    );
    const res = await fetch(env("SUPABASE_URL") + "/rest/v1/rpc/admit", {
      method: "POST",
      headers: {
        apikey: key,
        authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        k: Array.from(new Uint8Array(bytes)).join("-"),
        maximum: route === "sites" ? 30 : 4,
      }),
    });
    if (!res.ok) throw Error();
    return (await res.json()) === true;
  }
  async function post(url: string, body: FormData | object) {
    const form = body instanceof FormData;
    const result = await fetch(url, {
      method: "POST",
      headers: form ? {} : { "Content-Type": "application/json" },
      body: form ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    if (!result.ok) throw Error();
    return result.json();
  }
  const rich = (content: string) => (content ? [{ text: { content } }] : []);
  async function feedback(text: string, file?: File) {
    const bot = env("TELEGRAM_BOT_TOKEN"),
      hook = env("FEISHU_WEBHOOK"),
      source = env("NOTION_FEEDBACK_ID");
    if (bot) {
      const base = "https://api.telegram.org/bot" + bot + "/",
        chat_id = env("TELEGRAM_CHAT_ID");
      await post(base + "sendMessage", {
        chat_id,
        text,
        disable_web_page_preview: true,
      });
      if (file) {
        const f = new FormData();
        f.set("chat_id", chat_id);
        f.set("photo", file, "feedback." + file.type.split("/")[1]);
        await post(base + "sendPhoto", f);
      }
      return;
    }
    if (hook) {
      if (file) {
        const auth = await post(
          "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal",
          {
            app_id: env("FEISHU_APP_ID"),
            app_secret: env("FEISHU_APP_SECRET"),
          },
        );
        const f = new FormData();
        f.set("image_type", "message");
        f.set("image", file);
        const uploaded = await (
          await fetch("https://open.feishu.cn/open-apis/im/v1/images", {
            method: "POST",
            headers: { authorization: "Bearer " + auth.tenant_access_token },
            body: f,
          })
        ).json();
        if (
          !uploaded.data?.image_key ||
          (
            await post(hook, {
              msg_type: "image",
              content: { image_key: uploaded.data.image_key },
            })
          ).code !== 0
        )
          throw Error();
      }
      if (
        (await post(hook, { msg_type: "text", content: { text } })).code !== 0
      )
        throw Error();
      return;
    }
    if (!source) throw Error();
    const children: unknown[] = [
      {
        object: "block",
        type: "paragraph",
        paragraph: { rich_text: rich(text.slice(0, 1900)) },
      },
      {
        object: "block",
        type: "paragraph",
        paragraph: { rich_text: rich(text.slice(1900)) },
      },
    ];
    if (file) {
      const upload = await notion(token, "file_uploads", {
        mode: "single_part",
        filename: "feedback." + file.type.split("/")[1],
        content_type: file.type,
      });
      const f = new FormData();
      f.set("file", file, "feedback." + file.type.split("/")[1]);
      const res = await fetch(
        "https://api.notion.com/v1/file_uploads/" + upload.id + "/send",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + token,
            "Notion-Version": "2025-09-03",
          },
          body: f,
        },
      );
      if (!res.ok) throw Error();
      children.push({
        object: "block",
        type: "image",
        image: { type: "file_upload", file_upload: { id: upload.id } },
      });
    }
    await notion(token, "pages", {
      parent: { type: "data_source_id", data_source_id: source },
      properties: { Name: { title: rich(text.slice(0, 70)) } },
      children,
    });
  }
  return function handler(route: Route) {
    return async (req: Request) => {
      const origins = (env("SITE_ORIGINS") || env("SITE_ORIGIN"))
        .split(",")
        .map((value) => value.trim().replace(/\/$/, ""))
        .filter(Boolean);
      const requestOrigin = req.headers.get("origin") || "";
      const origin = origins.includes(requestOrigin) ? requestOrigin : "";
      const headers = {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers": "apikey,content-type",
        "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
        Vary: "Origin",
        "Cache-Control": "no-store",
      };
      const reply = (status: number, data: unknown = { ok: false }) =>
        Response.json(data, { headers, status });
      if (!origin) return reply(403);
      if (req.method === "OPTIONS") return reply(200);
      if (req.method !== (route === "sites" ? "GET" : "POST"))
        return reply(405);
      try {
        if (!(localAllow ? localAllow(req, route) : await allow(req, route)))
          return reply(429);
        if (route === "sites") return reply(200, await catalog(token, id));
        const size = Number(req.headers.get("content-length"));
        if (!size || size > (route === "submit" ? 24000 : 3200000))
          return reply(413);
        const data = await req.formData();
        function value(k: string, max: number, required = false) {
          const v = data.get(k) || "";
          if (
            typeof v !== "string" ||
            v.length > max ||
            (required && !v.trim())
          )
            throw new RangeError();
          return v.trim();
        }
        const secret = env("TURNSTILE_SECRET");
        if (secret) {
          const verified = await post(
            "https://challenges.cloudflare.com/turnstile/v0/siteverify",
            { secret, response: value("cf-turnstile-response", 2048, true) },
          );
          if (!verified.success) return reply(403);
        }
        const contact = value("contact", 160);
        if (route === "submit") {
          let url;
          try {
            url = urlOf(value("url", 1900, true));
          } catch {
            return reply(400);
          }
          await notion(token, "pages", {
            parent: { type: "data_source_id", data_source_id: id },
            properties: {
              Name: { title: rich(value("name", 80, true)) },
              URL: { url },
              Status: { select: { name: "待审核" } },
              Suggested: { rich_text: rich(value("category", 40)) },
              Description: { rich_text: rich(value("description", 300)) },
              Contact: { rich_text: rich(contact) },
            },
          });
        } else {
          const kind = value("type", 10, true);
          validate(["建议", "问题", "失效链接"].includes(kind));
          const file = data.get("image");
          if (file) {
            if (
              !(file instanceof File) ||
              file.size > 3145728 ||
              !["image/png", "image/jpeg", "image/webp"].includes(file.type)
            )
              return reply(400);
            const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
            validate(
              file.type === "image/png"
                ? bytes[0] === 137 && bytes[1] === 80
                : file.type === "image/jpeg"
                  ? bytes[0] === 255 && bytes[1] === 216
                  : new TextDecoder().decode(bytes.slice(8)) === "WEBP",
            );
          }
          const text = [
            kind,
            value("description", 1500, true),
            contact,
            ...["page_url", "user_agent", "screen_size"].map(
              (k) => k + " = " + value(k, 580, true),
            ),
          ].join("\n");
          await feedback(text, file instanceof File ? file : undefined);
        }
        return reply(200, { ok: true });
      } catch (e) {
        return reply(e instanceof RangeError ? 400 : 502);
      }
    };
  };
}
