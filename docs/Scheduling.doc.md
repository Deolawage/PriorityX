# Scheduling Implementation Review

## 1. Review Scope

This document reviews the Phase 2.5 scheduling implementation in the shared core.

Reviewed files:

- `packages/core/src/schedule/schedule.js`
- `packages/core/src/index.js`
- `packages/core/test/schedule.test.js`
- `packages/core/test/core.test.js`

The review covers:

- Public API correctness.
- Schedule object validation.
- Period validation.
- Current-time validation.
- Normal interval behavior.
- Overnight interval behavior.
- Sunday-to-Monday behavior.
- Multiple-period behavior.
- Disabled schedules.
- Structured results and errors.
- Platform independence.
- Test coverage.
- Known limitations.

No implementation files were modified during this review.

## 2. Requested Behavior

The public API is:

```javascript
evaluateSchedule(schedule, currentTime)
```

The evaluator:

- Validates the schedule.
- Validates caller-supplied current time.
- Determines whether at least one period is active.
- Uses start-inclusive, end-exclusive intervals.
- Handles overnight periods using the previous selected weekday.
- Handles the Sunday-to-Monday boundary.
- Uses no system clock.
- Remains independent of policy evaluation and protection state.

## 3. Implementation Summary

The schedule module contains private helpers for:

- Structured failure creation.
- Plain-object checks.
- Exact property-key validation.
- Strict time validation.
- Time-to-minute conversion.
- Weekday-array validation.
- Period validation.
- Schedule validation.
- Current-time validation.
- Normal and overnight interval matching.

The only public function is:

```javascript
evaluateSchedule
```

The core entry point exports it through `@priorityx/core`.

## 4. Public API

### Active result

```json
{
  "ok": true,
  "value": {
    "active": true,
    "reason": "scheduled"
  }
}
```

### Disabled result

```json
{
  "ok": true,
  "value": {
    "active": false,
    "reason": "schedule_disabled"
  }
}
```

### Outside-schedule result

```json
{
  "ok": true,
  "value": {
    "active": false,
    "reason": "outside_schedule"
  }
}
```

### Failure result

```json
{
  "ok": false,
  "error": {
    "code": "SCHEDULE_INVALID_TIME",
    "message": "Schedule time must use strict HH:MM format."
  }
}
```

The result convention matches existing core behavior:

```text
ok + value
```

or:

```text
ok + error
```

## 5. Schedule Object Validation

The schedule validator requires:

- A plain object.
- Exactly the keys `enabled` and `periods`.
- A boolean `enabled`.
- An array `periods`.

The exact-key check rejects:

- Missing properties.
- Unexpected properties.
- Symbol properties.
- Non-string properties.

The schedule object itself is not mutated.

### Error precedence

Schedule validation returns:

1. `SCHEDULE_INVALID_OBJECT` for object shape or property-key errors.
2. `SCHEDULE_INVALID_ENABLED` for a non-boolean enabled value.
3. `SCHEDULE_INVALID_PERIODS` for a non-array periods value.
4. Period-specific errors for invalid period entries.

This order is deterministic.

## 6. Period Validation

Each period requires:

- A plain object.
- Exactly `days`, `start`, and `end`.
- A non-empty array of unique integer weekdays.
- Weekdays from 1 through 7.
- Strict `HH:MM` start and end strings.
- Different start and end values.

### Weekdays

The ISO weekday mapping is:

```text
Monday = 1
Tuesday = 2
Wednesday = 3
Thursday = 4
Friday = 5
Saturday = 6
Sunday = 7
```

The validator rejects:

- Empty arrays.
- Integers outside 1–7.
- Non-integer values.
- Strings such as `"1"`.
- Duplicate weekdays.

### Time format

The strict pattern is:

```text
^(?:[01]\d|2[0-3]):[0-5]\d$
```

This accepts:

```text
00:00
09:05
23:59
```

It rejects:

```text
9:00
09:0
09:60
24:00
09:00:00
09-00
```

The regex is intentionally strict and does not allow whitespace.

### Equal times

The validator rejects:

```text
start === end
```

The equal-time case is returned as:

```text
SCHEDULE_EQUAL_TIMES
```

This prevents a zero-duration interval from being interpreted as a full-day period.

## 7. Current-Time Validation

Current time must be a plain object with exactly:

```text
weekday
time
```

The validator rejects:

- Arrays.
- Null.
- Primitive values.
- Missing properties.
- Unexpected properties.
- Non-integer weekdays.
- Weekdays outside 1–7.
- Invalid time strings.

The schedule is fully validated before current-time validation.

This means a disabled schedule still rejects invalid periods and invalid current time.

## 8. Normal Interval Evaluation

