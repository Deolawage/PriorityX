//PriorityX Core - Configuration Tests
import {
  createDefaultConfiguration,
  validateConfiguration
} from "@priorityx/core";

function expectFailure(result, code) {
  expect(result.ok).toBe(false);
  expect(result.error.code).toBe(code);
  expect(typeof result.error.message).toBe("string");
  expect(result.error.message.length).toBeGreaterThan(0);
}

function configuration(overrides = {}) {
  return {
    version: 1,
    blocklist: [],
    protection: {
      mode: "manual",
      enabled: false
    },
    schedule: {
      enabled: false,
      periods: []
    },
    ...overrides
  };
}

describe("createDefaultConfiguration", () => {
  test("creates the approved V1 default structure", () => {
    expect(createDefaultConfiguration()).toEqual({
      version: 1,
      blocklist: [],
      protection: {
        mode: "manual",
        enabled: false
      },
      schedule: {
        enabled: false,
        periods: []
      }
    });
  });

  test("creates a fresh object on every call", () => {
    const first = createDefaultConfiguration();
    const second = createDefaultConfiguration();

    expect(first).not.toBe(second);
    expect(first.protection).not.toBe(second.protection);
    expect(first.schedule).not.toBe(second.schedule);
    expect(first.blocklist).not.toBe(second.blocklist);
    expect(first.schedule.periods).not.toBe(second.schedule.periods);
  });

  test("does not share mutable nested references", () => {
    const first = createDefaultConfiguration();
    const second = createDefaultConfiguration();

    first.blocklist.push("example.com");
    first.protection.enabled = true;
    first.schedule.enabled = true;
    first.schedule.periods.push({
      days: [1],
      start: "09:00",
      end: "17:00"
    });

    expect(second).toEqual(createDefaultConfiguration());
  });
});

describe("validateConfiguration top-level validation", () => {
  test("accepts a valid V1 configuration", () => {
    const value = configuration();

    expect(validateConfiguration(value)).toEqual({
      ok: true,
      value
    });
  });

  test.each([
    null,
    undefined,
    [],
    "configuration",
    42
  ])("rejects invalid top-level input %#", (value) => {
    expectFailure(
      validateConfiguration(value),
      "CONFIGURATION_INVALID_OBJECT"
    );
  });

  test("rejects a non-plain object", () => {
    const value = Object.create({ prototype: true });
    Object.assign(value, configuration());

    expectFailure(
      validateConfiguration(value),
      "CONFIGURATION_INVALID_OBJECT"
    );
  });

  test.each([
    "version",
    "blocklist",
    "protection",
    "schedule"
  ])("rejects a missing %s property", (property) => {
    const value = configuration();
    delete value[property];

    expectFailure(
      validateConfiguration(value),
      "CONFIGURATION_INVALID_OBJECT"
    );
  });

  test("rejects unexpected top-level properties", () => {
    expectFailure(
      validateConfiguration({
        ...configuration(),
        extra: true
      }),
      "CONFIGURATION_INVALID_OBJECT"
    );
  });

  test("rejects an unexpected symbol property", () => {
    const value = configuration();
    Object.defineProperty(value, Symbol("extra"), {
      value: true,
      enumerable: true
    });

    expectFailure(
      validateConfiguration(value),
      "CONFIGURATION_INVALID_OBJECT"
    );
  });

  test("rejects an unexpected non-enumerable string property", () => {
    const value = configuration();
    Object.defineProperty(value, "extra", {
      value: true,
      enumerable: false
    });

    expectFailure(
      validateConfiguration(value),
      "CONFIGURATION_INVALID_OBJECT"
    );
  });

  test("accepts a null-prototype configuration", () => {
    const value = Object.create(null);
    Object.assign(value, configuration());

    const result = validateConfiguration(value);

    expect(result).toEqual({
      ok: true,
      value
    });
    expect(result.value).toBe(value);
  });

  test.each([
    "1",
    null,
    undefined,
    {},
    []
  ])("rejects invalid version type %#", (version) => {
    expectFailure(
      validateConfiguration(configuration({ version })),
      "CONFIGURATION_INVALID_VERSION"
    );
  });

  test.each([
    0,
    2,
    1.5
  ])("rejects unsupported version %#", (version) => {
    expectFailure(
      validateConfiguration(configuration({ version })),
      "CONFIGURATION_UNSUPPORTED_VERSION"
    );
  });
});

