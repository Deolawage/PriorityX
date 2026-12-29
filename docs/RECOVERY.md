# PriorityX Recovery Architecture

## Status

- **Authority:** Phase 4.2 approved decision register.
- **Scope:** Configuration corruption, backup restoration, initialization metadata, transaction journaling, crash recovery, and recovery failure behavior.
- **Implementation status:** Architecture documentation only.

This document describes the approved recovery architecture. It does not implement recovery functionality.

The Phase 4.2 decision register is authoritative.

Technical choices not settled by approved decisions are identified as `UNRESOLVED IMPLEMENTATION DETAIL`.

This document deliberately does not define a transaction-journal state machine or commit protocol. Those require separate formal design and approval before implementation.

## 1. Recovery Principles

PriorityX recovery must preserve configuration integrity and avoid silently discarding user data.

The approved recovery principles are:

- Never silently replace corrupted configuration with defaults.
- Never silently discard user configuration.
- Never treat unvalidated configuration as authoritative.
- Verify backups before restoration.
- Require explicit user approval before restoring a backup over corrupted active configuration.
- Verify persistence metadata independently.
- Preserve incomplete transaction records until recovery is resolved.
- Automatically recover interrupted transactions only when the journal and integrity checks establish an unambiguous outcome.
- Stop affected configuration operations when recovery is ambiguous.
- Preserve available data wherever possible.

Configuration recovery and enforcement behavior are separate concerns.

A configuration-service failure does not automatically determine whether enforcement continues or stops.

## 2. Recovery Categories

PriorityX distinguishes several recovery situations.

### 2.1 Corrupted Active Configuration

The active configuration exists but fails integrity or configuration validation.

Recovery requires identifying and verifying available backups.

Restoring a backup requires explicit user approval.

### 2.2 Missing Configuration

Configuration is missing after successful first-time initialization.

Missing configuration must not trigger default recreation.

The service reports a failure and preserves available data.

### 2.3 Initialization Metadata Failure

Initialization metadata is missing, corrupted, or inconsistent.

The service must fail safely.

Initialization metadata must not be silently reconstructed.

### 2.4 Interrupted Transaction

The application or operating system stops during a configuration transaction.

The service inspects the transaction journal and related persisted state.

Automatic recovery is allowed only when the journal's durable commit decision and integrity checks establish an unambiguous outcome.

### 2.5 Ambiguous Recovery State

The journal, configuration, backups, or metadata do not provide enough trustworthy information to establish a safe outcome.

Affected configuration operations must stop.

Explicit user intervention is required.

The service must not guess or silently discard data.

## 3. Active Configuration Corruption Detection

The configuration service must validate active configuration during startup before treating it as authoritative.

Configuration integrity verification uses SHA-256.

The service must also validate the complete V1 configuration schema.

The V1 schema contains exactly:

- `version`
- `blocklist`
- `protection`
- `schedule`

V1 supports schema version `1` only.

Unsupported schema versions must be rejected.

Validation must not silently repair, migrate, or replace unsupported configuration.

If active configuration fails integrity or schema validation:

1. Do not accept it as authoritative.
2. Preserve the corrupted data where possible.
3. Identify available backups.
4. Verify available backups.
5. Report the recovery options.
6. Require explicit user approval before restoring a backup over corrupted active configuration.

A corrupted active configuration must never trigger silent default creation.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact corruption detection sequence.
- Exact error representation.
- Exact preservation method for corrupted files.
- Exact diagnostic information retained.

## 4. Backup Discovery and Validation

When active configuration is corrupted, the service identifies available backups.

The five most recent valid configuration backups are retained, up to the approved retention limit.

A backup is not considered valid merely because a file exists.

Before a backup can be considered for restoration, it must pass:

1. SHA-256 checksum verification.
2. Complete configuration schema validation.
3. Associated revision metadata validation.
4. Associated backup metadata validation.

A backup that fails any required verification must not be restored.

Backup verification must occur both:

- Immediately after backup creation.
- Again before restoration.

The second verification is necessary because a previously valid backup may subsequently become corrupted.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact backup discovery method.
- Exact backup naming and ordering.
- Exact verification failure reporting.
- Exact handling of incomplete backup files.

## 5. Explicit User-Approved Backup Restoration

Restoring a backup over corrupted active configuration requires explicit user approval.

The approved recovery sequence is:

1. Detect corrupted active configuration.
2. Identify available backups.
3. Verify each candidate backup.
4. Inform the user that recovery is available.
5. Explain that restoring an older backup may discard newer configuration changes.
6. Obtain explicit user approval.
7. Restore the selected verified backup.
8. Validate the restored configuration and associated metadata.
9. Report the restoration result.

A successful restoration must establish a new configuration revision.

The integer revision must preserve monotonically increasing revision ordering. Restoring an older backup must not revert the installation to that backup's historical revision number.

The restored configuration state must receive a unique revision ID.

The exact revision assignment and its relationship to journal recovery remain subject to the approved transaction protocol.

If no valid backup exists:

- Report recovery failure.
- Preserve available data.
- Do not silently create default configuration.

