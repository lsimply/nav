import test from "node:test";
import assert from "node:assert/strict";
import {
  setup,
  idOf,
  replaceSetting,
  checkSchema,
  properties,
} from "../scripts/notion.mjs";
import { createHandler } from "../supabase/functions/_shared/server.ts";
import { randomUUID } from "node:crypto";
import { sample } from "../src/sample.ts";
const parent = randomUUID();
const config = {
  NOTION_PARENT_PAGE:
    "https://www.notion.so/Navi-" + parent.replaceAll("-", "") + "?pvs=12",
};
test("父页链接与配置写回", () => {
  assert.equal(idOf(config.NOTION_PARENT_PAGE), idOf(parent));
  assert.throws(() => idOf("https://www.notion.so/"));
  assert.equal(
    replaceSetting(
      "X=x\nNOTION_DATA_SOURCE_ID=\n",
      "NOTION_DATA_SOURCE_ID",
      parent,
    ),
    "X=x\nNOTION_DATA_SOURCE_ID=" + parent + "\n",
  );
  assert.throws(() => checkSchema({ properties: {} }, properties), /Status/);
});
test("建表中断后重试，保留旧编辑和审核状态", async () => {
  const pages = [],
    children = [],
    views = [],
    dbs = {},
    sources = {};
  let interrupt = true;
  const call = async (path, body) => {
    const [key, id] = path.split("/");
    if (path.startsWith("pages/")) return {};
    if (key === "blocks") return { results: children };
    if (key === "databases" && id) return dbs[id];
    if (key === "databases") {
      const database = randomUUID(),
        data = randomUUID();
      children.push({
        id: database,
        child_database: { title: body.title[0].text.content },
      });
      sources[idOf(data)] = {
        id: data,
        parent: { database_id: database },
        properties: Object.fromEntries(
          Object.entries(body.initial_data_source.properties).map(
            ([name, c]) => [name, { ...c, type: Object.keys(c)[0] }],
          ),
        ),
      };
      return (dbs[database] = {
        data_sources: [{ id: data }],
        parent: body.parent,
      });
    }
    if (key === "data_sources" && body) return { results: pages };
    if (key === "data_sources") return sources[id];
    if (path === "pages") {
      if (interrupt && pages.length === 3) throw Error("断网");
      pages.push(body);
      return {};
    }
    if (key.startsWith("views?")) return { results: views };
    if (path === "views") {
      views.push(body);
      return {};
    }
    throw Error(path);
  };
  const run = () => setup(config, call, () => {}, { seed: true });
  await assert.rejects(run(), /断网/);
  interrupt = false;
  pages[1].properties.Status.select.name = "已下架";
  pages[2].properties.Name.title[0].text.content = "原有编辑";
  assert.equal((await run()).inserted, sample.length - 3);
  assert.equal((await run()).inserted, 0);
  assert.equal(pages.length, sample.length);
  assert.equal(views.length, 4);
  assert.equal(children.length, 2);
  assert.equal(pages[1].properties.Status.select.name, "已下架");
  assert.equal(pages[2].properties.Name.title[0].text.content, "原有编辑");
});
test("拒绝在公开页面创建反馈表", async () => {
  await assert.rejects(
    setup(config, async () => ({ public_url: "https://example.org" })),
    /私有页面/,
  );
});
test("本地提交、审核、刷新、下架与联系方式隔离", async (t) => {
  const rows = [];
  const origin = "http://127.0.0.1:4322";
  const handle = createHandler(
    (k) =>
      k === "SITE_ORIGIN" || k === "SITE_ORIGINS"
        ? origin
        : k === "TURNSTILE_SECRET"
          ? ""
          : "demo",
    () => true,
  );
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const data = JSON.parse(init.body);
    if (url.endsWith("/pages")) {
      const p = data.properties;
      p.Name.title[0].plain_text = p.Name.title[0].text.content;
      rows.push(data);
      return Response.json({});
    }
    assert.equal(data.filter.select.equals, "已发布");
    return Response.json({ results: rows });
  });
  const read = async () =>
    (
      await handle("sites")(new Request(origin, { headers: { origin } }))
    ).json();
  const body = new FormData();
  body.set("name", "示例");
  body.set("contact", "私有手机号");
  body.set("url", "example.org");
  const response = await handle("submit")(
    new Request(origin, {
      method: "POST",
      headers: { origin, "content-length": "500" },
      body,
    }),
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await read(), []);
  rows[0].properties.Status.select.name = "已发布";
  const visible = await read();
  assert.equal(visible[0].name, "示例");
  assert.ok(!JSON.stringify(visible).includes("私有手机号"));
  rows[0].properties.Status.select.name = "已下架";
  assert.deepEqual(await read(), []);
});
