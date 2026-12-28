import { useState } from "react";
import { api } from "../api/client";
import { stages } from "../api/labels";
import { useChange } from "../api/queries";
import type { Deal, DealInput, Stage } from "../api/types";
import { addDays, today } from "../ui/format";
import { DATE_RANGE, REQUIRED_NAME } from "../ui/inputProps";
import { LinkField, linkIn } from "../ui/LinkField";
import { RecordDialog } from "../ui/RecordDialog";
import { problemWithDollars, readChance, readDollars } from "./numbers";
import { detailsOf, isOpen } from "./stages";

type DealDialogProps = {
  deal?: Deal;
  /** For a new deal, what is chosen to begin with. */
  stage?: Stage;
  organizationId?: number;
  contactId?: number;
  onClose(): void;
};

/** Adds a deal, or edits the one it is given. */
export function DealDialog({
  deal,
  stage: firstStage = "new",
  organizationId,
  contactId,
  onClose,
}: DealDialogProps) {
  const closing = useClosing(deal, firstStage);
  const change = useChange((input: DealInput) =>
    deal
      ? api<Deal>("PUT", `/api/deals/${deal.id}`, input)
      : api<Deal>("POST", "/api/deals", input),
  );

  async function save(form: FormData) {
    await change.mutateAsync({
      name: String(form.get("name")),
      organization_id: linkIn(form, "organization"),
      contact_id: linkIn(form, "contact"),
      value: readDollars(String(form.get("value")))!,
      stage: closing.stage,
      // Not from the form, which leaves out an input that is turned off.
      probability: readChance(closing.chance)!,
      close_date: closing.date,
    });
  }

  return (
    <RecordDialog
      title={deal ? `Edit ${deal.name}` : "Add deal"}
      onSave={save}
      onClose={onClose}
    >
      <label className="wide">
        Name
        <input {...REQUIRED_NAME} name="name" defaultValue={deal?.name} />
      </label>
      <LinkField
        kind="organization"
        owner="deal"
        chosen={deal ? deal.organization?.id : organizationId}
      />
      <LinkField
        kind="contact"
        owner="deal"
        chosen={deal ? deal.contact?.id : contactId}
      />
      <label>
        Stage
        <select
          value={closing.stage}
          onChange={(event) => closing.chooseStage(event.target.value as Stage)}
        >
          {stages.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Value in US dollars
        <input
          inputMode="numeric"
          autoComplete="off"
          className="number"
          name="value"
          defaultValue={(deal?.value ?? 0).toLocaleString("en-US")}
          // So that typing replaces the 0 instead of adding to it.
          onFocus={({ target }) => target.value === "0" && target.select()}
          onChange={({ target }) =>
            target.setCustomValidity(problemWithDollars(target.value))
          }
        />
      </label>
      <label>
        Chance of closing, %
        <input
          // On every render, as choosing a stage changes the chance too.
          ref={(input) =>
            input?.setCustomValidity(
              readChance(closing.chance) === null
                ? "Enter a whole number from 0 to 100."
                : "",
            )
          }
          inputMode="numeric"
          autoComplete="off"
          className="number"
          disabled={!isOpen(closing.stage)}
          value={closing.chance}
          onChange={(event) => closing.setChance(event.target.value)}
        />
      </label>
      <label>
        Close date
        <input
          {...DATE_RANGE}
          type="date"
          className="number"
          required
          max={closing.latestDate}
          value={closing.date}
          onChange={(event) => closing.setDate(event.target.value)}
        />
      </label>
    </RecordDialog>
  );
}

/** The stage, and the chance and close date that follow it. */
function useClosing(deal: Deal | undefined, firstStage: Stage) {
  const [stage, setStage] = useState(deal?.stage ?? firstStage);
  const [chance, setChance] = useState(
    String(deal?.probability ?? detailsOf(stage).probability),
  );
  const [date, setDate] = useState(
    () => deal?.close_date ?? (isOpen(stage) ? addDays(today(), 30) : today()),
  );

  // What the form had, so that a stage chosen by mistake loses nothing.
  const [left, setLeft] = useState<
    Partial<Record<Stage, { chance: string; date: string }>>
  >({});
  // For a new deal that starts at Won or Lost, the date it would have if it were open.
  const [openDate, setOpenDate] = useState(() =>
    deal ? undefined : addDays(today(), 30),
  );

  function chooseStage(next: Stage) {
    // Won or Lost only sets the date for as long as it is chosen.
    const dateIfOpen = isOpen(stage) ? date : (openDate ?? date);
    setLeft({ ...left, [stage]: { chance, date } });
    setOpenDate(dateIfOpen);
    setStage(next);
    setChance(left[next]?.chance ?? String(detailsOf(next).probability));
    setDate(isOpen(next) ? dateIfOpen : (left[next]?.date ?? today()));
  }

  const latestDate = isOpen(stage) ? DATE_RANGE.max : latestClosed(stage, deal);
  return { stage, chooseStage, chance, setChance, date, setDate, latestDate };
}

/** Today, or a later date that the deal already closed on, as a teammate further east can be a day ahead. */
function latestClosed(stage: Stage, deal: Deal | undefined): string {
  const closedOn = deal?.stage === stage ? deal.close_date : "";
  return closedOn > today() ? closedOn : today();
}
