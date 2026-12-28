import { useId, useRef, useState } from "react";
import { activityLabels } from "../api/labels";
import { useRecord } from "../api/queries";
import type { Activity, TimelineItem } from "../api/types";
import { formatDateTimeInText } from "../ui/format";
import { AfterReload } from "../ui/AfterReload";
import { PageState } from "../ui/PageState";
import { ActivityDialog } from "./ActivityDialog";
import { DeleteActivity } from "./DeleteActivity";
import { TimelineEntry } from "./TimelineEntry";

/** The timeline of the contact or deal at a path such as "/api/deals/3". */
export function Timeline({ path }: { path: string }) {
  const { data: items, error } = useRecord<TimelineItem[]>(`${path}/timeline`);
  // Kept here, not in an entry, which goes when its activity is deleted.
  const [open, setOpen] = useState<
    { form: "log" } | { form: "edit" | "delete"; activity: Activity }
  >();
  const logButton = useRef<HTMLButtonElement>(null);
  const headingId = useId();
  const [, , section, id] = path.split("/");
  const isContact = section === "contacts";
  const parent = isContact ? { contactId: Number(id) } : { dealId: Number(id) };
  const close = () => setOpen(undefined);

  return (
    <>
      {/* The dialogs are outside it, as a panel sets how its headings look. */}
      <section className="panel" aria-labelledby={headingId}>
        <div className="panel-head">
          <h2 id={headingId}>Timeline</h2>
          <button
            ref={logButton}
            type="button"
            onClick={() => setOpen({ form: "log" })}
          >
            Log activity
          </button>
        </div>
        {(error || !items) && (
          <PageState
            error={error}
            missingText={`This ${section.slice(0, -1)} no longer exists.`}
          />
        )}
        {items?.length === 0 && <p className="soft">Nothing logged yet.</p>}
        <ol className="entries">
          {items?.map((item) =>
            item.kind === "stage" ? (
              <TimelineEntry
                key={`stage ${item.id}`}
                item={item}
                showRecord={isContact}
              />
            ) : (
              <TimelineEntry
                key={`activity ${item.activity.id}`}
                item={item}
                showRecord={isContact && item.activity.deal !== null}
              >
                <Actions
                  activity={item.activity}
                  onChoose={(form) =>
                    setOpen({ form, activity: item.activity })
                  }
                />
              </TimelineEntry>
            ),
          )}
        </ol>
      </section>
      {open?.form === "log" && <ActivityDialog {...parent} onClose={close} />}
      {open?.form === "edit" && (
        <AfterReload
          title="Edit activity"
          path={`${path}/timeline`}
          onClose={close}
        >
          <ActivityDialog
            activity={latest(open.activity, items)}
            onClose={close}
          />
        </AfterReload>
      )}
      {open?.form === "delete" && (
        <DeleteActivity
          activity={open.activity}
          onDeleted={() => logButton.current!.focus()}
          onClose={close}
        />
      )}
    </>
  );
}

/** The activity as it last loaded, so that an open form shows a tick that was still being saved. */
function latest(activity: Activity, items: TimelineItem[] = []): Activity {
  const loaded = items
    .filter((item) => item.kind === "activity")
    .find((item) => item.activity.id === activity.id);
  return loaded?.activity ?? activity;
}

function Actions({
  activity: { type, happened_at },
  onChoose,
}: {
  activity: Activity;
  onChoose(form: "edit" | "delete"): void;
}) {
  const time = formatDateTimeInText(happened_at, new Date());
  const name = `${activityLabels[type].toLowerCase()}, ${time}`;
  return (
    <div className="row-actions">
      <button
        type="button"
        className="quiet"
        aria-label={`Edit ${name}`}
        onClick={() => onChoose("edit")}
      >
        Edit
      </button>
      <button
        type="button"
        className="quiet"
        aria-label={`Delete ${name}`}
        onClick={() => onChoose("delete")}
      >
        Delete
      </button>
    </div>
  );
}
