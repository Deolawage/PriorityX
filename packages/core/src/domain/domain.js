//domain.js 
const ERROR_MESSAGES = {

  HOSTNAME_NOT_STRING: "Hostname input must be a primitive string.",
  HOSTNAME_EMPTY: "Hostname cannot be empty.",
  HOSTNAME_CONTROL_CHARACTER: "Hostname cannot contain control characters.",
  HOSTNAME_URL_NOT_ALLOWED: "A hostname cannot contain a URL or scheme.",
  HOSTNAME_IP_NOT_ALLOWED: "IP addresses are not valid hostnames.",
  HOSTNAME_PORT_NOT_ALLOWED: "Hostname cannot contain a port.",
  HOSTNAME_PATH_NOT_ALLOWED: "Hostname cannot contain a path or backslash.",
  HOSTNAME_QUERY_NOT_ALLOWED: "Hostname cannot contain a query.",
  HOSTNAME_FRAGMENT_NOT_ALLOWED: "Hostname cannot contain a fragment.",
  HOSTNAME_PATTERN_NOT_ALLOWED:
    "Hostname cannot contain wildcard or regular-expression patterns.",
  HOSTNAME_IDNA_INVALID: "Hostname contains invalid internationalized domain name syntax.",
  HOSTNAME_SINGLE_LABEL: "Hostname must contain at least two labels.",
  HOSTNAME_TOO_LONG: "Hostname exceeds the maximum DNS length.",
  HOSTNAME_EMPTY_LABEL: "Hostname cannot contain an empty label.",
  HOSTNAME_LABEL_TOO_LONG: "Hostname label exceeds the maximum DNS length.",
  HOSTNAME_INVALID_LABEL: "Hostname contains an invalid DNS label."
};

const KNOWN_SCHEMES = new Set([
  "data",
  "file",
  "ftp",
  "http",
  "https",
  "mailto",
  "ssh",
  "tel",
  "urn",
  "ws",
  "wss"
]);

const UNICODE_DOT_SEPARATOR = /[\u3002\uFF0E\uFF61]/g;
const CONTROL_CHARACTER = /[\u0000-\u001F\u007F]/;
const COMPLETE_URL = /^[A-Za-z][A-Za-z0-9+.-]*:\/\//;
const SCHEME_PREFIX = /^([A-Za-z][A-Za-z0-9+.-]*):(.*)$/;
const PATTERN = /[*^$[\]{}()|+]/;
const DNS_LABEL = /^[A-Za-z0-9-]+$/;
const IPV4_CANONICAL = /^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/;


function failure(code) {
  return {
    ok: false,
    error: {
      code,
      message: ERROR_MESSAGES[code]
    }
  };
}

function isUrlOrScheme(value) {
  if (value.startsWith("//") || COMPLETE_URL.test(value)) {
    return true;
  }

  if ((value.match(/:/g) ?? []).length >= 2) {
    return false;
  }

  const schemeMatch = value.match(SCHEME_PREFIX);
  if (!schemeMatch) {
    return false;
  }

  const [, prefix, suffix] = schemeMatch;
  const normalizedPrefix = prefix.toLowerCase();

  if (KNOWN_SCHEMES.has(normalizedPrefix)) {
    return true;
  }

  if (/^\d/.test(suffix)) {
    return false;
  }

  return !prefix.includes(".");
}

function hasIPv6Syntax(value) {
  const colonCount = (value.match(/:/g) ?? []).length;

  if (
    (value.includes("[") || value.includes("]")) &&
    colonCount >= 2
  ) {
    return true;
  }

  return (
    colonCount >= 2 &&
    (/^[0-9A-Fa-f:.]+$/.test(value) || value.includes("%"))
  );
}

function isIPv4Address(value) {
  try {
    const parsed = new URL(`http://${value}`);
    const hostname = parsed.hostname;

    if (!IPV4_CANONICAL.test(hostname)) {
      return false;
    }

    return hostname.split(".").every((octet) => Number(octet) <= 255);
  } catch (error) {
    if (error?.name === "TypeError") {
      return false;
    }

    throw error;
  }
}

