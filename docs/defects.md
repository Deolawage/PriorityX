# Defects

## Four-Input Investigation

This document investigates four malformed hostname inputs:

```text
example.com:
example.com:443abc
example.com:notaport
example%2ecom
```

The current implementation returns `HOSTNAME_INVALID_LABEL` for all four.

The defect is not that the parser accepts them. The defect is that the parser collapses four different malformed cases into one error before the approved validation pipeline has had a chance to classify them precisely.

## Short Explanation

The parser contains a broad ASCII character check:

```text
If the candidate contains only ASCII characters,
but it contains characters outside [A-Za-z0-9.-],
return HOSTNAME_INVALID_LABEL.
```

This check runs before:

- The trailing root dot is removed.
- The WHATWG URL sentinel is constructed.
- IDNA conversion occurs.
- DNS label validation runs.

The check catches:

- Colons from malformed port syntax.
- Percent signs from percent-encoded hostname syntax.

Because it catches all of these characters at one point, all four inputs receive the same error code.

## The Four Inputs

| Input | Current result | Why it reaches the broad check |
|---|---|---|
| `example.com:` | `HOSTNAME_INVALID_LABEL` | The colon is present, but the port regex does not match an empty port. |
| `example.com:443abc` | `HOSTNAME_INVALID_LABEL` | The colon and digits are present, but the port regex requires digits to end or be followed by `/`, `?`, or `#`. |
| `example.com:notaport` | `HOSTNAME_INVALID_LABEL` | The colon is present, but the text after it is not a numeric port. |
| `example%2ecom` | `HOSTNAME_INVALID_LABEL` | The percent sign is outside the ASCII hostname character whitelist. |

## Current Parser Pipeline

The relevant pipeline is:

1. Require a primitive string.
2. Trim whitespace.
3. Reject empty input.
4. Reject control characters.
5. Detect URL and scheme syntax.
6. Detect IPv6 syntax.
7. Detect numeric ports.
8. Reject paths and backslashes.
9. Reject queries.
10. Reject fragments.
11. Reject wildcard and regular-expression patterns.
12. Replace Unicode dot separators.
13. Apply a broad ASCII character whitelist.
14. Remove one trailing root dot.
15. Construct the WHATWG URL sentinel.
16. Perform IP and DNS validation.

The broad whitelist at step 13 is the key part of the defect.

## Why Each Input Is Classified as Invalid Label

### `example.com:`

The parser has one colon, so:

- It is not detected as IPv6.
- The port regex does not match because no digits follow the colon.
- It is not detected as a path, query, fragment, or pattern.

The broad ASCII check sees the colon and returns:

```text
HOSTNAME_INVALID_LABEL
```

The parser never reaches the sentinel or DNS label validator.

### `example.com:443abc`

The input looks port-like, but the port regex is intentionally narrow:

```text
:digits followed by /, ?, #, or end
```

The sequence `443abc` does not satisfy that rule.

The parser therefore:

- Does not classify it as a port.
- Does not classify it as a URL or scheme.
- Reaches the broad ASCII check.
- Returns `HOSTNAME_INVALID_LABEL`.

### `example.com:notaport`

The scheme detector sees `example.com` as a prefix, but it rejects the candidate as a scheme because the prefix contains a dot.

The port detector sees a colon but no numeric port.

The parser then reaches the broad ASCII check and returns:

```text
HOSTNAME_INVALID_LABEL
```

### `example%2ecom`

This input is special.

The broad ASCII check rejects `%` before the WHATWG URL parser can see it.

If the input reached the sentinel, the WHATWG URL parser would decode `%2e` as a dot:

```text
http://x.example%2ecom.invalid
```

would become:

```text
x.example.com.invalid
```

The extracted value would then be:

```text
example.com
```

Without the broad check, the parser could therefore accept a percent-encoded dot as a normal hostname.

The current implementation prevents that false acceptance, but it does so by rejecting every malformed ASCII character at the same broad stage.

## WHATWG URL Behavior

The four inputs were tested directly with the sentinel form.

The first three:

```text
http://x.example.com:.invalid
http://x.example.com:443abc.invalid
http://x.example.com:notaport.invalid
```

throw:

```text
TypeError: Invalid URL
```

The fourth:

```text
http://x.example%2ecom.invalid
```

parses successfully:

```text
hostname: x.example.com.invalid
```

This shows two different behaviors:

- Malformed port-like inputs are rejected by the URL parser.
- Percent-encoded dot syntax is normalized by the URL parser.

The broad ASCII check prevents both behaviors from reaching the sentinel, but it also removes the distinction between them.

## Why the Defect Exists

The defect exists because the implementation added a broad ASCII character whitelist as a defensive guard.

It was added to prevent the WHATWG URL parser from interpreting `%2e` as a dot and accepting `example%2ecom`.

The guard is technically effective for that security concern:

- `example%2ecom` is rejected.
- No percent-encoded dot is accepted.

But the guard is too broad:

- It also catches malformed colon syntax.
- It runs before the approved error-precedence pipeline.
- It has no way to distinguish a malformed port from a percent escape.
- It converts several structurally different errors into one generic label error.

This is a precedence and diagnostic defect, not a false-acceptance defect.

## Approved Error Precedence

The approved design establishes this order:

1. `HOSTNAME_NOT_STRING`
2. `HOSTNAME_EMPTY`
3. `HOSTNAME_CONTROL_CHARACTER`
4. `HOSTNAME_URL_NOT_ALLOWED`
5. `HOSTNAME_IP_NOT_ALLOWED`
6. `HOSTNAME_PORT_NOT_ALLOWED`
7. `HOSTNAME_PATH_NOT_ALLOWED`
8. `HOSTNAME_QUERY_NOT_ALLOWED`
9. `HOSTNAME_FRAGMENT_NOT_ALLOWED`
10. `HOSTNAME_PATTERN_NOT_ALLOWED`
11. `HOSTNAME_IDNA_INVALID`
12. `HOSTNAME_SINGLE_LABEL`
13. `HOSTNAME_TOO_LONG`
14. `HOSTNAME_EMPTY_LABEL`
15. `HOSTNAME_LABEL_TOO_LONG`
16. `HOSTNAME_INVALID_LABEL`

The broad ASCII check is not in that approved order.

It acts as an extra pre-validation stage before the sentinel and DNS checks. That is why the current behavior is a deviation from the approved design.

## Why the Four Inputs Are Not Four Separate Defects

The four inputs share the same root cause:

```text
A broad character whitelist runs before precise structural classification.
```

They are four manifestations of one defect:

- Colon syntax is collapsed to `HOSTNAME_INVALID_LABEL`.
- Percent escape syntax is collapsed to `HOSTNAME_INVALID_LABEL`.
- The parser cannot report the more precise structural category.
- The approved error precedence is bypassed.

## What the Defect Does Not Mean

The defect does not mean that the parser accepts malformed input.

All four inputs are rejected.

It also does not mean that the sentinel is broken.

The sentinel behaves correctly:

- Numeric-looking hostnames are preserved for explicit IP detection.
- Unicode names are converted to ASCII/Punycode.
- Percent escapes are decoded by the WHATWG parser.

The defect is specifically the placement and breadth of the ASCII guard.

## Recommended Direction for a Future Fix

A future fix should preserve the `%2e` protection without collapsing all malformed ASCII input into one error.

The fix should separate concerns:

1. Detect complete URLs and schemes.
2. Detect IPv6.
3. Detect numeric ports.
4. Detect paths and backslashes.
5. Detect queries and fragments.
6. Detect wildcard and regex patterns.
7. Explicitly reject percent escapes or encoded separators.
8. Run the sentinel conversion.
9. Apply DNS label validation.

The key change is:

```text
Do not use one broad character whitelist as an error-classification mechanism.
```

Instead:

- Reject percent escapes with a specific structural error.
- Keep malformed port-like values in the appropriate port or invalid-label category.
- Preserve the approved error-precedence order.

This document records the defect and its cause. It does not modify implementation code.