A restoration operation is a configuration change and must be coordinated with the configuration service's persistence and transaction requirements.

Restoration must not bypass revision checks, integrity verification, authorization, or transaction-journal requirements.

Transaction coordination and recovery mechanisms are developed during Stage 6 as independently testable components.

Stage 7 integrates these existing mechanisms into the configuration service. It must not introduce a separate transaction coordinator or reimplement journal handling and recovery behavior.

The user-approved backup restoration workflow must use the established transaction mechanisms when integrated into the configuration service.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact approval mechanism.
- Exact backup selection interface.
- Exact restoration command signature.
- Exact revision assignment during restoration.
- Exact transaction protocol for restoration.

## 6. Initialization Metadata Integrity and Recovery

Initialization metadata is stored separately from configuration data.

It records whether successful first-time initialization has occurred.

It must be:

- Validated independently.
- Checked for consistency with active configuration during startup.
- Protected against accidental modification or deletion.
- Integrity-verified using SHA-256.

Metadata integrity must be verified during startup and relevant metadata reads.

Integrity mismatches are failures.

Missing or corrupted initialization metadata causes fail-safe behavior.

The service must not:

- Assume the installation is new.
- Automatically recreate initialization metadata.
- Silently create default configuration.
- Treat unverified initialization state as trustworthy.

Initialization metadata must not be silently reconstructed following an integrity failure.

Recovery requires an explicit, separately approved procedure.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact initialization metadata fields.
- Exact metadata serialization.
- Exact consistency checks.
- Exact user-approved reinitialization procedure.
- Exact relationship between initialization metadata and transaction history.

## 7. Transaction Journal Responsibilities

PriorityX uses a transaction journal to support recovery from interrupted configuration transactions.

The journal records transaction progress and provides the durable commit decision that determines whether a transaction committed.

The journal itself requires:

- Atomic updates.
- Integrity verification.
- Preservation of unresolved transaction records.

The journal's durable commit decision is authoritative.

During recovery, active configuration and revision metadata must be reconciled to that decision.

The journal must not be treated as a simple diagnostic log.

It is part of the configuration transaction's correctness mechanism.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact journal format.
- Exact journal fields.
- Exact journal storage location.
- Exact transaction identifiers.
- Exact journal update protocol.
- Exact durable commit marker.
- Exact durability guarantees.

## 8. Transaction Journal Retention

The journal retains the last ten completed transaction records.

Incomplete transaction records must be preserved until recovery is resolved.

An incomplete transaction record must not be removed merely because it is older than the ten most recent completed records.

Retention must not destroy information required to resolve an interrupted transaction.

Backup rotation must not delete a backup that is required to resolve an incomplete transaction.

Backups needed by unresolved transactions must remain available until the associated recovery is completed.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact completed-record cleanup.
- Exact record ordering.
- Exact storage limits.
- Exact journal compaction behavior.

## 9. Journal-Controlled Transaction Commitment

The transaction journal's durable commit decision determines whether a configuration transaction committed.

Active configuration and revision metadata must be reconciled to that decision during recovery.

A file being present does not prove that its corresponding transaction committed.

A revision metadata update being present does not independently establish commitment.

The journal's durable decision is authoritative.

The exact ordering between:

- Backup creation.
- Candidate configuration persistence.
- Active configuration replacement.
- Revision metadata commitment.
- Journal commitment.

must be formally designed before implementation.

The existing approved write sequence does not, by itself, establish a complete crash-consistent multi-file transaction protocol.

Individual atomic file replacements do not provide multi-file transaction guarantees.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact journal state machine.
- Exact commit protocol.
- Exact durable commit boundary.
- Exact active configuration reconciliation algorithm.
- Exact revision metadata reconciliation algorithm.
- Exact handling of partial journal writes.
- Exact flush and directory synchronization requirements.

## 10. Interrupted Transaction Recovery

An interrupted transaction is recovered by inspecting the available transaction evidence.

Recovery inspection includes:

- Transaction journal.
- Active configuration.
- Available backups.
- Revision metadata.
- Initialization metadata.

The service verifies the integrity and consistency of the relevant artifacts.

Automatic recovery is allowed only when:

1. The journal is valid.
2. The relevant persisted artifacts pass their required integrity checks.
3. The journal establishes an unambiguous transaction outcome.
4. The active configuration and revision metadata can be reconciled to that outcome.

If these conditions are satisfied, the service may perform the approved reconciliation.

The service must not treat an uncommitted candidate as authoritative.

The service must not treat an incomplete transaction as committed merely because the active configuration file appears to contain the candidate.

The journal's durable commit decision determines the outcome.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact recovery inspection order.
- Exact journal interpretation.
- Exact reconciliation steps.
- Exact treatment of partially written metadata.
- Exact recovery behavior for each possible interruption point.

## 11. Automatic Recovery Only When Unambiguous

Automatic recovery is permitted only when journal state and integrity checks establish an unambiguous safe outcome.

If recovery is ambiguous:

- Stop affected configuration operations.
- Preserve available data.
- Preserve unresolved transaction records.
- Report the recovery problem.
- Require explicit user intervention.
- Do not guess.
- Do not silently discard configuration data.
- Do not silently create defaults.

