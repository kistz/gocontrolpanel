import LeaderboardPreview from "@/components/tournaments/competitions/graph/nodes/leaderboard-preview";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("@/providers/users-provider", () => ({
  useUsers: () =>
    new Map([
      [1, { name: "Resolved player", accountId: "account-1" }],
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
  "shows subscribed names and a missing user fallback in a live preview (raw=%s)",
  (raw) => {
    const html = renderToStaticMarkup(
      <LeaderboardPreview node={{ tag: "MonitoringV1", value: 1 }} raw={raw} />,
    );
    expect(html).toContain(">Resolved player</td>");
    expect(html).toContain(">Nickname</td>");
    expect(html).toContain(">User #3</td>");
    expect(html).toContain(">01:21,488</td>");
  },
);
