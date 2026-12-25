//Policy.js

import { validateBlocklist } from "../blocklist/blocklist.js";
import { matchesDomain, parseHostname } from "../domain/domain.js";

const ERROR_MESSAGES = {
  POLICY_INVALID_HOSTNAME: "Hostname cannot be evaluated.",
  POLICY_HOSTNAME_NOT_CANONICAL:
    "Hostname must already be in canonical hostname form.",
  POLICY_INVALID_BLOCKLIST: "Blocklist cannot be evaluated."
};

function failure(code) {
  return {
    ok: false,
    error: {
      code,
      message: ERROR_MESSAGES[code]
    }
  };
}

function validateCanonicalHostname(hostname) {
  const result = parseHostname(hostname);

  if (!result.ok) {
    return failure("POLICY_INVALID_HOSTNAME");
  }

  if (result.value !== hostname) {
    return failure("POLICY_HOSTNAME_NOT_CANONICAL");
  }

  return {
    ok: true,
    value: hostname
  };
}

export function evaluatePolicy(hostname, blocklist) {
  const hostnameResult = validateCanonicalHostname(hostname);

  if (!hostnameResult.ok) {
    return hostnameResult;
  }

  const blocklistResult = validateBlocklist(blocklist);

  if (!blocklistResult.ok) {
    return failure("POLICY_INVALID_BLOCKLIST");
  }

  let matchedDomain = null;

  for (const blockedDomain of blocklist) {
    if (
      matchesDomain(hostname, blockedDomain) &&
      (matchedDomain === null ||
        blockedDomain.length > matchedDomain.length)
    ) {
      matchedDomain = blockedDomain;
    }
  }

  if (matchedDomain === null) {
    return {
      ok: true,
      value: {
        decision: "allowed",
        reason: "no_match",
        matchedDomain: null
      }
    };
  }

  return {
    ok: true,
    value: {
      decision: "blocked",
      reason: "domain_match",
      matchedDomain
    }
  };
}
