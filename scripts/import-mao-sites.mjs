import { sample } from "../src/sample.ts";
import { notion, urlOf } from "../supabase/functions/_shared/catalog.ts";
import { setTimeout as sleep } from "node:timers/promises";

// Run with: node --env-file=.env scripts/import-mao-sites.mjs
// Only add the curated additions; preserve existing edits and review states.
const token = process.env.NOTION_TOKEN;
const id = process.env.NOTION_DATA_SOURCE_ID;
if (!token || !id) throw Error("请配置 Notion 密钥与目录数据源");
const source = await notion(token, "data_sources/" + id);
for (const [name, type] of Object.entries({
  Name: "title",
  URL: "url",
  Category: "select",
  Tags: "multi_select",
  Description: "rich_text",
  Order: "number",
  Status: "select",
})) {
  if (source.properties[name]?.type !== type)
    throw Error("请检查目录字段：" + name);
}
if (!source.properties.Status.select.options.some((s) => s.name === "已发布"))
  throw Error("目录缺少已发布状态");
const canonical = (url) => {
  const u = new URL(urlOf(url));
  return (
    u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/$/, "") + u.search
  );
};
const known = new Set();
let cursor;
let order = 0;
do {
  const page = await notion(token, "data_sources/" + id + "/query", {
    page_size: 100,
    start_cursor: cursor,
  });
  for (const row of page.results) {
    const p = row.properties;
    if (p.URL?.url) known.add(canonical(p.URL.url));
    order = Math.max(order, p.Order?.number || 0);
  }
  cursor = page.has_more ? page.next_cursor : undefined;
  await sleep(370);
} while (cursor);
let inserted = 0;
const text = (content) => [{ type: "text", text: { content } }];
for (const site of sample.slice(20)) {
  if (known.has(canonical(site.url))) continue;
  await notion(token, "pages", {
    parent: { type: "data_source_id", data_source_id: id },
    properties: {
      Name: { title: text(site.name) },
      URL: { url: site.url },
      Category: { select: { name: site.category } },
      Tags: { multi_select: site.tags.map((name) => ({ name })) },
      Description: { rich_text: text(site.description) },
      Order: { number: ++order },
      Status: { select: { name: "已发布" } },
    },
  });
  known.add(canonical(site.url));
  inserted++;
  console.log("已新增：" + site.name);
  await sleep(370);
}
console.log("完成，新增 " + inserted + " 个网站。");
