import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api, ApiError } from "./client";
import type { Contact, Deal, Organization } from "./types";

const isRefusal = (error: Error) =>
  error instanceof ApiError && error.status >= 400 && error.status < 500;

export function newQueryClient(): QueryClient {
  // By default a request waits for the connection to come back, without a word.
  const networkMode = "always";
  return new QueryClient({
    defaultOptions: {
      queries: {
        networkMode,
        refetchOnWindowFocus: false,
        retry: (failures, error) => failures < 1 && !isRefusal(error),
      },
      mutations: { networkMode },
    },
  });
}

/** Loads what the API gives at a path, such as "/api/organizations/5". */
export function useRecord<T>(path: string) {
  return useQuery({ queryKey: [path], queryFn: () => api<T>("GET", path) });
}

export const useOrganizations = () =>
  useRecord<Organization[]>("/api/organizations");

export const useContacts = () => useRecord<Contact[]>("/api/contacts");

export const useDeals = () => useRecord<Deal[]>("/api/deals");

/** A change to the data. It finishes once everything on screen has reloaded. */
export function useChange<Input, Result>(
  call: (input: Input) => Promise<Result>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: async () => {
      // A list that is off screen would open with what it had before the change.
      queryClient.removeQueries({ type: "inactive" });
      await queryClient.invalidateQueries();
      // TanStack tells the screen a tick later. Wait, so that it has redrawn.
      await new Promise((redrawn) => setTimeout(redrawn));
    },
  });
}
