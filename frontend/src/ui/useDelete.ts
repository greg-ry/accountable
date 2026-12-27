import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "react-router";
import { api } from "../api/client";
import { useChange } from "../api/queries";
import { focusFirstControl } from "./focus";

/** Deletes the record at a path. From the record's own page, give the list to leave for. */
export function useDelete(path: string, listPage?: string) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isOnScreen = useIsOnScreen();
  const change = useChange(async () => {
    await api<void>("DELETE", path);
    // Not if the person has already gone elsewhere, with Back for one.
    if (!listPage || !isOnScreen.current) return false;
    // Or the list would show the deleted row until it has loaded again.
    queryClient.removeQueries({ type: "inactive" });
    // Off the page before the reload, so that nothing asks for the deleted record.
    flushSync(() => navigate(listPage, { replace: true }));
    return true;
  });

  return async () => {
    const hasLeft = await change.mutateAsync();
    // The dialog left with the record's page, so it can't place the keyboard.
    if (hasLeft) focusFirstControl();
  };
}

function useIsOnScreen() {
  const isOnScreen = useRef(true);
  useEffect(() => {
    isOnScreen.current = true;
    return () => {
      isOnScreen.current = false;
    };
  }, []);
  return isOnScreen;
}