describe("validateConfiguration nested validation", () => {
  test("accepts an empty blocklist", () => {
    expect(validateConfiguration(configuration({
      blocklist: []
    })).ok).toBe(true);
  });

  test("accepts valid canonical blocklist domains", () => {
    expect(validateConfiguration(configuration({
      blocklist: ["example.com", "reddit.com"]
    })).ok).toBe(true);
  });

  test.each([
    ["BLOCKLIST_NOT_ARRAY", null],
    ["BLOCKLIST_NOT_ARRAY", {}],
    ["BLOCKLIST_NOT_ARRAY", "example.com"],
    ["BLOCKLIST_NOT_ARRAY", 42],
    ["BLOCKLIST_INVALID_DOMAIN", ["https://example.com"]],
    ["BLOCKLIST_DOMAIN_NOT_CANONICAL", ["Example.com"]],
    ["BLOCKLIST_DUPLICATE_DOMAIN", ["example.com", "example.com"]]
  ])("preserves blocklist error %s", (code, blocklist) => {
    expectFailure(
      validateConfiguration(configuration({ blocklist })),
      code
    );
  });

  test("accepts manual protection", () => {
    expect(validateConfiguration(configuration({
      protection: {
        mode: "manual",
        enabled: true
      }
    })).ok).toBe(true);
  });

  test("accepts scheduled protection", () => {
    expect(validateConfiguration(configuration({
      protection: {
        mode: "scheduled",
        enabled: false
      }
    })).ok).toBe(true);
  });

  test("rejects protection missing mode", () => {
    expectFailure(
      validateConfiguration(configuration({
        protection: {
          enabled: false
        }
      })),
      "PROTECTION_INVALID_MODE"
    );
  });

  test("rejects protection missing enabled", () => {
    expectFailure(
      validateConfiguration(configuration({
        protection: {
          mode: "manual"
        }
      })),
      "PROTECTION_INVALID_ENABLED"
    );
  });

  test.each([
    ["PROTECTION_INVALID_PROTECTION", null],
    ["PROTECTION_INVALID_MODE", { enabled: true }],
    ["PROTECTION_INVALID_MODE", { mode: "automatic", enabled: true }],
    ["PROTECTION_INVALID_ENABLED", { mode: "manual" }],
    ["PROTECTION_INVALID_PROTECTION", {
      mode: "manual",
      enabled: true,
      extra: true
    }]
  ])("preserves protection error %s", (code, protection) => {
    expectFailure(
      validateConfiguration(configuration({ protection })),
      code
    );
  });

  test("accepts disabled schedule with empty periods", () => {
    expect(validateConfiguration(configuration({
      schedule: {
        enabled: false,
        periods: []
      }
    })).ok).toBe(true);
  });

  test("accepts enabled schedule with valid periods", () => {
    expect(validateConfiguration(configuration({
      schedule: {
        enabled: true,
        periods: [
          {
            days: [1, 2, 3],
            start: "22:00",
            end: "07:00"
          }
        ]
      }
    })).ok).toBe(true);
  });

  test("rejects a schedule period missing days", () => {
    expectFailure(
      validateConfiguration(configuration({
        schedule: {
          enabled: true,
          periods: [
            {
              start: "09:00",
              end: "17:00"
            }
          ]
        }
      })),
      "SCHEDULE_INVALID_PERIOD"
    );
  });

  test("rejects a schedule period missing start", () => {
    expectFailure(
      validateConfiguration(configuration({
        schedule: {
          enabled: true,
          periods: [
            {
              days: [1],
              end: "17:00"
            }
          ]
        }
      })),
      "SCHEDULE_INVALID_PERIOD"
    );
  });

  test("rejects a schedule period missing end", () => {
    expectFailure(
      validateConfiguration(configuration({
        schedule: {
          enabled: true,
          periods: [
            {
              days: [1],
              start: "09:00"
            }
          ]
        }
      })),
      "SCHEDULE_INVALID_PERIOD"
    );
  });

  test.each([
    ["SCHEDULE_INVALID_OBJECT", null],
    ["SCHEDULE_INVALID_OBJECT", {
      enabled: true
    }],
    ["SCHEDULE_INVALID_OBJECT", {
      periods: []
    }],
    ["SCHEDULE_INVALID_OBJECT", {
      enabled: true,
      periods: [],
      extra: true
    }],
    ["SCHEDULE_INVALID_ENABLED", {
      enabled: "true",
      periods: []
    }],
    ["SCHEDULE_INVALID_PERIODS", {
      enabled: true,
      periods: {}
    }],
    ["SCHEDULE_INVALID_PERIOD", {
      enabled: true,
      periods: [{}]
    }],
    ["SCHEDULE_INVALID_PERIOD", {
      enabled: true,
      periods: [
        {
          days: [1],
          start: "09:00"
        }
      ]
    }],
    ["SCHEDULE_INVALID_DAYS", {
      enabled: true,
      periods: [
        {
          days: [1, 1],
          start: "09:00",
          end: "17:00"
        }
      ]
    }],
    ["SCHEDULE_INVALID_DAYS", {
      enabled: true,
      periods: [
        {
          days: [0],
          start: "09:00",
          end: "17:00"
        }
      ]
    }],
    ["SCHEDULE_INVALID_DAYS", {
      enabled: true,
      periods: [
        {
          days: [8],
          start: "09:00",
          end: "17:00"
        }
      ]
    }],
    ["SCHEDULE_INVALID_TIME", {
      enabled: true,
      periods: [
        {
          days: [1],
          start: "24:00",
          end: "17:00"
        }
      ]
    }],
    ["SCHEDULE_INVALID_TIME", {
      enabled: true,
      periods: [
        {
          days: [1],
          start: "09:00",
          end: "25:00"
        }
      ]
    }],
    ["SCHEDULE_EQUAL_TIMES", {
      enabled: true,
      periods: [
        {
          days: [1],
          start: "09:00",
          end: "09:00"
        }
      ]
    }],
    ["SCHEDULE_INVALID_PERIOD", {
      enabled: true,
      periods: [
        {
          days: [1],
          start: "09:00",
          end: "17:00",
          extra: true
        }
      ]
    }]
  ])("preserves schedule error %s", (code, schedule) => {
    expectFailure(
      validateConfiguration(configuration({ schedule })),
      code
    );
  });
});

describe("validateConfiguration immutability", () => {
  test("does not mutate the supplied configuration", () => {
    const value = configuration({
      blocklist: ["example.com"],
      protection: {
        mode: "scheduled",
        enabled: false
      },
      schedule: {
        enabled: true,
        periods: [
          {
            days: [1],
            start: "22:00",
            end: "07:00"
          }
        ]
      }
    });
    const original = structuredClone(value);

    const result = validateConfiguration(value);

    expect(result).toEqual({
      ok: true,
      value
    });
    expect(result.value).toBe(value);
    expect(value).toEqual(original);
  });

  test("does not mutate an invalid configuration", () => {
    const value = configuration({
      blocklist: ["example.com", "example.com"]
    });
    const original = structuredClone(value);

    expectFailure(
      validateConfiguration(value),
      "BLOCKLIST_DUPLICATE_DOMAIN"
    );
    expect(value).toEqual(original);
  });
});
