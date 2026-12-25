import {
  addDomain,
  evaluatePolicy,
  evaluateSchedule,
  hasDomain,
  matchesDomain,
  parseHostname,
  removeDomain
} from "@priorityx/core";

test("exports the core public API from the package entry point", () => {
  expect(typeof parseHostname).toBe("function");
  expect(typeof matchesDomain).toBe("function");
  expect(typeof addDomain).toBe("function");
  expect(typeof removeDomain).toBe("function");
  expect(typeof hasDomain).toBe("function");
  expect(typeof evaluatePolicy).toBe("function");
  expect(typeof evaluateSchedule).toBe("function");
});
