# Phase 4.2 Persistence Documentation Audit

## Scope

This document records the read-only audit for the proposed Phase 4.2 persistence documentation.

Correction to the original audit conclusion:

- The 40 Phase 4.2 architectural decisions have already been individually approved.
- They are not missing decisions.
- They are missing from the repository's consolidated documentation.
- The authoritative 40-decision source material must be supplied before the register can be finalized.

The audit inspected:

- `docs/DECISIONS.md`
- `docs/ARCHITECTURE.md`
- `docs/SECURITY.md`
- `docs/PRD.md`
- `docs/DEVELOPMENT.md`
- Current configuration and application modules

No repository files were modified during the audit.

No persistence or configuration-service functionality was implemented.

## 1. Existing Documentation Relevant to Phase 4.2

### `docs/DECISIONS.md`

Relevant approved architecture decisions:

- ADR-005: use local JSON initially.
- ADR-006: permit SQLite through a repository port later.
- ADR-015: avoid speculative dependencies and abstractions.
- ADR-016: no mandatory backend, account, telemetry, or cloud synchronization.

The document does not contain a numbered Phase 4.2 decision set.

### `docs/ARCHITECTURE.md`

Relevant content:

- Shared core platform neutrality.
- Application services and platform adapters.
- `ConfigurationRepository` and `TextStorage` ports.
- Platform-neutral JSON adapter.
- Platform-specific file-storage adapters.
- Atomic replacement where supported.
- Backup handling.
- SQLite as a future repository implementation.
- Local JSON concurrency limitations.
- Browser storage origin dependency.
- Configuration conceptual sections.

The architecture document is broad and does not define a complete persistence contract.

### `docs/SECURITY.md`

Relevant content:

- Configuration is sensitive local data.
- Configuration must be validated.
- Unknown versions must be rejected.
- Invalid configuration must not be silently repaired.
- Temporary files and atomic rename are required where supported.
- A failed write should preserve the prior file or backup.
- Validation occurs before save and after load.
- Corruption must be detected and reported.
- Migration requires a backup.
- Unknown fields must not be silently discarded.

The security document provides principles but not a complete recovery protocol.

### `docs/PRD.md`

Relevant content:

- Initial persistence format is local JSON.
- Complete configuration reads and writes should be atomic where platform permits.
- A recoverable copy or backup should be preserved on write failure.
- Schema/version migration is required.
- Persistence should be replaceable by SQLite later.
- Same-device configuration synchronization is a V1 requirement.
- Local-network synchronization is a future capability.
- Cross-network and cloud synchronization are not planned.

The PRD does not define persistence mechanics or synchronization behavior.

### `docs/DEVELOPMENT.md`

Relevant content:

- Repository contract should contain only needed operations.
- The first repository should validate before write and after load.
- Writes should use temporary files and atomic replacement.
- A backup should be preserved when replacement fails.
- Migration should create a backup.
- Migration should produce a validated current-version document.

The development guide is implementation-oriented but not complete enough to define a persistence protocol.

### Current configuration modules

Relevant source:

- `packages/core/src/configuration/defaults.js`
- `packages/core/src/configuration/configuration.js`
- `packages/core/src/configuration/index.js`

Current behavior:

- V1 default configuration is a plain object.
- Configuration validation supports exactly the current V1 shape.
- The current version is `1`.
- Unsupported versions are rejected.
- Blocklist, protection, and schedule validation are reused.

The current configuration model does not prove that persistence architecture decisions are correct.

### Current application modules

Relevant source:

- `packages/core/src/application/protection.js`
- `packages/core/src/application/website-access.js`
- `packages/core/src/application/index.js`

These modules establish application-level composition patterns but do not define persistence or configuration-service behavior.

## 2. Approved Decisions Already Documented

The repository currently documents the following broad decisions:

- Local JSON is the initial persistence format.
- SQLite may replace JSON later through a repository boundary.
- Shared core logic remains platform-neutral.
- Platform adapters own filesystem and platform APIs.
- Configuration must be validated before use.
- Unknown configuration versions must be rejected.
- Invalid configuration must not be silently repaired.
- Persistence should use temporary files and atomic replacement where supported.
- A failed write should preserve a prior file or recoverable backup where possible.
- Schema migration should validate the migrated result.
- No mandatory backend, account, telemetry, or cloud synchronization.
- Avoid speculative dependencies and abstractions.
- Configuration is sensitive local data.
- Local JSON has concurrency limitations.

These are general architectural directions, not a complete Phase 4.2 decision set.

## 3. Approved Decisions Missing from Consolidated Documentation

The repository does not contain a consolidated register of the 40 individually approved Phase 4.2 decisions.

