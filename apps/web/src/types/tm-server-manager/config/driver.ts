import type { Driver, DriverUi, UiManifest } from "@/lib/server-manager/types";
import z from "zod";
const uint = z.number().int().min(0).max(4294967295);
const int = z.number().int().min(-2147483648).max(2147483647);
const unit = <T extends string>(...tags: [T, ...T[]]) =>
  z.strictObject({ tag: z.enum(tags) });
const audience = z.union([
  unit("Everyone", "Players", "Spectators"),
  z.object({ tag: z.literal("Teams"), value: uint.array() }),
  z.object({ tag: z.literal("Accounts"), value: z.string().array() }),
]);
const marker = z
  .object({
    frameId: z.string(),
    anchor: z.union([
      z.object({ tag: z.literal("Players"), value: audience }),
      z.object({
        tag: z.literal("Landmarks"),
        value: unit("Start", "Checkpoint", "Finish", "Multilap"),
      }),
      z.object({
        tag: z.literal("Position"),
        value: z.object({ x: int, y: int, z: int }),
      }),
    ]),
    label: unit(
      "Name",
      "ClubTag",
      "Position",
      "Score",
      "TeamShortName",
    ).optional(),
    hideOnSelf: z.boolean(),
    maxDistance: uint.max(65535).optional(),
    visibility: unit(
      "Always",
      "WhenInFrustum",
      "WhenVisible",
      "WhenInMiddleOfScreen",
    ),
  })
  .transform((m) => ({ ...m, label: m.label, maxDistance: m.maxDistance }));
const placement = z.union([
  unit(
    "Default",
    "Normal",
    "ScoresTable",
    "AltMenu",
    "CutScene",
    "LoadingScreen",
  ),
  z.object({
    tag: z.literal("Screen"),
    value: unit(
      "Screen16X9",
      "Screen16X9Small",
      "Sign64X10Start",
      "Sign64X10Finish",
      "Sign64X10Checkpoint",
      "Sign2X3",
    ),
  }),
  z.object({ tag: z.literal("Markers"), value: marker.array() }),
]);
const manialink = z.union([
  z.object({
    tag: z.literal("BuiltIn"),
    value: unit(
      "Standings",
      "LiveStandings",
      "MyStanding",
      "ScoresTable",
      "TeamStandings",
      "TeamScoreHeader",
      "ReadyCheck",
    ),
  }),
  z.object({ tag: z.literal("Custom"), value: uint.positive() }),
]);
export const uiSchema = z.strictObject({
  layers: z.array(z.strictObject({ manialink, placement, audience })),
  modules: z.array(
    z.object({
      module: unit(
        "ScoresTable",
        "Chrono",
        "Checkpoint",
        "LapsCounter",
        "TimeGap",
        "RespawnHelper",
        "SpectatorName",
        "BigMessage",
      ),
      visible: z.boolean(),
    }),
  ),
}) satisfies z.ZodType<DriverUi, z.ZodTypeDef, unknown>;
const arg = z.union([
  unit("Bool", "User", "Team"),
  z.object({ tag: z.literal("Int"), value: z.object({ min: int, max: int }) }),
  z.object({ tag: z.literal("Text"), value: uint }),
  z.object({ tag: z.literal("Choice"), value: z.string().array() }),
]);
export const manifestSchema = z.strictObject({
  events: z.array(
    z.object({
      name: z.string(),
      route: unit("Mode", "Manager"),
      args: arg.array(),
    }),
  ),
  dataKeys: z.string().array(),
}) satisfies z.ZodType<UiManifest>;
export const modes = [
  "RoundsV1",
  "TimeAttackV1",
  "ReverseCupV1",
  "KnockoutV1",
  "EnduranceV1",
  "Tmwt2V2V1",
] as const;
export const driverSchema = z.object({
  mode: z.object({ tag: z.literal("BuiltIn"), value: unit(...modes) }),
  settings: z.string().refine((v) => {
    try {
      return z.record(z.string(), z.unknown()).safeParse(JSON.parse(v)).success;
    } catch {
      return false;
    }
  }, "Enter a JSON object"),
  decisionTimeout: uint,
  ui: z.custom<DriverUi>((value) => uiSchema.safeParse(value).success),
}) satisfies z.ZodType<Driver>;
export const defaultDriver: Driver = {
  mode: { tag: "BuiltIn", value: { tag: "RoundsV1" } },
  decisionTimeout: 10000,
  settings: "{}",
  ui: {
    layers: [
      {
        manialink: { tag: "BuiltIn", value: { tag: "Standings" } },
        placement: { tag: "Default" },
        audience: { tag: "Everyone" },
      },
      {
        manialink: { tag: "BuiltIn", value: { tag: "ScoresTable" } },
        placement: { tag: "Default" },
        audience: { tag: "Everyone" },
      },
    ],
    modules: [],
  },
};
