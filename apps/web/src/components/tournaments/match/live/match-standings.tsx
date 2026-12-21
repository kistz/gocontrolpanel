"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAccountNames } from "@/hooks/tournaments/use-account-names";
import { useNodeLeaderboard } from "@/hooks/tournaments/use-node-leaderboard";
import { hasPermission, OWNER } from "@/lib/competition-permissions";
import { tables } from "@/lib/server-manager";
import { LbEntry, MatchV1, NodeHandle } from "@/lib/server-manager/types";
import { toast } from "sonner";
import { formatRecordTime } from "../../competitions/record-table";

import { IconDownload } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { useTable } from "spacetimedb/react";
import { useMyPermissions } from "../../competitions/permissions/use-competition-access";
import EditEntry from "./edit-entry";

const TOTAL = "total";

// Scores and times that were never set are sent as i32::MIN.
const UNSET = -2147483648;

function ReplayButton({ match, round }: { match: MatchV1; round: number }) {
  const [requested, setRequested] = useState(false);
  const [rows, ready] = useTable(
    tables.matchRoundReplayData({ matchId: match.id, round }),
    { enabled: requested },
  );
  const handled = useRef(false);
  useEffect(() => {
    if (!requested || !ready || handled.current) return;
    handled.current = true;
    const row = rows.find((r) => r.matchId === match.id && r.round === round);
    if (row) {
      const url = URL.createObjectURL(new Blob([new Uint8Array(row.replay)]));
      const link = Object.assign(document.createElement("a"), {
        href: url,
        download: match.name + " round " + round + ".Replay.Gbx",
      });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else toast.error("No replay available for this round");
    setRequested(false);
  }, [requested, ready, rows, match.id, match.name, round]);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={requested}
      onClick={() => {
        handled.current = false;
        setRequested(true);
      }}
    >
      <IconDownload />
      {requested ? "Loading…" : "Replay"}
    </Button>
  );
}

export default function MatchStandings({ match }: { match: MatchV1 }) {
  const canEdit = hasPermission(useMyPermissions(match.parentId), OWNER);
  const node = NodeHandle.MatchV1(match.id);
  const totals = useNodeLeaderboard(node, "standings");
  const rounds = useNodeLeaderboard(node, "raw");
  const [view, setView] = useState(TOTAL);
  const entries = rounds.entries;
  const roundNumbers = [...new Set(entries.map((e) => e.round))].sort(
    (a, b) => a - b,
  );
  const round = view === TOTAL ? null : Number(view);

  const score = (e: LbEntry) => (e.score === UNSET ? "-" : e.score);

  const shown =
    round === null
      ? totals.entries
      : // Players without a position yet are listed last, by time.
        entries
          .filter((e) => e.round === round)
          .sort(
            (a, b) =>
              (a.position || Infinity) - (b.position || Infinity) ||
              (a.time > 0 ? a.time : Infinity) -
                (b.time > 0 ? b.time : Infinity),
          );
  const sorted =
    round === null ? [...shown].sort((a, b) => a.position - b.position) : shown;
  const hasTimes = sorted.some((e) => e.time > 0);
  const name = useAccountNames(sorted.map((e) => e.userId).filter(Boolean));
  const { error, ready } = round === null ? totals : rounds;

  return (
    <Card className="gap-3 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Standings</h2>
        <div className="flex items-center gap-2">
          {round !== null && (
            <ReplayButton
              key={match.id + "-" + round}
              match={match}
              round={round}
            />
          )}
          <Select value={view} onValueChange={setView}>
            <SelectTrigger size="sm" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TOTAL}>Total</SelectItem>
              {roundNumbers.map((r) => (
                <SelectItem key={r} value={r.toString()}>
                  Round {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : !ready ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">No results yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>Player</TableHead>
              {hasTimes && <TableHead className="text-right">Time</TableHead>}
              <TableHead className="text-right">Points</TableHead>
              {canEdit && round !== null && <TableHead className="w-10" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((e) => (
              <TableRow key={`${e.teamId}-${e.userId}-${e.round}`}>
                <TableCell className="tabular-nums text-muted-foreground">
                  {e.position || "-"}
                </TableCell>
                <TableCell className="font-medium">
                  {e.userId ? name(e.userId) : "Team " + e.teamId}
                </TableCell>
                {hasTimes && (
                  <TableCell className="text-right tabular-nums">
                    {formatRecordTime(e.time)}
                  </TableCell>
                )}
                <TableCell className="text-right tabular-nums font-semibold">
                  {score(e)}
                </TableCell>
                {canEdit && round !== null && (
                  <TableCell>
                    <EditEntry
                      matchId={match.id}
                      userId={e.userId}
                      round={e.round}
                      points={e.score === UNSET ? 0 : e.score}
                      position={e.position}
                    />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}