The approvals exist outside the repository documentation. They are therefore not missing approvals; they are missing from the repository's canonical documentation.

Because the authoritative 40-decision source material was not available during this audit, it cannot determine which approved decisions are already represented in existing documents and which require explicit consolidation.

The following decision categories are clearly absent:

- Exact configuration-service API and ownership.
- Exact repository API and method names.
- Storage location, filename, encoding, and permissions.
- Read lifecycle and stale-read behavior.
- Write lifecycle and commit ordering.
- Transaction or rollback semantics.
- Concurrency and locking strategy.
- Same-device synchronization mechanism.
- Change notification and stale-interface behavior.
- Backup naming, rotation, retention, and cleanup.
- Recovery selection and restore precedence.
- Corrupt-file handling.
- Partial-write handling.
- Migration trigger and version strategy.
- Unknown-field handling.
- Error-code taxonomy.
- Automatic versus user-confirmed recovery.
- Platform-specific durability guarantees.
- Future SQLite migration boundary.
- Export/import behavior.
- Configuration-service failure semantics.
- Configuration update and merge semantics.
- In-memory cache behavior.
- State after failed save.
- State after failed load.
- Retry behavior.
- Multi-process behavior.
- Path and file-access security.
- Atomicity and durability guarantees.
- Local-network synchronization boundaries.

These are documentation gaps, not evidence that the decisions are rejected.

## 4. Contradictions and Inconsistencies

### Configuration model mismatch

`docs/ARCHITECTURE.md` describes a conceptual configuration with:

```text
schemaVersion
settings
blocklists
domains
schedules
metadata
```

The current V1 configuration model uses:

```text
version
blocklist
protection
schedule
```

This is a direct documentation inconsistency.

The Phase 4.2 documents must identify the V1 model as the current source of truth unless a newer approved decision explicitly supersedes it.

### Migration wording versus current V1 behavior

`PRD.md`, `SECURITY.md`, and `DEVELOPMENT.md` describe schema migration.

The current configuration validator supports only version `1` and rejects unsupported versions.

The repository does not state whether migration is:

- Required for V1 persistence.
- Deferred until later.
- Replaced by explicit version rejection.
- An implementation concern outside Phase 4.2.

### Repository and TextStorage boundary ambiguity

`ARCHITECTURE.md` proposes:

- A configuration repository.
- A TextStorage port.
- A platform-neutral JSON adapter.
- Platform-specific file-storage adapters.

It does not define whether both ports are required or whether one narrow repository contract is sufficient.

ADR-015 warns against speculative generic abstractions. This creates a potential over-abstraction risk.

### Atomicity wording is not precise

The documents say:

- “Atomic where platform permits.”
- “Temporary file.”
- “Flush where supported.”
- “Atomic rename.”
- “Preserve a backup.”

They do not define:

- Whether atomicity includes directory metadata.
- Whether flush guarantees durability.
- Whether backup creation is synchronous.
- What happens if backup creation fails.
- Whether the prior file is restored after failure.
- Whether writes are serialized.
- Whether concurrent writers are detected.

### Backup semantics are underspecified

The documents require a backup but do not define:

- Backup filename.
- Backup location.
- Backup overwrite behavior.
- Backup retention.
- Backup cleanup.
- Which backup is authoritative.
- Whether recovery is automatic or user-confirmed.

### Same-device synchronization is a product requirement, but persistence architecture is absent

`PRD.md` requires same-device synchronization as V1.

The existing persistence documentation does not explain:

- How interfaces share configuration.
- How updates are notified.
- How stale interfaces are detected.
- How concurrent edits are resolved.
- How unavailable interfaces recover.

This is a major Phase 4.2 documentation gap.

### Cross-device wording is ambiguous

ADR-016 says cross-device synchronization is intentionally unavailable.

The PRD says:

- Same-device synchronization is V1.
- Local-network synchronization is future.
- Cloud synchronization is not planned.

These statements are not necessarily contradictory, but the terminology needs precise clarification.

## 5. Technical Risks Requiring Attention

### 1. Concurrent writers

Local JSON and same-device interfaces can create concurrent writes.

The repository currently documents concurrency limitations but not a locking or serialization strategy.

### 2. Lost updates

Multiple interfaces can read an old configuration and overwrite one another.

The architecture needs a defined stale-state or version strategy.

### 3. Atomicity claims

“Atomic write” is not a complete durability guarantee.

The documents need to distinguish:

- Atomic replacement.
- Flush-to-storage durability.
- Directory metadata durability.
- Backup durability.

### 4. Recovery ambiguity

A corrupt primary file and a valid backup require explicit precedence.