Ambiguous recovery is not the same as corrupted active configuration with a valid backup.

When an interrupted transaction has an unambiguous journal outcome, automatic reconciliation may be permitted.

When restoration of corrupted active configuration from a backup is required, explicit user approval remains mandatory.

## 12. Recovery Failure Handling

Recovery failures must be reported explicitly.

Examples include:

- No valid backup exists.
- Every available backup fails integrity verification.
- Initialization metadata is missing.
- Initialization metadata is corrupted.
- Journal integrity verification fails.
- Journal state is ambiguous.
- Active configuration cannot be reconciled with the journal.
- Revision metadata cannot be reconciled.
- Storage permissions prevent recovery.
- Required storage capacity is unavailable for a recovery operation that cannot safely proceed without the required persisted data or verification artifacts.

The service must preserve available data wherever possible.

Affected configuration operations must remain stopped until a valid authoritative configuration state can be established.

Configuration-service recovery failure alone does not determine enforcement behavior.

Enforcement components may continue using the last successfully validated configuration according to their independent lifecycle and platform behavior.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact recovery status model.
- Exact error-code taxonomy.
- Exact recovery diagnostics.
- Exact user-facing recovery guidance.
- Exact retry behavior.

## 13. Recovery and First-Installation Initialization

First-installation initialization is separate from recovery.

Defaults may be created only during verified first-time initialization.

If configuration disappears after successful initialization, the service must not interpret that event as a new installation.

Missing configuration after initialization is a failure.

Missing or corrupted initialization metadata is also a failure.

Recovery must not automatically recreate defaults or initialization metadata.

A future explicit reinitialization procedure requires separate design and approval.

## 14. Recovery and Enforcement Independence

Configuration ownership and enforcement lifecycle are separate.

The configuration service owns configuration state.

Enforcement components own enforcement lifecycle.

If configuration recovery fails:

- Configuration operations stop.
- Invalid or unvalidated configuration is not made authoritative.
- Existing enforcement may continue using the last successfully validated configuration.
- Configuration-service failure alone does not determine enforcement behavior.

The enforcement safety policy remains a separate architectural concern.

## 15. Recovery Testing Requirements

Recovery implementation must be tested against failure scenarios before approval.

At minimum, testing must cover:

### Active Configuration

- Valid active configuration.
- Corrupted active configuration.
- Missing active configuration after initialization.
- Unsupported schema version.
- Invalid configuration structure.

### Backups

- Valid backup.
- Corrupted backup.
- Invalid configuration inside a backup.
- Invalid backup metadata.
- Backup corruption after initial verification.
- No valid backups.
- Explicit user approval and rejection of restoration.

### Initialization Metadata

- Valid initialization metadata.
- Missing initialization metadata.
- Corrupted initialization metadata.
- Metadata inconsistent with active configuration.
- Integrity mismatch without automatic reconstruction.

### Transaction Journal

- Valid completed transaction.
- Incomplete transaction.
- Corrupted journal.
- Missing journal where transaction history is required.
- Interrupted transaction with an unambiguous outcome.
- Interrupted transaction with an ambiguous outcome.
- Active configuration inconsistent with journal decision.
- Revision metadata inconsistent with journal decision.

### Storage Failures

- Permission failure.
- Insufficient storage capacity.
- Temporary-file write failure.
- Backup creation failure.
- Backup verification failure.
- Atomic replacement failure.
- Metadata persistence failure.

These are testing requirements, not a complete journal state machine.

Exact test cases and expected outcomes must be defined when the transaction protocol is formally approved.

## 16. Remaining Unresolved Implementation Details

The following details remain unresolved:

- Exact backup discovery algorithm.
- Exact restoration approval mechanism.
- Exact restoration command and result contract.
- Exact revision handling during restoration.
- Exact initialization metadata schema.
- Exact initialization recovery procedure.
- Exact journal schema.
- Exact journal state machine.
- Exact durable commit marker.
- Exact commit protocol.
- Exact crash-recovery ambiguity criteria.
- Exact configuration and revision reconciliation algorithm.
- Exact partial-write recovery behavior.
- Exact recovery status model.
- Exact recovery error-code taxonomy.
- Exact recovery diagnostics.
- Exact platform-specific durability guarantees.
- Exact user-facing recovery guidance.

These details must not be treated as approved implementation decisions.

## 17. Implementation Boundary

The approved Phase 4.2 implementation sequence is:

1. Repository contract.
2. JSON configuration storage.
3. Atomic file replacement.
4. Backup creation and verification.
5. Revision metadata.
6. Transaction journal and recovery.
7. Configuration service.
8. Authorization and service lifecycle.
9. Notifications and cache reconciliation.
10. Integration and security testing.

The transaction journal and recovery stage must not begin until the journal's state machine, commit protocol, and crash-recovery behavior have been formally designed, reviewed, and approved.

Each implementation stage must be tested, reviewed, and explicitly approved before the next stage begins.

This document does not claim that recovery functionality has been implemented.