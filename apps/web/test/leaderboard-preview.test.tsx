import LeaderboardPreview from "@/components/tournaments/competitions/graph/nodes/leaderboard-preview";
import { queryKeys } from "@/lib/api-client/query";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("@/providers/users-provider", () => ({
  useUsers: () =>
    new Map([
      [1, { name: " ", accountId: "account-1" }],
      [2, { name: "Nickname", accountId: "account-2" }],
    ]),
}));
vi.mock("@/hooks/tournaments/use-node-leaderboard", () => ({
  useNodeLeaderboard: () => ({
    ready: true,
    entries: [1, 2, 3].map((userId) => ({
      userId,
      teamId: 0,
      position: userId,
      kind: { tag: "Standing" },
      time: 81488,
      score: -2147483648,
      mapId: 4,
    })),
  }),
}));
it.each([true, false])(
  "shows fallback names in a live preview (raw=%s)",
  (raw) => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.users("nadeo-account-names", ["account-1"]), {
      "account-1": "Resolved player",
    });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <LeaderboardPreview
          node={{ tag: "MonitoringV1", value: 1 }}
          raw={raw}
        />
      </QueryClientProvider>,
    );
    expect(html).toContain(">Resolved player</td>");
    expect(html).toContain(">Nickname</td>");
    expect(html).toContain(">User #3</td>");
    expect(html).toContain(">01:21,488</td>");
    client.clear();
  },
);
