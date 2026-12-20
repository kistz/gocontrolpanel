"use client";

import { Choice } from "@/components/modals/tournaments/competition/settings/pipeline-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  defaultDriver,
  driverSchema,
  modes,
  uiSchema,
} from "@/types/tm-server-manager/config/driver";
import { IconArrowNarrowLeft, IconArrowNarrowRight } from "@tabler/icons-react";
import { useState } from "react";
import { UseFormReturn } from "react-hook-form";
import { ConfigFormSchemaType } from "./config-schema";
import RoundsForm, { DEFAULT_ROUNDS_CONFIG } from "./modes/rounds-form";
export default function ModeForm({
  form,
  onNext,
  onBack,
}: {
  form: UseFormReturn<ConfigFormSchemaType>;
  onNext: () => void;
  onBack: () => void;
}) {
  const mode = form.watch("config.mode");
  const [uiText, setUiText] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  return (
    <form onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-4">
      <Choice
        label="Game mode"
        value={mode.tag}
        options={["Rounds", "Driver"] as const}
        change={(tag) => {
          setInvalid(false);
          setUiText(undefined);
          form.setValue(
            "config.mode",
            tag === "Driver"
              ? { tag, value: defaultDriver }
              : { tag, value: DEFAULT_ROUNDS_CONFIG },
          );
        }}
      />
      {mode.tag === "Driver" && (
        <>
          <Choice
            label="Built-in mode"
            value={mode.value.mode.value.tag}
            options={modes}
            change={(tag) =>
              form.setValue("config.mode.value.mode.value.tag", tag)
            }
          />
          <label>
            Decision timeout (ms)
            <Input
              type="number"
              min={0}
              {...form.register("config.mode.value.decisionTimeout", {
                valueAsNumber: true,
              })}
            />
          </label>
          <label>
            Mode settings (JSON)
            <Textarea
              className="font-mono"
              {...form.register("config.mode.value.settings")}
            />
          </label>
          <label>
            UI layers and modules (JSON)
            <Textarea
              className="min-h-44 font-mono"
              value={uiText ?? JSON.stringify(mode.value.ui, null, 2)}
              onChange={(e) => {
                setUiText(e.target.value);
                try {
                  const ui = uiSchema.parse(JSON.parse(e.target.value));
                  form.setValue("config.mode.value.ui", ui);
                  setInvalid(false);
                } catch {
                  setInvalid(true);
                }
              }}
            />
          </label>
          <p className="text-xs">
            For a custom layer use a manialink with tag Custom and its revision
            ID as the value.
          </p>
          {invalid && (
            <p className="text-destructive">
              Check the layer, placement, audience and module definitions.
            </p>
          )}
          {!driverSchema.safeParse(mode.value).success && (
            <p className="text-destructive">
              Check the timeout and JSON settings.
            </p>
          )}
        </>
      )}
      {mode.tag === "Rounds" && <RoundsForm form={form} />}

      <div className="flex gap-2 justify-between">
        <Button
          className="flex-1 max-w-32"
          variant="outline"
          type="button"
          onClick={onBack}
        >
          <IconArrowNarrowLeft />
          Previous
        </Button>
        <Button
          className="flex-1 max-w-32"
          type="button"
          disabled={invalid}
          onClick={onNext}
        >
          Next
          <IconArrowNarrowRight />
        </Button>
      </div>
    </form>
  );
}
