# Website Access Implementation Review

## 1. Review Scope

This document reviews the Phase 3.2 website-access implementation in the shared core.

Reviewed files:

- `packages/core/src/application/website-access.js`
- `packages/core/src/application/protection.js`
- `packages/core/src/application/index.js`
- `packages/core/src/blocklist/blocklist.js`
- `packages/core/src/domain/domain.js`
- `packages/core/src/policy/policy.js`
- `packages/core/src/index.js`
- `packages/core/test/website-access.test.js`
- `packages/core/test/core.test.js`
- `packages/core/test/integration.test.js`

The review covers:

- Public API correctness.
- Validation order.
- Protection-status reuse.
- Hostname validation.
- Blocklist validation reuse.
- Policy evaluation reuse.
- Inactive-protection behavior.
- Error propagation.
- Immutability.
- Test coverage.
- Architecture boundaries.
- Known limitations.

No implementation files were modified during this review.

## 2. Requested Behavior

The public API is:

```javascript
evaluateWebsiteAccess(input)
```

The input contains exactly:

```javascript
{
  protection,
  schedule,
  currentTime,
  hostname,
  blocklist
}
```

The function must:

- Validate the top-level input.
- Evaluate protection status.
- Validate a canonical hostname.
- Validate the blocklist.
- Return an inactive result when protection is inactive.
- Run policy evaluation only when protection is active.
- Preserve existing structured errors.
- Not mutate input.
- Remain platform-independent.

## 3. Implementation Summary

The module contains private helpers for:

- Structured failure creation.
- Plain-object validation.
- Exact top-level key validation.
- Required-property validation.
- Canonical hostname validation.

The public function:

```javascript
evaluateWebsiteAccess(input)
```

composes existing core functionality:

```text
getProtectionStatus()
parseHostname()
hasDomain()
evaluatePolicy()
```

The module does not implement:

- Protection logic.
- Schedule logic.
- Domain parsing.
- Blocklist validation.
- Domain matching.
- Policy logic.

## 4. Public API

The application entry point exports:

```javascript
evaluateWebsiteAccess
```

The root core entry point exports:

```javascript
evaluateWebsiteAccess
getProtectionStatus
```

The public package namespace also retains the existing functions:

```text
addDomain
evaluatePolicy
evaluateSchedule
hasDomain
matchesDomain
parseHostname
removeDomain
```

Internal validation helpers remain private.

## 5. Top-Level Validation

The top-level input must be a plain object with exactly five properties:

```text
protection
schedule
currentTime
hostname
blocklist
```

The validator rejects:

- `null`
- `undefined`
- Arrays
- Primitive values
- Non-plain objects
- Missing properties
- Unexpected properties
- Symbol properties

The failure code is:

```text
WEBSITE_ACCESS_INVALID_INPUT
```

The message is generic and does not expose raw input.

## 6. Evaluation Order

The implementation follows the required order:

1. Validate top-level input.
2. Call `getProtectionStatus()` with:
   - `protection`
   - `schedule`
   - `currentTime`
3. Propagate protection or schedule failures unchanged.
4. Validate the hostname.
5. Validate the blocklist through `hasDomain()`.
6. If protection is inactive, return `protection_inactive`.
7. If protection is active, call `evaluatePolicy()`.

This order is important because:

- Protection errors are reported before hostname errors.
- Hostname errors are reported before blocklist errors.
- Hostname and blocklist validation occurs even when protection is inactive.
- Policy evaluation does not run when protection is inactive.

## 7. Protection Status Reuse

The module calls:

```javascript
getProtectionStatus({
  protection: input.protection,
  schedule: input.schedule,
  currentTime: input.currentTime
})
```

The module does not duplicate protection or schedule logic.

If the result fails:

```javascript
if (!protectionResult.ok) {
  return protectionResult;
}
```

the original result is returned unchanged.

This preserves:

- Existing protection error codes.
- Existing schedule error codes.
- Existing messages.
- Existing result structure.

## 8. Hostname Validation

The module calls:

```javascript
parseHostname(hostname)
```

It requires:

1. Parsing succeeds.
2. The returned canonical value exactly equals the original input.

If parsing fails, the existing parse result is returned unchanged.

Examples:

```text
https://facebook.com
-> HOSTNAME_URL_NOT_ALLOWED

127.0.0.1
-> HOSTNAME_IP_NOT_ALLOWED

facebook.com:443
-> HOSTNAME_PORT_NOT_ALLOWED

""
-> HOSTNAME_EMPTY
```

If parsing succeeds but normalization would be required:

