//PriorityX Core - Integration Tests
import * as core from "@priorityx/core";

const EXPECTED_PUBLIC_EXPORTS = [
  "addDomain",
  "createDefaultConfiguration",
  "evaluatePolicy",
  "evaluateSchedule",
  "evaluateWebsiteAccess",
  "getProtectionStatus",
  "hasDomain",
  "matchesDomain",
  "parseHostname",
  "removeDomain",
  "validateConfiguration"
];

function expectFailure(result, code) {
  expect(result.ok).toBe(false);
  expect(result.error.code).toBe(code);
  expect(typeof result.error.message).toBe("string");
  expect(result.error.message.length).toBeGreaterThan(0);
}

describe("core public API", () => {
  test("exports only the intended public functions", () => {
    expect(Object.keys(core).sort()).toEqual(EXPECTED_PUBLIC_EXPORTS);

    for (const name of EXPECTED_PUBLIC_EXPORTS) {
      expect(typeof core[name]).toBe("function");
    }
  });

  test("does not expose internal validation helpers", () => {
    expect(core.validateBlocklist).toBeUndefined();
    expect(core.validateCanonicalHostname).toBeUndefined();
    expect(core.validateSchedule).toBeUndefined();
    expect(core.validateCurrentTime).toBeUndefined();
    expect(core.validateProtection).toBeUndefined();
    expect(core.validateConfigurationObject).toBeUndefined();
  });
});

describe("domain and blocklist integration", () => {
  test("uses a parsed canonical hostname for blocklist operations", () => {
    const parsed = core.parseHostname("  Example.COM  ");

    expect(parsed).toEqual({
      ok: true,
      value: "example.com"
    });

    const added = core.addDomain([], parsed.value);

    expect(added).toEqual({
      ok: true,
      value: {
        blocklist: ["example.com"],
        status: "added"
      }
    });

    expect(core.hasDomain(added.value.blocklist, parsed.value)).toEqual({
      ok: true,
      value: true
    });

    expect(core.removeDomain(added.value.blocklist, parsed.value)).toEqual({
      ok: true,
      value: {
        blocklist: [],
        status: "removed"
      }
    });
  });

  test("does not turn invalid hostname input into a blocklist entry", () => {
    const invalidHostname = "https://example.com";
    const parsed = core.parseHostname(invalidHostname);

    expect(parsed.ok).toBe(false);
    expectFailure(
      core.addDomain([], invalidHostname),
      "BLOCKLIST_INVALID_DOMAIN"
    );
    expectFailure(
      core.hasDomain([], invalidHostname),
      "BLOCKLIST_INVALID_DOMAIN"
    );
  });

  test("preserves no-change blocklist results", () => {
    const blocklist = ["example.com"];
    const duplicate = core.addDomain(blocklist, "example.com");
    const missing = core.removeDomain(blocklist, "reddit.com");

    expect(duplicate).toEqual({
      ok: true,
      value: {
        blocklist,
        status: "already_exists"
      }
    });
    expect(missing).toEqual({
      ok: true,
      value: {
        blocklist,
        status: "not_found"
      }
    });
    expect(blocklist).toEqual(["example.com"]);
  });
});

describe("domain matching and policy integration", () => {
  test("blocks exact and subdomain hostnames", () => {
    const blocklist = ["example.com"];

    expect(core.evaluatePolicy("example.com", blocklist)).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "example.com"
      }
    });

    expect(core.evaluatePolicy("www.example.com", blocklist)).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "example.com"
      }
    });

    expect(core.evaluatePolicy("deep.shop.example.com", blocklist)).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "example.com"
      }
    });
  });

  test("allows unrelated and similar-looking domains", () => {
    const blocklist = ["example.com"];

    for (const hostname of [
      "notexample.com",
      "example.org",
      "example.com.ng"
    ]) {
      expect(core.evaluatePolicy(hostname, blocklist)).toEqual({
        ok: true,
        value: {
          decision: "allowed",
          reason: "no_match",
          matchedDomain: null
        }
      });
    }
  });

  test("reports the most specific matching domain", () => {
    expect(
      core.evaluatePolicy("deep.shop.example.com", [
        "example.com",
        "shop.example.com"
      ])
    ).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "shop.example.com"
      }
    });
  });
});

