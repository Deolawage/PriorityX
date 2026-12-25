# Implementation Report

## 1. Purpose

This report documents the targeted correction made to `parseHostname()` for the confirmed Phase 2.1 validation defects.

The correction was intentionally narrow:

- Reject percent characters before WHATWG URL sentinel conversion.
- Classify malformed colon-containing input consistently as a port error after IPv6 detection.
- Remove the broad ASCII whitelist that masked precise structural errors.
- Preserve existing behavior for unaffected hostname validation.

No application functionality beyond hostname parsing was added.

## 2. Scope

### In scope

- `parseHostname()` hostname validation.
- Core package export of `parseHostname`.
- Hostname-focused Jest regression tests.

### Out of scope

- Blocklist functionality.
- Policy evaluation.
- Scheduling.
- Persistence.
- Filesystem operations.
- Browser-extension functionality.
- Android functionality.
- New dependencies.
- Browser or Android WebView compatibility testing.
- Phase 2.2 work.

## 3. Files Changed

### Implementation

#### `packages/core/src/domain/domain.js`

This module contains the platform-independent hostname parser.

The correction changed the parser in three places:

1. Removed the old numeric-port regex and changed remaining colon-containing input to `HOSTNAME_PORT_NOT_ALLOWED`.
2. Added explicit percent-character rejection before sentinel conversion.
3. Removed the broad ASCII character whitelist and replaced it with narrow, targeted checks.

#### `packages/core/src/index.js`

The core entry point exports:

```javascript
export { parseHostname } from "./domain/domain.js";
```

This was already part of the Phase 2.1 implementation and remains the public package entry point.

### Tests

#### `packages/core/test/domain.test.js`

The test matrix was updated to cover:

- Empty and malformed port-like colon syntax.
- ASCII and mixed-Unicode percent escapes.
- Mixed-Unicode `@` user-info syntax.
- Valid Unicode hostnames.
- Valid Punycode.
- IPv4.
- IPv6.
- Ordinary valid hostnames.
- Error precedence.

#### `packages/core/test/core.test.js`

The entry-point test verifies that `parseHostname` is available from `@priorityx/core`.

## 4. Defects Addressed

### 4.1 Percent characters could reach WHATWG URL parsing

The previous broad ASCII guard was only active for all-ASCII input.

This created inconsistent behavior:

- ASCII `example%2ecom` was rejected by the broad guard.
- Mixed-Unicode `é%2eexample.com` bypassed the guard.
- WHATWG URL parsing decoded `%2e` and accepted the mixed-Unicode input.

The correction rejects any percent character before sentinel conversion:

```javascript
if (candidate.includes("%")) {
  return failure("HOSTNAME_INVALID_LABEL");
}
```

This applies to both ASCII-only and mixed-Unicode input.

The existing public error code is used:

```text
HOSTNAME_INVALID_LABEL
```

No new public error code was introduced.

### 4.2 Colon classification was inconsistent

The previous port regex only recognized a numeric port followed by:

- The end of the string.
- `/`
- `?`
- `#`

This meant malformed colon syntax could reach the broad ASCII guard or sentinel conversion.

The correction performs IPv6 detection first and then rejects every remaining colon-containing input:

```javascript
if (hasIPv6Syntax(candidate)) {
  return failure("HOSTNAME_IP_NOT_ALLOWED");
}

if (candidate.includes(":")) {
  return failure("HOSTNAME_PORT_NOT_ALLOWED");
}
```

This preserves IPv6 precedence and makes malformed port-like syntax consistent.

Examples:

```text
example.com:
example.com:443abc
example.com:notaport
```

All now return:

```text
HOSTNAME_PORT_NOT_ALLOWED
```

### 4.3 Broad ASCII guard masked precise errors

The previous guard:

```javascript
/^[\u0000-\u007F]+$/ &&
!ASCII_HOSTNAME_CHARACTERS.test(candidate)
```

classified many unrelated malformed characters as `HOSTNAME_INVALID_LABEL`.

The correction removes that broad guard.

It replaces it with narrow checks only where existing behavior requires them:

- Percent characters: `HOSTNAME_INVALID_LABEL`.
- Space characters: `HOSTNAME_INVALID_LABEL`.
- ASCII `@` characters: `HOSTNAME_INVALID_LABEL`.

The narrow checks do not mask the new colon or percent classifications.

## 5. Final Validation Pipeline

The final pipeline remains in the approved order:

1. Require a primitive string.
2. Trim surrounding whitespace.
3. Reject empty input.
4. Reject embedded control characters.
5. Reject complete URLs and schemes.
6. Detect IPv6 syntax.
7. Reject remaining colon-containing input as port syntax.
8. Reject paths and backslashes.
9. Reject queries.
10. Reject fragments.
11. Reject wildcard and regular-expression patterns.
12. Normalize Unicode dot separators.
13. Reject percent characters.
14. Reject spaces.
15. Reject ASCII `@` user-info syntax.
16. Remove exactly one trailing root dot.
17. Perform WHATWG URL sentinel conversion.
18. Verify and remove the exact sentinel prefix and suffix.
19. Reject IPv4 and legacy IPv4 representations.
20. Apply DNS hostname and label constraints.

## 6. Public API

The public API remains:

```javascript
parseHostname(input)
```

### Success

```json
{
  "ok": true,
  "value": "example.com"
}
```

### Failure

```json
{
  "ok": false,
  "error": {
    "code": "HOSTNAME_INVALID_LABEL",
    "message": "Hostname contains an invalid DNS label."
  }
}
```

The original input is not included in error objects.

## 7. Regression Results

The following inputs were verified through `@priorityx/core`.

### Malformed colon syntax

```text
example.com:
example.com:443abc
example.com:notaport
```

All return:

```text
HOSTNAME_PORT_NOT_ALLOWED
```

### Percent characters

```text
example%2ecom
é%2eexample.com
é%2Eexample.com
é%2fexample.com
```

All return:

```text
HOSTNAME_INVALID_LABEL
```

This proves that percent rejection works for both ASCII-only and mixed-Unicode inputs.

### User-info syntax

```text
é@example.com
```

Returns:

```text
HOSTNAME_IDNA_INVALID
```

This input is not classified by the percent check because it contains no percent character. It proceeds to WHATWG parsing and fails exact sentinel verification.

### Valid Unicode and Punycode

```text
BÜCHER.de
-> xn--bcher-kva.de

xn--bcher-kva.de
-> xn--bcher-kva.de
```

### IPv4 and IPv6

```text
127.0.0.1
-> HOSTNAME_IP_NOT_ALLOWED

::1
-> HOSTNAME_IP_NOT_ALLOWED
```

### Ordinary valid hostname

```text
example.com
-> example.com
```

## 8. Public API Probe Output

Command:

```bash
node --input-type=module - <<'NODE'
import { parseHostname } from '@priorityx/core';
const inputs = ['example.com:', 'example.com:443abc', 'example.com:notaport', 'example%2ecom', 'é%2eexample.com', 'é%2Eexample.com', 'é%2fexample.com', 'é@example.com', 'BÜCHER.de', 'xn--bcher-kva.de', '127.0.0.1', '::1', 'example.com'];
for (const input of inputs) console.log(JSON.stringify({input,result:parseHostname(input)}));
NODE
```

Actual output:

