import { Turnstile } from "./Turnstile";
import { Calendar } from "./Calendar";
import {
  SiGithub as Github,
  SiBaidu,
  SiDuckduckgo,
  SiX,
  SiBilibili,
} from "react-icons/si";
import { dailyLines } from "./daily-lines";
import { useState, useEffect, useRef, type SyntheticEvent } from "react";
import {
  Home,
  Compass,
  Star,
  Settings2,
  Plus,
  MessageCircle,
  Search,
  ChevronDown,
  ChevronRight,
  X,
  Pencil,
  Sun,
  Moon,
  UserRound,
  ArrowUp,
  ArrowDown,
  Mail,
  ArrowLeft,
} from "lucide-react";
import { del, get, set } from "idb-keyval";
import { Logo, base } from "./Logo";
import { merge, urlOf, type Site } from "../supabase/functions/_shared/catalog";
import { useLibrary, api, online, catalogOnline, clean } from "./library";
const engines: Record<string, string> = {
  Google: "https://www.google.com/search?q=",
  百度: "https://www.baidu.com/s?wd=",
   Bing: "https://www.bing.com/search?q=",
  DuckDuckGo: "https://duckduckgo.com/?q=",
};
const tabs = ["起始页", "探索", "我的收藏"],
  themes = ["auto", "light", "dark"];
const fallbackUpdates = [
  {
    date: "2026-12-16",
    title: "支持多个网站来源，公开目录无需登录",
    detail: "Cloudflare 与 GitHub Pages 可共用后端；登录用于收藏云同步。",
    hash: "e37de48",
  },
  {
    date: "2026-12-16",
    title: "修复 Pages 构建环境变量读取",
    detail: "GitHub Pages 构建阶段可读取对应环境中的站点配置。",
    hash: "5d4056c",
  },
  {
    date: "2026-12-16",
    title: "加入 Supabase 登录与云端收藏",
    detail: "支持账号登录、跨设备同步，并完善网站目录与反馈功能。",
    hash: "8e39679",
  },
];
type UpdateItem = { date: string; title: string; hash: string; detail?: string };
const match = (s: Site, q: string) =>
  [s.name, s.url, s.description, s.category, ...s.tags]
    .join(" ")
    .toLowerCase()
    .includes(q.trim().toLowerCase());
