//Schedule.js

const ERROR_MESSAGES = {
  SCHEDULE_INVALID_OBJECT: "Schedule must be a valid object.",
  SCHEDULE_INVALID_ENABLED: "Schedule enabled state must be a boolean.",
  SCHEDULE_INVALID_PERIODS: "Schedule periods must be an array.",
  SCHEDULE_INVALID_PERIOD: "Schedule period must be a valid object.",
  SCHEDULE_INVALID_DAYS: "Schedule days must contain unique weekdays from 1 to 7.",
  SCHEDULE_INVALID_TIME: "Schedule time must use strict HH:MM format.",
  SCHEDULE_EQUAL_TIMES: "Schedule start and end times must differ.",
  SCHEDULE_INVALID_CURRENT_TIME:
    "Current time must contain a valid weekday and HH:MM time."
};

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const SCHEDULE_KEYS = ["enabled", "periods"];
const PERIOD_KEYS = ["days", "start", "end"];
const CURRENT_TIME_KEYS = ["weekday", "time"];

function failure(code) {
  return {
    ok: false,
    error: {
      code,
      message: ERROR_MESSAGES[code]
    }
  };
}

function isPlainObject(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasOnlyKeys(value, expectedKeys) {
  const keys = Reflect.ownKeys(value);
  return (
    keys.every(
      (key) =>
        typeof key === "string" && expectedKeys.includes(key)
    ) &&
    expectedKeys.every((key) =>
      Object.prototype.hasOwnProperty.call(value, key)
    )
  );
}

function isValidTime(value) {
  return typeof value === "string" && TIME_PATTERN.test(value);
}

function timeToMinutes(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function validateDays(days) {
  if (!Array.isArray(days) || days.length === 0) {
    return false;
  }

  const seen = new Set();

  for (const day of days) {
    if (!Number.isInteger(day) || day < 1 || day > 7 || seen.has(day)) {
      return false;
    }

    seen.add(day);
  }

  return true;
}

function validatePeriod(period) {
  if (
    !isPlainObject(period) ||
    !hasOnlyKeys(period, PERIOD_KEYS)
  ) {
    return failure("SCHEDULE_INVALID_PERIOD");
  }

  if (!validateDays(period.days)) {
    return failure("SCHEDULE_INVALID_DAYS");
  }

  if (!isValidTime(period.start) || !isValidTime(period.end)) {
    return failure("SCHEDULE_INVALID_TIME");
  }

  if (period.start === period.end) {
    return failure("SCHEDULE_EQUAL_TIMES");
  }

  return {
    ok: true,
    value: period
  };
}

export function validateSchedule(schedule) {
  if (
    !isPlainObject(schedule) ||
    !hasOnlyKeys(schedule, SCHEDULE_KEYS)
  ) {
    return failure("SCHEDULE_INVALID_OBJECT");
  }

  if (typeof schedule.enabled !== "boolean") {
    return failure("SCHEDULE_INVALID_ENABLED");
  }

  if (!Array.isArray(schedule.periods)) {
    return failure("SCHEDULE_INVALID_PERIODS");
  }

  for (const period of schedule.periods) {
    const periodResult = validatePeriod(period);

    if (!periodResult.ok) {
      return periodResult;
    }
  }

  return {
    ok: true,
    value: schedule
  };
}

function validateCurrentTime(currentTime) {
  if (
    !isPlainObject(currentTime) ||
    !hasOnlyKeys(currentTime, CURRENT_TIME_KEYS)
  ) {
    return failure("SCHEDULE_INVALID_CURRENT_TIME");
  }

  if (
    !Number.isInteger(currentTime.weekday) ||
    currentTime.weekday < 1 ||
    currentTime.weekday > 7 ||
    !isValidTime(currentTime.time)
  ) {
    return failure("SCHEDULE_INVALID_CURRENT_TIME");
  }

  return {
    ok: true,
    value: currentTime
  };
}

function periodMatches(period, weekday, timeMinutes) {
  const startMinutes = timeToMinutes(period.start);
  const endMinutes = timeToMinutes(period.end);
  const selectedWeekday = period.days.includes(weekday);
  const previousWeekday = weekday === 1 ? 7 : weekday - 1;
  const previousWeekdaySelected = period.days.includes(previousWeekday);

  if (startMinutes < endMinutes) {
    return (
      selectedWeekday &&
      timeMinutes >= startMinutes &&
      timeMinutes < endMinutes
    );
  }

  return (
    (selectedWeekday && timeMinutes >= startMinutes) ||
    (previousWeekdaySelected && timeMinutes < endMinutes)
  );
}

export function evaluateSchedule(schedule, currentTime) {
  const scheduleResult = validateSchedule(schedule);

  if (!scheduleResult.ok) {
    return scheduleResult;
  }

  const currentTimeResult = validateCurrentTime(currentTime);

  if (!currentTimeResult.ok) {
    return currentTimeResult;
  }

  if (!schedule.enabled) {
    return {
      ok: true,
      value: {
        active: false,
        reason: "schedule_disabled"
      }
    };
  }

  const timeMinutes = timeToMinutes(currentTime.time);

  for (const period of schedule.periods) {
    if (periodMatches(period, currentTime.weekday, timeMinutes)) {
      return {
        ok: true,
        value: {
          active: true,
          reason: "scheduled"
        }
      };
    }
  }

  return {
    ok: true,
    value: {
      active: false,
      reason: "outside_schedule"
    }
  };
}
