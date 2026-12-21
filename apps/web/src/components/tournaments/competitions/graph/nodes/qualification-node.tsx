import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import { useAccountNames } from "@/hooks/tournaments/use-account-names";
import { monitoringCutoff } from "@/lib/monitoring-cutoff";
import { tables } from "@/lib/server-manager";
import type { MonitoringV1, ScheduleV1 } from "@/lib/server-manager/types";
import { IconClock, IconRadar } from "@tabler/icons-react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { useEffect, useRef, useState } from "react";
import { useTable } from "spacetimedb/react";
import { MonitoringMapTitle } from "../../monitoring-map";
import NodeCard from "./node-card";
export type QualificationNode = Node<MonitoringV1> | Node<ScheduleV1>;
export function MonitoringNode({ id, data }: NodeProps<Node<MonitoringV1>>) {
  const cutoff = monitoringCutoff(data.status);
  return (
    <NodeCard id={id} name={data.name} icon={IconRadar} color="bg-teal-700">
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />
      <div className="flex items-center justify-between gap-4">
        <span>{data.status.tag}</span>
        <MapCount monitoringId={data.id} />
      </div>
      {cutoff && <p>{cutoff.toLocaleString()}</p>}
    </NodeCard>
  );
}
export function ScheduleNode({ id, data }: NodeProps<Node<ScheduleV1>>) {
  return (
    <NodeCard id={id} name={data.name} icon={IconClock} color="bg-violet-700">
      <Handle type="source" position={Position.Right} />
      {data.status.tag} ·{" "}
      {data.settings.tag === "Absolute"
        ? data.settings.value.toDate().toLocaleString()
        : data.settings.tag}
    </NodeCard>
  );
}
function MapCount({ monitoringId }: { monitoringId: number }) {
  const [rows, ready] = useTable(tables.monitoringTargets({ monitoringId }));
  const ids = rows
    .filter((t) => t.monitoringId === monitoringId)
    .map((t) => t.mapId)
    .sort((a, b) => a - b);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function show() {
    clearTimeout(timer.current);
    setOpen(true);
  }
  function hide() {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 250);
  }
  if (!ready) return <span>Loading maps…</span>;
  if (!ids.length) return <span>0 maps</span>;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <button
          type="button"
          className="nodrag nopan underline underline-offset-2"
          aria-expanded={open}
          aria-haspopup="dialog"
          onMouseEnter={show}
          onMouseLeave={hide}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible")) show();
          }}
          onClick={show}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          {ids.length} {ids.length === 1 ? "map" : "maps"}
        </button>
      </PopoverAnchor>
      <PopoverContent
        side="right"
        align="start"
        aria-label="Monitored maps"
        className="nodrag nowheel nopan w-80 max-w-[90vw]"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onMouseEnter={show}
        onMouseLeave={hide}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <h3 className="text-sm font-semibold">Monitored maps</h3>
        <MapList monitoringId={monitoringId} ids={ids} />
      </PopoverContent>
    </Popover>
  );
}

function MapList({
  monitoringId,
  ids,
}: {
  monitoringId: number;
  ids: number[];
}) {
  const [maps, ready] = useTable(tables.monitoringMaps({ monitoringId }));
  const byId = new Map(maps.map((m) => [m.id, m]));
  const selected = ids.map((id) => byId.get(id));
  const author = useAccountNames(
    selected.flatMap((m) => (m ? [m.authorUserId] : [])),
  );
  if (!ready) return <p>Loading maps…</p>;
  return (
    <ul
      tabIndex={0}
      className="mt-2 max-h-[min(50vh,22rem)] overflow-y-auto divide-y text-sm"
    >
      {selected.map((map, i) => (
        <li className="py-2" key={ids[i]}>
          <MonitoringMapTitle
            mapId={ids[i]}
            map={map}
            author={map && author(map.authorUserId)}
          />
        </li>
      ))}
    </ul>
  );
}