```text
Facebook.com
```

the module returns:

```text
WEBSITE_ACCESS_HOSTNAME_NOT_CANONICAL
```

This is an application-specific error because the existing hostname parser does not expose a separate “valid but noncanonical” error.

The hostname is validated even when protection is inactive.

## 9. Blocklist Validation Reuse

The module calls:

```javascript
hasDomain(input.blocklist, input.hostname)
```

The boolean lookup result is deliberately ignored.

The call is used only to exercise existing blocklist validation:

- Array type.
- Canonical entries.
- Duplicate entries.
- Canonical hostname argument.

The module does not duplicate blocklist validation.

If `hasDomain()` fails, the original result is returned unchanged.

Examples:

```text
blocklist is not an array
-> BLOCKLIST_NOT_ARRAY

invalid blocklist domain
-> BLOCKLIST_INVALID_DOMAIN

noncanonical blocklist domain
-> BLOCKLIST_DOMAIN_NOT_CANONICAL

duplicate blocklist domain
-> BLOCKLIST_DUPLICATE_DOMAIN
```

The blocklist is validated even when protection is inactive.

## 10. Inactive Protection Behavior

When protection is inactive:

```javascript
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
```

The result is:

```json
{
  "ok": true,
  "value": {
    "decision": "allowed",
    "reason": "protection_inactive",
    "matchedDomain": null
  }
}
```

The hostname and blocklist are validated before this result is returned.

The boolean lookup result is not used to determine access.

## 11. Active Protection and Policy Reuse

When protection is active:

```javascript
return evaluatePolicy(input.hostname, input.blocklist);
```

The policy result is returned unchanged.

This preserves:

- `decision`
- `reason`
- `matchedDomain`
- Existing policy failure results

The module does not duplicate:

- Exact matching.
- Subdomain matching.
- DNS label-boundary behavior.
- Most-specific-domain selection.

## 12. Result Behavior

### Protection inactive

```json
{
  "ok": true,
  "value": {
    "decision": "allowed",
    "reason": "protection_inactive",
    "matchedDomain": null
  }
}
```

### Active protection, no match

The exact `evaluatePolicy()` result is preserved:

```json
{
  "ok": true,
  "value": {
    "decision": "allowed",
    "reason": "no_match",
    "matchedDomain": null
  }
}
```

### Active protection, match

The exact `evaluatePolicy()` result is preserved:

```json
{
  "ok": true,
  "value": {
    "decision": "blocked",
    "reason": "domain_match",
    "matchedDomain": "facebook.com"
  }
}
```

## 13. Error Handling

### Application-specific errors

The module introduces:

#### `WEBSITE_ACCESS_INVALID_INPUT`

Used for invalid top-level structure.

#### `WEBSITE_ACCESS_HOSTNAME_NOT_CANONICAL`

Used when `parseHostname()` accepts the value but normalization would be required.

No other application-specific error is introduced.

### Existing errors preserved

The module preserves existing errors from:

- `getProtectionStatus()`
- `evaluateSchedule()`
- `parseHostname()`
- `hasDomain()`
- `evaluatePolicy()`

The module does not wrap or replace existing errors.

### No allow fallback

The module does not catch unexpected exceptions.

It does not convert any failure into:

```text
protection_inactive
```

or an allowed policy decision.

## 14. Immutability

The module does not mutate:

- The top-level input.
- Protection configuration.
- Schedule configuration.
- Current-time input.
- Hostname.
- Blocklist.

It only:

- Reads properties.
- Creates a new protection-status input object.
- Passes existing values to existing functions.

The tests verify successful and failed evaluation preserve the original input.

## 15. Test Coverage Review

### Input validation

Tests cover:

- Null.
- Undefined.
- Arrays.
- Primitive values.
- Missing required properties.
- Unexpected properties.
- Non-plain objects.
- Invalid protection objects.

### Protection and schedule errors

Tests cover:

- Unsupported protection mode.
- Invalid schedule.
- Invalid current time.
- Schedule errors in manual mode.
- Current-time errors when manual protection is disabled.

### Hostname validation

Tests cover:

- Valid canonical hostname.
- URL input.
- IP address.
- Port syntax.
- Empty hostname.
- Noncanonical hostname.
- Invalid hostname while protection is inactive.

### Blocklist validation

Tests cover:

- Valid blocklist.
- Non-array blocklist.
- Invalid domain.
- Noncanonical domain.
- Duplicate domain.
- Invalid blocklist while protection is inactive.

### Protection behavior

Tests cover:

