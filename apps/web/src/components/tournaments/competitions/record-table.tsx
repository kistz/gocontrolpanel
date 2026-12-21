import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { LbEntry, MapRecordV1 } from "@/lib/server-manager/types";

export function formatRecordTime(ms: number) {
  if (ms <= 0 || ms === 2147483647) return "—";
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor(ms / 1000) % 60;
  return (
    String(minutes).padStart(2, "0") +
    ":" +
    String(seconds).padStart(2, "0") +
    "," +
    String(ms % 1000).padStart(3, "0")
  );
}

type Row = MapRecordV1 | LbEntry;
const unset = -2147483648;
export function RecordTable({
  rows,
  name,
}: {
  rows: readonly Row[];
  name: (id: number) => string;
}) {
  const ranked = rows.some((r) => "position" in r);
  const points = rows.some((r) => "score" in r && r.score !== unset);
  const times = rows.some((r) => r.time > 0 && r.time !== 2147483647);
  const dates = rows.some((r) => r.timestamp);
  const maps = ranked && rows.some((r) => r.mapId > 0);
  const rounds = rows.some((r) => "kind" in r && r.kind.tag === "Round");
  return (
    <div className="min-w-0 [&>[data-slot=table-container]]:max-h-60">
      <Table className="text-xs tabular-nums [&_td]:px-1.5 [&_td]:py-1 [&_th]:h-7 [&_th]:px-1.5">
        <TableHeader className="sticky top-0 bg-popover">
          <TableRow>
            {ranked && <TableHead className="w-8">#</TableHead>}
            <TableHead>Name</TableHead>
            {maps && <TableHead className="text-right">Map</TableHead>}
            {rounds && <TableHead className="text-right">Round</TableHead>}
            {points && <TableHead className="text-right">Pts</TableHead>}
            {times && <TableHead className="text-right">Time</TableHead>}
            {dates && <TableHead className="text-right">Timestamp</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => {
            const entry = "position" in r ? r : undefined;
            const player =
              entry && !entry.userId && entry.teamId
                ? "Team " + entry.teamId
                : name(r.userId);
            return (
              <TableRow key={i}>
                {ranked && (
                  <TableCell className="text-muted-foreground">
                    {entry?.position || "—"}
                  </TableCell>
                )}
                <TableCell
                  className="min-w-24 max-w-48 truncate font-medium"
                  title={player}
                >
                  {player}
                </TableCell>
                {maps && (
                  <TableCell className="text-right">{r.mapId || "—"}</TableCell>
                )}
                {rounds && (
                  <TableCell className="text-right">
                    {entry?.kind.tag === "Round" ? entry.round : "—"}
                  </TableCell>
                )}
                {points && (
                  <TableCell className="text-right">
                    {entry && entry.score !== unset ? entry.score : "—"}
                  </TableCell>
                )}
                {times && (
                  <TableCell className="text-right font-mono">
                    {formatRecordTime(r.time)}
                  </TableCell>
                )}
                {dates && (
                  <TableCell className="text-right text-muted-foreground">
                    {r.timestamp?.toDate().toLocaleString() ?? "—"}
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
