import { useEffect, useState, useRef } from "react";
import { get, set } from "idb-keyval";
import {
  merge,
  urlOf,
  iconOf,
  type Site,
} from "../supabase/functions/_shared/catalog";
import type { SupabaseClient, User } from "@supabase/supabase-js";
const { PUBLIC_SUPABASE_URL: host, PUBLIC_SUPABASE_KEY: key } = import.meta.env;
export const online = !!(host && key);
const devNotion =
  import.meta.env.DEV && import.meta.env.PUBLIC_LOCAL_NOTION === "1";
export const catalogOnline = devNotion || online;
export async function api(path: string, body?: FormData) {
  if (!catalogOnline)
    throw Error("尚未连接云服务，请先在环境变量中配置 Supabase。");
  const res = await fetch(
    devNotion ? "/__navi/" + path : host + "/functions/v1/" + path,
    {
      method: body ? "POST" : "GET",
      headers: devNotion ? {} : { apikey: key },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    },
  );
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "操作过于频繁，请稍后再试"
        : "服务暂时不可用，请稍后重试",
    );
  return res.json();
}
export function clean(items: unknown): Site[] {
  if (!Array.isArray(items) || items.length > 3000)
    throw Error("收藏数据格式错误");
  return items.map((s) => {
    if (typeof s?.name !== "string" || !s.name.trim())
      throw Error("请填写网站名称");
    return {
      name: s.name.trim().slice(0, 80),
      url: urlOf(s.url),
      category: String(s.category || "未分类").slice(0, 40),
      description: String(s.description || "").slice(0, 300),
      tags: Array.isArray(s.tags) ? s.tags.slice(0, 15).map(String) : [],
      icon: iconOf(s.icon),
    };
  });
}
const guest = "navi-guest-v1";
export function useLibrary(notice: (s: string) => void, defaults: Site[] = []) {
  const [db, setDb] = useState<SupabaseClient>(),
    [user, identify] = useState<User | null>(null),
    [items, show] = useState<Site[]>([]),
    [ready, enable] = useState(false),
    [busy, lock] = useState(false),
    [error, fail] = useState(false),
    [attempt, retry] = useState(0);
  const generation = useRef(0),
    rev = useRef(0),
    saving = useRef(false);
  useEffect(() => {
    if (!online) return;
    let stop = () => {},
      live = true;
    import("@supabase/supabase-js").then(({ createClient }) => {
      if (!live) return;
      const client = createClient(host, key);
      setDb(client);
      const { data } = client.auth.onAuthStateChange((_, u) => {
        identify(u?.user || null);
      });
      stop = () => data.subscription.unsubscribe();
    });
    return () => {
      live = false;
      stop();
    };
  }, []);
  useEffect(() => {
    let live = true;
    generation.current++;
    rev.current = 0;
    enable(false);
    lock(false);
    saving.current = false;
    show([]);
    fail(false);
    const uid = user?.id;
    async function load() {
      if (saving.current) return;
      try {
        let list: Site[],
          version = 0;
        if (uid && db) {
          const { data, error } = await db
            .from("libraries")
            .select("items,revision")
            .eq("owner", uid)
            .maybeSingle();
          if (error) throw error;
          if (data) {
            list = clean(data.items || []);
            version = data.revision || 0;
          } else {
            list = clean(defaults);
            const { data: created, error: createError } = await db.rpc(
              "save_library",
              { expected: 0, payload: list },
            );
            if (createError) throw createError;
            if (created === -1) {
              const { data: latest, error: latestError } = await db
                .from("libraries")
                .select("items,revision")
                .eq("owner", uid)
                .maybeSingle();
              if (latestError) throw latestError;
              list = clean(latest?.items || []);
              version = latest?.revision || 0;
            } else version = created || 1;
          }
        } else {
          const stored = await get<Site[]>(guest);
          const migrated = typeof localStorage !== "undefined" && localStorage.getItem("navi-defaults-v2") === "1";
          if (defaults.length && !migrated) {
            list = clean(defaults);
            if (stored?.length) list = merge(list, clean(stored));
            await set(guest, list);
            if (typeof localStorage !== "undefined") localStorage.setItem("navi-defaults-v2", "1");
          } else list = clean(stored || []);
        }
        if (!live || saving.current || version < rev.current) return;
        rev.current = version;
        show(list);
        enable(true);
        fail(false);
      } catch {
        if (live) fail(true);
      }
    }
    load();
    if (!db || !uid)
      return () => {
        live = false;
      };
    const ch = db
      .channel("library-" + uid)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "libraries",
          filter: "owner=eq." + uid,
        },
        load,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") load();
      });
    window.addEventListener("focus", load);
    return () => {
      live = false;
      window.removeEventListener("focus", load);
      void db.removeChannel(ch);
    };
  }, [db, user?.id, attempt]);
  async function save(input: Site[]) {
    if (!ready || saving.current) throw Error("请等待收藏加载完成");
    const list = clean(input),
      g = generation.current;
    saving.current = true;
    lock(true);
    try {
      if (db && user) {
        const { data, error } = await db.rpc("save_library", {
          expected: rev.current,
          payload: list,
        });
        if (error) throw error;
        if (data === -1) {
          retry((n) => n + 1);
          throw Error("其他设备刚刚修改了收藏，已重新读取，请重试");
        }
        if (g === generation.current) rev.current = data;
      } else await set(guest, list);
      if (g === generation.current) show(list);
    } finally {
      if (g === generation.current) {
        saving.current = false;
        lock(false);
      }
    }
  }
  useEffect(() => {
    if (!user || !ready || busy) return;
    const k = "merge-" + user.id;
    let live = true;
    get(guest)
      .then(async (data) => {
        if (!live || !data?.length || localStorage.getItem(k)) return;
        if (confirm("将本机游客收藏合并到当前账号？相同网址保留云端版本。"))
          await save(merge(items, clean(data)));
        localStorage.setItem(k, "done");
      })
      .catch(() => notice("合并失败，可在设置中重新合并"));
    return () => {
      live = false;
    };
  }, [user?.id, ready]);
  return {
    db,
    user,
    items,
    save,
    ready,
    busy,
    error,
    reload: () => retry((n) => n + 1),
    combine: async () => save(merge(items, clean((await get(guest)) || []))),
  };
}