- Manual disabled.
- Scheduled active.
- Schedule disabled.
- Outside schedule.
- Scheduled mode with `enabled: false`.

### Policy behavior

Tests cover:

- Exact match.
- Subdomain match.
- Deep subdomain match.
- Nonmatch.
- Most-specific match.

### Immutability

Tests cover:

- Successful evaluation.
- Failed evaluation.

### Public API

Tests cover:

- `evaluateWebsiteAccess` export.
- Function type.
- Exact public namespace.
- Internal validation helper privacy.

## 16. Architecture Boundary Review

The module is placed under:

```text
packages/core/src/application/
```

This is appropriate because it composes application-level behavior.

It imports only existing core modules:

```text
getProtectionStatus
parseHostname
hasDomain
evaluatePolicy
```

It does not use:

- Filesystem APIs.
- Database APIs.
- Network APIs.
- Browser APIs.
- Android APIs.
- System clock APIs.
- Hidden global state.
- Persistence.
- Synchronization.
- CLI or dashboard code.

The module remains deterministic for identical inputs.

## 17. Potential Edge Cases

### Protection inactive with invalid hostname

The hostname is validated before the inactive result.

Invalid hostname input therefore produces a hostname error rather than `protection_inactive`.

### Protection inactive with invalid blocklist

The blocklist is validated before the inactive result.

Invalid blocklist input therefore produces a blocklist error.

### Protection error with invalid hostname

Protection status is evaluated first.

The protection or schedule error is returned before hostname validation.

### Hostname error with invalid blocklist

Hostname validation occurs first.

The hostname error is returned before blocklist validation.

### Scheduled mode with enabled false

The protection status is schedule-derived.

An active schedule produces `scheduled_active`.

### Empty blocklist

`hasDomain([], hostname)` succeeds with `false`.

When protection is active, `evaluatePolicy()` allows the hostname.

### Duplicate blocklist

`hasDomain()` rejects duplicates before policy evaluation.

### Noncanonical hostname

The module rejects normalization rather than passing a normalized hostname to policy evaluation.

## 18. Known Limitations

### Policy error reproducibility

After hostname and blocklist validation, `evaluatePolicy()` is expected to succeed or return an allowed/blocked decision.

No policy failure was reproducible in the current test matrix.

### Strict Punycode limitation

The module inherits the Phase 2.1 strict-Punycode limitation through `parseHostname()`.

### No website enforcement

The module evaluates access status only.

It does not perform network filtering or browser/Android interception.

### No persistence

The module does not load or save configuration.

### No platform adapters

The module does not integrate with CLI, dashboard, browser extension, or Android.

## 19. Verification Findings

The implementation and tests were verified by:

- `npm run test`
- `npm run test:core`
- `npm audit`
- Direct public API import through `@priorityx/core`

The final test state was:

```text
Test Suites: 8 passed, 8 total
Tests:       404 passed, 404 total
```

The audit state was:

```text
found 0 vulnerabilities
```

The public API probe confirmed:

- `evaluateWebsiteAccess` is a function.
- Existing public exports remain present.
- Internal validation helpers remain private.

## 20. Findings

### Correctness

No correctness defect was found.

The implementation:

- Validates top-level input.
- Uses existing protection-status evaluation.
- Validates canonical hostname input.
- Uses existing blocklist validation.
- Returns inactive status only after validation.
- Runs policy only when active.
- Preserves existing policy results.
- Propagates existing errors unchanged.

### Scope

The implementation is narrowly scoped to website-access evaluation.

No persistence, synchronization, CLI, dashboard, browser-extension, Android, network, or system-clock functionality was added.

### Test quality

The tests cover:

- The required validation order.
- Inactive-protection validation.
- Protection and schedule behavior.
- Policy behavior.
- Error propagation.
- Immutability.
- Public API visibility.

### Maintainability

The module is explicit and small.

It introduces no class or unnecessary abstraction.

## 21. Final Review Conclusion

The Phase 3.2 website-access implementation satisfies the specification.

It:

- Validates exact top-level input structure.
- Reuses `getProtectionStatus()`.
- Validates canonical hostname input.
- Reuses `hasDomain()` for blocklist validation.
- Returns `protection_inactive` only after validation.
- Reuses `evaluatePolicy()` unchanged when active.
- Propagates existing errors unchanged.
- Preserves input immutability.
- Keeps internal helpers private.
- Exposes `evaluateWebsiteAccess` through `@priorityx/core`.
- Adds focused Jest coverage.
- Introduces no dependency or platform-specific behavior.

The implementation is ready for human review.
