import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Address } from "./Address";

afterEach(cleanup);

it.each([
  ["ana.b@acme.example.com", "ana|.b@|acme|.example|.com"],
  ["acme.example.com/about", "acme|.example|.com/about"],
  ["acme", "acme"],
])("lets %s wrap only between its parts", (address, parts) => {
  const { container } = render(<Address>{address}</Address>);
  expect(container.textContent).toBe(address);
  const wraps = container.innerHTML.replaceAll("<wbr>", "|");
  expect(wraps).toBe(`<span class="address">${parts}</span>`);
});
