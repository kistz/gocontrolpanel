"use client";
import { getAccountNames } from "@/lib/api-client/nadeo";
import { queryKeys, unwrap } from "@/lib/api-client/query";
import { useUsers } from "@/providers/users-provider";
import { useQueries } from "@tanstack/react-query";

// Accounts first seen through monitoring may have no in-game nickname yet.
export function useAccountNames(userIds: number[]) {
  const users = useUsers();
  const ids = [
    ...new Set(
      userIds.flatMap((id) => {
        const user = users.get(id);
        return user && !user.name.trim() ? [user.accountId.toString()] : [];
      }),
    ),
  ].sort();
  const batches = Array.from({ length: Math.ceil(ids.length / 50) }, (_, i) =>
    ids.slice(i * 50, i * 50 + 50),
  );
  const results = useQueries({
    queries: batches.map((batch) => ({
      queryKey: queryKeys.users("nadeo-account-names", batch),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        unwrap(getAccountNames(batch, signal)),
      staleTime: 60 * 60 * 1000,
    })),
  });
  const names = new Map(
    results.flatMap((result) => Object.entries(result.data ?? {})),
  );
  return (id: number) => {
    const user = users.get(id);
    return (
      user?.name.trim() ||
      (user && names.get(user.accountId.toString())?.trim()) ||
      "User #" + id
    );
  };
}
