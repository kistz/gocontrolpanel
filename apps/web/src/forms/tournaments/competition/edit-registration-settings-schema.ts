import z from "zod";

export const EditRegistrationSettingsSchema = z
  .discriminatedUnion("type", [
    z.object({
      type: z.literal("Player"),
      playerLimit: z.coerce.number().int().nonnegative().max(4294967295),
    }),
    z.object({
      type: z.literal("Team"),
      teamLimit: z.coerce.number().int().min(0).max(65535),
      teamSizeMin: z.coerce.number().int().min(1).max(255),
      teamSizeMax: z.coerce.number().int().min(1).max(255),
    }),
  ])
  .refine((v) => v.type === "Player" || v.teamSizeMin <= v.teamSizeMax, {
    message: "Maximum must be at least the minimum",
    path: ["teamSizeMax"],
  });

export type EditRegistrationSettingsSchemaType = z.infer<
  typeof EditRegistrationSettingsSchema
>;
