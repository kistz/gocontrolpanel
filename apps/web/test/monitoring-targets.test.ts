import {
  mapDrafts,
  mapListError,
  orderedTargets,
  targetInputs,
} from "@/lib/monitoring-targets";
import { procedures } from "@/lib/server-manager";
import { expect, it } from "vitest";

const first = {
  id: 1,
  monitoringId: 5,
  mapId: 30,
  position: 1,
  limit: 0,
  intervalSeconds: 30,
};
const second = {
  ...first,
  id: 2,
  mapId: 10,
  position: 2,
  limit: 50,
  intervalSeconds: 60,
};
const maps = new Map([
  [30, { uid: "first" }],
  [10, { uid: "second" }],
]);

it("uses the monitor's positions without mutating shared subscription rows", () => {
  const rows = [second, { ...first, monitoringId: 6 }, first];
  expect(orderedTargets(rows, 5)).toEqual([first, second]);
  expect(rows[0]).toBe(second);
  expect(
    orderedTargets(
      [
        { ...first, position: 0 },
        { ...second, position: 0 },
      ],
      5,
    ).map((t) => t.mapId),
  ).toEqual([10, 30]);
});
it("waits for every map before preparing a full replacement", () => {
  expect(
    mapDrafts([first, second], new Map([[10, { uid: "second" }]])),
  ).toBeUndefined();
});
it("keeps target IDs and settings with their slots and omits local keys when saving", () => {
  expect(procedures.monitoringTargetsSet).toBeDefined();
  const [a, b] = mapDrafts([first, second], maps)!;
  const targets = targetInputs([
    b,
    { ...a, mapUid: " new-uid " },
    { ...a, id: -1, targetId: undefined, mapUid: "extra" },
  ]);
  expect(targets).toStrictEqual([
    { targetId: 2, mapUid: "second", limit: 50, intervalSeconds: 60 },
    { targetId: 1, mapUid: "new-uid", limit: 0, intervalSeconds: 30 },
    { targetId: undefined, mapUid: "extra", limit: 0, intervalSeconds: 30 },
  ]);
  expect(mapListError(targets, false)).toBeUndefined();
});
it("rejects duplicate or malformed UIDs and protects the last configured map", () => {
  const [a, b] = mapDrafts([first, second], maps)!;
  expect(
    mapListError(targetInputs([a, { ...b, mapUid: " first " }]), false),
  ).toMatch(/repeats/);
  for (const mapUid of ["", "a b", "a".repeat(65)])
    expect(mapListError([{ ...a, mapUid }], true)).toMatch(/valid UID/);
  expect(mapListError([], false)).toMatch(/at least one/);
  expect(mapListError([], true)).toBeUndefined();
});
