//PriorityX Core - Configuration Validation

import { validateBlocklist } from "../blocklist/blocklist.js";
import { validateProtection } from "../application/protection.js";
import { validateSchedule } from "../schedule/schedule.js";

const ERROR_MESSAGES = {
  CONFIGURATION_INVALID_OBJECT:
    "Configuration must be a valid object with supported properties.",
  CONFIGURATION_INVALID_VERSION:
    "Configuration version must be a number.",
  CONFIGURATION_UNSUPPORTED_VERSION:
    "Configuration version is not supported."
};

const CONFIGURATION_KEYS = [
  "version",
  "blocklist",
  "protection",
  "schedule"
];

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

function validateConfigurationObject(configuration) {
  if (
    !isPlainObject(configuration) ||
    !hasOnlyKeys(configuration, CONFIGURATION_KEYS) ||
    !hasRequiredKeys(configuration, CONFIGURATION_KEYS)
  ) {
    return failure("CONFIGURATION_INVALID_OBJECT");
  }

  return {
    ok: true,
    value: configuration
  };
}

export function validateConfiguration(configuration) {
  const objectResult = validateConfigurationObject(configuration);

  if (!objectResult.ok) {
    return objectResult;
  }

  if (typeof configuration.version !== "number") {
    return failure("CONFIGURATION_INVALID_VERSION");
  }

  if (configuration.version !== 1) {
    return failure("CONFIGURATION_UNSUPPORTED_VERSION");
  }

  const blocklistResult = validateBlocklist(configuration.blocklist);

  if (!blocklistResult.ok) {
    return blocklistResult;
  }

  const protectionResult = validateProtection(configuration.protection);

  if (!protectionResult.ok) {
    return protectionResult;
  }

  const scheduleResult = validateSchedule(configuration.schedule);

  if (!scheduleResult.ok) {
    return scheduleResult;
  }

  return {
    ok: true,
    value: configuration
  };
}