export default function App({ initial }: { initial: Site[] }) {
  const [sites, list] = useState(initial),
    [page, view] = useState(0),
    [clock, time] = useState<Date>(),
    [theme, paint] = useState("auto"),
    [hide, toggle] = useState(false),
    [blank, target] = useState(false),
    [engine, choose] = useState("Bing"),
    [query, search] = useState(""),
    [focus, look] = useState(false),
    [selected, pick] = useState(-1),
    [category, filter] = useState(""),
    [tag, label] = useState(""),
    [modal, dialog] = useState(""),
    [editing, edit] = useState<Site>(),
    [toast, tell] = useState(""),
    [err, warn] = useState(""),
    [wait, pending] = useState(false),
    [loginMethod, method] = useState("github"),
    [mail, address] = useState(""),
    [lineIndex, nextLine] = useState(0),
    [customBackground, setCustomBackground] = useState(""),
    [quickLimit, setQuickLimit] = useState(() => typeof localStorage === "undefined" ? 7 : Number(localStorage.getItem("navi-quick-limit") || 7)),
    [backgroundDim, setBackgroundDim] = useState(() => typeof localStorage === "undefined" ? 0 : Number(localStorage.getItem("navi-background-dim") || 0)),
    [backgroundBlur, setBackgroundBlur] = useState(() => typeof localStorage === "undefined" ? 0 : Number(localStorage.getItem("navi-background-blur") || 0)),
    [importMode, setImportMode] = useState<"merge" | "replace">("merge"),
    [removeTarget, setRemoveTarget] = useState<Site>(),
    [updates, setUpdates] = useState<UpdateItem[]>(fallbackUpdates),
    [updatesLoading, setUpdatesLoading] = useState(false),
    [draggingUrl, setDraggingUrl] = useState(""),
    [dropUrl, setDropUrl] = useState(""),
    [shot, image] = useState<File>(),
    [status, report] = useState<"" | "loading" | "error">(""),
    [sort, arrange] = useState(false);
  const defaultFavorites = initial.filter((s) => s.featured);
  const lib = useLibrary(tell, defaultFavorites),
    { db, user, items, save } = lib,
    home = page === 0,
    mine = page === 2,
    source = mine ? items : sites,
    links = blank ? { target: "_blank", rel: "noopener noreferrer" } : {},
    input = useRef<HTMLInputElement>(null),
    pop = useRef<HTMLDialogElement>(null),
    drag = useRef("");
  const featured = sites.filter((s) => s.featured),
    quick = (lib.ready ? (items.length ? items : featured.length ? featured : sites) : []).slice(
      0,
      quickLimit === 0 ? undefined : quickLimit,
    ),
    categories = Array.from(new Set(source.map((s) => s.category))),
    tags = Array.from(
      new Set(
        source
          .filter((s) => !category || s.category === category)
          .flatMap((s) => s.tags),
      ),
    ),
    found = merge(items, sites)
      .filter((s) => match(s, query))
      .slice(0, 5);
  // 快速访问是精选网站的快捷入口，不从下方精选列表中移除原卡片。
  const shown = source
    .filter(
      (s) =>
        (!category || s.category === category) &&
        (!tag || s.tags.includes(tag)) &&
        (home || match(s, query)),
    )
    .slice(0, home ? 8 : undefined);
  async function refresh() {
    if (!catalogOnline) return;
    report("loading");
    try {
      const raw = await api("sites"),
        next = clean(raw).map((s, i) => ({
          ...s,
          featured: !!raw[i].featured,
        }));
      list(next);
      report("");
      void set("public-sites", next).catch(() => {});
    } catch {
      const cached = await get<Site[]>("public-sites").catch(() => null);
      if (cached) list(cached);
      report("error");
    }
  }
  function change(i: number) {
    view(i);
    if (typeof history !== "undefined") {
      const hash = ["home", "explore", "favorites"][i] || "home";
      history.replaceState(null, "", `${location.pathname}${location.search}#${hash}`);
    }
    search("");
    filter("");
    label("");
    arrange(false);
    look(false);
    dialog("");
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const hash = typeof location !== "undefined" ? location.hash.slice(1) : "";
    const restored = { home: 0, explore: 1, favorites: 2 }[hash as "home" | "explore" | "favorites"];
    if (restored !== undefined) view(restored);
  }, []);
  useEffect(() => {
    let live = true,
      objectUrl = "";
    get<Blob>("navi-custom-background")
      .then((blob) => {
        if (!live || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setCustomBackground(objectUrl);
      })
      .catch(() => {});
    return () => {
      live = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, []);
  useEffect(() => {
    let live = true;
    setUpdatesLoading(true);
    fetch("https://gh-proxy.com/https://api.github.com/repos/lsimply/nav/commits?per_page=20", {
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((response) => {
        if (!response.ok) throw Error("GitHub 更新日志请求失败");
        return response.json();
      })
      .then((commits: Array<{ sha: string; commit?: { message?: string; author?: { date?: string } } }>) => {
        if (!live) return;
        const next = commits.map((item) => ({
          hash: item.sha.slice(0, 7),
          title: (item.commit?.message || ""),
          date: (item.commit?.author?.date || "").slice(0, 10),
        })).filter((item) => /[\u3400-\u9fff]/.test(item.title));
        if (next.length) setUpdates(next);
      })
      .catch(() => {})
      .finally(() => { if (live) setUpdatesLoading(false); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    const now = () =>
      time((previous) => {
        const next = new Date();
        return previous &&
          Math.floor(+previous / 60000) === Math.floor(+next / 60000)
          ? previous
          : next;
      });
    now();
    const today = new Date();
    nextLine(
      Math.floor(
        Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) /
          86400000,
      ) % dailyLines.length,
    );
    let timer = setInterval(now, 1000);
    const key = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !pop.current?.open &&
        !["TEXTAREA", "INPUT"].includes(document.activeElement?.tagName || "")
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener("keydown", key);
    paint(document.documentElement.dataset.theme || "auto");
    toggle(localStorage.clock === "off");
    target(localStorage.tab === "new");
    if (new URLSearchParams(location.hash.slice(1)).has("error")) {
      tell("GitHub 登录未完成，请重新尝试");
      history.replaceState(null, "", location.pathname + location.search);
    }
    const savedEngine = localStorage.getItem("navi-engine") || localStorage.engine;
    if (savedEngine && Object.hasOwn(engines, savedEngine)) choose(savedEngine);
    refresh();
    return () => {
      clearInterval(timer);
      document.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => tell(""), 3200);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    warn("");
    image(undefined);
    method("github");
    address("");
    if (modal) pop.current?.showModal();
    else pop.current?.close();
  }, [modal]);
  function setTheme(t: string) {
    paint(t);
    localStorage.setItem("navi-theme", t);
    document.documentElement.dataset.theme = t;
  }
  function add(s?: Site) {
    edit(s);
    dialog(s ? "编辑收藏" : "添加收藏");
  }
  async function act(task: () => Promise<void>, msg = "") {
    try {
      await task();
      tell(msg);
    } catch (e: any) {
      tell(e.message || "保存失败，请重试");
    }
  }
  function star(s: Site) {
    let active = items.some((i) => i.url === s.url);
    if (active && mine) {
      setRemoveTarget(s);
      dialog("确认移除");
      return;
    }
    // 新收藏固定插入第一位；先过滤同网址，保证已有收藏的相对顺序不变。
    const next = active
      ? items.filter((i) => i.url !== s.url)
      : [s, ...items.filter((i) => i.url !== s.url)];
    act(
      () => save(next),
      active ? "已移除收藏" : "已加入我的收藏",
    );
  }
  function move(from: string, to: string) {
    const all = items.length ? items : quick;
    let a = all.findIndex((s) => s.url === from),
      b = all.findIndex((s) => s.url === to);
    if (a < 0 || b < 0 || a === b) return;
    let next = [...all];
    next.splice(b, 0, ...next.splice(a, 1));
    act(() => save(next), "已保存顺序");
  }
  function reorder(s: Site) {
    return {
      draggable: true,
      onDragStart: () => {
        drag.current = s.url;
        setDraggingUrl(s.url);
      },
      onDragEnd: () => {
        drag.current = "";
        setDraggingUrl("");
        setDropUrl("");
      },
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault();
        if (drag.current !== s.url) setDropUrl(s.url);
      },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        if (!drag.current || drag.current === s.url) return;
        move(drag.current, s.url);
        setDropUrl("");
      },
    };
  }
  function go(e: SyntheticEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    let url =
      found[selected]?.url ||
      engines[engine] + encodeURIComponent(query.trim());
    if (
      selected < 0 &&
      /^(https?:\/\/|[^\s/]+\.[a-z]{2,}(?:[/:?#]|$))/i.test(query.trim())
    )
      try {
        url = urlOf(query);
      } catch {
        return tell("网址无效");
      }
    if (blank) window.open(url, "_blank", "noopener");
    else location.assign(url);
  }
  async function submit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (wait) return;
    pending(true);
    warn("");
    const fd = new FormData(e.currentTarget),
      val = (k: string) => String(fd.get(k) || "").trim();
    try {
      if (modal.endsWith("收藏")) {
        const [s] = clean([
          {
            ...editing,
            name: val("name"),
            url: val("url"),
            category: val("category"),
            description: val("description"),
            icon: val("icon"),
          },
        ]);
        if (items.some((i) => i.url === s.url && editing?.url !== i.url))
          throw Error("此网址已收藏");
        if (editing && !items.some((i) => i.url === editing.url))
          throw Error("收藏已变更，请重新打开");
        await save(
          editing
            ? items.map((i) => (i.url === editing.url ? s : i))
            : [s, ...items],
        );
        filter("");
        tell("已保存收藏");
      } else if (modal === "登录") {
        if (!db) throw Error("云端登录尚未配置，当前可使用游客收藏");
        if (loginMethod === "email") {
          if (!mail) {
            const email = val("email");
            const { error } = await db.auth.signInWithOtp({ email });
            if (error) throw error;
            address(email);
            return;
          }
          const { error } = await db.auth.verifyOtp({
            email: mail,
            token: val("otp"),
            type: "email",
          });
          if (error) throw error;
          tell("登录成功");
          dialog("");
          return;
        }
        const { error } = await db.auth.signInWithOAuth({
          provider: "github",
          options: { redirectTo: new URL(base, location.origin).href },
        });
        if (error) throw error;
        return;
      } else if (modal === "账号") {
        const result = await db!.auth.signOut({ scope: "local" });
        if (result.error) throw result.error;
        change(0);
      } else if (modal === "推荐网站" || modal === "意见反馈") {
        if (shot) fd.set("image", shot);
        fd.set("page_url", location.origin + location.pathname);
        fd.set("user_agent", navigator.userAgent);
        fd.set("screen_size", screen.width + "×" + screen.height);
        await api(modal === "推荐网站" ? "submit" : "feedback", fd);
        tell(modal === "推荐网站" ? "已提交，等待审核" : "感谢反馈");
      }
      dialog("");
    } catch (e: any) {
      warn(e.message || "操作失败，请重试");
    } finally {
      pending(false);
    }
  }
  const chips = (
    <div className="chips">
      {["", ...categories].map((c) => (
        <button
          key={c}
          className={c === category ? "on" : ""}
          onClick={() => {
            filter(c);
            label("");
          }}
        >
          {c || "全部"}
        </button>
      ))}
    </div>
  );
  return (
    <>
      <div
        className={"land " + (!home ? "compact" : "")}
        style={{
          backgroundImage: customBackground
            ? `url("${customBackground}")`
            : "url(" + base + "dawn.webp)",
          filter: `brightness(${1 - backgroundDim / 100}) blur(${backgroundBlur}px)`,
        }}
      />
      <a
        className="github-corner"
        href="https://github.com/lsimply/nav"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="在 GitHub 查看简屿 Navi 项目"
        title="在 GitHub 查看项目"
      >
        <Github aria-hidden="true" />
      </a>
      <header>
        <button className="brand" onClick={() => change(0)}>
          <img src={base + "navi.svg"} alt="" />
          Navi
        </button>
        <nav>
          {tabs.map((t, i) => {
            const Icon = [Home, Compass, Star][i];
            return (
              <button
                key={t}
                aria-pressed={page === i}
                onClick={() => change(i)}
              >
                <Icon />
                {t}
              </button>
            );
          })}
        </nav>
        <div className="actions">
          <button title="推荐网站" onClick={() => dialog("推荐网站")}>
            <Plus />
          </button>
          <button
            title="切换主题"
            onClick={() =>
              setTheme(
                getComputedStyle(document.documentElement).colorScheme ===
                  "dark"
                  ? "light"
                  : "dark",
              )
            }
          >
            <Sun className="sun" />
            <Moon className="moon" />
          </button>
          <button title="设置" onClick={() => dialog("偏好设置")}>
            <Settings2 />
          </button>
          <button
            className="login"
            onClick={() => dialog(user ? "账号" : "登录")}
          >
            <UserRound />
            {user ? "账号" : "登录"}
          </button>
        </div>
      </header>
      <main>
        <section className={home ? "hero" : "inner"}>
          {home ? (
            !hide && (
              <div className="clock">
                <h1>
                  {clock?.toLocaleTimeString("zh-CN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: false,
                  }) || "--:--"}
                </h1>
                {clock ? (
                  <Calendar today={clock} />
                ) : (
                  <div className="clock-placeholder" />
                )}
                <button
                  className="daily-line"
                  type="button"
                  title="换一句"
                  aria-label={"换一句：" + dailyLines[lineIndex]}
                  onClick={() => nextLine((n) => (n + 1) % dailyLines.length)}
                >
                  <span>{dailyLines[lineIndex]}</span>
                  {/* <span className="daily-line-next" aria-hidden="true">
                    ↻
                  </span> */}
                </button>
              </div>
            )
          ) : (
            <h1>{tabs[page]}</h1>
          )}
          <form
            className="search"
            onSubmit={home ? go : (e) => e.preventDefault()}
          >
            {home && (
              <label className="engine">
                {engine === "Google" ? (
                  <img src={base + "google-color.svg"} alt="" />
                ) : engine === "Bing" ? (
                  <img src={base + "bing-color.svg"} alt="" />
                ) : engine === "百度" ? (
                  <SiBaidu
                    className="engine-brand baidu-brand"
                    aria-hidden="true"
                  />
                ) : (
                  <SiDuckduckgo
                    className="engine-brand duck-brand"
                    aria-hidden="true"
                  />
                )}
                <ChevronDown size={15} />
                <select
                  aria-label="搜索引擎"
                  value={engine}
                  onChange={(e) => {
                    choose(e.target.value);
                    localStorage.setItem("navi-engine", e.target.value);
                  }}
                >
                  {Object.keys(engines).map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            )}
            <input
              ref={input}
              aria-label="搜索"
              placeholder={home ? "搜索网页或输入网址" : "搜索名称、网址或标签"}
              value={query}
              onChange={(e) => {
                search(e.target.value);
                pick(-1);
              }}
              onFocus={() => look(true)}
              onBlur={() => setTimeout(() => look(false), 180)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  search("");
                  input.current?.blur();
                }
                if (home && ["ArrowDown", "ArrowUp"].includes(e.key)) {
                  e.preventDefault();
                  pick(
                    Math.max(
                      -1,
                      Math.min(
                        found.length - 1,
                        selected + (e.key === "ArrowDown" ? 1 : -1),
                      ),
                    ),
                  );
                }
              }}
            />
            {query && (
              <button type="button" title="清空" onClick={() => search("")}>
                <X />
              </button>
            )}
            <button
              title="搜索"
              onClick={() => !home && input.current?.focus()}
            >
              <Search />
            </button>
            {home && focus && query.trim() && found.length > 0 && (
              <div className="suggest" onMouseDown={(e) => e.preventDefault()}>
                {found.map((s, i) => (
                  <a
                    key={s.url}
                    href={s.url}
                    {...links}
                    className={selected === i ? "on" : ""}
                  >
                    <Logo site={s} />
                    {s.name}
                  </a>
                ))}
              </div>
            )}
          </form>
        </section>
        {lib.error && (
          <button onClick={lib.reload}>收藏加载失败，点此重试</button>
        )}
        {home && (
          <section className="quick">
            <div className="row">
              <h2>快速访问</h2>
              <button onClick={() => arrange(!sort)}>
                <Pencil />
                {sort ? "完成" : "编辑"}
              </button>
            </div>
            <div className="shortcuts">
              {!lib.ready && <div className="quick-loading" aria-live="polite">正在读取收藏…</div>}
              {quick.map((s, i) => (
                <div
                  key={s.url}
                  className={`${draggingUrl === s.url ? "is-dragging" : ""} ${dropUrl === s.url ? "drop-target" : ""}`}
                  {...reorder(s)}
                >
                  <a
                    href={s.url}
                    {...links}
                    draggable={false}
                    onClick={(e) => {
                      if (sort) {
                        e.preventDefault();
                        if (items.length) add(s);
                        else star(s);
                      }
                    }}
                  >
                    <Logo site={s} />
                    <span>{s.name}</span>
                  </a>
                  {sort && (
                    <div className="arrows">
                      <button
                        title="前移"
                        disabled={!i}
                        onClick={() => move(s.url, quick[i - 1].url)}
                      >
                        <ArrowUp />
                      </button>
                      <button
                        title="后移"
                        disabled={i === quick.length - 1}
                        onClick={() => move(s.url, quick[i + 1].url)}
                      >
                        <ArrowDown />
                      </button>
                    </div>
                  )}
                </div>
              ))}
              <button onClick={() => add()}>
                <span className="logo plus">
                  <Plus />
                </span>
                添加
              </button>
            </div>
            {sort && (
              <p className="hint">
                {items.length
                  ? "拖动卡片调整顺序；前 7 个会显示在首页快速访问"
                  : "点击收藏精选网站，调整顺序会将这些网站保存至个人收藏"}
              </p>
            )}
          </section>
        )}
        <section className={"directory " + (home ? "" : "browse")}>
          <div className="row">
              <h2>
                {home ? "精选网站" : mine ? "个人分类" : "网站分类"}
                {home && status === "loading" && (
                  <span className="loading-spinner" role="status" aria-label="正在加载目录" />
                )}
              </h2>
            {home && chips}
            <button
              onClick={() =>
                mine ? add() : home ? change(1) : dialog("推荐网站")
              }
            >
              {mine ? "添加收藏" : home ? "查看全部" : "推荐网站"}
              {home ? <ChevronRight /> : <Plus />}
            </button>
          </div>
          {mine && (
            <p className="hint">
              拖动收藏卡片调整顺序；排在前 7 位的收藏会显示在首页“快速访问”。拖动时不会打开网站。
            </p>
          )}
          {status === "error" && (
            <button
              className="hint"
              onClick={refresh}
            >
              目录更新失败，已保留现有内容 · 重试
            </button>
          )}
          <div className="content">
            {!home && <aside>{chips}</aside>}
            <div className="min-w-0 flex-1">
              {!home && tags.length > 0 && (
                <div className="tags">
                  {tags.map((t) => (
                    <button
                      key={t}
                      className={tag === t ? "on" : ""}
                      onClick={() => label(tag === t ? "" : t)}
                    >
                      # {t}
                    </button>
                  ))}
                </div>
              )}
              <div className="cards">
                {shown.map((s) => {
                  const active = items.some((i) => i.url === s.url);
                  return (
                    <article
                      key={s.url}
                      className={`${draggingUrl === s.url ? "is-dragging" : ""} ${dropUrl === s.url ? "drop-target" : ""}`}
                      {...(mine ? reorder(s) : {})}
                    >
                      <a href={s.url} {...links} draggable={false}>
                        <Logo site={s} />
                        <div className="min-w-0">
                          <b>{s.name}</b>
                          <small title={s.description || new URL(s.url).hostname}>
                            {s.description || new URL(s.url).hostname}
                          </small>
                        </div>
                      </a>
                      <button
                        title={active ? "取消收藏" : "收藏 " + s.name}
                        disabled={!lib.ready || lib.busy}
                        onClick={() => star(s)}
                      >
                        <Star className={active ? "gold" : ""} />
                      </button>
                      {mine && (
                        <button
                          className="modify"
                          title="编辑收藏"
                          onClick={() => add(s)}
                        >
                          <Pencil />
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
              {!shown.length && (
                <div className="empty">
                  {mine && !items.length ? (
                    <>
                      <Star />
                      {lib.ready ? "暂无收藏" : "正在读取收藏…"}
                      <button onClick={() => change(1)}>去探索</button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        filter("");
                        search("");
                        label("");
                      }}
                    >
                      没有匹配的网站，清除筛选
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
      <footer>
        © 2026 简屿 Navi{" "}
        <a
          className="github-link"
          href="https://x.com/audawang"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="访问 X 上的 @audawang"
          title="X · @audawang"
        >
          <SiX aria-hidden="true" />
          {/* <span>X</span> */}
        </a>
        <a
          className="github-link"
          href="https://space.bilibili.com/595794474"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="访问哔哩哔哩个人空间"
          title="哔哩哔哩"
        >
          <SiBilibili aria-hidden="true" />
          {/* <span>哔哩哔哩</span> */}
        </a>
        <button onClick={() => dialog("更新日志")}>更新日志</button>
        <button onClick={() => dialog("使用说明")}>使用说明</button>
        <button onClick={() => dialog("版权与 DMCA")}>版权与 DMCA</button>
        <button onClick={() => dialog("隐私政策")}>隐私政策</button>
        <button data-slot="sponsor" onClick={() => dialog("赞助合作")}>
          赞助合作
        </button>
      </footer>
      <button
        className="feedback"
        title="意见反馈"
        onClick={() => dialog("意见反馈")}
      >
        <MessageCircle />
      </button>
      <dialog
        className={modal === "登录" ? "login-dialog" : undefined}
        ref={pop}
        aria-label={modal}
        onCancel={() => dialog("")}
        onClick={(e) => {
          if (e.target === pop.current) dialog("");
        }}
      >
        <form
          key={modal}
          onSubmit={submit}
          onPaste={(e) => {
            if (modal === "意见反馈" && e.clipboardData.files[0])
              image(e.clipboardData.files[0]);
          }}
        >
          <div className="row">
            <h2>{modal}</h2>
            <button type="button" title="关闭" onClick={() => dialog("")}>
              <X />
            </button>
          </div>
          {(modal.endsWith("收藏") || modal === "推荐网站") && (
            <>
              <label>
                网站名称
                <input
                  name="name"
                  required
                  maxLength={80}
                  defaultValue={
                    editing && modal !== "推荐网站" ? editing.name : ""
                  }
                />
              </label>
              <label>
                网站地址
                <input
                  name="url"
                  required
                  maxLength={1900}
                  placeholder="https://"
                  defaultValue={modal === "推荐网站" ? "" : editing?.url}
                />
              </label>
              <label>
                分类
                <input
                  name="category"
                  list="cat"
                  maxLength={40}
                  placeholder="输入或选择分类"
                  defaultValue={modal === "推荐网站" ? "" : editing?.category}
                />
              </label>
              <datalist id="cat">
                {Array.from(
                  new Set(
                    (modal === "推荐网站" ? sites : [...items, ...sites]).map(
                      (i) => i.category,
                    ),
                  ),
                ).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </datalist>
              {modal !== "推荐网站" && (
                <label>
                  自定义图标
                  <input
                    name="icon"
                    maxLength={1900}
                    defaultValue={editing?.icon}
                    placeholder="表情或 HTTPS 图片链接，留空自动获取"
                  />
                </label>
              )}
              <label>
                {modal === "推荐网站" ? "推荐理由" : "简介"}
                <input
                  name="description"
                  maxLength={300}
                  defaultValue={
                    modal === "推荐网站" ? "" : editing?.description
                  }
                />
              </label>
              {modal === "添加收藏" && (
                <small className="hint">
                  添加后可在“我的收藏”中拖动排序，排在前 7 位的会显示在首页“快速访问”。
                </small>
              )}
            </>
          )}
          {modal === "意见反馈" && (
            <>
              <div className="flex gap-4">
                {["建议", "失效链接", "问题"].map((t, i) => (
                  <label key={t}>
                    <input
                      type="radio"
                      name="type"
                      value={t}
                      defaultChecked={!i}
                    />{" "}
                    {t}
                  </label>
                ))}
              </div>
              <textarea
                required
                name="description"
                maxLength={1500}
                rows={4}
                placeholder="描述问题，可直接粘贴截图"
              />
              <label>
                截图（PNG、JPEG 或 WebP，限 3 MB）
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => image(e.target.files?.[0])}
                />
              </label>
              {shot && (
                <button type="button" onClick={() => image(undefined)}>
                  移除 {shot.name} ×
                </button>
              )}
              <small>提交时将附带页面地址、浏览器信息和屏幕尺寸。</small>
            </>
          )}
          {["意见反馈", "推荐网站"].includes(modal) && (
            <>
              <input
                name="contact"
                placeholder="联系方式（选填）"
                maxLength={160}
              />
              {!catalogOnline && <small>尚未连接云服务，当前无法提交。</small>}
            </>
          )}
          {modal === "登录" &&
            (online ? (
              <>
                <p className="login-intro">收藏随你走，在每台设备接着用。</p>
                <div
                  className="login-methods"
                  role="group"
                  aria-label="登录方式"
                >
                  <button
                    type="button"
                    disabled={wait}
                    aria-pressed={loginMethod === "github"}
                    onClick={() => {
                      method("github");
                      warn("");
                    }}
                  >
                    <Github size={18} />
                    GitHub
                  </button>
                  <button
                    type="button"
                    disabled={wait}
                    aria-pressed={loginMethod === "email"}
                    onClick={() => {
                      method("email");
                      warn("");
                    }}
                  >
                    <Mail size={18} />
                    邮箱验证码
                  </button>
                </div>
                {loginMethod === "github" ? (
                  <div className="login-provider">
                    <Github size={30} />
                    <p>使用 GitHub 账号继续</p>
                    <small>授权完成后，自动返回本站</small>
                  </div>
                ) : mail ? (
                  <div className="login-email">
                    <p>
                      验证码已发送至 <strong>{mail}</strong>
                    </p>
                    <label>
                      邮箱验证码
                      <input
                        key={mail}
                        name="otp"
                        autoComplete="one-time-code"
                        inputMode="numeric"
                        required
                        maxLength={10}
                        placeholder="输入邮件中的验证码"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={wait}
                      className="login-back"
                      onClick={() => {
                        address("");
                        warn("");
                      }}
                    >
                      <ArrowLeft size={14} />
                      更换邮箱 / 重新发送
                    </button>
                  </div>
                ) : (
                  <div className="login-email">
                    <label>
                      电子邮箱
                      <input
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        placeholder="you@example.com"
                      />
                    </label>
                    <small>无需密码，我们会发一封验证码邮件给你。</small>
                  </div>
                )}
              </>
            ) : (
              <p>尚未配置云端登录。你仍可在此浏览器保存、导入和导出收藏。</p>
            ))}
          {modal === "账号" && <p>{user?.email}</p>}
          {modal === "确认移除" && removeTarget && (
            <div className="confirm-removal">
              <p>确定要从收藏夹移除「{removeTarget.name}」吗？</p>
              <div className="actions">
                <button onClick={() => { setRemoveTarget(undefined); dialog(""); }}>取消</button>
                <button className="danger" onClick={() => {
                  const target = removeTarget;
                  setRemoveTarget(undefined);
                  dialog("");
                  act(() => save(items.filter((item) => item.url !== target.url)), "已移除收藏");
                }}>移除收藏</button>
              </div>
            </div>
          )}
          {modal === "更新日志" && (
            <div className="changelog">
              {updatesLoading && <p className="hint">正在通过 GitHub 加速镜像获取更新…</p>}
              {updates.map((item) => (
                <article key={item.hash}>
                  <time dateTime={item.date}>{item.date}</time>
                  <b>{item.title}</b>
                  {item.detail && <p>{item.detail}</p>}
                  {/* <a
                    href={`https://github.com/lsimply/nav/commit/${item.hash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    查看 GitHub 提交
                  </a> */}
                </article>
              ))}
              <a
                href="https://github.com/lsimply/nav"
                target="_blank"
                rel="noopener noreferrer"
              >
                查看全部更新
              </a>
            </div>
          )}
          {modal === "使用说明" && (
            <div className="usage-guide">
              <section>
                <h3>搜索与访问</h3>
                <p>在首页输入关键词搜索网页，或切换搜索引擎后直接提交。点击网站卡片即可打开，设置中可以选择是否在新标签页打开。</p>
              </section>
              <section>
                <h3>收藏与快速访问</h3>
                <p>点击星标收藏网站。进入“我的收藏”后可拖动卡片调整顺序，排在前面的收藏会显示在首页“快速访问”。</p>
              </section>
              <section>
                <h3>游客与登录</h3>
                <p>不登录也可以浏览目录和使用本地收藏。登录后，收藏可以在不同设备之间同步；游客收藏也可以在设置中导出或导入。</p>
              </section>
              <section>
                <h3>设置与反馈</h3>
                <p>在偏好设置中可以修改主题、背景、快速访问数量、搜索引擎和收藏数据。发现失效网站或有新网站推荐，可以使用页面底部的反馈入口。</p>
              </section>
            </div>
          )}
          {modal === "偏好设置" && (
            <div className="settings-groups">
              <section className="settings-group">
                <h3>外观</h3>
              <label>
                外观
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  {themes.map((t, i) => (
                    <option key={t} value={t}>
                      {["跟随系统", "浅色", "深色"][i]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                自定义背景（图片保存在本机浏览器，最大 8 MB）
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      if (!file.type.startsWith("image/") || file.size > 8_000_000)
                        throw Error("请选择 8 MB 以内的图片");
                      await set("navi-custom-background", file);
                      if (customBackground.startsWith("blob:"))
                        URL.revokeObjectURL(customBackground);
                      setCustomBackground(URL.createObjectURL(file));
                    } catch (e: any) {
                      warn(e.message || "背景保存失败");
                    }
                    e.currentTarget.value = "";
                  }}
                />
              </label>
              {customBackground && (
                <button
                  type="button"
                  onClick={async () => {
                    await del("navi-custom-background");
                    if (customBackground.startsWith("blob:"))
                      URL.revokeObjectURL(customBackground);
                    setCustomBackground("");
                  }}
                >
                  恢复默认山景背景
                </button>
              )}
              <label>
                背景遮罩：{backgroundDim}%
                <input type="range" min="0" max="50" step="5" value={backgroundDim} onChange={(e) => { const v = Number(e.target.value); setBackgroundDim(v); localStorage.setItem("navi-background-dim", String(v)); }} />
              </label>
              <label>
                背景模糊：{backgroundBlur}px
                <input type="range" min="0" max="12" step="1" value={backgroundBlur} onChange={(e) => { const v = Number(e.target.value); setBackgroundBlur(v); localStorage.setItem("navi-background-blur", String(v)); }} />
              </label>
              </section>
              <section className="settings-group">
                <h3>首页行为</h3>
              <label>
                默认搜索引擎
                <select value={engine} onChange={(e) => { choose(e.target.value); localStorage.setItem("navi-engine", e.target.value); }}>
                  {Object.keys(engines).map((n) => <option key={n}>{n}</option>)}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={!hide}
                  onChange={() => {
                    localStorage.clock = hide ? "on" : "off";
                    toggle(!hide);
                  }}
                />{" "}
                显示日期与时间
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={blank}
                  onChange={() => {
                    localStorage.tab = blank ? "same" : "new";
                    target(!blank);
                  }}
                />{" "}
                在新标签页打开网站
              </label>
              <label>
                快速访问数量
                <select value={quickLimit} onChange={(e) => { const v = Number(e.target.value); setQuickLimit(v); localStorage.setItem("navi-quick-limit", String(v)); }}>
                  <option value="5">5 个</option><option value="7">7 个</option><option value="9">9 个</option><option value="0">全部收藏</option>
                </select>
              </label>
              </section>
              <section className="settings-group">
                <h3>收藏数据</h3>
              <button
                type="button"
                disabled={!lib.ready}
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(
                    new Blob([JSON.stringify(items)], {
                      type: "application/json",
                    }),
                  );
                  a.download = "navi-bookmarks.json";
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
                }}
              >
                导出收藏
              </button>
              <label>
                导入方式
                <select value={importMode} onChange={(e) => setImportMode(e.target.value as "merge" | "replace")}>
                  <option value="merge">合并导入（保留现有收藏）</option>
                  <option value="replace">覆盖导入（替换现有收藏）</option>
                </select>
              </label>
              <label>
                导入 JSON 收藏
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      if (file.size > 5000000) throw Error("文件过大");
                      const imported = clean(JSON.parse(await file.text()));
                      if (importMode === "replace" && !window.confirm("覆盖后将替换现有收藏，确定继续吗？")) return;
                      await save(importMode === "merge" ? merge(items, imported) : imported);
                      dialog("");
                      tell(importMode === "merge" ? "已合并收藏" : "已覆盖收藏");
                    } catch {
                      warn("导入失败，请检查文件与连接");
                    }
                  }}
                />
              </label>
              {user && (
                <button
                  type="button"
                  onClick={() =>
                    lib
                      .combine()
                      .then(() => dialog(""))
                      .catch(() => warn("合并失败"))
                  }
                >
                  合并本机游客收藏
                </button>
              )}
              </section>
              <section className="settings-group settings-about">
                <h3>关于</h3>
                <p>简屿 Navi · 本地设置只保存在当前浏览器。</p>
                <a href="https://github.com/lsimply/nav" target="_blank" rel="noopener noreferrer">查看 GitHub 项目</a>
              </section>
            </div>
          )}
          {modal === "隐私政策" && (
            <p>
              游客收藏保存在本机浏览器，清除数据会丢失。登录后收藏由 Supabase
              按账号保存。网页搜索会将关键词提交给所选引擎。投稿与反馈仅在提交时发送给站点维护者，联系方式不会公开。请勿上传敏感截图。
            </p>
          )}
          {["版权与 DMCA", "赞助合作"].includes(modal) && (
            <>
              <p>
                {modal === "赞助合作"
                  ? "欢迎洽谈明确标注的赞助合作。"
                  : "本站仅提供外链与原创简介，商标归各权利人所有。如需下架，请附上相关链接、权属证明和联系方式。"}
              </p>
              {import.meta.env.PUBLIC_CONTACT_EMAIL ? (
                <a href={"mailto:" + import.meta.env.PUBLIC_CONTACT_EMAIL}>
                  {import.meta.env.PUBLIC_CONTACT_EMAIL}
                </a>
              ) : (
                <button type="button" onClick={() => dialog("意见反馈")}>
                  联系维护者
                </button>
              )}
            </>
          )}
          {import.meta.env.PUBLIC_TURNSTILE_KEY &&
            ["推荐网站", "意见反馈"].includes(modal) && <Turnstile />}
          {err && <p role="alert">{err}</p>}
          {modal !== "确认移除" && <button
            className="primary"
            disabled={
              wait ||
              (modal === "登录" && online && !db) ||
              (!catalogOnline && ["意见反馈", "推荐网站"].includes(modal)) ||
              !!(shot && shot.size > 3145728)
            }
          >
            {wait
              ? "请稍候…"
              : modal.endsWith("收藏")
                ? "保存"
                : modal === "账号"
                  ? "退出登录"
                  : modal === "登录" && online
                    ? loginMethod === "github"
                      ? "使用 GitHub 登录"
                      : mail
                        ? "验证并登录"
                        : "发送验证码"
                    : modal === "推荐网站"
                      ? "提交审核"
                      : modal === "意见反馈"
                        ? "提交反馈"
                        : "完成"}
          </button>}
          {modal === "登录" && online && (
            <small className="login-footnote">
              仅用于同步个人收藏，你也可以继续以游客身份浏览。
            </small>
          )}
        </form>
      </dialog>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
