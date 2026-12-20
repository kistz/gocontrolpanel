"use client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/tournaments/use-server-action";
import { hasPermission, PERMISSION } from "@/lib/competition-permissions";
import { reducers, tables } from "@/lib/server-manager";
import { manifestSchema } from "@/types/tm-server-manager/config/driver";
import { useState, useTransition } from "react";
import { useReducer, useTable } from "spacetimedb/react";
import { useMyPermissions } from "./permissions/use-competition-access";
export default function Manialinks({
  competitionId,
}: {
  competitionId: number;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Manialinks</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogTitle>Competition manialinks</DialogTitle>
        <Library competitionId={competitionId} />
      </DialogContent>
    </Dialog>
  );
}
function Library({ competitionId }: { competitionId: number }) {
  const [rows] = useTable(tables.competitionManialinks({ competitionId }));
  const canEdit = hasPermission(
    useMyPermissions(competitionId),
    PERMISSION.MANIALINK,
  );
  const [id, set] = useState<number>();
  const links = rows.filter((l) => l.competitionId === competitionId);
  const link = links.find((l) => l.id === id);
  return (
    <>
      <div className="flex gap-2 flex-wrap">
        {links.map((l) => (
          <Button
            variant={id === l.id ? "default" : "outline"}
            key={l.id}
            onClick={() => set(l.id)}
          >
            {l.name}
          </Button>
        ))}
        {canEdit && (
          <Button variant="outline" onClick={() => set(undefined)}>
            + New
          </Button>
        )}
      </div>
      {link ? (
        <Revisions
          key={id}
          id={link.id}
          name={link.name}
          canEdit={canEdit}
          competitionId={competitionId}
        />
      ) : canEdit ? (
        <Editor competitionId={competitionId} canEdit />
      ) : (
        <p>Select a manialink to inspect its revisions.</p>
      )}
    </>
  );
}
function Revisions({
  id,
  name,
  competitionId,
  canEdit,
}: {
  id: number;
  name: string;
  competitionId: number;
  canEdit: boolean;
}) {
  const [rows, ready] = useTable(
    tables.manialinkRevisions({ manialinkId: id }),
  );
  const versions = rows
    .filter((v) => v.manialinkId === id)
    .sort((a, b) => b.id - a.id);
  const [selected, set] = useState<number>();
  const current = versions.find((v) => v.id === selected) ?? versions[0];
  if (!ready) return <p>Loading revisions…</p>;
  return (
    <>
      <div className="flex flex-wrap gap-1">
        {versions.map((v) => (
          <Button
            key={v.id}
            variant={v.id === current?.id ? "default" : "outline"}
            onClick={() => set(v.id)}
          >
            #{v.id} · {v.createdAt.toDate().toLocaleDateString()}
          </Button>
        ))}
      </div>
      <Editor
        key={current?.id}
        competitionId={competitionId}
        canEdit={canEdit}
        id={id}
        initialName={name}
        initialXml={current?.xml}
        initialManifest={JSON.stringify(current?.manifest, null, 2)}
        onSave={() => set(undefined)}
      />
    </>
  );
}
function Editor({
  competitionId,
  canEdit,
  id,
  initialName = "",
  initialXml = "",
  initialManifest = '{"events":[],"dataKeys":[]}',
  onSave,
}: {
  competitionId: number;
  canEdit: boolean;
  id?: number;
  initialName?: string;
  initialXml?: string;
  initialManifest?: string;
  onSave?: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [xml, setXml] = useState(initialXml);
  const [manifestText, setManifest] = useState(initialManifest);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const create = useServerAction(
    useReducer(reducers.manialinkCreate),
    "Cannot create manialink",
    "Manialink created",
  );
  const revise = useServerAction(
    useReducer(reducers.manialinkRevise),
    "Cannot save revision",
    "Revision created",
  );
  const rename = useServerAction(
    useReducer(reducers.manialinkRename),
    "Cannot rename manialink",
  );
  return (
    <fieldset disabled={pending || !canEdit} className="grid gap-3">
      <div className="flex gap-2">
        <Input
          placeholder="Manialink name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {id && canEdit && (
          <Button
            disabled={!name.trim() || name === initialName}
            onClick={() =>
              start(async () => {
                await rename({ manialinkId: id, name });
              })
            }
          >
            Rename
          </Button>
        )}
      </div>
      <label>
        XML
        <Textarea
          className="min-h-52 font-mono"
          value={xml}
          onChange={(e) => setXml(e.target.value)}
        />
      </label>
      <label>
        Manifest (JSON)
        <Textarea
          className="font-mono"
          value={manifestText}
          onChange={(e) => setManifest(e.target.value)}
        />
      </label>
      {error && <p className="text-destructive">{error}</p>}
      {canEdit && (
        <Button
          disabled={!xml.trim() || !name.trim()}
          onClick={() =>
            start(async () => {
              setError("");
              try {
                const manifest = manifestSchema.parse(JSON.parse(manifestText));
                if (id) {
                  if (await revise({ manialinkId: id, xml, manifest }))
                    onSave?.();
                } else if (
                  await create({ competitionId, name, xml, manifest })
                ) {
                  setName("");
                  setXml("");
                  setManifest(initialManifest);
                }
              } catch {
                setError("Use a JSON manifest with valid events and dataKeys.");
              }
            })
          }
        >
          {id ? "Create immutable revision" : "Create manialink"}
        </Button>
      )}
    </fieldset>
  );
}
