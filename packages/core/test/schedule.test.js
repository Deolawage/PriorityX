//Schedule Tests

import { evaluateSchedule } from "@priorityx/core";

function expectFailure(result, code) {
  expect(result.ok).toBe(false);
  expect(result.error.code).toBe(code);
  expect(typeof result.error.message).toBe("string");
  expect(result.error.message.length).toBeGreaterThan(0);
}

function schedule(periods, enabled = true) {
  return {
    enabled,
    periods
  };
}

function period(days, start, end) {
  return {
    days,
    start,
    end
  };
}

describe("evaluateSchedule validation", () => {
  test.each([
    null,
    undefined,
    [],
    "schedule",
    42
  ])("rejects a non-object schedule %#", (value) => {
    expectFailure(evaluateSchedule(value, {
      weekday: 1,
      time: "12:00"
    }), "SCHEDULE_INVALID_OBJECT");
  });

  test("rejects an array schedule", () => {
    expectFailure(evaluateSchedule([], {
      weekday: 1,
      time: "12:00"
    }), "SCHEDULE_INVALID_OBJECT");
  });

  test.each([
    [{}],
    [{ enabled: true }],
    [{ periods: [] }],
    [{ enabled: true, periods: [], extra: true }]
  ])("rejects missing or unexpected schedule properties %#", (value) => {
    expectFailure(evaluateSchedule(value[0], {
      weekday: 1,
      time: "12:00"
    }), "SCHEDULE_INVALID_OBJECT");
  });

  test("rejects invalid enabled value", () => {
    expectFailure(evaluateSchedule({
      enabled: "true",
      periods: []
    }, {
      weekday: 1,
      time: "12:00"
    }), "SCHEDULE_INVALID_ENABLED");
  });

  test("rejects non-array periods", () => {
    expectFailure(evaluateSchedule({
      enabled: true,
      periods: {}
    }, {
      weekday: 1,
      time: "12:00"
    }), "SCHEDULE_INVALID_PERIODS");
  });

  test("accepts empty periods", () => {
    expect(evaluateSchedule({
      enabled: true,
      periods: []
    }, {
      weekday: 1,
      time: "12:00"
    })).toEqual({
      ok: true,
      value: {
        active: false,
        reason: "outside_schedule"
      }
    });
  });

  test.each([
    null,
    [],
    "period",
    42,
    {},
    { days: [1], start: "09:00" },
    { days: [1], end: "17:00" },
    { start: "09:00", end: "17:00" },
    { days: [1], start: "09:00", end: "17:00", extra: true }
  ])("rejects invalid period structure %#", (value) => {
    expectFailure(evaluateSchedule({
      enabled: true,
      periods: [value]
    }, {
      weekday: 1,
      time: "12:00"
    }), "SCHEDULE_INVALID_PERIOD");
  });

  test.each([
    { days: [] },
    { days: [0] },
    { days: [8] },
    { days: [1.5] },
    { days: ["1"] },
    { days: [1, 1] },
    { days: [1, 2, 2] }
  ])("rejects invalid days %#", ({ days }) => {
    expectFailure(evaluateSchedule({
      enabled: true,
      periods: [period(days, "09:00", "17:00")]
    }, {
      weekday: 1,
      time: "12:00"
    }), "SCHEDULE_INVALID_DAYS");
  });

  test.each([
    "9:00",
    "09:0",
    "09:60",
    "24:00",
    " 09:00",
    "09:00 ",
    "09:00:00",
    "09-00",
    null,
    900
  ])("rejects invalid time %s", (time) => {
    expectFailure(evaluateSchedule({
      enabled: true,
      periods: [period([1], time, "17:00")]
    }, {
      weekday: 1,
      time: "12:00"
    }), "SCHEDULE_INVALID_TIME");
  });

  test("rejects an invalid end time", () => {
    expectFailure(evaluateSchedule({
      enabled: true,
      periods: [period([1], "09:00", "25:00")]
    }, {
      weekday: 1,
      time: "12:00"
    }), "SCHEDULE_INVALID_TIME");
  });

  test("rejects equal start and end", () => {
    expectFailure(evaluateSchedule({
      enabled: true,
      periods: [period([1], "09:00", "09:00")]
    }, {
      weekday: 1,
      time: "12:00"
    }), "SCHEDULE_EQUAL_TIMES");
  });

  test("validates disabled schedules fully", () => {
    expectFailure(evaluateSchedule({
      enabled: false,
      periods: [period([1], "09:00", "09:00")]
    }, {
      weekday: 1,
      time: "12:00"
    }), "SCHEDULE_EQUAL_TIMES");
  });
});

