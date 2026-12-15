import { useEffect, useRef } from "react";
type Widget = {
  render: (
    node: HTMLElement,
    options: { sitekey: string; size: string },
  ) => string;
  remove: (id: string) => void;
};
export function Turnstile() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id: string;
    const api = () => (window as Window & { turnstile?: Widget }).turnstile;
    const draw = () => {
      if (ref.current && api())
        id = api()!.render(ref.current, {
          sitekey: import.meta.env.PUBLIC_TURNSTILE_KEY,
          size: "flexible",
        });
    };
    let script = document.querySelector<HTMLScriptElement>("#turnstile");
    if (!script) {
      script = document.createElement("script");
      script.id = "turnstile";
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      document.head.appendChild(script);
    }
    if (api()) draw();
    else script.addEventListener("load", draw);
    return () => {
      script.removeEventListener("load", draw);
      if (id) api()?.remove(id);
    };
  }, []);
  return <div ref={ref} />;
}
