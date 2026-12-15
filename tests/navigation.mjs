import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import {
  catalog,
  merge,
  urlOf,
  iconOf,
} from "../supabase/functions/_shared/catalog.ts";
test("网址与合并顺序", () => {
  assert.equal(urlOf("a.com"), "https://a.com/");
  assert.throws(() => urlOf("javascript:void(0)"));
  assert.throws(() => urlOf("a b"));
  assert.deepEqual(
    merge([{ url: "a", name: "云端" }], [{ url: "a" }, { url: "b" }]),
    [{ url: "a", name: "云端" }, { url: "b" }],
  );
});
test("图标允许表情和 HTTPS 图片，拒绝脚本和带凭据地址", () => {
  assert.equal(iconOf(" 🐱 "), "🐱");
  assert.equal(
    iconOf("https://example.org/long-brand-icon.png"),
    "https://example.org/long-brand-icon.png",
  );
  for (const value of [
    "javascript:alert(1)",
    "data:image/svg+xml,bad",
    "http://example.org/icon.png",
    "https://user:pass@example.org/icon.png",
  ])
    assert.equal(iconOf(value), "");
});
test("Notion 图标列优先，兼容行图标与无图标条目", async (t) => {
  const row = (name, icon, pageIcon) => ({
    icon: pageIcon,
    properties: {
      Status: { select: { name: "已发布" } },
      Name: { title: [{ plain_text: name }] },
      URL: { url: "https://" + name + ".example.org" },
      ...(icon ? { Icon: { rich_text: [{ plain_text: icon }] } } : {}),
    },
  });
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      results: [
        row("custom", "https://example.org/logo.png", { emoji: "🐱" }),
        row("emoji", "", { emoji: "🐱" }),
        row("auto", ""),
      ],
    }),
  );
  const sites = await catalog("test", "id");
  assert.equal(sites[0].icon, "https://example.org/logo.png");
  assert.equal(sites[1].icon, "🐱");
  assert.equal(sites[2].icon, undefined);
});
test("目录只发布审核后的字段", async (t) => {
  const row = (status) => ({
    properties: {
      Status: { select: { name: status } },
      Name: { title: [{ plain_text: status }] },
      URL: { url: "https://example.org" },
      Contact: "隐藏",
    },
  });
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ results: [row("待审核"), row("已发布")] }),
  );
  let s = await catalog("test", "id");
  assert.equal(s.length, 1);
  assert.equal(s[0].name, "已发布");
  assert.ok(!JSON.stringify(s).includes("隐藏"));
});
test("Postgres 两账号隔离、冲突检查和限流", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;create publication supabase_realtime;insert into auth.users values('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002')",
    );
    await db.exec(
      await readFile("supabase/migrations/20261215000000_navi.sql", "utf8"),
    );
    const value = async (s) =>
      Object.values((await db.query("select " + s)).rows[0])[0];
    await db.exec(
      "set role authenticated; set app.uid='00000000-0000-0000-0000-000000000001'",
    );
    assert.equal(await value("save_library(0,'[]')"), 1);
    assert.equal(await value("save_library(0,'[]')"), -1);
    assert.equal(await value("save_library(1,'[]')"), 2);
    await db.exec("set app.uid='00000000-0000-0000-0000-000000000002'");
    assert.equal(await value("count(*) from libraries"), 0);
    await assert.rejects(db.exec("delete from libraries"));
    await db.exec("reset role;set role service_role");
    for (let i = 0; i < 5; i++)
      assert.equal(await value("admit('test',4)"), i < 4);
  } finally {
    await db.close();
  }
});
