//PriorityX Core - Protection Status Tests
import { evaluateSchedule, getProtectionStatus } from "@priorityx/core";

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
  }
} = {}) {
  return {
    protection: {
      mode,
      enabled
    },
    schedule,
    currentTime
  };
}

describe("getProtectionStatus input validation", () => {
  test.each([
    null,
    undefined,
    [],
    "input",
    42
  ])("rejects invalid top-level input %#", (value) => {
    expectFailure(getProtectionStatus(value), "PROTECTION_INVALID_INPUT");
  });

  test.each([
    {},
    { protection: input().protection },
    { schedule: input().schedule },
    { currentTime: input().currentTime },
    {
      ...input(),
      extra: true
    }
  ])("rejects missing or unexpected top-level properties %#", (value) => {
    expectFailure(getProtectionStatus(value), "PROTECTION_INVALID_INPUT");
  });

  test.each([
    null,
    undefined,
    [],
    "protection",
    42
  ])("rejects invalid protection object %#", (protection) => {
    expectFailure(getProtectionStatus({
      ...input(),
      protection
    }), "PROTECTION_INVALID_PROTECTION");
  });

  test.each([
    { enabled: true },
    { mode: "manual" },
    { mode: "manual", enabled: true, extra: true }
  ])("rejects missing or unexpected protection properties %#", (protection) => {
    const code =
      Object.prototype.hasOwnProperty.call(protection, "mode") &&
      Object.prototype.hasOwnProperty.call(protection, "enabled")
        ? "PROTECTION_INVALID_PROTECTION"
        : protection.mode === undefined
          ? "PROTECTION_INVALID_MODE"
          : "PROTECTION_INVALID_ENABLED";

    expectFailure(getProtectionStatus({
      ...input(),
      protection
    }), code);
  });

  test.each([
    "",
    "automatic",
    null,
    42
  ])("rejects unsupported mode %#", (mode) => {
    expectFailure(getProtectionStatus(input({ mode })), "PROTECTION_INVALID_MODE");
  });

  test.each([
    "",
    "true",
    null,
    42
  ])("rejects invalid enabled value %#", (enabled) => {
    expectFailure(
      getProtectionStatus(input({ enabled })),
      "PROTECTION_INVALID_ENABLED"
    );
  });
});

describe("getProtectionStatus manual mode", () => {
  test("returns manual_enabled when enabled", () => {
    expect(getProtectionStatus(input({ enabled: true }))).toEqual({
      ok: true,
      value: {
        active: true,
        reason: "manual_enabled"
      }
    });
  });

  test("returns manual_disabled when disabled", () => {
    expect(getProtectionStatus(input({ enabled: false }))).toEqual({
      ok: true,
      value: {
        active: false,
        reason: "manual_disabled"
      }
    });
  });

  test("still evaluates a valid schedule in manual mode", () => {
    expect(getProtectionStatus(input({
      enabled: true,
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
        active: true,
        reason: "manual_enabled"
      }
    });
  });

  test("propagates invalid schedule errors in manual mode", () => {
    const schedule = {
      enabled: true,
      periods: [
        {
          days: [1],
          start: "09:00",
          end: "09:00"
        }
      ]
    };
    const currentTime = input().currentTime;
    const expected = evaluateSchedule(schedule, currentTime);

    expect(getProtectionStatus(input({ schedule }))).toEqual(expected);
  });

  test("propagates invalid current-time errors when manually disabled", () => {
    const currentTime = {
      weekday: 1,
      time: "24:00"
    };
    const schedule = input().schedule;
    const expected = evaluateSchedule(schedule, currentTime);

    expect(getProtectionStatus(input({
      enabled: false,
      currentTime
    }))).toEqual(expected);
  });
});

describe("getProtectionStatus scheduled mode", () => {
  test("returns scheduled_active for an active schedule", () => {
    expect(getProtectionStatus(input({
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
        active: true,
        reason: "scheduled_active"
      }
    });
  });

  test("returns schedule_disabled for a disabled schedule", () => {
    expect(getProtectionStatus(input({
      mode: "scheduled",
      enabled: true,
      schedule: {
        enabled: false,
        periods: []
      }
    }))).toEqual({
      ok: true,
      value: {
        active: false,
        reason: "schedule_disabled"
      }
    });
  });

  test("returns outside_schedule when enabled schedule has no match", () => {
    expect(getProtectionStatus(input({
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
        active: false,
        reason: "outside_schedule"
      }
    });
  });

  test("propagates invalid schedule configuration", () => {
    expectFailure(getProtectionStatus(input({
      mode: "scheduled",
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
    })), "SCHEDULE_EQUAL_TIMES");
  });

  test("rejects invalid enabled value even in scheduled mode", () => {
    expectFailure(getProtectionStatus(input({
      mode: "scheduled",
      enabled: "true"
    })), "PROTECTION_INVALID_ENABLED");
  });
});

describe("getProtectionStatus immutability", () => {
  test("does not mutate protection, schedule or current-time input", () => {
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
        weekday: 2,
        time: "06:00"
      }
    });
    const original = structuredClone(value);

    expect(getProtectionStatus(value)).toEqual({
      ok: true,
      value: {
        active: true,
        reason: "scheduled_active"
      }
    });
    expect(value).toEqual(original);
  });
});
