import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router";

/**
 * Opens a new page at the top. Back and Forward bring back the place, also on a
 * page that has to load again and is too short for it until then. React Router's
 * own ScrollRestoration needs a data router.
 */
export function ScrollPlace() {
  const { key } = useLocation();
  const navigation = useNavigationType();
  const places = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    // Without one after a refresh, which the browser sees to.
    const placeBefore = places.current.get(key);
    let wanted = navigation === "POP" ? placeBefore : 0;
    const goToPlace = () => window.scrollTo(0, wanted!);
    // Not for a table's search, which replaces its own address. A delete does too, but
    // the list it opens is still loading, so it is at the top already.
    if (navigation !== "REPLACE" && wanted !== undefined) goToPlace();

    const note = () => places.current.set(key, wanted || window.scrollY);
    note();
    window.addEventListener("scroll", note);
    if (!wanted) return () => window.removeEventListener("scroll", note);

    const growth = new ResizeObserver(goToPlace);
    growth.observe(document.body);
    // From here on the place is the person's own.
    const stop = () => {
      wanted = undefined;
      growth.disconnect();
    };
    const acts = ["wheel", "pointerdown", "keydown"];
    for (const act of acts) window.addEventListener(act, stop, true);
    return () => {
      stop();
      window.removeEventListener("scroll", note);
      for (const act of acts) window.removeEventListener(act, stop, true);
    };
  }, [key, navigation]);

  return null;
}
