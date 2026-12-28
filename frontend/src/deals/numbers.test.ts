import { expect, it } from "vitest";
import { readChance, readDollars } from "./numbers";

it.each([
  ["0", 0],
  ["45000", 45000],
  ["45,000", 45000],
  ["$45,000", 45000],
  ["$ 45,000", 45000],
  ["1,250,000", 1250000],
  ["1,000,000,000", 1000000000],
  ["  45,000  ", 45000],
  ["45 000", 45000],
  ["1 250 000", 1250000],
  // As a spreadsheet in Polish or French has it.
  ["45\u00a0000", 45000],
  ["45\u202f000", 45000],
])("reads %j as %i dollars", (text, dollars) => {
  expect(readDollars(text)).toBe(dollars);
});

it.each([
  "",
  " ",
  "$",
  "45.000",
  "45.50",
  "45,00",
  "4,5000",
  "45,0000",
  "1250,000",
  "45,000.00",
  "1,250 000",
  "1.250.000",
  "45,,000",
  ",000",
  "45,",
  // Half a dollar where a comma marks the decimals.
  "0,500",
  "1e5",
  "-5",
  "+5",
  "(45,000)",
  "45k",
  "forty",
  "0x10",
  "€45,000",
  "45,000 $",
  // Two neighboring cells of a spreadsheet.
  "45\t500",
  "45\n500",
  "Infinity",
])("refuses %j rather than guess", (text) => {
  expect(readDollars(text)).toBeNull();
});

it.each([
  ["0", 0],
  ["75", 75],
  [" 75 ", 75],
  ["100", 100],
])("reads %j as a chance of %i%%", (text, chance) => {
  expect(readChance(text)).toBe(chance);
});

it.each(["", " ", "101", "7,5", "7.5", "75.0", "10,000", "-1", "1e1", "abc"])(
  "refuses %j as a chance",
  (text) => {
    expect(readChance(text)).toBeNull();
  },
);
