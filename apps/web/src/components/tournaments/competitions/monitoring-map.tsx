import type { TabTmMap } from "@/lib/server-manager/types";
import { stripTmTags } from "@/lib/tmtags";

export function MonitoringMapTitle({
  mapId,
  map,
  author,
}: {
  mapId: number;
  map?: Pick<TabTmMap, "name" | "uid">;
  author?: string;
}) {
  return (
    <div className="min-w-0 break-words">
      <strong title={map?.uid}>
        {(map && stripTmTags(map.name).trim()) || "Map " + mapId}
      </strong>
      {map && (
        <p className="text-sm text-muted-foreground">
          by {author} · Map #{mapId}
        </p>
      )}
    </div>
  );
}

export function ScanSummary({
  pages,
}: {
  pages: readonly {
    lastSuccess?: { toDate: () => Date };
    error?: string;
    offset: number;
    count: number;
  }[];
}) {
  if (!pages.length)
    return (
      <p>
        No scheduled scans yet. History can include records from map validation
        and other monitors.
      </p>
    );
  const failures = pages.filter((p) => p.error);
  return (
    <div className="max-h-40 overflow-auto">
      <p>
        {pages.filter((p) => p.lastSuccess).length} / {pages.length} pages
        scanned · {failures.length} {failures.length === 1 ? "error" : "errors"}
      </p>
      {pages.map((p) => (
        <p key={p.offset} className="text-muted-foreground tabular-nums">
          {pages.length > 1 && "Offset " + p.offset + " · "}
          {p.count} records ·{" "}
          {p.lastSuccess?.toDate().toLocaleString() ?? "Pending"}{" "}
          {p.error && <span className="text-destructive">{p.error}</span>}
        </p>
      ))}
    </div>
  );
}
