import {
  addDomain,
  hasDomain,
  matchesDomain,
  parseHostname,
  removeDomain
} from "@priorityx/core";

test("exports the domain API from the core package entry point", () => {
  expect(typeof parseHostname).toBe("function");
  expect(typeof matchesDomain).toBe("function");
  expect(typeof addDomain).toBe("function");
  expect(typeof removeDomain).toBe("function");
  expect(typeof hasDomain).toBe("function");
});
