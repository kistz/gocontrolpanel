import type { LbSettingsV3 as Step } from "@/lib/server-manager/types";
import { Timestamp } from "spacetimedb";

export function defaults() {
  const param = { tag: "Score" } as const;
  return {
    Match: { tag: "Match" },
    MatchTeams: { tag: "MatchTeams" },
    AchievedSince: {
      tag: "AchievedSince",
      value: Timestamp.fromDate(new Date()),
    },
    Filter: {
      tag: "Filter",
      value: {
        scope: [],
        param,
        filter: { tag: "Best", value: 1 },
        fallback: { tag: "Worst" },
      },
    },
    Merge: { tag: "Merge", value: { param, action: { tag: "Summate" } } },
    MergeTeams: {
      tag: "MergeTeams",
      value: { param, action: { tag: "Summate" } },
    },
    Remap: {
      tag: "Remap",
      value: {
        origin: param,
        target: param,
        manipulation: { tag: "Add" },
        manipulationValue: 0,
      },
    },
    Sort: { tag: "Sort", value: { param } },
    Select: {
      tag: "Select",
      value: { scope: [], places: { tag: "FirstN32", value: 8 } },
    },
    Renumber: { tag: "Renumber", value: { scope: [] } },
    Script: {
      tag: "Script",
      value: { source: "", output: { tag: "Standings" } },
    },
  } satisfies Record<Step["tag"], Step>;
}
export function describeStep(step: Step) {
  switch (step.tag) {
    case "Match":
      return "Players";
    case "MatchTeams":
      return "Teams";
    case "AchievedSince":
      return step.value.toDate().toLocaleString();
    case "Filter":
      return "Best " + step.value.filter.value + " · " + step.value.param.tag;
    case "Merge":
    case "MergeTeams":
      return step.value.action.tag + " " + step.value.param.tag;
    case "Remap":
      return step.value.origin.tag + " → " + step.value.target.tag;
    case "Sort":
      return step.value.param.tag;
    case "Select": {
      const p = step.value.places;
      return typeof p.value === "number"
        ? "First " + p.value
        : "take" in p.value
          ? "Skip " + p.value.offset + ", take " + p.value.take
          : p.value.length + " positions";
    }
    case "Renumber":
      return step.value.scope.map((k) => k.tag).join(", ") || "Overall";
    case "Script":
      return step.value.output.tag;
  }
}
export function parsePositions(text: string) {
  if (!/^\s*\d+(?:\s*,\s*\d+)*\s*$/.test(text)) return null;
  const values = text.split(",").map((v) => Number(v.trim()));
  return new Set(values).size === values.length &&
    values.every((v) => Number.isInteger(v) && v > 0 && v <= 4294967295)
    ? values
    : null;
}

export function localDate(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 23);
}
export const stepHelp: Record<Step["tag"], string> = {
  Match: "Convert match rounds into player standings.",
  MatchTeams: "Use team standings from a team match.",
  Filter:
    "Keep each participant’s best results per group. WorstV1 preserves legacy scoring for missing entries.",
  Select:
    "Choose places in each group. For several inputs, group by Origin or merge first.",
  Merge: "Combine all results for each participant into a single standing.",
  MergeTeams: "Combine players by team. Players without a team are omitted.",
  Sort: "Rank standings together. Lower input slots win ties.",
  Renumber:
    "Assign consecutive places in the current order, restarting for each group.",
  Script:
    "Define fn step(cx, entries) in Rhai and return entries matching the selected output.",
  AchievedSince:
    "Keep records achieved at or after this time. Apply before merging.",
  Remap:
    "Lhs places the original metric on the left of the operator. Rhs places it on the right.",
};
