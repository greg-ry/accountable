import {
  useMutation,
  useMutationState,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../api/client";
import type { Deal, Stage } from "../api/types";
import { moveCard } from "./board";

type Move = {
  id: number;
  stage: Stage;
  beforeId: number | null;
  /** The person's own date at the drop. */
  today: string;
};

const DEALS = ["/api/deals"];
const MOVE = ["move deal"];

const applyMove = (deals: Deal[], { id, stage, beforeId, today }: Move) =>
  moveCard(deals, id, stage, beforeId, today);

/**
 * Moves cards, one after the other. Its deals are the loaded ones with the moves
 * still waiting on top, so a move that fails takes back only itself.
 */
export function useMoveDeal(loaded: Deal[] | undefined) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<Error | null>(null);
  const waiting = useMutationState({
    filters: { mutationKey: MOVE, status: "pending" },
    select: (mutation) => mutation.state.variables as Move,
  });

  const { mutate } = useMutation({
    mutationKey: MOVE,
    scope: { id: "board" },
    mutationFn: ({ id, stage, beforeId, today }: Move) =>
      api<Deal>("POST", `/api/deals/${id}/move`, {
        stage,
        before_id: beforeId,
        today,
      }),
    onSuccess: async (_deal, move) => {
      // A load that began before the move would bring back the old place.
      await queryClient.cancelQueries({ queryKey: DEALS });
      queryClient.setQueryData<Deal[]>(
        DEALS,
        (deals) => deals && applyMove(deals, move),
      );
    },
    onError: setError,
    onSettled: () => {
      const isLast = queryClient.isMutating({ mutationKey: MOVE }) === 1;
      if (!isLast) return;
      queryClient.removeQueries({ type: "inactive" });
      // Not awaited, as the next move would wait for it too.
      void queryClient.invalidateQueries();
    },
  });

  function move(next: Move) {
    setError(null);
    mutate(next);
  }

  return { deals: loaded && waiting.reduce(applyMove, loaded), move, error };
}