For a normal period:

```text
start < end
```

The match rule is:

```text
selected weekday
AND
time >= start
AND
time < end
```

The interval is:

- Start-inclusive.
- End-exclusive.

Example:

```text
09:00–17:00
```

The evaluator returns active at:

```text
09:00
12:30
16:59
```

It returns inactive at:

```text
08:59
17:00
18:00
```

## 9. Overnight Interval Evaluation

For an overnight period:

```text
start > end
```

The match rule is:

```text
(selected weekday AND time >= start)
OR
(previous selected weekday AND time < end)
```

Example:

```text
Monday, 22:00–07:00
```

The evaluator returns active at:

```text
Monday 22:00
Monday 23:59
Tuesday 00:00
Tuesday 06:59
```

It returns inactive at:

```text
Tuesday 07:00
```

The early-morning portion belongs to the previous selected weekday.

## 10. Sunday-to-Monday Boundary

The previous weekday is calculated as:

```javascript
weekday === 1 ? 7 : weekday - 1
```

This gives Sunday as the previous weekday for Monday.

Example:

```text
Sunday 22:00–Monday 07:00
```

At Monday 06:00:

- Current weekday is 1.
- Previous weekday is 7.
- Sunday is selected.
- Time is before 07:00.
- The period is active.

This correctly handles the weekly boundary.

## 11. Multiple Periods

The evaluator loops through periods and returns active if any period matches.

This supports:

- Independent periods.
- Overlapping periods.
- Multiple selected weekdays.
- One matching period among several nonmatching periods.

The evaluator does not merge periods or mutate them.

## 12. Disabled Schedule Behavior

The evaluator validates both:

- The complete schedule.
- The supplied current time.

Only after validation does it return:

```json
{
  "ok": true,
  "value": {
    "active": false,
    "reason": "schedule_disabled"
  }
}
```

This ensures a disabled schedule cannot bypass malformed-input detection.

## 13. Error Codes

The module uses the requested stable codes:

### `SCHEDULE_INVALID_OBJECT`

Used for:

- Non-object schedule.
- Array schedule.
- Missing schedule properties.
- Unexpected schedule properties.

### `SCHEDULE_INVALID_ENABLED`

Used for a non-boolean enabled value.

### `SCHEDULE_INVALID_PERIODS`

Used for a non-array periods value.

### `SCHEDULE_INVALID_PERIOD`

Used for:

- Non-object period.
- Missing period properties.
- Unexpected period properties.

### `SCHEDULE_INVALID_DAYS`

Used for invalid, empty, duplicate, or out-of-range weekday arrays.

### `SCHEDULE_INVALID_TIME`

Used for invalid start or end time strings.

### `SCHEDULE_EQUAL_TIMES`

Used when start and end are identical.

### `SCHEDULE_INVALID_CURRENT_TIME`

Used for invalid current-time object, weekday, or time.

Messages are generic and do not expose raw input.

## 14. Test Coverage Review

### Schedule validation

Tests cover:

- Non-object schedule.
- Array schedule.
- Missing properties.
- Unexpected properties.
- Invalid enabled value.
- Non-array periods.
- Empty periods.
- Invalid period structure.
- Missing period properties.
- Invalid days.
- Empty days.
- Duplicate days.
- Out-of-range weekday.
- Non-integer weekday.
- Invalid time formats.
- Invalid hours and minutes.
- Equal start and end.
- Unexpected period properties.
- Disabled schedule validation.

### Current-time validation

Tests cover:

- Non-object input.
- Array input.
- Missing properties.
- Unexpected properties.
- Invalid weekday.
- Non-integer weekday.
- Invalid time.
- Missing time.
- Disabled schedule current-time validation.

### Normal periods

Tests cover:

- Active at start.
- Active during period.
- Inactive before start.
- Inactive exactly at end.
- Inactive outside period.
- Inactive on unselected weekday.
- Disabled schedule.
- Enabled empty periods.

### Overnight periods

Tests cover:

- Active before midnight.
- Active after midnight.
- Inactive exactly at end.
- Previous weekday ownership.
- Sunday-to-Monday boundary.
- Monday-to-Tuesday boundary.

### Multiple periods

Tests cover:

- Independent periods.
- One matching period.
- No matching period.
- Overlapping periods.
- Multiple selected weekdays.

### Public API

The core entry-point test verifies:

```javascript
typeof evaluateSchedule === "function"
```

## 15. Architecture Boundary Review

The module remains platform-independent.

It uses only:

- JavaScript ES Modules.
- Plain objects.
- Arrays.
- `Set`.
- String parsing.
- Regular expressions.
- Integer and numeric checks.

It does not use:

- `Date`.
- `new Date()`.
- `setTimeout`.
- `setInterval`.
- Node.js APIs.
- Browser APIs.
- Android APIs.
- Filesystem APIs.
- Network APIs.
- DNS APIs.
- External dependencies.
- Policy evaluation.
- Protection state.
- Enforcement.

The caller supplies device-local weekday and time. The module does not read the system clock.

## 16. Security and Privacy Review

The module does not:

- Read the system clock.
- Perform network requests.
- Resolve DNS.
- Persist data.
- Log raw input.
- Include raw input in error messages.

The structured failure messages are generic.

The evaluator validates all input before returning a decision, including disabled schedules.

This prevents malformed input from becoming an inactive decision.

## 17. Maintainability Review

The module is explicit and organized around narrow private helpers.

The helpers have single responsibilities:

- Object shape validation.
- Time validation.
- Day validation.
- Period validation.
- Schedule validation.
- Current-time validation.
- Interval matching.

The public function only:

1. Validates schedule.
2. Validates current time.
3. Handles disabled state.
4. Evaluates periods.
5. Returns a result.

No class or generic abstraction is introduced.

### Potential cleanup

The schedule test file is extensive, but this is appropriate for a validation-heavy model.

The test helper names `schedule()` and `period()` are concise and improve readability.

No correctness issue was found.

## 18. Potential Edge Cases

### Empty periods

An enabled schedule with empty periods is valid and returns:

```text
outside_schedule
```

### Disabled schedule

A disabled schedule is valid and returns:

```text
schedule_disabled
```

Malformed periods and malformed current time are still rejected.

### Midnight

`00:00` is valid.

For overnight periods, `00:00` is evaluated as part of the early-morning previous-day interval.

### End of day

`23:59` is valid.

For an overnight period, `23:59` is part of the selected weekday’s late-evening interval.

### Equal start and end

Equal times are rejected rather than interpreted as a 24-hour period.

### Overlapping periods

The evaluator returns active when any period matches.

### Unknown properties

Unknown properties are rejected for:

- Schedule objects.
- Period objects.
- Current-time objects.

### Object prototype

The validator accepts:

- Normal object literals.
- Objects with a null prototype.

It rejects arrays and other object types.

## 19. Known Limitations

### Device-local time

The evaluator accepts caller-supplied device-local weekday and time.

It does not perform timezone conversion.

### No system clock

The evaluator does not read the current system time.

The caller is responsible for supplying accurate device-local values.

### No policy integration

The schedule evaluator is standalone.

It is not integrated with `evaluatePolicy()`.

### No protection state

The evaluator does not know whether protection is enabled.

### No persistence

The evaluator does not load or save schedules.

### Browser and Android WebView

No browser or Android WebView compatibility was verified.

## 20. Verification Findings

The implementation and tests were verified by:

- `npm run test`
- `npm run test:core`
- `npm audit`
- Direct public API import through `@priorityx/core`

The final test state was:

```text
Test Suites: 5 passed, 5 total
Tests:       302 passed, 302 total
```

The audit state was:

```text
found 0 vulnerabilities
```

The public API probe confirmed:

- Normal active period.
- Overnight early-morning activity.
- Overnight end exclusion.
- Disabled schedule behavior.

The public package entry exposed:

```text
addDomain
evaluatePolicy
evaluateSchedule
hasDomain
matchesDomain
parseHostname
removeDomain
```

## 21. Findings

### Correctness

No correctness defect was found.

The implementation:

- Validates schedule and current-time objects.
- Uses strict time format.
- Uses ISO weekday numbering.
- Handles normal intervals.
- Handles overnight intervals.
- Handles Sunday-to-Monday rollover.
- Supports multiple and overlapping periods.
- Returns structured decisions and failures.

### Scope

The implementation remains narrowly scoped to scheduling evaluation.

No policy integration, protection state, persistence, synchronization, enforcement, or platform APIs were added.

### Test quality

The tests cover the requested validation and evaluation matrix.

The tests include explicit overnight and weekly-boundary cases.

### Maintainability

The module is explicit and understandable.

It introduces no dependency or unnecessary abstraction.

## 22. Final Review Conclusion

The scheduling implementation satisfies the Phase 2.5 requirements.

It:

- Validates schedule and current-time inputs.
- Uses strict 24-hour time format.
- Uses ISO weekday numbering.
- Handles normal and overnight periods.
- Uses previous-day ownership for early-morning activity.
- Handles Sunday-to-Monday rollover.
- Supports multiple and overlapping periods.
- Returns structured decisions and errors.
- Remains platform-independent.
- Does not integrate with policy evaluation.
- Adds focused Jest coverage.

The implementation is ready for human review.
