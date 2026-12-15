import { handler } from "../_shared/edge.ts";
Deno.serve(handler("feedback"));
