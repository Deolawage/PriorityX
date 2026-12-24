import { parseHostname } from "@priorityx/core";

test("exports parseHostname from the core package entry point", () => {
  expect(typeof parseHostname).toBe("function");
});
