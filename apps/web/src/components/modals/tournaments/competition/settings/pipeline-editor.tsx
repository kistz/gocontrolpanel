"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { LbKey, LbSettingsV3 as Step } from "@/lib/server-manager/types";
import {
  IconArrowDown,
  IconArrowUp,
  IconCopy,
  IconTrash,
} from "@tabler/icons-react";
import { useState } from "react";
import { Timestamp } from "spacetimedb";
import { defaults, localDate, parsePositions, stepHelp } from "./pipeline";

export function Choice<T extends string>({
  label,
  value,
  options,
  change,
  disabled,
}: {
  label: string;
  value: T;
  options: readonly T[];
  change: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-1 text-xs">
      {label}
      <Select
        disabled={disabled}
        value={value}
        onValueChange={(v) => change(v as T)}
      >
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="z-[9999]">
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function Integer({
  label,
  value,
  change,
  min = 0,
  max = 4294967295,
}: {
  label: string;
  value: number;
  change: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label className="grid gap-1 text-xs">
      {label}
      <Input
        required
        type="number"
        min={min}
        max={max}
        value={Number.isNaN(value) ? "" : value}
        onChange={(e) => change(e.target.valueAsNumber)}
      />
    </label>
  );
}
const params = ["Score", "Time", "Position"] as const;
const keys: LbKey["tag"][] = ["Origin", "Map", "Round", "Team"];
function Fields({
  step,
  set,
  locked,
}: {
  step: Step;
  set: (s: Step) => void;
  locked: boolean;
}) {
  const metric = (step.tag === "Sort" ||
    step.tag === "Merge" ||
    step.tag === "MergeTeams" ||
    step.tag === "Filter") && (
    <Choice
      label="Metric"
      disabled={locked}
      options={params}
      value={step.value.param.tag}
      change={(tag) => {
        if (step.tag === "Sort") set({ ...step, value: { param: { tag } } });
        else if (step.tag === "Filter")
          set({ ...step, value: { ...step.value, param: { tag } } });
        else set({ ...step, value: { ...step.value, param: { tag } } });
      }}
    />
  );
  const scope = (step.tag === "Renumber" ||
    step.tag === "Filter" ||
    step.tag === "Select") && (
    <div className="col-span-full flex flex-wrap gap-3 text-xs">
      Group by{" "}
      {keys.map((tag) => {
        const checked = step.value.scope.some((k) => k.tag === tag);
        return (
          <label key={tag}>
            <input
              type="checkbox"
              checked={checked}
              onChange={() => {
                const scope = checked
                  ? step.value.scope.filter((k) => k.tag !== tag)
                  : [...step.value.scope, { tag }];
                if (step.tag === "Renumber") set({ ...step, value: { scope } });
                else if (step.tag === "Filter")
                  set({ ...step, value: { ...step.value, scope } });
                else set({ ...step, value: { ...step.value, scope } });
              }}
            />{" "}
            {tag}
          </label>
        );
      })}
    </div>
  );
  switch (step.tag) {
    case "Match":
    case "MatchTeams":
      return null;
    case "Sort":
      return metric;
    case "Renumber":
      return scope;
    case "Filter":
      return (
        <>
          {metric}
          <Choice
            label="Missing entries"
            value={step.value.fallback.tag}
            disabled={locked}
            options={["Worst", "WorstV1"] as const}
            change={(tag) =>
              set({ ...step, value: { ...step.value, fallback: { tag } } })
            }
          />
          <Integer
            label="Keep best"
            min={1}
            max={65535}
            value={step.value.filter.value}
            change={(value) =>
              set({
                ...step,
                value: { ...step.value, filter: { tag: "Best", value } },
              })
            }
          />
          {scope}
        </>
      );
    case "Merge":
    case "MergeTeams":
      return (
        <>
          {metric}
          <Choice
            disabled={locked}
            label="Action"
            options={["Summate", "Average"] as const}
            value={step.value.action.tag}
            change={(tag) =>
              set({ ...step, value: { ...step.value, action: { tag } } })
            }
          />
        </>
      );
    case "AchievedSince":
      return (
        <label className="col-span-full text-xs">
          Inclusive start (local time)
          <Input
            type="datetime-local"
            required
            step="any"
            defaultValue={localDate(step.value.toDate())}
            onChange={(e) => {
              if (e.target.value)
                set({
                  tag: step.tag,
                  value: Timestamp.fromDate(new Date(e.target.value)),
                });
            }}
          />
        </label>
      );
    case "Remap":
      return (
        <>
          {(["origin", "target"] as const).map((key) => (
            <Choice
              key={key}
              disabled={locked}
              label={key}
              options={params}
              value={step.value[key].tag}
              change={(tag) =>
                set({ ...step, value: { ...step.value, [key]: { tag } } })
              }
            />
          ))}
          <Choice
            disabled={locked}
            label="Operation"
            options={
              [
                "Add",
                "Multiply",
                "SubtractLhs",
                "SubtractRhs",
                "DivideLhs",
                "DivideRhs",
              ] as const
            }
            value={step.value.manipulation.tag}
            change={(tag) =>
              set({ ...step, value: { ...step.value, manipulation: { tag } } })
            }
          />
          <Integer
            label="Operand"
            min={-2147483648}
            max={2147483647}
            value={step.value.manipulationValue}
            change={(manipulationValue) =>
              set({ ...step, value: { ...step.value, manipulationValue } })
            }
          />
        </>
      );
    case "Script":
      return (
        <>
          <Choice
            disabled={locked}
            label="Output"
            value={step.value.output.tag}
            options={["Standings", "TeamStandings", "Rounds"] as const}
            change={(tag) =>
              set({ ...step, value: { ...step.value, output: { tag } } })
            }
          />
          <Textarea
            required
            aria-label="Rhai source"
            placeholder="Rhai source"
            className="col-span-full min-h-40 font-mono"
            value={step.value.source}
            onChange={(e) =>
              set({ ...step, value: { ...step.value, source: e.target.value } })
            }
          />
        </>
      );
    case "Select": {
      const p = step.value.places;
      const change = (places: typeof p) =>
        set({ ...step, value: { ...step.value, places } });
      return (
        <>
          {scope}
          <Choice
            disabled={locked}
            label="Places"
            options={["First", "Range", "Custom"] as const}
            value={
              typeof p.value === "number"
                ? "First"
                : "take" in p.value
                  ? "Range"
                  : "Custom"
            }
            change={(v) =>
              change(
                v === "First"
                  ? { tag: "FirstN32", value: 8 }
                  : v === "Range"
                    ? { tag: "FirstOffsetN32", value: { offset: 0, take: 8 } }
                    : { tag: "Custom32", value: [1] },
              )
            }
          />
          {typeof p.value === "number" ? (
            <Integer
              label="Take"
              value={p.value}
              change={(value) => change({ tag: "FirstN32", value })}
            />
          ) : "take" in p.value ? (
            (["offset", "take"] as const).map((k) => {
              const range = p.value;
              if (typeof range === "number" || !("take" in range)) return null;
              return (
                <Integer
                  label={k}
                  key={k}
                  value={range[k]}
                  change={(v) =>
                    change({
                      tag: "FirstOffsetN32",
                      value: { ...range, [k]: v },
                    })
                  }
                />
              );
            })
          ) : (
            <label className="text-xs">
              Positions
              <Input
                required
                defaultValue={p.value.join(", ")}
                onChange={(e) => {
                  const value = parsePositions(e.target.value);
                  e.target.setCustomValidity(
                    value
                      ? ""
                      : "Enter unique positive positions separated by commas",
                  );
                  if (value) change({ tag: "Custom32", value });
                }}
              />
            </label>
          )}
        </>
      );
    }
  }
}

export default function PipelineEditor({
  initial,
  slot,
  locked,
  save,
  onDirty,
}: {
  initial: Step[];
  slot?: number;
  locked: boolean;
  save: (settings: Step[], slot: number) => Promise<boolean>;
  onDirty: (dirty: boolean) => void;
}) {
  const [rows, setRows] = useState(() =>
    initial.map((step, id) => ({ step, id })),
  );
  const [input, setInput] = useState(slot ?? 0);
  const [pending, setPending] = useState(false);
  const disabled = locked || pending;
  const choices = Object.keys(defaults()) as Step["tag"][];
  function update(next: typeof rows) {
    setRows(next);
    onDirty(true);
  }
  const nextId = Math.max(-1, ...rows.map((r) => r.id)) + 1;
  return (
    <form
      onChange={() => onDirty(true)}
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (disabled) return;
        setPending(true);
        try {
          if (
            await save(
              rows.map((r) => r.step),
              input,
            )
          )
            onDirty(false);
        } finally {
          setPending(false);
        }
      }}
    >
      <fieldset className="grid gap-3 min-w-0" disabled={disabled}>
        {slot !== undefined && (
          <Integer
            label="Input slot (0 can be shared, other slots must be unique)"
            max={65535}
            value={input}
            change={(v) => {
              onDirty(true);
              setInput(v);
            }}
          />
        )}
        {!rows.length && (
          <p className="text-sm text-muted-foreground">
            No steps. Pass entries through unchanged.
          </p>
        )}
        {rows.map(({ step, id }, i) => {
          function replace(step: Step) {
            update(rows.map((r) => (r.id === id ? { id, step } : r)));
          }
          function move(by: number) {
            const next = rows.slice();
            next.splice(i + by, 0, ...next.splice(i, 1));
            update(next);
          }
          return (
            <div key={id} className="grid gap-3 rounded-lg border p-3">
              <div className="flex items-end gap-1">
                <div className="flex-1">
                  <Choice
                    label={"Step " + (i + 1)}
                    disabled={disabled}
                    value={step.tag}
                    options={choices}
                    change={(tag) => replace(defaults()[tag])}
                  />
                </div>
                {!locked && (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Move up"
                      disabled={!i}
                      onClick={() => move(-1)}
                    >
                      <IconArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Move down"
                      disabled={i === rows.length - 1}
                      onClick={() => move(1)}
                    >
                      <IconArrowDown />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Duplicate"
                      onClick={() =>
                        update([
                          ...rows.slice(0, i + 1),
                          { id: nextId, step },
                          ...rows.slice(i + 1),
                        ])
                      }
                    >
                      <IconCopy />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove"
                      onClick={() => update(rows.filter((r) => r.id !== id))}
                    >
                      <IconTrash />
                    </Button>
                  </>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {stepHelp[step.tag]}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Fields
                  key={step.tag}
                  step={step}
                  set={replace}
                  locked={disabled}
                />
              </div>
            </div>
          );
        })}
        {!locked && (
          <div className="flex justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                update([...rows, { id: nextId, step: defaults().Sort }])
              }
            >
              + Add step
            </Button>
            <Button type="submit">
              {pending ? "Saving…" : "Save pipeline"}
            </Button>
          </div>
        )}
      </fieldset>
    </form>
  );
}
