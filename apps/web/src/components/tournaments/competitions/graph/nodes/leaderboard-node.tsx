"use client";

import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import { LeaderboardV3 } from "@/lib/server-manager/types";
import { IconListNumbers } from "@tabler/icons-react";
import { Handle, Node, NodeProps, Position } from "@xyflow/react";
import { memo, useRef, useState } from "react";
import LeaderboardPreview from "./leaderboard-preview";
import NodeCard from "./node-card";

import { describeStep } from "@/components/modals/tournaments/competition/settings/pipeline";
export type LeaderboardV3NodeType = Node<LeaderboardV3>;

function LeaderboardV3Node(props: NodeProps<LeaderboardV3NodeType>) {
  const [isOutputHovered, setOutputIsHovered] = useState(false);

  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const handleMouseEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }

    setOutputIsHovered(true);
  };
  const handleMouseLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setOutputIsHovered(false);
    }, 500);
  };

  return (
    <NodeCard
      id={props.id}
      name={props.data.name}
      icon={IconListNumbers}
      color="bg-yellow-700"
    >
      <Handle
        type="target"
        position={Position.Left}
        className="h-5! rounded-sm!"
      />
      <Popover open={isOutputHovered}>
        <PopoverAnchor asChild>
          <Handle
            type="source"
            position={Position.Right}
            className="h-5! rounded-sm!"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={() => handleMouseLeave()}
          />
        </PopoverAnchor>
        <PopoverContent
          className="w-[min(34rem,90vw)]"
          side="top"
          align="center"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <div>
            <LeaderboardPreview
              node={{ tag: "LeaderboardV1", value: props.data.id }}
            />
          </div>
        </PopoverContent>
      </Popover>
      {props.data.settings.length === 0 && (
        <p className="text-muted-foreground">No steps</p>
      )}
      <ol className="flex flex-col gap-1">
        {props.data.settings.map((setting, idx) => (
          <li key={idx} className="flex items-baseline gap-2">
            <span className="text-muted-foreground tabular-nums">
              {idx + 1}
            </span>
            <span className="font-medium">{setting.tag}</span>
            <span className="text-muted-foreground">
              {describeStep(setting)}
            </span>
          </li>
        ))}
      </ol>
    </NodeCard>
  );
}

export default memo(LeaderboardV3Node);
