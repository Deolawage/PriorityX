# PriorityX Persistence Architecture

## Status

- **Authority:** Phase 4.2 approved decision register.
- **Scope:** Persistence responsibilities, repository boundaries, storage, integrity, backups, and failure handling.
- **Implementation status:** Architecture documentation only.

This document describes the approved persistence architecture. It does not implement persistence functionality.

The Phase 4.2 decision register is authoritative. Technical choices not settled by approved decisions are identified as `UNRESOLVED IMPLEMENTATION DETAIL`.

## 1. Persistence Responsibilities and Boundaries

The configuration service is the authoritative owner of configuration for each PriorityX installation.

It is responsible for:

- Loading configuration.
- Validating configuration.
- Coordinating configuration updates.
- Persisting configuration.
- Providing configuration through authorized communication mechanisms.

The configuration service accesses persistence through a repository contract.

Repository implementations hide platform-specific storage details.

Shared core domain logic remains independent of persistence mechanisms.

The architecture separates three responsibilities:

1. **Shared core domain logic:** Implements configuration validation and domain behavior without depending on storage.
2. **Configuration service:** Coordinates configuration operations and uses the repository contract.
3. **Repository implementation:** Handles platform-specific storage and persistence behavior.

Configuration-service failure does not automatically determine enforcement behavior.

Configuration ownership and enforcement lifecycle remain separate.

Enforcement components may continue independently using the last successfully validated configuration when the configuration service is unavailable.

The configuration service is not required to remain active solely to keep existing enforcement operational.

## 2. Repository Abstraction

Configuration persistence uses a repository abstraction.

The repository boundary:

- Is accessed by the configuration service.
- Hides platform-specific storage details.
- Preserves the shared configuration contract.
- Allows JSON storage to be replaced by another repository implementation in the future.

The repository abstraction must remain narrow and limited to operations required by the configuration service.

Shared core domain logic must not depend on repository behavior.

The architecture must not introduce speculative generic storage abstractions.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact repository API and method names.
- Whether a separate `TextStorage` port is necessary.
- Exact repository-to-platform adapter responsibilities.
- Exact repository error contract.

## 3. JSON as Initial Storage

JSON is the initial configuration storage format.

The repository implementation is responsible for reading and writing persisted configuration data.

The configuration service remains responsible for coordinating persistence operations and ensuring that only validated configuration becomes authoritative.

JSON is an implementation choice behind the repository contract.

A future repository implementation may replace JSON without requiring changes to shared domain logic.

SQLite is a possible future storage alternative, not a current implementation requirement.

## 4. Platform-Specific Application Data Storage

Application data storage is platform-specific.

Approved storage-location examples:

