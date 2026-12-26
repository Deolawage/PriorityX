//PriorityX Core - Protection Status
import { evaluateSchedule } from "../schedule/schedule.js";

const ERROR_MESSAGES = {
  PROTECTION_INVALID_INPUT: "Protection status input must be a valid object.",
  PROTECTION_INVALID_PROTECTION:
    "Protection configuration must be a valid object.",
  PROTECTION_INVALID_MODE:
    "Protection mode must be manual or scheduled.",
  PROTECTION_INVALID_ENABLED:
    "Protection enabled state must be a boolean."
};

const INPUT_KEYS = ["protection", "schedule", "currentTime"];
const PROTECTION_KEYS = ["mode", "enabled"];
const MODES = new Set(["manual", "scheduled"]);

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
  return Reflect.ownKeys(value).every(
    (key) =>
      typeof key === "string" && expectedKeys.includes(key)
  );
}

function hasRequiredKeys(value, expectedKeys) {
  return expectedKeys.every((key) =>
    Object.prototype.hasOwnProperty.call(value, key)
  );
}

function validateInput(input) {
  if (
    !isPlainObject(input) ||
    !hasOnlyKeys(input, INPUT_KEYS) ||
    !hasRequiredKeys(input, INPUT_KEYS)
  ) {
    return failure("PROTECTION_INVALID_INPUT");
  }

  return {
    ok: true,
    value: input
  };
}

export function validateProtection(protection) {
  if (
    !isPlainObject(protection) ||
    !hasOnlyKeys(protection, PROTECTION_KEYS)
  ) {
    return failure("PROTECTION_INVALID_PROTECTION");
  }

  if (
    !Object.prototype.hasOwnProperty.call(protection, "mode") ||
    typeof protection.mode !== "string" ||
    !MODES.has(protection.mode)
  ) {
    return failure("PROTECTION_INVALID_MODE");
  }

  if (
    !Object.prototype.hasOwnProperty.call(protection, "enabled") ||
    typeof protection.enabled !== "boolean"
  ) {
    return failure("PROTECTION_INVALID_ENABLED");
  }

  return {
    ok: true,
    value: protection
  };
}

export function getProtectionStatus(input) {
  const inputResult = validateInput(input);

  if (!inputResult.ok) {
    return inputResult;
  }

  const protectionResult = validateProtection(input.protection);

  if (!protectionResult.ok) {
    return protectionResult;
  }

  const scheduleResult = evaluateSchedule(
    input.schedule,
    input.currentTime
  );

  if (!scheduleResult.ok) {
    return scheduleResult;
  }

  if (input.protection.mode === "manual") {
    return {
      ok: true,
      value: {
        active: input.protection.enabled,
        reason: input.protection.enabled
          ? "manual_enabled"
          : "manual_disabled"
      }
    };
  }

  if (scheduleResult.value.active) {
    return {
      ok: true,
      value: {
        active: true,
        reason: "scheduled_active"
      }
    };
  }

  return {
    ok: true,
    value: {
      active: false,
      reason: scheduleResult.value.reason
    }
  };
}
