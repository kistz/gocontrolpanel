"use client";
import TeamRegistration from "@/components/tournaments/competitions/registrations/team-registration";
import { Button } from "@/components/ui/button";
import EditRegistrationSettingsForm from "@/forms/tournaments/competition/edit-registration-settings-form";
import { useServerAction } from "@/hooks/tournaments/use-server-action";
import { reducers } from "@/lib/server-manager";
import { Registration, RegistrationStatus } from "@/lib/server-manager/types";
import { useReducer } from "spacetimedb/react";

type Status = RegistrationStatus["tag"];

export default function RegistrationSettings({
  registration,
}: {
  registration: Registration;
}) {
  const {
    id,
    status: { tag: status },
  } = registration;
  const configured = useServerAction(
    useReducer(reducers.registrationConfigured),
    "Failed to mark registration configured",
    "Registration configured",
  );
  const open = useServerAction(
    useReducer(reducers.registrationStart),
    "Failed to open registration",
    "Registration opened",
  );
  const close = useServerAction(
    useReducer(reducers.registrationEnd),
    "Failed to close registration",
    "Registration closed",
  );

  // Each action is only shown in the state the server accepts it in.
  const actions: { label: string; when: Status; run: () => unknown }[] = [
    {
      label: "Mark Configured",
      when: "Configuring",
      run: () => configured({ id }),
    },
    { label: "Open", when: "Configured", run: () => open({ id }) },
    { label: "Close", when: "Ongoing", run: () => close({ id }) },
  ];
  const editable = status === "Configuring" || status === "Configured";

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        Status: <span className="font-semibold">{status}</span>
      </p>

      {registration.settings.tag === "Team" && (
        <TeamRegistration registration={registration} />
      )}
      {editable && (
        <EditRegistrationSettingsForm
          registrationId={id}
          registrationSettings={registration.settings}
        />
      )}
      <div className="flex flex-wrap gap-2">
        {actions
          .filter((a) => a.when === status)
          .map((a) => (
            <Button key={a.label} variant="outline" onClick={a.run}>
              {a.label}
            </Button>
          ))}
      </div>
    </div>
  );
}