describe("schedule integration", () => {
  test("evaluates active, inactive, and disabled schedules", () => {
    const schedule = {
      enabled: true,
      periods: [
        {
          days: [1],
          start: "22:00",
          end: "07:00"
        }
      ]
    };

    expect(core.evaluateSchedule(schedule, {
      weekday: 1,
      time: "22:00"
    })).toEqual({
      ok: true,
      value: {
        active: true,
        reason: "scheduled"
      }
    });

    expect(core.evaluateSchedule(schedule, {
      weekday: 2,
      time: "07:00"
    })).toEqual({
      ok: true,
      value: {
        active: false,
        reason: "outside_schedule"
      }
    });

    expect(core.evaluateSchedule({
      enabled: false,
      periods: schedule.periods
    }, {
      weekday: 1,
      time: "23:00"
    })).toEqual({
      ok: true,
      value: {
        active: false,
        reason: "schedule_disabled"
      }
    });
  });

  test("returns an error for invalid scheduling configuration", () => {
    expectFailure(core.evaluateSchedule({
      enabled: true,
      periods: [
        {
          days: [1],
          start: "09:00",
          end: "09:00"
        }
      ]
    }, {
      weekday: 1,
      time: "12:00"
    }), "SCHEDULE_EQUAL_TIMES");
  });
});

describe("cross-module independence and immutability", () => {
  test("evaluates a frozen blocklist without modifying it", () => {
    const blocklist = Object.freeze(["example.com"]);

    expect(core.evaluatePolicy("example.com", blocklist)).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "example.com"
      }
    });
    expect(Object.isFrozen(blocklist)).toBe(true);
    expect(blocklist).toEqual(["example.com"]);
  });

  test("policy evaluation does not mutate the blocklist", () => {
    const blocklist = ["example.com", "shop.example.com"];
    const original = [...blocklist];

    expect(core.evaluatePolicy("deep.shop.example.com", blocklist)).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "shop.example.com"
      }
    });
    expect(blocklist).toEqual(original);
  });

  test("schedule evaluation does not mutate its input", () => {
    const schedule = {
      enabled: true,
      periods: [
        {
          days: [1],
          start: "22:00",
          end: "07:00"
        }
      ]
    };
    const currentTime = {
      weekday: 2,
      time: "06:00"
    };
    const originalSchedule = structuredClone(schedule);
    const originalCurrentTime = { ...currentTime };

    expect(core.evaluateSchedule(schedule, currentTime)).toEqual({
      ok: true,
      value: {
        active: true,
        reason: "scheduled"
      }
    });
    expect(schedule).toEqual(originalSchedule);
    expect(currentTime).toEqual(originalCurrentTime);
  });

  test("invalid input in one module does not corrupt another module", () => {
    const blocklist = ["example.com"];
    const original = [...blocklist];

    expectFailure(
      core.evaluatePolicy("Example.com", blocklist),
      "POLICY_HOSTNAME_NOT_CANONICAL"
    );
    expect(blocklist).toEqual(original);

    expect(core.addDomain(blocklist, "reddit.com")).toEqual({
      ok: true,
      value: {
        blocklist: ["example.com", "reddit.com"],
        status: "added"
      }
    });
    expect(blocklist).toEqual(original);
  });
});

describe("result and error consistency", () => {
  test("keeps success and failure contracts consistent", () => {
    expect(core.parseHostname("example.com")).toEqual({
      ok: true,
      value: "example.com"
    });
    expect(core.hasDomain(["example.com"], "example.com")).toEqual({
      ok: true,
      value: true
    });

    expectFailure(
      core.parseHostname("https://example.com"),
      "HOSTNAME_URL_NOT_ALLOWED"
    );
    expectFailure(
      core.evaluatePolicy("Example.com", []),
      "POLICY_HOSTNAME_NOT_CANONICAL"
    );
    expectFailure(
      core.evaluateSchedule({
        enabled: true,
        periods: []
      }, {
        weekday: 1,
        time: "24:00"
      }),
      "SCHEDULE_INVALID_CURRENT_TIME"
    );
  });

  test("does not expose raw input in error messages", () => {
    const rawInput = "Private-Example-Input-123.com";
    const result = core.evaluatePolicy(rawInput, []);

    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain(rawInput);
  });

  test("does not silently convert invalid input into an allowed decision", () => {
    expectFailure(
      core.evaluatePolicy("Example.com", []),
      "POLICY_HOSTNAME_NOT_CANONICAL"
    );
    expectFailure(
      core.evaluatePolicy("example.com", ["example.com", "example.com"]),
      "POLICY_INVALID_BLOCKLIST"
    );
  });
});
