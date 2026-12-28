import type {
  MonitoringTargetInput,
  MonitoringTargetV1,
  TabTmMap,
} from "./server-manager/types";

export function orderedTargets(
  rows: readonly MonitoringTargetV1[],
  monitoringId: number,
) {
  return rows
    .filter((t) => t.monitoringId === monitoringId)
    .sort((a, b) => a.position - b.position || a.mapId - b.mapId);
}

export type MapDraft = MonitoringTargetInput & { id: number };

export function mapDrafts(
  targets: readonly MonitoringTargetV1[],
  maps: ReadonlyMap<number, Pick<TabTmMap, "uid">>,
): MapDraft[] | undefined {
  const result: MapDraft[] = [];
  for (const { id, mapId, limit, intervalSeconds } of targets) {
    const map = maps.get(mapId);
    if (!map) return undefined;
    result.push({ id, targetId: id, mapUid: map.uid, limit, intervalSeconds });
  }
  return result;
}

export function targetInputs(
  rows: readonly MapDraft[],
): MonitoringTargetInput[] {
  return rows.map(({ targetId, mapUid, limit, intervalSeconds }) => ({
    targetId,
    mapUid: mapUid.trim(),
    limit,
    intervalSeconds,
  }));
}

export function mapListError(
  rows: readonly MonitoringTargetInput[],
  configuring: boolean,
) {
  if (!configuring && !rows.length)
    return "Keep at least one map on a configured monitor.";
  const seen = new Set<string>();
  for (const [index, row] of rows.entries()) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(row.mapUid))
      return `Enter a valid UID for map ${index + 1}.`;
    if (seen.has(row.mapUid))
      return `Map ${index + 1} repeats a UID already in this list.`;
    seen.add(row.mapUid);
  }
}
