import {
  SiGithub,
  SiYoutube,
  SiNotion,
  SiGmail,
  SiPerplexity,
  SiVercel,
  SiDribbble,
  SiBilibili,
  SiSpotify,
  SiUnsplash,
  SiMdnwebdocs,
  SiWikipedia,
  SiCoursera,
  SiV2Ex,
} from "react-icons/si";
import { useState } from "react";
import type { IconType } from "react-icons";
import { iconOf, type Site } from "../supabase/functions/_shared/catalog";
export const base = import.meta.env.BASE_URL.replace(/\/?$/, "/");
const siteIcons = import.meta.glob<string>(
  "./assets/site-icons/*.{png,svg,ico}",
  {
    eager: true,
    query: "?url",
    import: "default",
  },
);
const icons: Record<string, [IconType | string, string, string?]> = {
  github: [SiGithub, "#17191e"],
  youtube: [SiYoutube, "#ff0033"],
  notion: [SiNotion, "black"],
  gmail: [SiGmail, "#e34437"],
  perplexity: [SiPerplexity, "#168994"],
  vercel: [SiVercel, "black"],
  dribbble: [SiDribbble, "#ee508b"],
  bilibili: [SiBilibili, "#00afe6"],
  spotify: [SiSpotify, "#12bc62"],
  unsplash: [SiUnsplash, "black"],
  mozilla: [SiMdnwebdocs, "black"],
  wikipedia: [SiWikipedia, "black"],
  coursera: [SiCoursera, "#0763ee"],
  google: ["google-color", ""],
  gemini: ["gemini-color", ""],
  claude: ["claude-color", ""],
  deepseek: ["deepseek-color", ""],
  chatgpt: ["openai", "", "#10ad8a"],
  v2ex: [SiV2Ex, "#555555"],
};
function IconImage({
  sources,
  fallback,
}: {
  sources: string[];
  fallback: string;
}) {
  const [attempt, setAttempt] = useState(0);
  const src = sources[attempt];
  return src ? (
    <img
      src={src}
      loading="lazy"
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setAttempt((n) => n + 1)}
    />
  ) : (
    <>{fallback}</>
  );
}
export function Logo({ site: s }: { site: Site }) {
  const hostname = new URL(s.url).hostname;
  const customIcon = iconOf(s.icon);
  const customImage = customIcon.startsWith("https://") ? customIcon : "";
  const customText = customImage ? "" : customIcon;
  const localIcon =
    siteIcons[`./assets/site-icons/${hostname}.png`] ||
    siteIcons[`./assets/site-icons/${hostname}.svg`] ||
    siteIcons[`./assets/site-icons/${hostname}.ico`];
  let host = hostname.split("."),
    id = host.at(-2) || "";
  if (host[0] === "mail") id = "gmail";
  if (host[0] === "gemini") id = "gemini";
  const [Icon, color, bg] = icons[id] || [];
  const autoSources = [
    "https://www.google.com/s2/favicons?domain=" +
      encodeURIComponent(hostname) +
      "&sz=64",
    new URL("/favicon.ico", s.url).href,
  ];
  const sources = [customImage, localIcon, ...autoSources].filter(Boolean);
  const image = (
    <IconImage
      key={sources.join("|")}
      sources={sources}
      fallback={Array.from(s.name)[0]}
    />
  );
  return (
    <span
      className="logo"
      style={customIcon || localIcon ? {} : { color, background: bg }}
    >
      {customText ||
        (customImage || localIcon ? (
          image
        ) : id === "figma" ? (
          <svg viewBox="0 0 20 30">
            <path fill="#f24e1e" d="M10 0H5a5 5 0 000 10h5" />
            <path fill="#ff7262" d="M10 0h5a5 5 0 010 10h-5" />
            <circle fill="#1abcfe" cx="15" cy="15" r="5" />
            <path fill="#a259ff" d="M10 10H5a5 5 0 000 10h5" />
            <path fill="#0acf83" d="M10 20H5a5 5 0 105 5" />
          </svg>
        ) : id === "gmail" ? (
          <svg viewBox="0 0 32 24">
            <path stroke="#4285f4" strokeWidth="6" d="M3 24V4" />
            <path stroke="#34a853" strokeWidth="6" d="M29 24V4" />
            <path
              fill="none"
              stroke="#ea4335"
              strokeWidth="6"
              d="M2 3l14 11L30 3"
            />
          </svg>
        ) : typeof Icon === "string" ? (
          <img
            loading="lazy"
            className={bg ? "invert" : ""}
            src={base + Icon + ".svg"}
            alt=""
          />
        ) : Icon ? (
          <Icon />
        ) : (
          image
        ))}
    </span>
  );
}
