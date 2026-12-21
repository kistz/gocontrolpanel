import { apiRoute, parseQuery, stringList } from "@/lib/api-route";
import { getAccountNames } from "@/lib/api/nadeo";
import { z } from "zod";

export const GET = apiRoute(async ({ query }) => {
  const { ids } = parseQuery(
    query,
    z.object({
      ids: stringList.pipe(z.array(z.string().uuid()).min(1).max(50)),
    }),
  );
  return { data: await getAccountNames(ids) };
});