```json
{"input":"example.com:","result":{"ok":false,"error":{"code":"HOSTNAME_PORT_NOT_ALLOWED","message":"Hostname cannot contain a port."}}}
{"input":"example.com:443abc","result":{"ok":false,"error":{"code":"HOSTNAME_PORT_NOT_ALLOWED","message":"Hostname cannot contain a port."}}}
{"input":"example.com:notaport","result":{"ok":false,"error":{"code":"HOSTNAME_PORT_NOT_ALLOWED","message":"Hostname cannot contain a port."}}}
{"input":"example%2ecom","result":{"ok":false,"error":{"code":"HOSTNAME_INVALID_LABEL","message":"Hostname contains an invalid DNS label."}}}
{"input":"é%2eexample.com","result":{"ok":false,"error":{"code":"HOSTNAME_INVALID_LABEL","message":"Hostname contains an invalid DNS label."}}}
{"input":"é%2Eexample.com","result":{"ok":false,"error":{"code":"HOSTNAME_INVALID_LABEL","message":"Hostname contains an invalid DNS label."}}}
{"input":"é%2fexample.com","result":{"ok":false,"error":{"code":"HOSTNAME_INVALID_LABEL","message":"Hostname contains an invalid DNS label."}}}
{"input":"é@example.com","result":{"ok":false,"error":{"code":"HOSTNAME_IDNA_INVALID","message":"Hostname contains invalid internationalized domain name syntax."}}}
{"input":"BÜCHER.de","result":{"ok":true,"value":"xn--bcher-kva.de"}}
{"input":"xn--bcher-kva.de","result":{"ok":true,"value":"xn--bcher-kva.de"}}
{"input":"127.0.0.1","result":{"ok":false,"error":{"code":"HOSTNAME_IP_NOT_ALLOWED","message":"IP addresses are not valid hostnames."}}}
{"input":"::1","result":{"ok":false,"error":{"code":"HOSTNAME_IP_NOT_ALLOWED","message":"IP addresses are not valid hostnames."}}}
{"input":"example.com","result":{"ok":true,"value":"example.com"}}
```

## 9. Test Verification

### Complete test suite

Command:

```bash
npm run test
```

Actual output:

```text
> priorityx@0.0.0 test
> npm run test --workspaces --if-present

> @priorityx/core@0.0.0 test
> node --experimental-vm-modules ../../node_modules/jest/bin/jest.js --config ../../jest.config.cjs --runInBand

(node:17901) ExperimentalWarning: VM Modules is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
PASS test/domain.test.js
PASS test/core.test.js

Test Suites: 2 passed, 2 total
Tests:       96 passed, 96 total
Snapshots:   0 total
Time:        0.747 s
```

The test suite passed.

The Node VM Modules experimental warning remains and does not indicate a test failure.

### Focused core test

The focused core command was also executed:

```bash
npm run test:core
```

Actual output:

```text
Test Suites: 2 passed, 2 total
Tests:       96 passed, 96 total
Time:        0.647 s
```

## 10. Dependency Audit

Command:

```bash
npm audit
```

Actual output:

```text
found 0 vulnerabilities
```

## 11. Existing Behavior Preserved

The correction preserves existing behavior for:

- Ordinary hostname lowercase normalization.
- Surrounding whitespace trimming.
- One trailing root-dot removal.
- Unicode dot separators.
- Unicode IDNA conversion.
- Existing Punycode.
- IPv4 and legacy IPv4 rejection.
- IPv6 rejection.
- DNS label, label-length, and hostname-length validation.
- Error precedence for URLs, paths, queries, fragments, and patterns.
- Existing `HOSTNAME_INVALID_LABEL` behavior for spaces and ASCII `@`.
- The strict Punycode A-label limitation.

## 12. Known Limitations

### Strict Punycode A-label validation

The WHATWG URL parser performs IDNA conversion but does not strictly round-trip validate every malformed Punycode A-label.

The parser therefore still accepts:

```text
xn--invalid.example
```

This is an intentional, documented limitation. Strict validation would require a separately approved IDNA/Punycode implementation or dependency.

### Browser and Android WebView compatibility

Browser and Android WebView compatibility was not verified.

The implementation uses the standard WHATWG `URL` constructor, but the behavior of browser and Android WebView engines should be tested against the same matrix before deployment.

## 13. Documentation Status

No documentation was modified by the implementation correction.

The following existing investigation documents are stale because they describe behavior before the correction:

- `docs/name.md`
- `docs/defects.md`
- `docs/report.md`

They should be reviewed and updated separately in a documentation-only change.

The stale statements specifically concern:

- Mixed-Unicode percent escapes being accepted.
- The broad ASCII whitelist still being present.
- The old deviation description for the broad ASCII guard.

## 14. Completion Status

The targeted correction is implemented and verified.

- Complete test suite: passed.
- Focused core test: passed.
- Dependency audit: passed.
- Public API probe: passed.
- Browser/WebView compatibility: not claimed.
- Phase 2.2: not started.
