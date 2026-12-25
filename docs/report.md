# PriorityX Phase 2.1 Implementation Report

## 1. Overview

Phase 2.1 implemented the approved platform-independent hostname normalization and validation design inside the existing `packages/core` workspace.

The implementation adds:

- A dedicated domain module.
- A public `parseHostname(input)` API.
- Structured success and failure results.
- Comprehensive Jest tests for normalization, validation, error precedence, DNS constraints, IDNA behavior, and IP rejection.

No blocklist, policy, scheduling, persistence, filesystem, browser-extension, Android, or network functionality was added.

## 2. Implementation Process

### Step 1: Inspect the existing core package

The existing core package contained:

- An empty `src/index.js`.
- A package export map for the core entry point.
- A basic test confirming that the entry point exported no values.

The implementation kept the existing workspace and test configuration unchanged.

### Step 2: Create a dedicated domain module

Created:

```text
packages/core/src/domain/domain.js
```

This module contains all hostname parsing and validation behavior.

The module remains platform-independent:

- It uses JavaScript ES Modules.
- It uses the standard WHATWG `URL` constructor.
- It does not import Node.js-specific APIs.
- It does not use filesystem APIs.
- It does not use browser-only APIs.
- It does not perform DNS resolution or network requests.

### Step 3: Export the public API

Updated:

```text
packages/core/src/index.js
```

The core entry point now exports:

```javascript
parseHostname
```

The existing package export map continues to expose the core package entry point.

### Step 4: Add the hostname test matrix

Created:

```text
packages/core/test/domain.test.js
```

The test file covers valid normalization, invalid input, structural URL-like syntax, IP addresses, DNS constraints, IDNA behavior, maximum lengths, and deterministic error precedence.

### Step 5: Update the entry-point test

Updated:

```text
packages/core/test/core.test.js
```

The test now verifies that `parseHostname` is available from the package name `@priorityx/core`.

## 3. Public API

The public API is:

```javascript
parseHostname(input)
```

It accepts a primitive string and returns either a success object or a structured failure object.

### Success result

```json
{
  "ok": true,
  "value": "example.com"
}
```

### Failure result

```json
{
  "ok": false,
  "error": {
    "code": "HOSTNAME_INVALID_LABEL",
    "message": "Hostname contains an invalid DNS label."
  }
}
```

The original input is never included in an error object.

## 4. Module Responsibilities

The domain module is responsible for:

1. Requiring a primitive string.
2. Trimming surrounding whitespace.
3. Rejecting empty input.
4. Rejecting embedded control characters.
5. Rejecting complete URLs and schemes.
6. Detecting IPv6 syntax.
7. Rejecting ports.
8. Rejecting paths and backslashes.
9. Rejecting queries and fragments.
10. Rejecting wildcard and regular-expression patterns.
11. Replacing Unicode dot separators with ASCII dots.
12. Removing exactly one trailing root dot.
13. Performing IDNA conversion through the approved sentinel.
14. Verifying and removing the exact sentinel prefix and suffix.
15. Rejecting IPv4 and legacy IPv4 representations.
16. Applying DNS hostname and label constraints.
17. Returning a structured success or failure result.

The module does not:

- Resolve DNS.
- Make network requests.
- Read or write files.
- Use Node-specific URL conversion APIs.
- Implement blocklists.
- Implement policies.
- Implement schedules.
- Implement persistence.

## 5. Validation Pipeline

The parser follows the approved deterministic error precedence.

### 5.1 Primitive string check

The input must be a primitive JavaScript string.

Examples:

```text
null
undefined
42
{}
new String("example.com")
```

All return:

```text
HOSTNAME_NOT_STRING
```

### 5.2 Trim and empty check

The parser trims surrounding whitespace.

Examples:

```text
"   "
-> HOSTNAME_EMPTY

"  Example.COM  "
-> example.com
```

### 5.3 Control characters

Embedded control characters are rejected.

Examples:

```text
example\u0000.com
example\n.com
example\u007F.com
-> HOSTNAME_CONTROL_CHARACTER
```

Surrounding tabs and newlines are removed by trimming.

### 5.4 URL and scheme detection

Complete URLs and scheme-like inputs are rejected before other structural checks.

Examples:

```text
https://example.com
ftp://example.com
custom://example.com
mailto:user@example.com
https:example.com
//example.com
-> HOSTNAME_URL_NOT_ALLOWED
```

This category wins when a value contains multiple structural violations.

### 5.5 IPv6 detection

IPv6 syntax is detected before port checking.

Examples:

