"use client";
import { useUsers } from "@/providers/users-provider";

export function useAccountNames() {
  const users = useUsers();
  return (id: number) => users.get(id)?.name.trim() || "User #" + id;
}
