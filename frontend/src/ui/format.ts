// Dates are "2026-03-01" and belong to no time zone. Times are ISO with an offset.

const DAY = 24 * 60 * 60 * 1000;

const twoDigits = (number: number) => String(number).padStart(2, "0");

// Not toISOString, which would give the date in UTC.
function localDate(at: Date): string {
  return [
    String(at.getFullYear()).padStart(4, "0"),
    twoDigits(at.getMonth() + 1),
    twoDigits(at.getDate()),
  ].join("-");
}

export function today(): string {
  return localDate(new Date());
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / DAY;
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
  });
}

/** Without the year if it is the current one. */
export function formatShortDate(date: string, today: string): string {
  const isThisYear = date.slice(0, 4) === today.slice(0, 4);
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: isThisYear ? undefined : "numeric",
    timeZone: "UTC",
  });
}

/** A month such as "2026-03", as "Mar 2026". */
export function formatMonth(month: string): string {
  return new Date(month).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** The day a time falls on, where the reader is. */
export function formatDay(at: string): string {
  return new Date(at).toLocaleDateString("en-US", { dateStyle: "medium" });
}

/** Such as "Today, 10:42 AM", or "Mar 3, 3:10 PM" earlier this year. */
export function formatDateTime(at: string, now: Date): string {
  const time = new Date(at);
  const day = localDate(time);
  const today = localDate(now);
  const dayText = day === today ? "Today" : formatShortDate(day, today);
  const clock = time.toLocaleTimeString("en-US", { timeStyle: "short" });
  // Never breaks before AM or PM.
  return `${dayText}, ${clock.replace(/\s/, "\u00a0")}`;
}

/** The same, for after other words. */
export function formatDateTimeInText(at: string, now: Date): string {
  return formatDateTime(at, now).replace("Today", "today");
}

/** A web address without the `https://` nearly all of them start with. */
export function formatWebsite(address: string): string {
  return address.replace(/^https:\/\//i, "");
}

export function formatMoney(dollars: number): string {
  return dollars.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

/** For the axis of a chart, such as "$75k" or "$1.2M". */
export function formatShortMoney(dollars: number): string {
  return dollars
    .toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      notation: "compact",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })
    .replace("K", "k");
}

/** For the value of a datetime-local input, which has no time zone of its own. */
export function toLocalInput(at: string): string {
  const time = new Date(at);
  return `${localDate(time)}T${twoDigits(time.getHours())}:${twoDigits(time.getMinutes())}`;
}

export function fromLocalInput(value: string): string {
  return new Date(value).toISOString();
}
