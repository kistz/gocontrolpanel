import { monitoringCutoff } from "@/lib/monitoring-cutoff";
import { tables } from "@/lib/server-manager";
import { MonitoringStatus, ScheduleStatus } from "@/lib/server-manager/types";
import { BinaryReader, BinaryWriter, Timestamp } from "spacetimedb";
import { describe, expect, it } from "vitest";

function roundTrip(status: MonitoringStatus) {
  const writer = new BinaryWriter(16);
  MonitoringStatus.serialize(writer, status);
  return MonitoringStatus.deserialize(new BinaryReader(writer.getBuffer()));
}

describe("Monitoring cutoffs", () => {
  it.each(["Configuring", "Configured", "Running", "Paused"] as const)(
    "renders %s without a cutoff",
    (tag) => {
      const status = roundTrip({ tag });
      expect(monitoringCutoff(status)).toBeUndefined();
    },
  );
  it.each(["Finalizing", "Finished"] as const)(
    "shows the original cutoff for %s",
    (tag) => {
      const date = new Date("2026-12-20T12:34:56.789Z");
      const status = roundTrip({ tag, value: Timestamp.fromDate(date) });
      expect(monitoringCutoff(status)).toEqual(date);
    },
  );
  it("reads schedule failures from a competition view", () => {
    const writer = new BinaryWriter(16);
    ScheduleStatus.serialize(writer, { tag: "Failed" });
    expect(
      ScheduleStatus.deserialize(new BinaryReader(writer.getBuffer())).tag,
    ).toBe("Failed");
    expect(typeof tables.competitionScheduleFailures).toBe("function");
  });
});