- Linux: `~/.local/share/priorityx/`
- Windows: `%LOCALAPPDATA%\PriorityX\`
- Android: application-private internal storage.
- Browser extension: platform-specific extension storage may be used only for temporary, non-authoritative configuration caching. Authoritative configuration must be accessed through the authorized configuration-service architecture.

Platform adapters own:

- Storage locations.
- Filesystem or extension-storage APIs.
- Platform-specific permissions.
- Platform-specific durability behavior.

Browser extension adapters must treat extension storage as a non-authoritative cache and must not independently persist authoritative configuration.

Shared persistence semantics must remain independent of platform-specific paths and APIs.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact storage locations.
- Exact filenames and directory structure.
- Exact platform adapter APIs.
- Exact platform-specific permissions.
- Exact storage behavior for each supported browser.

## 5. V1 Configuration Schema

The authoritative V1 configuration schema is:

```json
{
  "version": 1,
  "blocklist": [],
  "protection": {
    "mode": "manual",
    "enabled": false
  },
  "schedule": {
    "enabled": false,
    "periods": []
  }
}
```

The top-level configuration properties are exactly:

- `version`
- `blocklist`
- `protection`
- `schedule`

The nested structures follow the strict Phase 4.1 validation rules.

V1 supports configuration schema version `1` only.

Unsupported schema versions must be rejected.

Validation and loading must not silently repair, migrate, or replace unsupported configuration.

Migration must be explicit and separate from ordinary validation and loading.

## 6. Schema Version and Persistence Revision Metadata

Configuration schema versioning is separate from persistence revision metadata.

The schema version identifies the configuration structure.

Persistence revision metadata contains:

- An integer revision.
- A unique revision ID.

These fields have different purposes:

- The integer revision supports chronological ordering.
- The unique revision ID identifies a particular configuration revision.

The schema version must never be treated as a substitute for persistence revision metadata.

Revision metadata is maintained separately from the strict V1 configuration schema.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact metadata field names.
- Exact revision ID generation strategy.
- Exact serialization format.
- Exact comparison rules.
- Exact metadata storage representation.

## 7. Active Configuration, Temporary Candidates, and Backups

Persistence distinguishes three logical configuration artifacts.

### 7.1 Active Configuration

The active configuration is the configuration accepted by the configuration service after startup validation and transaction-journal reconciliation.

During recovery, the journal's durable commit decision determines which configuration state must be authoritative.

The presence of an active configuration file alone does not establish that its contents represent the committed configuration state.

Invalid configuration must never become authoritative.

### 7.2 Temporary Candidate

A candidate configuration is written to temporary storage before it can replace the active configuration.

A temporary candidate is not authoritative.

It becomes part of the authoritative configuration state only through the approved transaction commit process.

### 7.3 Backups

The five most recent valid configuration backups are retained, up to the approved retention limit.

A backup is considered valid only after its required integrity and schema verification succeeds.

Active configuration, temporary candidates, and backups are separate logical artifacts.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact filenames.
- Temporary-file naming.
- Backup naming.
- Backup storage location.
- Temporary-file cleanup behavior.

## 8. Atomic Replacement and Its Limitations

Configuration writes use atomic replacement.

The approved persistence requirements include the following operations:

1. Validate the candidate configuration.
2. Create a backup of the previous valid configuration.
3. Verify the backup.
4. Write the candidate to temporary storage.
5. Read back and verify its checksum and schema.
6. Replace the active configuration atomically where supported.
7. Commit revision metadata.
8. Notify connected interfaces only after successful transaction commitment.

This list establishes required verification and persistence operations. It does not establish their final crash-consistent execution order or imply that every operation is an independent commit step.

The exact ordering must be defined by the transaction protocol and governed by the journal's durable commit decision.

The previous configuration remains authoritative until the new configuration is successfully committed.

Atomic replacement is platform- and filesystem-dependent.

Atomic replacement:

- Prevents an active file from being exposed as a partially written file where the platform provides the required guarantee.
- Does not automatically guarantee power-loss durability.
- Does not provide a transaction across multiple files.
- Does not make active configuration, revision metadata, journal, and backups one atomic multi-file operation.

An individual file rename must not be treated as a multi-file transaction.

The final crash-consistent ordering remains unresolved and must be formally designed before transaction-journal implementation.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact temporary-file behavior.
- Exact file flush behavior.
- Exact directory synchronization behavior.
- Exact ordering between active configuration, revision metadata, journal, and backups.
- Exact platform-specific atomicity and durability guarantees.

## 9. SHA-256 Integrity Verification

Configuration integrity is verified using SHA-256.

SHA-256 detects accidental corruption.

It does not authenticate data against an attacker who can modify both the data and its checksum.

Persistence metadata integrity is also verified using SHA-256.

Metadata integrity verification covers:

- Integer revision.
- Revision ID.
- Initialization state.
- Backup metadata.
- Transaction-journal integrity metadata.

All integrity-relevant metadata must be covered by an appropriate verification mechanism, including metadata required to establish transaction-journal integrity and recovery state.

Metadata integrity must be verified during startup and relevant metadata reads.

Integrity mismatches are failures.

Metadata must never be silently reconstructed following an integrity failure.

The checksum implementation must use a clearly defined representation of the persisted data.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact checksum representation.
- Exact byte coverage.
- Exact checksum storage.
- Exact comparison behavior.
- Exact metadata serialization and checksum coverage.

## 10. Backup Creation and Verification

A backup must be verified immediately after creation.

The required verification sequence is:

1. Read the newly created backup back from storage.
2. Recalculate its SHA-256 checksum.
3. Compare the calculated checksum with the expected checksum.
4. Validate the complete configuration schema.
5. Validate associated revision metadata.
6. Validate associated backup metadata.
7. Accept the backup into the valid backup set only after all checks succeed.

A successful write operation alone does not establish backup validity.

Before restoration, backup integrity must be checked again.

Restoration verification includes:

- SHA-256 checksum.
- Complete configuration schema.
- Associated revision metadata.
- Associated backup metadata.

An unverified or invalid backup must never be restored.

### 10.1 Revision Handling After Restoration

A successful backup restoration must create a new configuration revision.

- The new integer revision must be greater than the latest committed revision.
- A new unique revision ID must be generated.
- Historical revision metadata associated with the selected backup must not replace the current revision metadata.
- Restoration must be committed through the approved transaction mechanism.

Restoration must not roll the configuration service's revision history backward.

The restored configuration content may originate from an older backup, but its successful restoration represents a new configuration transaction.

## 11. Backup Retention and Rotation

The five most recent valid configuration backups are retained, up to the approved retention limit.

The architecture must preserve existing valid backups when an update or rotation operation fails.

### 11.1 Rotation Failure

If rotation fails after a successful configuration commit:

- Preserve the newly committed active configuration.
- Preserve existing valid backups.
- Report the rotation failure.
- Retry during a later safe operation.

A rotation failure must not roll back an already committed configuration.

### 11.2 Backup Capacity Protection

If sufficient storage is unavailable to create and verify the required backup:

- Reject the configuration update.
- Preserve the active configuration.
- Preserve existing valid backups.
- Do not delete existing backups merely to force the update.

### 11.3 Rotation Safety

Backup rotation must not delete a backup that is still needed by an unresolved transaction or recovery operation.

Backup rotation and journal retention must coordinate so that recovery-required data remains available until the corresponding transaction is resolved.

An unresolved transaction must not lose access to any backup or verification artifact required to establish its recovery outcome.

The exact coordination between backup rotation and journal retention remains an implementation concern.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact rotation order.
- Exact cleanup rules.
- Exact backup capacity limit.
- Exact retry policy.
- Exact coordination with incomplete transactions.
- Exact identification and release of recovery-required backup artifacts.

## 12. Storage Permissions and Encryption

Configuration storage requires restrictive operating-system-level permissions.

For Linux, the initial permission guidance is:

- Directories: `700`
- Files: `600`

Equivalent restrictive access controls must be applied using the appropriate mechanisms on other platforms.

V1 does not require encryption because the configuration contains no authentication secrets.

Selective encryption may be introduced in the future if justified.

Restrictive storage permissions are a V1 requirement.

Encryption is not a substitute for access control.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact permission model.
- Exact platform-specific permission mechanisms.
- Future selective-encryption scope.
- Future key-management approach.

## 13. Persistence Failure Handling

### 13.1 Invalid Configuration

Invalid configuration must never replace valid configuration.

The configuration service must report an explicit failure.

### 13.2 Corrupted Active Configuration

Corrupted active configuration must not be silently replaced with defaults.

Available backups must be identified and verified.

Restoring a backup over corrupted active configuration requires explicit user approval.

If no valid backup exists, report failure without silently creating default configuration.

A successful restoration must be treated as a new configuration transaction. It must create a new monotonically increasing integer revision and a new unique revision ID rather than rolling revision metadata back to the historical values associated with the backup.

The restoration must follow the approved transaction and journal protocol.

### 13.3 Missing Configuration

Missing configuration after successful initialization must not trigger default recreation.

Unexpected missing configuration is a fail-safe startup failure.

### 13.4 Initialization Metadata

Missing or corrupted initialization metadata causes fail-safe behavior.

Initialization metadata must not be automatically reconstructed.

### 13.5 Configuration-Service Failure

Configuration-service failure does not automatically determine enforcement behavior.

Existing enforcement may continue using the last successfully validated configuration when the service is unavailable.

### 13.6 Transaction Failure

If a transaction fails before the journal's durable commit decision:

- The previous valid configuration remains authoritative.
- An uncommitted candidate must not be treated as authoritative or exposed to interfaces as committed configuration. If persistence operations have already changed persisted artifacts, recovery must reconcile them to the previous committed state according to the approved journal protocol.

The journal's durable commit decision determines whether the transaction committed.

A successful individual file operation does not independently establish transaction commitment.

If a durable commit decision exists, recovery must reconcile the persisted configuration and revision metadata to that committed state rather than treating the transaction as uncommitted.

If no durable commit decision exists, the previous committed configuration remains authoritative.

## 14. Transaction Journal and Persistence Recovery Boundary

A transaction journal is used for configuration transactions.

Transaction coordination and recovery mechanisms are developed during Stage 6 as independently testable components.

Stage 7 integrates these existing mechanisms into the configuration service. It must not introduce a separate transaction coordinator or reimplement journal handling and recovery behavior.

The journal itself requires:

- Atomic updates.
- Integrity verification.

The journal's durable commit decision determines whether an update committed.

A durable commit decision is authoritative during crash recovery.

Recovery must reconcile active configuration and revision metadata to the state established by that decision.

A transaction with a durable commit decision must not be rolled back merely because the process stopped before completing later persistence or notification operations.

A transaction without a durable commit decision must not be treated as committed merely because some of its individual persistence operations succeeded.

The journal retains the last ten completed transaction records.

Incomplete transaction records must be preserved until recovery is resolved.

Backup rotation must preserve backups and other recovery artifacts required by unresolved transactions.

During recovery, active configuration and revision metadata must be reconciled to the journal's durable commit decision.

Automatic recovery is permitted only when journal state and integrity checks establish an unambiguous outcome.

If the outcome is ambiguous:

- Stop affected configuration operations.
- Require explicit user intervention.
- Do not guess.
- Do not silently discard configuration data.

Automatic transaction reconciliation is separate from restoring an older backup.

Restoring an older backup requires explicit user approval and creates a new monotonically increasing revision with a new unique revision ID.

The exact transaction-journal state machine and crash-consistent commit protocol remain unresolved.


They must be designed and approved before implementation.
`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact journal format and fields.
- Exact durable commit marker.
- Exact journal update protocol.
- Exact flush behavior.
- Exact crash-recovery ambiguity algorithm.
- Exact ordering between active configuration, revision metadata, journal, and backups.
- Exact coordination between journal retention and backup rotation.

