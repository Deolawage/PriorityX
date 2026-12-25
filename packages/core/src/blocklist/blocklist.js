//Blocklist.js

import { parseHostname } from "../domain/domain.js";

const ERROR_MESSAGES = {
  BLOCKLIST_NOT_ARRAY: "Blocklist must be an array.",
  BLOCKLIST_INVALID_DOMAIN: "Blocklist contains an invalid domain.",
  BLOCKLIST_DUPLICATE_DOMAIN: "Blocklist contains a duplicate domain.",
  BLOCKLIST_DOMAIN_NOT_CANONICAL:
    "Domain must already be in canonical hostname form."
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

function validateCanonicalDomain(domain) {
  const result = parseHostname(domain);

  if (!result.ok) {
    return failure("BLOCKLIST_INVALID_DOMAIN");
  }

  if (result.value !== domain) {
    return failure("BLOCKLIST_DOMAIN_NOT_CANONICAL");
  }

  return {
    ok: true,
    value: domain
  };
}

export function validateBlocklist(blocklist) {
  if (!Array.isArray(blocklist)) {
    return failure("BLOCKLIST_NOT_ARRAY");
  }

  const seen = new Set();

  for (const domain of blocklist) {
    const domainResult = validateCanonicalDomain(domain);

    if (!domainResult.ok) {
      return domainResult;
    }

    if (seen.has(domain)) {
      return failure("BLOCKLIST_DUPLICATE_DOMAIN");
    }

    seen.add(domain);
  }

  return {
    ok: true,
    value: blocklist
  };
}

export function addDomain(blocklist, domain) {
  const blocklistResult = validateBlocklist(blocklist);

  if (!blocklistResult.ok) {
    return blocklistResult;
  }

  const domainResult = validateCanonicalDomain(domain);

  if (!domainResult.ok) {
    return domainResult;
  }

  if (blocklist.includes(domain)) {
    return {
      ok: true,
      value: {
        blocklist,
        status: "already_exists"
      }
    };
  }

  return {
    ok: true,
    value: {
      blocklist: [...blocklist, domain],
      status: "added"
    }
  };
}

export function removeDomain(blocklist, domain) {
  const blocklistResult = validateBlocklist(blocklist);

  if (!blocklistResult.ok) {
    return blocklistResult;
  }

  const domainResult = validateCanonicalDomain(domain);

  if (!domainResult.ok) {
    return domainResult;
  }

  if (!blocklist.includes(domain)) {
    return {
      ok: true,
      value: {
        blocklist,
        status: "not_found"
      }
    };
  }

  return {
    ok: true,
    value: {
      blocklist: blocklist.filter((entry) => entry !== domain),
      status: "removed"
    }
  };
}

export function hasDomain(blocklist, domain) {
  const blocklistResult = validateBlocklist(blocklist);

  if (!blocklistResult.ok) {
    return blocklistResult;
  }

  const domainResult = validateCanonicalDomain(domain);

  if (!domainResult.ok) {
    return domainResult;
  }

  return {
    ok: true,
    value: blocklist.includes(domain)
  };
}
