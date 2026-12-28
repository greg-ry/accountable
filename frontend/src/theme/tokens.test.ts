import { expect, it } from "vitest";
import { stages } from "../api/labels";
import tokens from "./tokens.css?raw";

const sources = import.meta.glob("../**/*.{ts,tsx,css}", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

function block(selector: string): Record<string, string> {
  const body = tokens.split(selector + " {")[1].split("}")[0];
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
  );
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const light = block(":root");
const dark = block('[data-theme="dark"]');

it("defines the same tokens in both modes", () => {
  expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort());
});

it.each([
  ["light", light],
  ["dark", dark],
])("%s text meets WCAG AA on its surfaces", (_mode, t) => {
  expect(contrast(t["--ink"], t["--page"])).toBeGreaterThanOrEqual(4.5);
  expect(contrast(t["--ink"], t["--panel"])).toBeGreaterThanOrEqual(4.5);
  expect(contrast(t["--ink-soft"], t["--page"])).toBeGreaterThanOrEqual(4.5);
  expect(contrast(t["--ink-soft"], t["--panel"])).toBeGreaterThanOrEqual(4.5);
  expect(contrast(t["--error"], t["--page"])).toBeGreaterThanOrEqual(4.5);
  expect(contrast(t["--error"], t["--panel"])).toBeGreaterThanOrEqual(4.5);
  expect(contrast(t["--accent-ink"], t["--accent"])).toBeGreaterThanOrEqual(
    4.5,
  );
  expect(contrast(t["--error-ink"], t["--error"])).toBeGreaterThanOrEqual(4.5);
});

it.each([
  ["light", light],
  ["dark", dark],
])("%s text on a card in hand meets WCAG AA", (_mode, t) => {
  for (const text of ["--ink", "--ink-soft", "--error"])
    expect(contrast(t[text], t["--lifted"]), text).toBeGreaterThanOrEqual(4.5);
});

it("makes a card in hand lighter than the others in dark", () => {
  expect(luminance(dark["--lifted"])).toBeGreaterThan(
    luminance(dark["--page"]),
  );
});

it.each([
  ["light", light],
  ["dark", dark],
])("%s outlines of controls stand out from their panel", (_mode, t) => {
  expect(contrast(t["--control-line"], t["--panel"])).toBeGreaterThanOrEqual(3);
});

it.each([
  ["light", light],
  ["dark", dark],
])("%s text on every stage's heading meets WCAG AA", (_mode, t) => {
  for (const { id } of stages) {
    // As Column.tsx has it: a shade of its own for the heading, or the stage's color.
    const heading = t[`--stage-${id}-head`] ?? t[`--stage-${id}`];
    const ratio = contrast(t[`--stage-${id}-ink`], heading);
    expect(ratio, id).toBeGreaterThanOrEqual(4.5);
  }
});

it.each([
  ["light", light],
  ["dark", dark],
])("%s charts stand out from their panel, with readable text", (_mode, t) => {
  for (const mark of ["--chart", "--chart-past"])
    expect(contrast(t[mark], t["--panel"]), mark).toBeGreaterThanOrEqual(3);
  // The line, and this month's figure, can be over the area under the line.
  expect(contrast(t["--chart"], t["--chart-area"])).toBeGreaterThanOrEqual(3);
  expect(contrast(t["--ink"], t["--chart-area"])).toBeGreaterThanOrEqual(4.5);
});

it("has a color of its own for every stage in both modes", () => {
  for (const tokensOf of [light, dark]) {
    const colors = stages.map(({ id }) => tokensOf[`--stage-${id}`]);
    expect(new Set(colors).size).toBe(stages.length);
    for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/);
  }
});

it("keeps color literals in tokens.css only", () => {
  const offenders = Object.entries(sources)
    .filter(
      ([path]) =>
        !path.endsWith("tokens.css") && !path.endsWith("tokens.test.ts"),
    )
    .filter(([, text]) => /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(text));
  expect(offenders.map(([path]) => path)).toEqual([]);
});
