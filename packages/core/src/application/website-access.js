//PriorityX Core - Website Access Evaluation
import { hasDomain } from "../blocklist/blocklist.js";
import { parseHostname } from "../domain/domain.js";
import { evaluatePolicy } from "../policy/policy.js";
import { getProtectionStatus } from "./protection.js";

const ERROR_MESSAGES = {
  WEBSITE_ACCESS_INVALID_INPUT:
    "Website access input must be a valid object.",
  WEBSITE_ACCESS_HOSTNAME_NOT_CANONICAL:
    "Hostname must already be in canonical hostname form."
};

const INPUT_KEYS = [
  "protection",
  "schedule",
  "currentTime",
  "hostname",
  "blocklist"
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

function validateInput(input) {
  if (
    !isPlainObject(input) ||
    !hasOnlyKeys(input, INPUT_KEYS) ||
    !hasRequiredKeys(input, INPUT_KEYS)
  ) {
    return failure("WEBSITE_ACCESS_INVALID_INPUT");
  }

  return {
    ok: true,
    value: input
  };
}

function validateCanonicalHostname(hostname) {
  const result = parseHostname(hostname);

  if (!result.ok) {
    return result;
  }

  if (result.value !== hostname) {
    return failure("WEBSITE_ACCESS_HOSTNAME_NOT_CANONICAL");
  }

  return {
    ok: true,
    value: hostname
  };
}

export function evaluateWebsiteAccess(input) {
  const inputResult = validateInput(input);

  if (!inputResult.ok) {
    return inputResult;
  }

  const protectionResult = getProtectionStatus({
    protection: input.protection,
    schedule: input.schedule,
    currentTime: input.currentTime
  });

  if (!protectionResult.ok) {
    return protectionResult;
  }

  const hostnameResult = validateCanonicalHostname(input.hostname);

  if (!hostnameResult.ok) {
    return hostnameResult;
  }

  const blocklistResult = hasDomain(
    input.blocklist,
    input.hostname
  );

  if (!blocklistResult.ok) {
    return blocklistResult;
  }

  if (!protectionResult.value.active) {
    return {
      ok: true,
      value: {
        decision: "allowed",
        reason: "protection_inactive",
        matchedDomain: null
      }
    };
  }

  return evaluatePolicy(input.hostname, input.blocklist);
}