```text
::1
[::1]
2001:db8::1
::ffff:192.0.2.1
fe80::1%eth0
-> HOSTNAME_IP_NOT_ALLOWED
```

This prevents IPv6 values from being reported as ports.

### 5.6 Port detection

Colon followed by a numeric port is rejected.

Examples:

```text
example.com:443
example.com:0
localhost:443
-> HOSTNAME_PORT_NOT_ALLOWED
```

Malformed colon syntax is later classified as an invalid DNS label.

### 5.7 Path detection

Slash and backslash path syntax is rejected.

Examples:

```text
example.com/path
example.com\path
-> HOSTNAME_PATH_NOT_ALLOWED
```

### 5.8 Query detection

The `?` character is rejected as query syntax.

Examples:

```text
example.com?x=1
example.com?x=1#y
-> HOSTNAME_QUERY_NOT_ALLOWED
```

Query precedence occurs before fragment precedence.

### 5.9 Fragment detection

The `#` character is rejected as fragment syntax.

Example:

```text
example.com#fragment
-> HOSTNAME_FRAGMENT_NOT_ALLOWED
```

### 5.10 Wildcard and regex pattern detection

Wildcard and regular-expression syntax is rejected.

Examples:

```text
*.example.com
example[0-9].com
example(com).com
example|com
-> HOSTNAME_PATTERN_NOT_ALLOWED
```

### 5.11 Unicode dot normalization

The parser replaces:

```text
U+3002 IDEOGRAPHIC FULL STOP
U+FF0E FULLWIDTH FULL STOP
U+FF61 HALFWIDTH IDEOGRAPHIC FULL STOP
```

with ASCII dots.

Examples:

```text
例え。テスト
例え．テスト
例え｡テスト
-> xn--r8jz45g.xn--zckzah
```

### 5.12 Root dot removal

Exactly one trailing root dot is removed.

Examples:

```text
Example.COM.
-> example.com

example.com..
-> HOSTNAME_EMPTY_LABEL
```

### 5.13 WHATWG URL sentinel

The parser constructs:

```text
http://x.<candidate>.invalid
```

The prefix and suffix are used for two reasons:

1. They keep the candidate domain-shaped.
2. They prevent numeric-looking candidates from being prematurely canonicalized as IPv4 addresses.

The parser verifies that the resulting hostname:

- Starts with `x.`.
- Ends with `.invalid`.

It removes exactly those two sentinel parts.

Example:

```text
candidate: BÜCHER.de
sentinel input: http://x.BÜCHER.de.invalid
parsed hostname: x.xn--bcher-kva.de.invalid
extracted value: xn--bcher-kva.de
```

Numeric example:

```text
candidate: 127.0.0.1
sentinel input: http://x.127.0.0.1.invalid
parsed hostname: x.127.0.0.1.invalid
extracted value: 127.0.0.1
```

The extracted value is then checked by the explicit IP detector.

### 5.14 IP address rejection

The parser rejects IPv4 and legacy IPv4 representations:

```text
127.0.0.1
127.1
2130706433
0x7f000001
0177.0.0.1
-> HOSTNAME_IP_NOT_ALLOWED
```

The complete hostname is checked, so a numeric-looking DNS hostname remains valid:

```text
127.0.0.1.example.com
127.1.example.com
-> valid DNS hostnames
```

### 5.15 DNS constraints

The parser validates:

- At least two labels.
- Maximum hostname length of 253 ASCII characters.
- Maximum label length of 63 characters.
- No empty labels.
- ASCII letters, digits, and hyphens only.
- No label beginning or ending with a hyphen.

Examples:

```text
localhost
-> HOSTNAME_SINGLE_LABEL

example..com
-> HOSTNAME_EMPTY_LABEL

64-character label
-> HOSTNAME_LABEL_TOO_LONG

254-character hostname
-> HOSTNAME_TOO_LONG

-example.com
example-.com
-> HOSTNAME_INVALID_LABEL
```

## 6. Stable Error Codes

The implementation uses the approved stable codes:

```text
HOSTNAME_NOT_STRING
HOSTNAME_EMPTY
HOSTNAME_CONTROL_CHARACTER
HOSTNAME_URL_NOT_ALLOWED
HOSTNAME_IP_NOT_ALLOWED
HOSTNAME_PORT_NOT_ALLOWED
HOSTNAME_PATH_NOT_ALLOWED
HOSTNAME_QUERY_NOT_ALLOWED
HOSTNAME_FRAGMENT_NOT_ALLOWED
HOSTNAME_PATTERN_NOT_ALLOWED
HOSTNAME_IDNA_INVALID
HOSTNAME_SINGLE_LABEL
HOSTNAME_TOO_LONG
HOSTNAME_EMPTY_LABEL
HOSTNAME_LABEL_TOO_LONG
HOSTNAME_INVALID_LABEL
```

