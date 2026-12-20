import {
  defaults,
  describeStep,
  localDate,
  parsePositions,
} from "@/components/modals/tournaments/competition/settings/pipeline";
import PipelineEditor from "@/components/modals/tournaments/competition/settings/pipeline-editor";
import { EditRegistrationSettingsSchema } from "@/forms/tournaments/competition/edit-registration-settings-schema";
import { toNodeHandle, toNodeId } from "@/lib/node-handle";
import { tables } from "@/lib/server-manager";
import {
  defaultDriver,
  driverSchema,
  manifestSchema,
  modes,
  uiSchema,
} from "@/types/tm-server-manager/config/driver";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

describe("Tournament pipelines", () => {
  it("keeps all eleven operations renderable with the current filter and selection defaults", () => {
    const steps = defaults();
    expect(Object.keys(steps)).toHaveLength(11);
    expect(steps.Filter.value.fallback.tag).toBe("Worst");
    expect(steps.Select.value.places.tag).toBe("FirstN32");
    for (const step of Object.values(steps))
      expect(describeStep(step)).toBeTruthy();
    const html = renderToStaticMarkup(
      createElement(PipelineEditor, {
        initial: Object.values(steps),
        slot: 65535,
        locked: false,
        save: async () => true,
        onDirty: () => {},
      }),
    );
    expect(html).toContain("Step 11");
    expect(html).toContain("65535");
    expect(html).toContain("Save pipeline");
  });
  it("preserves old custom places and locks configured pipelines", () => {
    const html = renderToStaticMarkup(
      createElement(PipelineEditor, {
        initial: [
          {
            tag: "Select",
            value: { scope: [], places: { tag: "Custom", value: [1, 65535] } },
          },
        ],
        locked: true,
        save: async () => true,
        onDirty: () => {},
      }),
    );
    expect(html).toContain("1, 65535");
    expect(html).not.toContain("Save pipeline");
  });
  it("keeps positions above 65535 and rejects invalid unsigned positions", () => {
    expect(parsePositions(" 1, 65536, 4294967295 ")).toEqual([
      1, 65536, 4294967295,
    ]);
    for (const text of [
      "",
      "-2",
      "0",
      "2.5",
      "1,,3",
      "1,",
      "4294967296",
      "1e3",
    ])
      expect(parsePositions(text)).toBeNull();
  });
  it("round-trips local qualification times with milliseconds", () => {
    const time = new Date(2026, 1, 15, 18, 30, 22, 150);
    expect(new Date(localDate(time))).toEqual(time);
  });
  it("registers parameterized views and preserves the V1 graph handle", () => {
    for (const view of [
      tables.competitionLeaderboards,
      tables.competitionMonitorings,
      tables.monitoringTargets,
      tables.competitionConnectionsData,
      tables.mapScanCoverage,
    ])
      expect(typeof view).toBe("function");
    for (const tag of ["MonitoringV1", "LeaderboardV1", "ScheduleV1"] as const)
      expect(toNodeHandle(toNodeId({ tag, value: 42 }))).toEqual({
        tag,
        value: 42,
      });
  });
});
describe("Tournament settings", () => {
  it("validates team sizes without changing player defaults", () => {
    const settings = {
      type: "Team",
      teamLimit: 0,
      teamSizeMin: 2,
      teamSizeMax: 4,
    };
    expect(EditRegistrationSettingsSchema.parse(settings)).toEqual(settings);
    expect(
      EditRegistrationSettingsSchema.safeParse({ ...settings, teamSizeMax: 1 })
        .success,
    ).toBe(false);
    expect(
      EditRegistrationSettingsSchema.parse({
        type: "Player",
        playerLimit: "16",
      }),
    ).toEqual({ type: "Player", playerLimit: 16 });
  });
  it("accepts each built-in and rejects malformed settings", () => {
    for (const tag of modes)
      expect(
        driverSchema.safeParse({
          ...defaultDriver,
          mode: { tag: "BuiltIn", value: { tag } },
        }).success,
      ).toBe(true);
    expect(
      driverSchema.safeParse({ ...defaultDriver, settings: "{" }).success,
    ).toBe(false);
  });
  it("checks revision references and event manifests", () => {
    const layer = {
      ...defaultDriver.ui.layers[0],
      manialink: { tag: "Custom", value: 12 },
    };
    expect(uiSchema.safeParse({ layers: [layer], modules: [] }).success).toBe(
      true,
    );
    expect(
      uiSchema.safeParse({
        layers: [{ ...layer, manialink: { tag: "Custom", value: -1 } }],
        modules: [],
      }).success,
    ).toBe(false);
    expect(
      manifestSchema.safeParse({
        events: [{ name: "ready", route: { tag: "Manager" }, args: [] }],
        dataKeys: [],
      }).success,
    ).toBe(true);
    expect(manifestSchema.safeParse({ events: ["ready"] }).success).toBe(false);
  });
});
