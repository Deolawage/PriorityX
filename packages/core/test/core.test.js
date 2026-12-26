//PriorityX Core - Public API Tests
import {
  addDomain,
  createDefaultConfiguration,
  evaluatePolicy,
  evaluateSchedule,
  evaluateWebsiteAccess,
  getProtectionStatus,
  hasDomain,
  matchesDomain,
  parseHostname,
  removeDomain,
  validateConfiguration
} from "@priorityx/core";

test("exports the core public API from the package entry point", () => {
  expect(typeof parseHostname).toBe("function");
  expect(typeof matchesDomain).toBe("function");
  expect(typeof addDomain).toBe("function");
  expect(typeof removeDomain).toBe("function");
  expect(typeof hasDomain).toBe("function");
  expect(typeof evaluatePolicy).toBe("function");
  expect(typeof evaluateSchedule).toBe("function");
  expect(typeof evaluateWebsiteAccess).toBe("function");
  expect(typeof getProtectionStatus).toBe("function");
  expect(typeof createDefaultConfiguration).toBe("function");
  expect(typeof validateConfiguration).toBe("function");
});
