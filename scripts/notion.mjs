import { readFile, writeFile, rename } from "node:fs/promises";
import { parseEnv } from "node:util";
import { setTimeout as sleep } from "node:timers/promises";
import { sample } from "../src/sample.ts";
import {
  catalog,
  notion,
  urlOf,
} from "../supabase/functions/_shared/catalog.ts";

export function idOf(value = "") {
  const path = value.trim().split(/[?#]/)[0].replace(/\/$/, "");
  const id = path.match(
    /(?:^|[-/])([a-f0-9]{8}-?[a-f0-9]{4}-?[a-f0-9]{4}-?[a-f0-9]{4}-?[a-f0-9]{12})$/i,
  )?.[1];
  if (!id) throw Error("请核对 Notion 页面链接或 ID");
  return id.replaceAll("-", "").toLowerCase();
}
const text = (content) => [{ type: "text", text: { content } }];
const options = (names) => [...new Set(names)].map((name) => ({ name }));
export const properties = {
  Name: { title: {} },
  URL: { url: {} },
  Category: { select: { options: options(sample.map((s) => s.category)) } },
  Tags: { multi_select: { options: options(sample.flatMap((s) => s.tags)) } },
  Description: { rich_text: {} },
  Icon: { rich_text: {} },
  Featured: { checkbox: {} },
  Order: { number: { format: "number" } },
  Status: {
    select: {
      options: [
        { name: "待审核", color: "yellow" },
        { name: "已发布", color: "green" },
        { name: "已下架", color: "gray" },
      ],
    },
  },
  Suggested: { rich_text: {} },
  Contact: { rich_text: {} },
};
const views = [
  ["待审核", "待审核"],
  ["已发布", "已发布"],
  ["已下架", "已下架"],
  ["首页精选"],
];
export function checkSchema(source, schema) {
  const mismatches = Object.entries(schema)
    .filter(
      ([name, config]) =>
        source.properties?.[name]?.type !== Object.keys(config)[0],
    )
    .map(([name]) => name);
  if (mismatches.length)
    throw Error("请检查列名和类型 " + mismatches.join("、"));
  if (
    schema.Status &&
    schema.Status.select.options.some(
      ({ name }) =>
        !source.properties.Status.select.options.some((o) => o.name === name),
    )
  )
    throw Error("Status 需要待审核、已发布、已下架三个选项");
}
async function all(call, path, body) {
  const rows = [];
  let cursor;
  do {
    const page = await (body
      ? call(path, { ...body, start_cursor: cursor })
      : call(
          path + (cursor ? "&start_cursor=" + encodeURIComponent(cursor) : ""),
        ));
    rows.push(...page.results);
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return rows;
}
export async function setup(config, call, save, { seed = false } = {}) {
  const parent = idOf(config.NOTION_PARENT_PAGE);
  const page = await call("pages/" + parent);
  if (page.in_trash || page.archived || page.public_url)
    throw Error("请指定未公开、未归档的私有页面");
  const children = await all(
    call,
    "blocks/" + parent + "/children?page_size=100",
  );
  async function ensure(key, title, schema) {
    let id = config[key];
    if (!id) {
      const existing = children.filter(
        (c) => c.child_database?.title === title,
      );
      if (existing.length > 1)
        throw Error("父页面存在多个同名数据库，请在 .env 指定数据源 ID");
      const db = existing.length
        ? await call("databases/" + existing[0].id)
        : await call("databases", {
            parent: { type: "page_id", page_id: parent },
            title: text(title),
            initial_data_source: { properties: schema },
          });
      if (db.data_sources?.length !== 1) throw Error("请在 .env 指定 " + key);
      id = db.data_sources[0].id;
    }
    const source = await call("data_sources/" + idOf(id));
    const { Icon: optionalIcon, ...required } = schema;
    checkSchema(source, required);
    const database = await call("databases/" + source.parent.database_id);
    if (
      database.public_url ||
      database.in_trash ||
      !database.parent.page_id ||
      idOf(database.parent.page_id) !== parent
    )
      throw Error("数据库应属于指定的私有父页面，请检查权限");
    if (!config[key]) await save(key, id);
    return source;
  }
  const main = await ensure(
    "NOTION_DATA_SOURCE_ID",
    "简屿 · 网站目录",
    properties,
  );
  const feedback = await ensure("NOTION_FEEDBACK_ID", "简屿 · 私人反馈", {
    Name: { title: {} },
  });
  if (main.id === feedback.id) throw Error("网站目录与反馈表必须独立");
  let inserted = 0;
  if (seed) {
    const known = new Set();
    for (const row of await all(call, "data_sources/" + main.id + "/query", {
      page_size: 100,
    })) {
      const url = row.properties.URL?.url;
      if (url) {
        try {
          known.add(urlOf(url));
        } catch {
          /* ignore incomplete rows */
        }
      }
    }
    for (const [index, s] of sample.entries()) {
      if (known.has(urlOf(s.url))) continue;
      await call("pages", {
        parent: { type: "data_source_id", data_source_id: main.id },
        properties: {
          Name: { title: text(s.name) },
          URL: { url: s.url },
          Category: { select: { name: s.category } },
          Tags: { multi_select: options(s.tags) },
          Description: { rich_text: text(s.description) },
          Featured: { checkbox: s.featured },
          Order: { number: index + 1 },
          Status: { select: { name: "已发布" } },
        },
      });
      inserted++;
    }
  }
  const dbid = main.parent.database_id;
  const current = await all(call, "views?database_id=" + dbid);
  for (const [name, status] of views) {
    if (current.some((v) => v.name === name)) continue;
    const state = {
      property: "Status",
      select: { equals: status || "已发布" },
    };
    await call("views", {
      name,
      type: "table",
      data_source_id: main.id,
      database_id: dbid,
      filter: status
        ? state
        : {
            and: [state, { property: "Featured", checkbox: { equals: true } }],
          },
    });
  }
  return { inserted, id: main.id };
}
export function replaceSetting(raw, key, id) {
  idOf(id);
  const re = new RegExp("^" + key + "=.*$", "m");
  const pair = key + "=" + id;
  return re.test(raw)
    ? raw.replace(re, pair)
    : raw.trimEnd() + "\n" + pair + "\n";
}
async function run() {
  const raw = await readFile(".env", "utf8").catch(() => {
    throw Error("请先复制 .env.example 为 .env");
  });
  const config = { ...parseEnv(raw), ...process.env };
  if (!config.NOTION_TOKEN) throw Error("请在本机 .env 中填写 NOTION_TOKEN");
  const call = async (path, body) => {
    await sleep(370);
    return notion(config.NOTION_TOKEN, path, body);
  };
  let id = config.NOTION_DATA_SOURCE_ID;
  if (process.argv.includes("--setup")) {
    const result = await setup(
      config,
      call,
      async (key, value) => {
        const data = await readFile(".env", "utf8");
        if (parseEnv(data)[key])
          throw Error("配置已变化，停止写入，请重新运行");
        const temp = ".env.notion-" + process.pid;
        await writeFile(temp, replaceSetting(data, key, value), {
          mode: 0o600,
          flag: "wx",
        });
        await rename(temp, ".env");
      },
      { seed: process.argv.includes("--seed") },
    );
    console.log("已连接目录和反馈表，新增 " + result.inserted + " 条示例。");
    id = result.id;
  }
  if (!id)
    throw Error("请填写 NOTION_DATA_SOURCE_ID 或运行 npm run notion:setup");
  const source = await call("data_sources/" + idOf(id));
  const { Icon: optionalIcon, ...required } = properties;
  checkSchema(source, required);
  const visible = await catalog(config.NOTION_TOKEN, source.id);
  console.log("审核通过且有效的网站共 " + visible.length + " 个。");
}
if (import.meta.main)
  run().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
