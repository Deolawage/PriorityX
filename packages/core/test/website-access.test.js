//PriorityX Core - Website Access Evaluation Tests

import {
  evaluatePolicy,
  evaluateWebsiteAccess,
  getProtectionStatus,
  hasDomain,
  parseHostname
} from "@priorityx/core";

function expectFailure(result, code) {
  expect(result.ok).toBe(false);
  expect(result.error.code).toBe(code);
  expect(typeof result.error.message).toBe("string");
  expect(result.error.message.length).toBeGreaterThan(0);
}

function input({
  mode = "manual",
  enabled = true,
  schedule = {
    enabled: true,
    periods: []
  },
  currentTime = {
    weekday: 1,
    time: "12:00"
  },
  hostname = "facebook.com",
  blocklist = ["facebook.com", "instagram.com"]
} = {}) {
  return {
    protection: {
      mode,
      enabled
    },
    schedule,
    currentTime,
    hostname,
    blocklist
  };
}

describe("evaluateWebsiteAccess input validation", () => {
  test.each([
    null,
    undefined,
    [],
    "input",
    42
  ])("rejects invalid top-level input %#", (value) => {
    expectFailure(
      evaluateWebsiteAccess(value),
      "WEBSITE_ACCESS_INVALID_INPUT"
    );
  });

  test.each([
    "protection",
    "schedule",
    "currentTime",
    "hostname",
    "blocklist"
  ])("rejects a missing %s property", (property) => {
    const value = input();
    delete value[property];

    expectFailure(
      evaluateWebsiteAccess(value),
      "WEBSITE_ACCESS_INVALID_INPUT"
    );
  });

  test("rejects unexpected top-level properties", () => {
    expectFailure(
      evaluateWebsiteAccess({
        ...input(),
        extra: true
      }),
      "WEBSITE_ACCESS_INVALID_INPUT"
    );
  });

  test("rejects a non-plain object", () => {
    const value = Object.create({ prototype: true });
    Object.assign(value, input());

    expectFailure(
      evaluateWebsiteAccess(value),
      "WEBSITE_ACCESS_INVALID_INPUT"
    );
  });

  test.each([
    null,
    undefined,
    [],
    "protection",
    42
  ])("rejects invalid protection object %#", (protection) => {
    expectFailure(
      evaluateWebsiteAccess({
        ...input(),
        protection
      }),
      "PROTECTION_INVALID_PROTECTION"
    );
  });

  test("propagates protection errors", () => {
    const value = input({
      mode: "automatic"
    });
    const expected = getProtectionStatus({
      protection: value.protection,
      schedule: value.schedule,
      currentTime: value.currentTime
    });

    expect(evaluateWebsiteAccess(value)).toEqual(expected);
  });

  test("propagates schedule errors", () => {
    const value = input({
      enabled: false,
      schedule: {
        enabled: true,
        periods: [
          {
            days: [1],
            start: "09:00",
            end: "09:00"
          }
        ]
      }
    });
    const expected = getProtectionStatus({
      protection: value.protection,
      schedule: value.schedule,
      currentTime: value.currentTime
    });

    expect(evaluateWebsiteAccess(value)).toEqual(expected);
  });

  test("propagates current-time errors", () => {
    const value = input({
      enabled: false,
      currentTime: {
        weekday: 1,
        time: "24:00"
      }
    });
    const expected = getProtectionStatus({
      protection: value.protection,
      schedule: value.schedule,
      currentTime: value.currentTime
    });

    expect(evaluateWebsiteAccess(value)).toEqual(expected);
  });
});

describe("evaluateWebsiteAccess hostname validation", () => {
  test("accepts a valid canonical hostname", () => {
    expect(evaluateWebsiteAccess(input({
      hostname: "facebook.com"
    }))).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "facebook.com"
      }
    });
  });

  test.each([
    ["https://facebook.com", "HOSTNAME_URL_NOT_ALLOWED"],
    ["127.0.0.1", "HOSTNAME_IP_NOT_ALLOWED"],
    ["facebook.com:443", "HOSTNAME_PORT_NOT_ALLOWED"],
    ["", "HOSTNAME_EMPTY"]
  ])("propagates invalid hostname error for %s", (hostname, code) => {
    const value = input({
      hostname
    });
    const expected = parseHostname(hostname);

    expect(evaluateWebsiteAccess(value)).toEqual(expected);
    expect(expected.error.code).toBe(code);
  });

  test("rejects a valid but noncanonical hostname", () => {
    expectFailure(
      evaluateWebsiteAccess(input({
        hostname: "Facebook.com"
      })),
      "WEBSITE_ACCESS_HOSTNAME_NOT_CANONICAL"
    );
  });

  test("validates an invalid hostname while protection is inactive", () => {
    const value = input({
      enabled: false,
      hostname: "https://facebook.com"
    });
    const expected = parseHostname(value.hostname);

    expect(evaluateWebsiteAccess(value)).toEqual(expected);
  });
});

