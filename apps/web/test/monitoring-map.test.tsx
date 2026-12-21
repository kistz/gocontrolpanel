import {
  MonitoringMapTitle,
  ScanSummary,
} from "@/components/tournaments/competitions/monitoring-map";
import {
  RecordTable,
  formatRecordTime,
} from "@/components/tournaments/competitions/record-table";
import {
  leaderboardQuery,
  leaderboardSnapshot,
} from "@/hooks/tournaments/use-node-leaderboard";
import { tables } from "@/lib/server-manager";
import { renderToStaticMarkup } from "react-dom/server";
import { Timestamp } from "spacetimedb";
import { expect, it } from "vitest";
it("shows a readable map name and author while retaining the map ID", () => {
  expect(typeof tables.monitoringMaps).toBe("function");
  const html = renderToStaticMarkup(
    <MonitoringMapTitle
      mapId={7}
      map={{ uid: "abc", name: "$f80Sunset & Sand" }}
      author="Mapper"
    />,
  );
  expect(html).toContain("Sunset &amp; Sand");
  expect(html).not.toContain("$f80");
  expect(html).toContain("by Mapper");
  expect(html).toContain("Map #7");
});
it("keeps the ID visible while the map view loads", () => {
  expect(renderToStaticMarkup(<MonitoringMapTitle mapId={7} />)).toContain(
    "Map 7",
  );
});
it("distinguishes validation records from scheduled coverage", () => {
  const empty = renderToStaticMarkup(<ScanSummary pages={[]} />);
  expect(empty).toContain("map validation");
  expect(empty).not.toContain("0 / 0");
  expect(
    renderToStaticMarkup(
      <ScanSummary
        pages={[
          {
            offset: 0,
            count: 100,
            lastSuccess: Timestamp.fromDate(new Date(0)),
          },
          { offset: 100, count: 0, error: "timeout" },
        ]}
      />,
    ),
  ).toContain("1 / 2 pages scanned · 1 error");
});
it("aligns times across minute boundaries", () => {
  expect(formatRecordTime(9)).toBe("00:00,009");
  expect(formatRecordTime(58435)).toBe("00:58,435");
  expect(formatRecordTime(81488)).toBe("01:21,488");
  expect(formatRecordTime(3600000)).toBe("60:00,000");
  expect(formatRecordTime(-2147483648)).toBe("—");
});
it("renders name, time and timestamp as separate cells", () => {
  const stamp = Timestamp.fromDate(new Date("2026-12-20T14:33:00Z"));
  const html = renderToStaticMarkup(
    <RecordTable
      name={() => "Nick"}
      rows={[{ userId: 1, time: 81488, mapId: 4, timestamp: stamp }]}
    />,
  );
  expect(html).toContain(">Nick</td>");
  expect(html).toContain(">01:21,488</td>");
  expect(html).toContain(">Timestamp</th>");
  expect(html).toContain(stamp.toDate().toLocaleString());
});
it("isolates node and mode when subscription results share the same cache", () => {
  const node = { tag: "MonitoringV1" as const, value: 7 };
  const row = { node, kind: "raw", entries: [], error: undefined };
  const rows = [
    { ...row, node: { tag: "MatchV1" as const, value: 7 } },
    { ...row, kind: "standings" },
    { ...row, node: { ...node, value: 9 } },
    row,
  ];
  expect(leaderboardSnapshot(rows, node, "raw")).toBe(row);
  expect(leaderboardSnapshot(rows, node, "input")).toBeUndefined();
  expect(leaderboardQuery(node, "raw").toSql()).toContain("(9, 7, 'raw')");
});