function toAsciiHostname(candidate) {
  try {
    // WHATWG URL parsing performs IDNA conversion but does not strictly
    // round-trip validate every Punycode A-label.
    const parsed = new URL(`http://x.${candidate}.invalid`);
    const hostname = parsed.hostname;

    if (!hostname.startsWith("x.") || !hostname.endsWith(".invalid")) {
      return null;
    }

    return hostname.slice(2, -".invalid".length).toLowerCase();
  } catch (error) {
    if (error?.name === "TypeError") {
      return null;
    }

    throw error;
  }
}

function validateDnsHostname(hostname) {
  const labels = hostname.split(".");

  if (labels.length < 2) {
    return failure("HOSTNAME_SINGLE_LABEL");
  }

  if (hostname.length > 253) {
    return failure("HOSTNAME_TOO_LONG");
  }

  if (labels.some((label) => label.length === 0)) {
    return failure("HOSTNAME_EMPTY_LABEL");
  }

  if (labels.some((label) => label.length > 63)) {
    return failure("HOSTNAME_LABEL_TOO_LONG");
  }

  if (
    labels.some(
      (label) =>
        !DNS_LABEL.test(label) ||
        label.startsWith("-") ||
        label.endsWith("-")
    )
  ) {
    return failure("HOSTNAME_INVALID_LABEL");
  }

  return null;
}

export function parseHostname(input) {
  if (typeof input !== "string") {
    return failure("HOSTNAME_NOT_STRING");
  }

  let candidate = input.trim();

  if (candidate.length === 0) {
    return failure("HOSTNAME_EMPTY");
  }

  if (CONTROL_CHARACTER.test(candidate)) {
    return failure("HOSTNAME_CONTROL_CHARACTER");
  }

  if (isUrlOrScheme(candidate)) {
    return failure("HOSTNAME_URL_NOT_ALLOWED");
  }

  if (hasIPv6Syntax(candidate)) {
    return failure("HOSTNAME_IP_NOT_ALLOWED");
  }

  if (candidate.includes(":")) {
    return failure("HOSTNAME_PORT_NOT_ALLOWED");
  }

  if (candidate.includes("/") || candidate.includes("\\")) {
    return failure("HOSTNAME_PATH_NOT_ALLOWED");
  }

  if (candidate.includes("?")) {
    return failure("HOSTNAME_QUERY_NOT_ALLOWED");
  }

  if (candidate.includes("#")) {
    return failure("HOSTNAME_FRAGMENT_NOT_ALLOWED");
  }

  if (PATTERN.test(candidate)) {
    return failure("HOSTNAME_PATTERN_NOT_ALLOWED");
  }

  candidate = candidate.replace(UNICODE_DOT_SEPARATOR, ".");

  if (candidate.includes("%")) {
    return failure("HOSTNAME_INVALID_LABEL");
  }

  if (candidate.includes(" ")) {
    return failure("HOSTNAME_INVALID_LABEL");
  }

  if (candidate.includes("@")) {
  return failure("HOSTNAME_INVALID_LABEL");
}

  if (candidate.endsWith(".")) {
    candidate = candidate.slice(0, -1);
  }

  if (candidate.length === 0) {
    return failure("HOSTNAME_EMPTY");
  }

  const asciiHostname = toAsciiHostname(candidate);

  if (asciiHostname === null) {
    return failure("HOSTNAME_IDNA_INVALID");
  }

  if (isIPv4Address(asciiHostname)) {
    return failure("HOSTNAME_IP_NOT_ALLOWED");
  }

  const dnsError = validateDnsHostname(asciiHostname);

  if (dnsError !== null) {
    return dnsError;
  }

  return {
    ok: true,
    value: asciiHostname
  };
}

//parseCanonicalHostname attempts to parse the input as a hostname and ensures that the parsed value matches the original input. If the parsing is successful and the values match, it returns the canonical hostname; otherwise, it returns null.
function parseCanonicalHostname(input) {
  const result = parseHostname(input);

  if (!result.ok || result.value !== input) {
    return null;
  }

  return result.value;
}

export function matchesDomain(hostname, domain) {
  const canonicalHostname = parseCanonicalHostname(hostname);
  const canonicalDomain = parseCanonicalHostname(domain);

  if (canonicalHostname === null || canonicalDomain === null) {
    return false;
  }

  return (
    canonicalHostname === canonicalDomain ||
    canonicalHostname.endsWith(`.${canonicalDomain}`)
  );
}
