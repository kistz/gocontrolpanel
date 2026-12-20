"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/hooks/tournaments/use-server-action";
import { reducers, tables } from "@/lib/server-manager";
import type { RegisteredTeam, Registration } from "@/lib/server-manager/types";
import { useUsers } from "@/providers/users-provider";
import { useState, useTransition } from "react";
import { useReducer, useTable } from "spacetimedb/react";
export default function TeamRegistration({
  registration,
}: {
  registration: Registration;
}) {
  const registrationId = registration.id;
  const [rows] = useTable(tables.registrationTeams({ registrationId }));
  const create = useServerAction(
    useReducer(reducers.teamCreate),
    "Cannot create team",
  );
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  const open = registration.status.tag === "Ongoing";
  return (
    <div className="grid gap-2 text-sm">
      {open && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              if (await create({ registrationId, name: name.trim() }))
                setName("");
            });
          }}
        >
          <Input
            placeholder="Team name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button disabled={pending || !name.trim()}>Create team</Button>
        </form>
      )}
      {rows
        .filter((t) => t.registrationId === registrationId)
        .map((team) => (
          <Roster key={team.id} team={team} open={open} />
        ))}
    </div>
  );
}
function Roster({ team, open }: { team: RegisteredTeam; open: boolean }) {
  const teamId = team.id;
  const users = useUsers();
  const [[me]] = useTable(tables.myUser);
  const [members] = useTable(tables.teamMembers({ teamId }));
  const roster = members.filter((m) => m.teamId === teamId);
  const role = roster.find((m) => m.userId === me?.id)?.role.tag;
  const captain = open && role === "Captain";
  const [incoming] = useTable(tables.myTeamInvites);
  const [invites] = useTable(tables.teamInvites({ teamId }));
  const action = useServerAction(
    useReducer(reducers.teamMemberRoleUpdate),
    "Cannot change role",
  );
  const remove = useServerAction(
    useReducer(reducers.teamMemberRemove),
    "Cannot remove member",
  );
  const disband = useServerAction(
    useReducer(reducers.teamDelete),
    "Cannot delete team",
  );
  const leave = useServerAction(
    useReducer(reducers.teamLeave),
    "Cannot leave team",
  );
  const invite = useServerAction(
    useReducer(reducers.teamInvite),
    "Cannot invite",
  );
  const accept = useServerAction(
    useReducer(reducers.teamInviteAccept),
    "Cannot accept invitation",
  );
  const decline = useServerAction(
    useReducer(reducers.teamInviteDecline),
    "Cannot decline invitation",
  );
  const revoke = useServerAction(
    useReducer(reducers.teamInviteRevoke),
    "Cannot revoke invitation",
  );
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<boolean>) =>
    start(async () => {
      await fn();
    });
  const [query, setQuery] = useState("");
  return (
    <fieldset disabled={pending} className="rounded border grid gap-2 p-2">
      <strong>
        {team.name} · #{teamId}
      </strong>
      {roster.map(({ userId, role }) => (
        <div key={userId} className="flex items-center gap-2 flex-wrap">
          {users.get(userId)?.name ?? userId} · {role.tag}
          {captain && me?.id !== userId && (
            <>
              {(["Player", "Substitute", "Captain"] as const)
                .filter((tag) => tag !== role.tag)
                .map((tag) => (
                  <Button
                    size="sm"
                    variant="outline"
                    key={tag}
                    onClick={() => {
                      if (
                        tag !== "Captain" ||
                        confirm("Transfer captaincy to this player?")
                      )
                        run(() => action({ teamId, userId, role: { tag } }));
                    }}
                  >
                    Make {tag}
                  </Button>
                ))}
              <Button
                size="sm"
                variant="outline"
                onClick={() => run(() => remove({ teamId, userId }))}
              >
                Remove
              </Button>
            </>
          )}
        </div>
      ))}
      {open && incoming.some((i) => i.teamId === teamId) && (
        <div>
          <Button onClick={() => run(() => accept({ teamId }))}>
            Accept invite
          </Button>
          <Button
            variant="outline"
            onClick={() => run(() => decline({ teamId }))}
          >
            Decline
          </Button>
        </div>
      )}
      {captain && (
        <>
          <Input
            placeholder="Search players to invite"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query &&
            Array.from(users.values())
              .filter(
                (u) =>
                  u.name.toLowerCase().includes(query.toLowerCase()) &&
                  !roster.some((m) => m.userId === u.id),
              )
              .slice(0, 6)
              .map((u) => (
                <Button
                  variant="outline"
                  key={u.id}
                  onClick={() => run(() => invite({ teamId, userId: u.id }))}
                >
                  Invite {u.name} (#{u.id})
                </Button>
              ))}
          {invites
            .filter((i) => i.teamId === teamId)
            .map(({ userId }) => (
              <Button
                key={userId}
                variant="outline"
                onClick={() => run(() => revoke({ teamId, userId }))}
              >
                Revoke invite · {users.get(userId)?.name ?? userId}
              </Button>
            ))}
          <Button
            variant="outline"
            onClick={() => {
              if (confirm("Delete this team and its roster?"))
                run(() => disband({ teamId }));
            }}
          >
            Delete team
          </Button>
        </>
      )}
      {open && role && !captain && (
        <Button variant="outline" onClick={() => run(() => leave({ teamId }))}>
          Leave team
        </Button>
      )}
    </fieldset>
  );
}