The error object contains only:

- `code`
- `message`

The original input is not included.

## 7. Test Matrix

The test suite contains 91 tests across two suites.

### Normalization tests

The tests cover:

- Lowercase conversion.
- Surrounding whitespace removal.
- One trailing root-dot removal.
- Unicode IDNA conversion.
- Existing Punycode.
- Unicode dot separators.
- Numeric labels that are not complete IP addresses.

### Invalid input tests

The tests cover:

- Primitive string enforcement.
- Empty input.
- Embedded control characters.
- Complete URLs and schemes.
- IPv4 and IPv6.
- IPv4 shorthand and alternate representations.
- Ports.
- Paths and backslashes.
- Queries and fragments.
- Wildcards and regular-expression syntax.
- Single-label hostnames.
- Empty DNS labels.
- Invalid DNS label characters and hyphen placement.
- Invalid IDNA input.

### Length tests

The tests verify:

- 63-character labels are accepted.
- 64-character labels are rejected.
- 253-character hostnames are accepted.
- 254-character hostnames are rejected.
- A trailing root dot does not count toward the 253-character limit.

### Error-precedence tests

The tests verify that:

- Complete URLs win over ports, paths, queries, and fragments.
- IPv6 wins over port classification.
- Ports win over paths, queries, and fragments.
- Paths win over queries and fragments.
- Queries win over fragments.
- Query syntax wins over wildcard pattern classification.

### Sentinel tests

The test matrix proves that numeric-looking hostnames remain domain-shaped during sentinel conversion:

```text
127.0.0.1
127.1
2130706433
0x7f000001
0177.0.0.1
```

These values are rejected by the explicit IP detector rather than being converted by the URL parser.

## 8. Known Limitations

### Strict Punycode A-label validation

The WHATWG URL parser performs IDNA conversion but does not strictly round-trip validate every malformed Punycode A-label.

The implementation therefore accepts:

```text
xn--invalid.example
```

This limitation is explicitly tested.

No additional dependency was introduced. Strict A-label validation would require a separately approved IDNA/Punycode implementation or dependency.

### Platform compatibility

The implementation uses the standard WHATWG `URL` constructor.

The current implementation was verified under Node.js 22. Browser and Android WebView behavior has not been device-tested in this phase.

Android WebView compatibility should be tested against the same matrix before Android deployment.

## 9. Deviations From the Approved Design

The implementation adds an ASCII invalid-label syntax check before WHATWG URL conversion.

This check prevents URL-parser reinterpretation of values such as:

```text
user@example.com
example%2ecom
example.com:notaport
example.com:
example.com:443abc
```

It ensures these values receive:

```text
HOSTNAME_INVALID_LABEL
```

rather than being accepted or classified as IDNA errors.

This is a validation safeguard and does not change the approved public API or normalization behavior.

## 10. Verification Results

### Full test command

Command:

```bash
npm run test
```

Actual output:

```text
PASS test/domain.test.js
PASS test/core.test.js

Test Suites: 2 passed, 2 total
Tests:       91 passed, 91 total
Snapshots:   0 total
Time:        0.849 s
```

Node emitted the existing VM Modules experimental warning.

### Focused core test command

Command:

```bash
npm run test:core
```

Actual output:

```text
PASS test/domain.test.js
PASS test/core.test.js

Test Suites: 2 passed, 2 total
Tests:       91 passed, 91 total
Snapshots:   0 total
Time:        0.783 s
```

### Dependency audit

Command:

```bash
npm audit
```

Actual output:

```text
found 0 vulnerabilities
```

### Public package API check

Command:

```bash
node --input-type=module -e "import('@priorityx/core').then(({parseHostname}) => console.log(JSON.stringify([parseHostname('BÜCHER.de'), parseHostname('127.1'), parseHostname('https://example.com')])))"
```

Actual output:

```json
[
  {
    "ok": true,
    "value": "xn--bcher-kva.de"
  },
  {
    "ok": false,
    "error": {
      "code": "HOSTNAME_IP_NOT_ALLOWED",
      "message": "IP addresses are not valid hostnames."
    }
  },
  {
    "ok": false,
    "error": {
      "code": "HOSTNAME_URL_NOT_ALLOWED",
      "message": "A hostname cannot contain a URL or scheme."
    }
  }
]
```
