import handler from "vinext/server/fetch-handler";
import { applyEdgeCachePolicy } from "./lib/edgeCache";

export default {
  async fetch(
    request: Request,
    env: unknown,
    ctx: ExecutionContext,
  ): Promise<Response> {
    return applyEdgeCachePolicy(await handler.fetch(request, env, ctx));
  },
};