## 15. Future Storage Alternatives

JSON is the initial storage format.

The repository abstraction allows a future repository implementation to replace JSON.

SQLite is a possible future storage alternative.

Any future storage implementation must preserve:

- Configuration-service contract.
- Configuration validation rules.
- Revision metadata behavior.
- Backup and recovery requirements.
- Transaction consistency requirements.

No future storage technology is approved for implementation merely by being mentioned here.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact SQLite migration boundary.
- Repository compatibility requirements.
- Explicit data-conversion and migration behavior.

## 16. Incremental Implementation Boundary

The approved implementation sequence is:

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

Each stage must be implemented, tested, reviewed, and explicitly approved before the next stage begins.

This document does not claim that any persistence stage has been implemented.

## 17. Remaining Unresolved Implementation Details

The following details remain unresolved:

- Exact repository API and method names.
- Exact JSON encoding and formatting.
- Exact storage locations and filenames.
- Exact temporary-file naming.
- Exact backup filenames and cleanup rules.
- Exact atomic replacement and durability guarantees.
- Exact file and directory synchronization behavior.
- Exact revision metadata representation.
- Exact revision ID generation.
- Exact journal format and commit marker.
- Exact crash-recovery ambiguity algorithm.
- Exact backup capacity limit.
- Exact rotation retry behavior.
- Exact coordination between backup rotation and unresolved transactions.
- Exact error-code taxonomy.
- Exact platform permission model.
- Future selective-encryption mechanism.
- Future SQLite migration boundary.
- Exact export/import behavior.
- Exact unknown-field handling for persistence and service metadata schemas, excluding the strict V1 configuration schema, which must reject unexpected properties.

These details must not be treated as approved implementation decisions.

---

**End of document.**