describe("evaluateWebsiteAccess blocklist validation", () => {
  test("accepts a valid blocklist", () => {
    expect(evaluateWebsiteAccess(input({
      blocklist: ["facebook.com", "instagram.com"]
    }))).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "facebook.com"
      }
    });
  });

  test.each([
    null,
    undefined,
    {},
    "facebook.com",
    42
  ])("propagates non-array blocklist error %#", (blocklist) => {
    const value = {
      ...input(),
      blocklist
    };
    const expected = hasDomain(blocklist, value.hostname);

    expect(evaluateWebsiteAccess(value)).toEqual(expected);
  });

  test("propagates invalid blocklist domain error", () => {
    const value = input({
      blocklist: ["facebook.com", "https://instagram.com"]
    });
    const expected = hasDomain(value.blocklist, value.hostname);

    expect(evaluateWebsiteAccess(value)).toEqual(expected);
  });

  test("propagates noncanonical blocklist domain error", () => {
    const value = input({
      blocklist: ["facebook.com", "Instagram.com"]
    });
    const expected = hasDomain(value.blocklist, value.hostname);

    expect(evaluateWebsiteAccess(value)).toEqual(expected);
  });

  test("propagates duplicate blocklist error", () => {
    const value = input({
      blocklist: ["facebook.com", "facebook.com"]
    });
    const expected = hasDomain(value.blocklist, value.hostname);

    expect(evaluateWebsiteAccess(value)).toEqual(expected);
  });

  test("validates an invalid blocklist while protection is inactive", () => {
    const value = input({
      enabled: false,
      blocklist: ["facebook.com", "https://instagram.com"]
    });
    const expected = hasDomain(value.blocklist, value.hostname);

    expect(evaluateWebsiteAccess(value)).toEqual(expected);
  });
});

describe("evaluateWebsiteAccess protection behavior", () => {
  test("returns protection_inactive when manual protection is disabled", () => {
    expect(evaluateWebsiteAccess(input({
      enabled: false
    }))).toEqual({
      ok: true,
      value: {
        decision: "allowed",
        reason: "protection_inactive",
        matchedDomain: null
      }
    });
  });

  test("returns scheduled_active policy result", () => {
    expect(evaluateWebsiteAccess(input({
      mode: "scheduled",
      enabled: false,
      schedule: {
        enabled: true,
        periods: [
          {
            days: [1],
            start: "22:00",
            end: "07:00"
          }
        ]
      },
      currentTime: {
        weekday: 1,
        time: "23:00"
      }
    }))).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "facebook.com"
      }
    });
  });

  test("returns protection_inactive for disabled schedule", () => {
    expect(evaluateWebsiteAccess(input({
      mode: "scheduled",
      schedule: {
        enabled: false,
        periods: []
      }
    }))).toEqual({
      ok: true,
      value: {
        decision: "allowed",
        reason: "protection_inactive",
        matchedDomain: null
      }
    });
  });

  test("returns protection_inactive outside schedule", () => {
    expect(evaluateWebsiteAccess(input({
      mode: "scheduled",
      schedule: {
        enabled: true,
        periods: [
          {
            days: [1],
            start: "09:00",
            end: "17:00"
          }
        ]
      },
      currentTime: {
        weekday: 2,
        time: "12:00"
      }
    }))).toEqual({
      ok: true,
      value: {
        decision: "allowed",
        reason: "protection_inactive",
        matchedDomain: null
      }
    });
  });
});

describe("evaluateWebsiteAccess policy behavior", () => {
  test.each([
    ["facebook.com", ["facebook.com"], "facebook.com"],
    ["www.facebook.com", ["facebook.com"], "facebook.com"],
    ["deep.shop.facebook.com", ["facebook.com"], "facebook.com"],
    ["facebook.org", ["facebook.com"], null]
  ])("evaluates %s against %s", (hostname, blocklist, matchedDomain) => {
    const value = input({
      hostname,
      blocklist
    });
    const expected = evaluatePolicy(hostname, blocklist);

    expect(evaluateWebsiteAccess(value)).toEqual(expected);
    expect(expected.value.matchedDomain).toBe(matchedDomain);
  });

  test("returns the most specific matching domain", () => {
    const value = input({
      hostname: "deep.shop.example.com",
      blocklist: ["example.com", "shop.example.com"]
    });
    const expected = evaluatePolicy(
      value.hostname,
      value.blocklist
    );

    expect(evaluateWebsiteAccess(value)).toEqual(expected);
    expect(expected.value.matchedDomain).toBe("shop.example.com");
  });
});

describe("evaluateWebsiteAccess immutability", () => {
  test("does not mutate input after successful evaluation", () => {
    const value = input({
      mode: "scheduled",
      enabled: false,
      schedule: {
        enabled: true,
        periods: [
          {
            days: [1],
            start: "22:00",
            end: "07:00"
          }
        ]
      },
      currentTime: {
        weekday: 1,
        time: "23:00"
      }
    });
    const original = structuredClone(value);

    expect(evaluateWebsiteAccess(value)).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "facebook.com"
      }
    });
    expect(value).toEqual(original);
  });

  test("does not mutate input after failed evaluation", () => {
    const value = input({
      enabled: false,
      hostname: "https://facebook.com"
    });
    const original = structuredClone(value);

    expect(evaluateWebsiteAccess(value).ok).toBe(false);
    expect(value).toEqual(original);
  });
});