describe("evaluateSchedule current-time validation", () => {
  test.each([
    null,
    undefined,
    [],
    "time",
    42
  ])("rejects a non-object current time %#", (value) => {
    expectFailure(evaluateSchedule(schedule([]), value), "SCHEDULE_INVALID_CURRENT_TIME");
  });

  test("rejects an array current time", () => {
    expectFailure(evaluateSchedule(schedule([]), []), "SCHEDULE_INVALID_CURRENT_TIME");
  });

  test.each([
    {},
    { weekday: 1 },
    { time: "12:00" },
    { weekday: 1, time: "12:00", extra: true }
  ])("rejects missing or unexpected current-time properties %#", (value) => {
    expectFailure(evaluateSchedule(schedule([]), value), "SCHEDULE_INVALID_CURRENT_TIME");
  });

  test.each([
    0,
    8,
    1.5,
    "1",
    null
  ])("rejects invalid weekday %#", (weekday) => {
    expectFailure(evaluateSchedule(schedule([]), {
      weekday,
      time: "12:00"
    }), "SCHEDULE_INVALID_CURRENT_TIME");
  });

  test.each([
    "",
    "9:00",
    "09:0",
    "09:60",
    "24:00",
    "09:00:00",
    null
  ])("rejects invalid current time %#", (time) => {
    expectFailure(evaluateSchedule(schedule([]), {
      weekday: 1,
      time
    }), "SCHEDULE_INVALID_CURRENT_TIME");
  });

  test("validates current time even when schedule is disabled", () => {
    expectFailure(evaluateSchedule(schedule([], false), {
      weekday: 1,
      time: "24:00"
    }), "SCHEDULE_INVALID_CURRENT_TIME");
  });
});

describe("evaluateSchedule normal periods", () => {
  const normal = schedule([period([1], "09:00", "17:00")]);

  test.each([
    ["09:00", true],
    ["12:30", true],
    ["16:59", true],
    ["08:59", false],
    ["17:00", false],
    ["18:00", false]
  ])("evaluates Monday at %s", (time, active) => {
    expect(evaluateSchedule(normal, {
      weekday: 1,
      time
    })).toEqual({
      ok: true,
      value: {
        active,
        reason: active ? "scheduled" : "outside_schedule"
      }
    });
  });

  test("is inactive on an unselected weekday", () => {
    expect(evaluateSchedule(normal, {
      weekday: 2,
      time: "12:00"
    })).toEqual({
      ok: true,
      value: {
        active: false,
        reason: "outside_schedule"
      }
    });
  });

  test("returns schedule_disabled for a disabled schedule", () => {
    expect(evaluateSchedule(schedule([period([1], "09:00", "17:00")], false), {
      weekday: 1,
      time: "12:00"
    })).toEqual({
      ok: true,
      value: {
        active: false,
        reason: "schedule_disabled"
      }
    });
  });

  test("returns outside_schedule for enabled empty periods", () => {
    expect(evaluateSchedule(schedule([]), {
      weekday: 1,
      time: "12:00"
    })).toEqual({
      ok: true,
      value: {
        active: false,
        reason: "outside_schedule"
      }
    });
  });
});

describe("evaluateSchedule overnight periods", () => {
  const overnight = schedule([period([1], "22:00", "07:00")]);

  test.each([
    [1, "22:00", true],
    [1, "23:59", true],
    [2, "00:00", true],
    [2, "06:59", true],
    [2, "07:00", false],
    [2, "07:01", false]
  ])("evaluates weekday %i at %s", (weekday, time, active) => {
    expect(evaluateSchedule(overnight, {
      weekday,
      time
    })).toEqual({
      ok: true,
      value: {
        active,
        reason: active ? "scheduled" : "outside_schedule"
      }
    });
  });

  test("uses the previous weekday for early-morning activity", () => {
    expect(evaluateSchedule(schedule([
      period([3], "22:00", "07:00")
    ]), {
      weekday: 4,
      time: "06:00"
    })).toEqual({
      ok: true,
      value: {
        active: true,
        reason: "scheduled"
      }
    });
  });

  test("handles Sunday-to-Monday transition", () => {
    expect(evaluateSchedule(schedule([
      period([7], "22:00", "07:00")
    ]), {
      weekday: 1,
      time: "06:00"
    })).toEqual({
      ok: true,
      value: {
        active: true,
        reason: "scheduled"
      }
    });
  });

  test("handles Monday-to-Tuesday transition", () => {
    expect(evaluateSchedule(schedule([
      period([1], "22:00", "07:00")
    ]), {
      weekday: 2,
      time: "06:00"
    })).toEqual({
      ok: true,
      value: {
        active: true,
        reason: "scheduled"
      }
    });
  });
});

describe("evaluateSchedule multiple periods", () => {
  test("is active when one independent period matches", () => {
    expect(evaluateSchedule(schedule([
      period([1], "09:00", "10:00"),
      period([2], "14:00", "15:00")
    ]), {
      weekday: 2,
      time: "14:30"
    })).toEqual({
      ok: true,
      value: {
        active: true,
        reason: "scheduled"
      }
    });
  });

  test("is inactive when no independent period matches", () => {
    expect(evaluateSchedule(schedule([
      period([1], "09:00", "10:00"),
      period([2], "14:00", "15:00")
    ]), {
      weekday: 3,
      time: "14:30"
    })).toEqual({
      ok: true,
      value: {
        active: false,
        reason: "outside_schedule"
      }
    });
  });

  test("supports overlapping periods", () => {
    expect(evaluateSchedule(schedule([
      period([1], "09:00", "13:00"),
      period([1], "12:00", "15:00")
    ]), {
      weekday: 1,
      time: "12:30"
    })).toEqual({
      ok: true,
      value: {
        active: true,
        reason: "scheduled"
      }
    });
  });

  test("supports multiple selected weekdays", () => {
    expect(evaluateSchedule(schedule([
      period([1, 3, 5], "09:00", "17:00")
    ]), {
      weekday: 5,
      time: "12:00"
    })).toEqual({
      ok: true,
      value: {
        active: true,
        reason: "scheduled"
      }
    });
  });
});
