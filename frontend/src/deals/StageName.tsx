import type { CSSProperties } from "react";
import type { Stage } from "../api/types";
import "./deals.css";
import { detailsOf } from "./stages";

/** A stage's name beside its color. */
export function StageName({ stage }: { stage: Stage }) {
  const color = { "--stage": `var(--stage-${stage})` } as CSSProperties;
  return (
    <span className="stage-name" style={color}>
      {detailsOf(stage).label}
    </span>
  );
}