The repository does not define which file is authoritative.

### 5. Backup lifecycle

Backups can become stale, corrupted, or accumulated indefinitely.

Retention and cleanup rules are missing.

### 6. Migration safety

Migration can fail after a backup is created or after a write begins.

The repository needs a defined rollback and recovery sequence.

### 7. Configuration model drift

The architecture’s conceptual model and current V1 model differ.

Drafting without resolving this creates contradictory persistence documentation.

### 8. Service boundary over-abstraction

A repository port plus TextStorage port may be unnecessary if only one platform adapter is initially implemented.

The approved 40 decisions must show whether both boundaries are required.

### 9. Same-device synchronization complexity

Same-device synchronization may require:

- Shared storage.
- Change notifications.
- Stale-data detection.
- Conflict resolution.
- Process lifecycle handling.

The current docs do not establish any of these.

### 10. Error-contract ambiguity

The repository needs stable error codes for:

- Load failure.
- Save failure.
- Corruption.
- Unsupported version.
- Backup failure.
- Recovery failure.
- Concurrent write conflict.
- Migration failure.

The existing docs do not define these.

### 11. Privacy and sensitive configuration

Configuration contains domains and schedules.

The persistence documents must describe:

- File permissions.
- Export behavior.
- Backup exposure.
- Deletion behavior.
- Hidden-copy retention.

### 12. Platform-specific guarantees

Browser storage, Android storage, and Node.js filesystem behavior differ.

The architecture must not claim one universal atomicity guarantee.

## 6. Recommended Document Structure

### `docs/PERSISTENCE.md`

Recommended sections:

1. Scope and non-goals.
2. Approved decision references.
3. Persistence architecture.
4. Configuration-service boundary.
5. Repository contract.
6. JSON storage adapter.
7. Platform-specific storage adapters.
8. Read lifecycle.
9. Write lifecycle.
10. Atomicity and durability.
11. Validation before save/load.
12. Concurrency and locking.
13. Error taxonomy.
14. Migration behavior.
15. Future SQLite boundary.
16. Test matrix.
17. Unresolved decisions.

### `docs/CONFIGURATION-SERVICE.md`

Recommended sections:

1. Scope and responsibilities.
2. Configuration-service API.
3. Validation and normalization rules.
4. Read flow.
5. Mutation flow.
6. Commit flow.
7. Failure behavior.
8. Immutability.
9. Event and notification behavior.
10. Same-device synchronization boundary.
11. Stale-state handling.
12. Error mapping.
13. Dependency direction.
14. Test matrix.
15. Unresolved decisions.

### `docs/RECOVERY.md`

Recommended sections:

1. Scope and recovery principles.
2. Failure classes.
3. Corruption detection.
4. Primary-file recovery order.
5. Backup selection.
6. Backup creation and retention.
7. Restore behavior.
8. Migration recovery.
9. Partial-write recovery.
10. Automatic versus user-confirmed recovery.
11. User-facing error and status behavior.
12. Deletion and cleanup.
13. Security and privacy.
14. Test matrix.
15. Unresolved decisions.

Each document should clearly label:

- Approved decision.
- Current implementation fact.
- Unresolved implementation detail.
- Future capability.

## 7. Information Needed Before Drafting Safely Begins

The following information is required:

1. The complete authoritative list of 40 approved Phase 4.2 decisions.
2. The exact title and approved scope of each decision.
3. The authoritative source of truth for those decisions.
4. The intended precedence when existing docs conflict.
5. Confirmation of the exact V1 configuration model.
6. Confirmation of the repository API and method names.
7. Confirmation of whether both `ConfigurationRepository` and `TextStorage` are required.
8. Storage location and filename rules.
9. File encoding and JSON formatting rules.
10. Atomic replacement and durability guarantees.
11. Backup naming, rotation, and retention rules.
12. Recovery precedence and user confirmation rules.
13. Corruption detection and repair behavior.
14. Migration trigger and unsupported-version behavior.
15. Concurrency and locking strategy.
16. Same-device synchronization mechanism.
17. Change notification and stale-interface behavior.
18. Error-code taxonomy.
19. Platform adapter responsibilities.
20. Future SQLite migration strategy.
21. Export/import behavior.
22. Unknown-field handling.
23. File permission and deletion rules.

The authoritative 40-decision source is the primary blocker for finalizing the consolidated register.

The approvals are already complete. The missing element is consolidation.

Without the authoritative source material, the repository cannot reliably distinguish:

- Approved decisions.
- Implementation details.
- Optional improvements.
- Contradictions.

Drafting should wait until the numbered 40-decision source is supplied and reconciled with the existing documents.
