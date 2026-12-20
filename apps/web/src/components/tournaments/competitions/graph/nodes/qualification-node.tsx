import { monitoringCutoff } from "@/lib/monitoring-cutoff";
import type { MonitoringV1, ScheduleV1 } from "@/lib/server-manager/types";
import { IconClock, IconRadar } from "@tabler/icons-react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import NodeCard from "./node-card";
export type QualificationNode = Node<MonitoringV1> | Node<ScheduleV1>;
export function MonitoringNode({ id, data }: NodeProps<Node<MonitoringV1>>) {
  const cutoff = monitoringCutoff(data.status);
  return (
    <NodeCard id={id} name={data.name} icon={IconRadar} color="bg-teal-700">
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />
      {data.status.tag}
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
