import type { MonitoringStatus } from "@/lib/server-manager/types";

// Decoded unit variants can have a value field, too.
export function monitoringCutoff(status: MonitoringStatus) {
  return status.tag === "Finalizing" || status.tag === "Finished"
    ? status.value.toDate()
    : undefined;
}
