import { createHandler } from "./server.ts";
export const handler = createHandler((key) => Deno.env.get(key) || "");
