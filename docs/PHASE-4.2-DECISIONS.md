# Phase 4.2 — Persistence Architecture Decisions

## 1. Purpose

This document records the approved architectural decisions for PriorityX Phase 4.2: Persistence Architecture.

Its purpose is to establish the architectural requirements and constraints that will guide the design and implementation of local configuration persistence, configuration ownership, service communication, transaction handling, integrity verification, and recovery.

These decisions provide the foundation for the supporting architecture documents:

- `docs/PERSISTENCE.md`
- `docs/CONFIGURATION-SERVICE.md`
- `docs/RECOVERY.md`

Phase 4.2 is a design and documentation phase. It does not authorize implementation of the persistence system.

Implementation must not begin until the supporting documents have been reviewed and explicitly approved.

## 2. Architectural Principles

The approved decisions follow these principles:

1. **Local-first operation:** PriorityX must operate without mandatory cloud infrastructure, accounts, or internet connectivity.
2. **Single configuration authority:** Each device installation must have one authoritative configuration owner.
3. **Separation of concerns:** Shared core logic must remain independent of platform-specific persistence and communication mechanisms.
4. **Data integrity:** Invalid or corrupted configuration must never silently become authoritative.
5. **Explicit recovery:** Destructive or potentially lossy recovery operations require user approval.
6. **Consistency:** Connected interfaces must work from the authoritative configuration and detect stale state.
7. **Concurrency safety:** Concurrent or stale updates must not silently overwrite newer configuration.
8. **Least privilege:** Interfaces and components must receive only the permissions required for their responsibilities.
9. **Recoverability:** Interrupted operations must be detectable and recoverable without guessing or silently discarding data.
10. **Incremental implementation:** Each persistence component must be implemented, tested, reviewed, and approved before the next component begins.

---

# 3. Approved Architectural Decisions

## Decision 4.2.1 — Single Authoritative Configuration Owner

**Decision:** Each PriorityX device installation must have one authoritative configuration owner, managed by a local configuration service.

### Approved scope

- A local configuration service is responsible for loading, validating, coordinating updates to, and persisting the installation's configuration.
- Interfaces must access configuration through authorized communication mechanisms rather than independently maintaining authoritative configuration files or stores.
- Platform-specific implementations of the configuration service are permitted, provided they preserve the shared configuration contract, validation rules, and ownership model.
- Interfaces may maintain temporary local copies or caches, but these must never become independent sources of truth.
- The architecture must not require cloud infrastructure, user accounts, internet connectivity, or telemetry.

### Unresolved details

The following remain subject to supporting architecture design:

- Storage implementation.
- Communication protocols.
- Authentication and authorization mechanisms.
- Configuration synchronization mechanisms.
- Conflict handling and recovery implementation.

## Decision 4.2.2 — Hybrid Configuration Service Lifecycle

**Decision:** The configuration service will use a hybrid lifecycle combining demand-based operation, operating-system supervision, and user-session awareness.

### Approved scope

- The service may start when required by an authorized interface or another service-dependent operation.
- It remains active while configuration-service operations or other service-dependent activities require it.
- Enforcement components may continue independently using the last successfully validated configuration.
- Configuration ownership lifecycle remains separate from enforcement lifecycle.
- The operating system should supervise and restart the service where supported.
- User-session awareness should be considered when managing service startup and shutdown.
- Closing the dashboard or another management interface must not automatically disable website protection.
- Configuration and enforcement components may have separate lifecycle requirements.

### Unresolved details

- Exact startup and shutdown triggers.
- Platform-specific service-management mechanisms.
- Idle timeout policy.
- Process supervision and restart limits.
- User-session transition handling.

## Decision 4.2.3 — Hybrid Configuration Communication Architecture

**Decision:** PriorityX will use one logical configuration-service contract with platform-specific communication adapters.

### Approved scope

- All interfaces must interact with the configuration service through a consistent logical API contract.
- Communication adapters may use mechanisms appropriate to their platforms.
- Examples include:
  - CLI: local inter-process communication (IPC).
  - Web dashboard: local HTTP API.
  - Browser extension: native messaging host.
  - Android: Android-native service communication.
- Platform adapters must not independently implement configuration business logic.
- Complete configuration validation must occur before persistence.
- Each adapter must enforce appropriate authentication and authorization.

### Architectural constraints

- One logical configuration contract must serve the supported interfaces.
- Transport mechanisms may differ, but configuration semantics must remain consistent.
- Authentication and authorization must be enforced at the appropriate service boundary.
- Local communication must not automatically be considered trusted.

### Unresolved details

- Exact communication protocols.
- API request and response schemas.
- Connection lifecycle.
- Transport-specific authentication.
- Platform-specific adapter implementation.

## Decision 4.2.4 — Hybrid Configuration Change Notifications

**Decision:** Connected interfaces should receive notifications when the authoritative configuration changes, with revision-based reconciliation as a fallback.

### Approved scope

- The configuration service should notify connected interfaces after successful configuration commits.
- Notifications indicate that configuration may have changed.
- A notification is a signal to retrieve the authoritative configuration, not a replacement for it.
- Interfaces must retrieve the latest configuration and revision from the configuration service.
- Reconnection and periodic revision checks must provide fallback mechanisms when notifications are missed.
- The configuration service remains the source of truth.

### Unresolved details

- Notification transport.
- Event format.
- Connection management.
- Notification delivery implementation.

## Decision 4.2.5 — Sequential Updates with Revision-Based Conflict Detection

**Decision:** The configuration service must serialize configuration updates and use revision-based conflict detection to prevent stale updates from overwriting newer configuration.

### Approved scope

- Configuration writes must be coordinated sequentially, with only one authoritative update being committed at a time.
- Each configuration update must identify the revision on which it was based.
- The configuration service checks the expected revision before applying the update.
- A stale update is rejected rather than silently overwriting newer configuration.
- An interface receiving a conflict must retrieve the latest authoritative configuration before deciding whether to retry or request user intervention.

### Example

1. The CLI and dashboard both retrieve configuration revision 5.
2. The CLI successfully updates the configuration, producing revision 6.
3. The dashboard submits an update based on revision 5.
4. The configuration service rejects the stale update.
5. The dashboard retrieves revision 6 before attempting another operation.

### Unresolved details

- Exact conflict response format.
- Retry behaviour.
- User-facing conflict presentation.
- Revision-check implementation.

## Decision 4.2.6 — Repository Abstraction with JSON Initial Storage

**Decision:** PriorityX will use a repository abstraction for configuration persistence, with JSON as the initial storage format.

### Approved scope

- The configuration service accesses persistence through a repository contract.
- Repository implementations hide platform-specific storage details.
- Shared core domain logic remains independent of persistence mechanisms.
- JSON is the initial configuration storage format.
- JSON storage can be replaced by another repository implementation without changing shared domain logic.
- SQLite may be considered in the future if demonstrated requirements justify it.

### Architectural implications

- The repository contract defines the persistence boundary.
- Platform-specific storage implementations must satisfy the same repository responsibilities.
- The configuration service must not directly depend on JSON file operations.
- The choice of JSON does not make JSON-specific behaviour part of the shared domain model.

### Unresolved details

- Exact repository methods and contracts.
- Repository error model.
- Transaction integration.
- Platform-specific storage implementation.

## Decision 4.2.7 — Atomic Replacement with Backup

**Decision:** Configuration persistence must use atomic replacement with a verified backup of the previous valid configuration.

### Approved scope

- Invalid configuration must never replace a valid authoritative configuration.
- A backup of the previous valid configuration must be created and verified before replacement.
- The candidate configuration must be written to temporary storage and verified before replacing the active configuration.
- Atomic replacement must be used where supported by the platform and filesystem.
- The implementation must not assume that all platforms provide identical atomicity guarantees.
- Atomic replacement does not independently guarantee power-loss durability or a transaction across multiple files.
- The final crash-consistent ordering is governed by Decision 4.2.39 and requires a separately approved implementation protocol.
- Corruption must not trigger silent repair or automatic replacement with defaults.
- Corrupted originals should be preserved for diagnosis where practical.

### Unresolved details

- Exact temporary-file strategy.
- Backup creation and verification sequence.
- Platform-specific rename guarantees.
- File and directory durability requirements.
- Crash-consistent transaction protocol.

## Decision 4.2.8 — Explicit Configuration Recovery

**Decision:** Recovery from corrupted active configuration must require explicit user approval before restoring a backup.

### Approved scope

When the active configuration is corrupted:

1. Detect and report the corruption.
2. Identify available backups.
3. Verify candidate backups before offering restoration.
4. Inform the user about the available recovery options.
5. Explain the possibility of losing changes made after the selected backup.
6. Wait for explicit user approval.
7. Restore only after approval.
8. Verify the restored configuration.
9. Report the outcome.

If no valid backup exists, the system must report failure without silently creating a default configuration.

### Unresolved details

- Recovery interface.
- Backup selection mechanism.
- Recovery confirmation flow.
- Exact recovery error codes.

## Decision 4.2.9 — Dual Revision Tracking

**Decision:** Configuration persistence must track both a monotonically increasing integer revision and a unique revision identifier.

### Approved scope

- The integer revision provides chronological ordering of configuration states.
- The unique revision identifier distinguishes individual configuration states.
- Both values belong to persistence or service metadata.
- They are separate from the V1 configuration schema's `version` property.
- The `version` property identifies the configuration format, not an individual configuration state.

### Unresolved details

- Revision identifier generation.
- Metadata storage format.
- Revision overflow policy.
- Metadata transaction integration.

## Decision 4.2.10 — Five-Backup Retention Policy

**Decision:** PriorityX will retain up to five of the most recent valid configuration backups.

### Approved scope

- The system must retain up to five valid backups.
- It is not required to manufacture five backups when fewer than five exist.
- Older backups may be rotated out when a new valid backup is accepted.
- Rotation must not delete the current valid active configuration.
- Rotation must not interrupt an active transaction.
- Unresolved transactions must not cause required recovery data to be deleted.
- The five-backup limit applies to ordinary retained configuration backups. Any backup or recovery artifact required by an unresolved transaction must be preserved, even if doing so temporarily increases the number of stored backup artifacts beyond five.
- Once the transaction has been successfully resolved and the associated recovery artifacts are no longer required, normal backup retention and rotation rules may resume.



### Unresolved details

- Backup naming.
- Rotation ordering.
- Backup metadata format.
- Transaction-aware rotation implementation.

## Decision 4.2.11 — Operating-System-Specific Application Data Storage

**Decision:** Authoritative configuration data must be stored in the standard application-specific private user-data location for each supported platform.

### Approved scope

Initial storage locations:

- Linux: `~/.local/share/priorityx/`
- Windows: `%LOCALAPPDATA%\PriorityX\`
- Android: application-private internal storage.
- Browser extension: platform-specific extension storage may be used for temporary configuration caching, but must not become an independent authoritative configuration store.

### Architectural constraints

- Shared core logic must not contain operating-system-specific filesystem paths.
- Storage adapters are responsible for resolving and accessing platform-specific locations.
- Authoritative storage must be restricted to the owning user or authorized service.
- Browser extensions must retrieve authoritative configuration through the authorized configuration-service architecture.
- Extension storage may hold a temporary copy of configuration and its associated revision metadata.
- Extension caches must be treated as potentially outdated and must never independently modify authoritative configuration.
- Configuration changes originating from an extension must be submitted through the authorized configuration-service communication mechanism.
- An independently installed extension must not automatically be considered part of an existing PriorityX installation. It must establish an authorized relationship with the relevant configuration service before accessing or modifying that installation's configuration.

### Unresolved details

- Exact directory and file layout.
- Browser extension cache format and lifecycle.
- Native messaging host installation and registration.
- Platform-specific storage permissions.
- Installation, pairing, and migration behaviour.
- Behaviour when the configuration service is unavailable.

## Decision 4.2.12 — Single-Instance Configuration Service

**Decision:** Only one authoritative configuration service instance may operate for a given PriorityX installation.

### Approved scope

- Additional service launches must connect to the existing authoritative service where possible.
- A process-level locking mechanism must prevent competing service instances from independently owning configuration.
- Configuration writes must be serialized.
- The locking mechanism must account for unexpected process termination.

### Unresolved details

- Platform-specific locking mechanism.
- Stale-lock detection and cleanup.
- Service discovery.
- Recovery from service termination while holding a lock.

## Decision 4.2.13 — Role-Based Configuration Permissions

**Decision:** Configuration permissions must be assigned according to each interface or component's responsibilities.

### Approved scope

Initial permission direction:

| Component | Initial permission |
|---|---|
| CLI | Read and request authorized configuration changes |
| Web dashboard | Read and request authorized configuration changes |
| Browser extension | Read configuration and request authorized changes |
| Enforcement engine | Read-only configuration access |

### Architectural constraints

- Components must receive only the permissions necessary for their responsibilities.
- The configuration service must enforce authorization.
- Interfaces must not bypass the service to modify authoritative configuration directly.
- The permission model must support platform-specific authentication mechanisms.

### Unresolved details

- Final permission matrix.
- Command-specific permissions.
- Identity representation.
- Authorization enforcement details.

## Decision 4.2.14 — Revision-Aware Configuration Caching

**Decision:** Connected interfaces may maintain temporary configuration caches, provided they track revision metadata and never become authoritative.

### Approved scope

- A cache must include the revision and revision identifier associated with its configuration.
- Notifications indicate that cached configuration may be stale.
- Interfaces must retrieve the authoritative configuration after receiving a change notification.
- Interfaces must check the authoritative revision after reconnecting.
- Stale cached configuration must never overwrite a newer authoritative configuration.
- Cache contents must not be treated as proof that the service is available or that the cached configuration is current.

### Unresolved details

- Cache lifetime.
- Cache invalidation.
- Cache storage.
- Revision comparison implementation.

## Decision 4.2.15 — Read-Only Offline Mode

**Decision:** When the configuration service is unavailable, interfaces may display their last cached configuration but must not accept configuration modifications.

### Approved scope

- Interfaces may display the last successfully retrieved configuration.
- Cached configuration must be identified as potentially outdated.
- Configuration modifications must be rejected while the authoritative service is unavailable.
- Offline modifications and deferred synchronization are not supported in this initial architecture.
- Existing enforcement components should continue using the last successfully validated configuration.
- Configuration-service unavailability must not automatically disable protection.

### Unresolved details

- Offline interface presentation.
- Cache expiration policy.
- Enforcement behaviour under additional failure conditions.

## Decision 4.2.16 — Automatic Service Restart with Validation

**Decision:** The operating system should restart the configuration service after unexpected termination where supported.

### Approved scope

- The operating system should supervise the service where platform capabilities permit.
- Service startup must load and validate the authoritative configuration before normal configuration operations resume.
- Corrupted configuration must follow the explicit recovery procedure.
- Connected interfaces must reconnect and refresh their cached revision information.
- Unvalidated configuration must never become authoritative.

### Unresolved details

- Restart policies.
- Retry limits.
- Platform-specific supervision.
- Startup readiness checks.

## Decision 4.2.17 — Fail-Safe Configuration Startup

**Decision:** The configuration service must fail safely when it cannot establish a valid authoritative configuration state during startup.

### Approved scope

Startup must fail safely when conditions include:

- Corrupted active configuration.
- No valid backup available.
- Unexpectedly missing configuration after successful initialization.
- Storage permission failures.
- Missing or corrupted initialization metadata.
- Unresolved or ambiguous transaction recovery.
- Failure to establish a valid authoritative configuration state.

In these circumstances:

- Configuration operations must not proceed.
- The system must report the failure clearly.
- Existing data must be preserved where possible.
- Recovery guidance must be provided.
- Defaults must not be silently created.
- Enforcement behaviour remains a separate safety-policy concern.

### Unresolved details

- Startup error reporting.
- Recovery status representation.
- Service readiness conditions.
- Platform-specific failure handling.

## Decision 4.2.18 — First-Installation Configuration Initialization

**Decision:** Default configuration must be created only during verified first-time installation or explicit initialization.

### Approved scope

- A new installation may initialize its configuration using the approved V1 defaults.
- Successful initialization must be recorded.
- If configuration disappears after successful initialization, the service must fail safely.
- Missing configuration after initialization must not be interpreted as a new installation.
- The system must not silently recreate defaults after configuration loss.

### Unresolved details

- Trusted first-install detection.
- Initialization workflow.
- Installation metadata creation.
- Explicit reinitialization procedure.

## Decision 4.2.19 — Separate Initialization Metadata

**Decision:** Initialization state must be stored separately from the strict V1 configuration schema.

### Approved scope

- Initialization metadata must not be added to the V1 configuration object.
- It must be stored in persistence or service metadata.
- It must be validated independently.
- Startup must check consistency between initialization state and the active configuration.
- The metadata must be protected against accidental modification or deletion.

### Unresolved details

- Metadata schema.
- Storage location.
- Integrity verification.
- Consistency checks.

## Decision 4.2.20 — Fail-Safe Initialization Metadata Recovery

**Decision:** Missing or corrupted initialization metadata must trigger a fail-safe condition.

### Approved scope

- Missing or corrupted initialization metadata must not be interpreted as proof of a new installation.
- Defaults must not be automatically recreated.
- Initialization metadata must not be silently reconstructed.
- The system must report the issue.
- Explicit recovery or reinitialization must be required.

### Unresolved details

- Recovery authorization.
- Metadata restoration procedure.
- Reinitialization workflow.
- User-facing error handling.

## Decision 4.2.21 — Configuration Service API Contract

**Decision:** The configuration service will provide a logical API for configuration retrieval, updates, service status, and recovery operations.

### Approved scope

Initial logical operations:

| Operation | Responsibility |
|---|---|
| `getConfiguration()` | Retrieve validated configuration and revision metadata. |
| `updateConfiguration()` | Internal full-configuration update operation with validation, authorization, and revision checks. |
| `getServiceStatus()` | Retrieve service availability and initialization status. |
| `getRecoveryStatus()` | Retrieve corruption and recovery information. |
| `restoreBackup()` | Restore a selected valid backup after explicit approval. |
| Change notifications | Signal that authoritative configuration may have changed. |

These are service-layer operations, not additions to the shared core public API.

Inputs, outputs, authorization requirements, and error behaviour must be specified in the supporting architecture documents.

### Unresolved details

- Exact request and response schemas.
- Error contract.
- API transport mapping.
- Authentication and authorization integration.

## Decision 4.2.22 — Dedicated Configuration Commands

**Decision:** Interfaces must use dedicated authorized configuration commands rather than submitting arbitrary partial configuration objects.

### Approved scope

Examples include:

- `addDomain()`
- `removeDomain()`
- `setProtectionMode()`
- `updateSchedule()`

The configuration service must:

- Apply the requested operation internally.
- Produce a candidate configuration.
- Validate the complete resulting configuration.
- Enforce authorization and revision checks.
- Persist the result through the approved transaction mechanism.

`updateConfiguration()` remains an internal service operation, not a general interface-facing command.

It may support legitimate full-configuration operations such as import or restoration, provided complete validation, authorization, revision checks, and safe persistence are enforced.

### Unresolved details

- Exact command schemas.
- Command-specific authorization.
- Import and restoration semantics.
- Error responses.

## Decision 4.2.23 — Atomic Configuration Transactions

**Decision:** Configuration updates must behave as atomic transactions.

### Approved scope

The logical update process must include:

1. Verify authorization.
2. Check the expected configuration revision.
3. Apply the requested operation to a copy of the current configuration.
4. Validate the complete resulting configuration.
5. Persist the candidate using the approved persistence protocol.
6. Commit the new revision and revision identifier.
7. Notify connected interfaces after successful commitment.

If a step fails before commitment:

- The previous valid configuration remains authoritative.
- Partial updates must not be exposed as committed configuration.
- The failure must be reported.

The transaction journal and its durable commit decision are authoritative for crash recovery.

### Unresolved details

- Transaction state machine.
- Journal integration.
- Commit protocol.
- Failure recovery at each transaction stage.

## Decision 4.2.24 — Best-Effort Notifications with Revision Reconciliation

**Decision:** Configuration change notifications will use best-effort delivery, with revision reconciliation ensuring eventual cache consistency.

### Approved scope

- Notifications should be sent after successful configuration commits.
- Notification delivery is not guaranteed.
- Interfaces are not required to acknowledge every notification.
- Interfaces must periodically check authoritative revisions.
- Interfaces must check revisions immediately after reconnecting.
- Missed notifications must not permanently leave an interface's cache stale.

### Unresolved details

- Notification transport.
- Reconciliation request format.
- Error handling.
- Event lifecycle.

## Decision 4.2.25 — Thirty-Second Revision Checks

**Decision:** Connected interfaces will initially check the authoritative configuration revision every 30 seconds.

### Approved scope

- The initial periodic revision-check interval is 30 seconds.
- Interfaces must perform an immediate revision check after reconnecting.
- The interval may be revisited after performance and reliability evaluation.

### Unresolved details

- Timer implementation.
- Scheduling behaviour when an interface is inactive.
- Whether the interval becomes configurable.

## Decision 4.2.26 — Exponential Backoff for Revision Check Failures

**Decision:** Interfaces must use progressively longer retry intervals when periodic revision checks fail.

### Approved scope

- Repeated revision-check failures must not cause uncontrolled rapid retries.
- Retry intervals must increase progressively.
- Normal 30-second revision checks resume after successful recovery.
- Exact retry limits and reset behaviour will be determined during implementation design.

### Unresolved details

- Initial retry interval.
- Maximum retry interval.
- Backoff multiplier.
- Reset conditions.
- Handling of prolonged service unavailability.

## Decision 4.2.27 — Operating-System-Backed Authentication and Authorization

**Decision:** PriorityX must use operating-system-backed authentication and authorization mechanisms where supported.

### Approved scope

- The configuration service must verify the identity of connecting local processes or components where platform capabilities permit.
- Access must be restricted to authorized PriorityX components.
- Role-based permissions must be enforced.
- Platform-specific security adapters may be used.
- No mandatory cloud identity or user-account authentication is required.
- Localhost or local communication alone must not be treated as proof of trust.
- Each communication adapter must enforce appropriate authentication and authorization.

### Unresolved details

- Linux process identity verification.
- Windows process identity verification.
- Android service permissions.
- Browser native messaging authorization.
- Local HTTP API authentication and request protection.
- Platform-specific threat mitigation.

## Decision 4.2.28 — Restrictive File Permissions with Selective Encryption

**Decision:** Configuration and persistence files must use restrictive operating-system permissions. Encryption is not mandatory for V1 configuration data.

### Approved scope

- Configuration files, backups, temporary files, and persistence directories must be accessible only to the owning user or authorized service.
- Platform-specific file permissions must be used.
- Linux permissions should initially follow:
  - Directories: `700`
  - Files: `600`
- V1 configuration does not require mandatory encryption because it does not contain authentication secrets.
- Selective encryption may be introduced in the future if justified by the threat model or new data requirements.

### Unresolved details

- Platform-specific permission implementation.
- Windows ACL requirements.
- Android storage protection.
- Future encryption requirements.

## Decision 4.2.29 — SHA-256 Configuration Integrity Verification

**Decision:** PriorityX will use SHA-256 checksums to detect accidental corruption of persisted configuration data.

### Approved scope

- Persisted configuration data must have an associated integrity checksum.
- The checksum must be verified when loading configuration.
- Integrity mismatches must be treated as corruption or integrity failures.
- A checksum mismatch must not be silently repaired.
- SHA-256 provides corruption detection, not proof of authenticity.
- An attacker who can modify both the configuration and its checksum may be able to recalculate a matching checksum.
- Operating-system permissions provide the primary V1 access-control boundary.
- HMAC or stronger authenticity protection may be considered if future threat-model requirements justify it.

### Unresolved details

- Checksum metadata format.
- Exact bytes included in the checksum.
- Checksum storage and update protocol.
- Compatibility with transaction recovery.

## Decision 4.2.30 — Persistence Metadata Integrity Verification

**Decision:** SHA-256 integrity verification must also cover persistence and service metadata.

### Approved scope

Integrity verification must cover relevant metadata, including:

- Configuration revision.
- Revision identifier.
- Initialization state.
- Backup metadata.
- Other persistence metadata required for recovery and consistency.

Metadata integrity must be verified during startup and relevant reads.

Integrity mismatches must be treated as failures. The system must not silently reconstruct or accept unverified metadata.

### Unresolved details

- Metadata serialization.
- Checksum association.
- Verification frequency.
- Metadata recovery behaviour.

## Decision 4.2.31 — Backup Integrity Verification Before Restoration

**Decision:** Every backup must be verified before it can be restored.

### Approved scope

Before restoration, the system must verify:

1. Backup integrity checksum.
2. Complete configuration schema.
3. Associated revision information.
4. Relevant backup metadata.

Invalid or corrupted backups must be rejected.

A backup must never be restored solely because its file exists or because it was previously accepted during backup creation.

### Unresolved details

- Backup verification implementation.
- Backup metadata schema.
- Failure reporting.
- Restoration eligibility rules.

## Decision 4.2.32 — Immediate Backup Verification

**Decision:** Newly created backups must be read back and verified before being accepted into backup rotation.

### Approved scope

After creating a backup, the system must:

1. Read the backup back from storage.
2. Recalculate its SHA-256 checksum.
3. Compare the result with the expected checksum.
4. Validate the complete configuration.
5. Validate associated metadata.
6. Accept the backup into the valid backup set only after successful verification.

A successful write operation alone does not prove that a backup is valid.

### Unresolved details

- Backup verification sequence.
- Temporary backup handling.
- Verification failure cleanup.
- Interaction with active transactions.

## Decision 4.2.33 — Backup Rotation Failure Handling

**Decision:** Failure to rotate backups after a successful configuration commit must not invalidate the newly committed configuration.

### Approved scope

- A successfully committed active configuration must remain authoritative if backup rotation subsequently fails.
- Existing valid backups must be preserved.
- Rotation failure must be reported.
- Rotation may be retried during a later safe operation.
- The system must not roll back a successfully committed configuration solely because cleanup or rotation failed.
- Backup cleanup must not delete unresolved transaction recovery data.

### Unresolved details

- Rotation retry policy.
- Cleanup scheduling.
- Failure status reporting.
- Transaction-aware cleanup implementation.

## Decision 4.2.34 — Backup Capacity Protection

**Decision:** A configuration update must be rejected when insufficient storage prevents creation and verification of the required backup.

### Approved scope

- The previous valid configuration must be protected before a new candidate is committed.
- If storage limitations prevent the required backup from being created and verified, the update must fail.
- The active configuration must remain unchanged.
- Existing valid backups must be preserved.
- The system must report the storage failure.
- The system must not bypass backup verification or delete existing valid backups merely to force an update.

### Unresolved details

- Storage capacity checks.
- Disk-full error handling.
- Temporary storage reservation.
- Backup space estimation.

## Decision 4.2.35 — Verify-Before-Commit Write Ordering

**Decision:** Configuration updates must follow a verify-before-commit process, while the final multi-file crash-consistent protocol remains governed by the transaction journal.

### Approved scope

The approved verification requirements include:

1. Validate the candidate configuration.
2. Create a backup of the previous valid configuration.
3. Verify the backup.
4. Write the candidate to temporary storage.
5. Read back and verify the candidate's checksum and schema.
6. Atomically replace the active configuration where supported.
7. Commit revision metadata.
8. Notify interfaces only after successful commitment.

Additional constraints:

- The previous configuration remains authoritative until the new configuration is committed.
- The listed sequence describes the approved verification requirements, not a complete multi-file crash-consistent commit protocol.
- The transaction journal's durable commit decision remains authoritative.
- The exact ordering and recovery behaviour must be formally designed and approved before implementation.
- Per-file atomic replacement must not be mistaken for atomic commitment across configuration, revision metadata, and journal files.

### Unresolved details

- Exact transaction state machine.
- Journal transition ordering.
- Durable commit protocol.
- Crash recovery at every write boundary.
- Platform-specific durability guarantees.

## Decision 4.2.36 — Transaction Journal

**Decision:** PriorityX must use a transaction journal to record configuration update progress and support recovery after interrupted operations.

### Approved scope

- The journal must record transaction progress.
- It must support recovery after crashes or unexpected termination.
- Journal updates must themselves use safe atomic-update mechanisms where supported.
- Journal integrity must be verified.
- The journal must not be treated as automatically guaranteeing transaction consistency.
- Its durable commit decision must be authoritative for determining whether a transaction committed.

### Unresolved details

- Journal schema.
- Transaction state machine.
- Journal write protocol.
- Journal integrity metadata.
- Commit durability requirements.

## Decision 4.2.37 — Transaction Journal Retention

**Decision:** PriorityX will retain the last ten completed transaction records while preserving unresolved transactions.

### Approved scope

- The journal should retain the ten most recent completed transaction records.
- Incomplete transactions must remain recorded until recovery is resolved.
- Unresolved transaction records must never be rotated out or deleted.
- Journal cleanup must not compromise recovery.

### Unresolved details

- Record format.
- Rotation implementation.
- Cleanup timing.
- Completed transaction identification.

## Decision 4.2.38 — Automatic Recovery Only When Unambiguous

**Decision:** Automatic transaction recovery is permitted only when the available evidence establishes one unambiguous safe outcome. Automatic transaction recovery must not be interpreted as authorization to restore an older user configuration from backup without explicit user approval.

### Approved scope

On startup, the recovery process must inspect relevant:

- Transaction journal records.
- Active configuration.
- Backups.
- Revision metadata.
- Initialization metadata.
- Integrity information.

Automatic recovery may proceed only when the recorded transaction state and integrity checks establish an unambiguous outcome under the approved transaction protocol.

Automatic transaction recovery is limited to reconciling interrupted persistence operations with the transaction journal's durable commit decision.

The following distinction is mandatory.

**A. Interrupted transaction recovery**

- If the journal establishes that a transaction did not commit, recovery must preserve the previous committed configuration as authoritative.
- If the journal establishes that a transaction committed, recovery must reconcile the active configuration and revision metadata with that committed state.
- Such reconciliation may occur automatically when the journal and integrity evidence establish an unambiguous outcome.
- Recovery must not silently choose an older backup merely because it is valid.

**B. Corrupted active configuration and backup restoration**

- If the active configuration is corrupted and recovery requires selecting an older backup as the replacement configuration, the explicit user-approval requirements in Decision 4.2.8 apply.
- The system must identify and verify eligible backups.
- The user must be informed about the selected backup and the possibility of losing newer configuration changes.
- Restoration must not proceed until the user explicitly approves it.
- A successful restoration must create a new monotonically increasing revision and a new unique revision identifier. It must not roll revision metadata backwards to the historical revision associated with the backup.

If the transaction state is ambiguous:

- Affected configuration operations must stop.
- The system must preserve available data.
- Explicit user intervention must be required.
- The system must not guess which configuration is correct.
- The system must not silently discard data.
- Automatic recovery must not bypass the approval requirements for backup restoration.

### Unresolved details

- Recovery decision table.
- Ambiguity classification.
- Journal state interpretation.
- Active configuration reconciliation.
- Revision metadata reconciliation.
- User intervention workflow.

## Decision 4.2.39 — Journal-Controlled Transaction Commit

**Decision:** The transaction journal's durable commit decision is the authoritative record of whether a configuration transaction committed.

### Approved scope

- The journal must record the durable commit decision for each transaction.
- Active configuration and revision metadata must be reconciled with that decision during recovery.
- A configuration file or revision metadata value alone must not override a contradictory journal commit decision.
- Notifications must be sent only after successful transaction commitment.
- Recovery must use the journal to determine whether an interrupted transaction committed or remained incomplete.
- The commit protocol must explicitly account for crashes between updates to different persisted files.
- The protocol must be formally specified and tested before implementation.
### Unresolved details

- Exact transaction states.
- Durable journal commit transition.
- Active configuration reconciliation.
- Revision metadata reconciliation.
- Backup lifecycle coordination.
- Filesystem durability guarantees.
- Recovery behaviour for every possible interruption point.

## Decision 4.2.40 — Incremental Persistence Architecture Implementation

**Decision:** Persistence architecture will be implemented incrementally, with each stage requiring implementation, testing, review, and explicit approval before the next stage begins.

### Approved implementation sequence

| Stage | Scope |
|---|---|
| 1 | Repository contract |
| 2 | JSON configuration storage |
| 3 | Atomic file replacement |
| 4 | Backup creation and verification |
| 5 | Revision metadata |
| 6 | Transaction journal and recovery |
| 7 | Configuration service |
| 8 | Authorization and service lifecycle |
| 9 | Notifications and cache reconciliation |
| 10 | Integration and security testing |

### Implementation constraints

- Each stage must have clearly defined requirements and acceptance criteria.
- Each stage must be implemented and tested independently where practical.
- Source code and actual test output must be reviewed.
- Agent-generated implementation reports are not sufficient evidence of correctness.
- No subsequent stage may begin until the current stage has been reviewed and explicitly approved.
- Implementation must preserve all approved architectural decisions.
- Newly discovered limitations or contradictions must be addressed before proceeding.

---

# 4. Cross-Decision Constraints

The following constraints apply across the approved decisions.

## 4.1 Configuration Schema

The authoritative V1 configuration remains:

```js
{
  version: 1,
  blocklist: [],
  protection: {
    mode: "manual",
    enabled: false
  },
  schedule: {
    enabled: false,
    periods: []
  }
}
```

The configuration schema is governed by Phase 4.1.

Persistence metadata, revision information, initialization state, checksums, backup metadata, and transaction journal records must remain separate from this strict V1 configuration object.

## 4.2 Configuration Version and Revision

These concepts must remain distinct:

- `version`: identifies the configuration schema format.
- `revision`: identifies the chronological configuration state.
- `revisionId`: uniquely identifies an individual configuration state.

Changing a configuration does not automatically mean changing its schema version.

## 4.3 Integrity Versus Authenticity

SHA-256 checksums are approved for detecting accidental corruption.

They do not independently establish that persisted data was produced by an authorized component.

The V1 architecture therefore combines integrity checks with restrictive operating-system permissions and service authorization.

## 4.4 Atomic Replacement Versus Transactional Consistency

Atomic file replacement protects individual file replacement operations where supported.


It does not independently guarantee:
- Power-loss durability.
- Atomic updates across multiple files.
- Consistency between configuration and revision metadata.
- Correct recovery after every possible crash point.

The transaction journal and its durable commit decision must coordinate the overall transaction.

## 4.5 Enforcement Independence

Configuration ownership and enforcement lifecycle must remain separate.

The configuration service manages authoritative configuration.

Enforcement components may continue using the last successfully validated configuration when the configuration service is unavailable.

Configuration-service failure must not, by itself, decide whether network access is allowed or blocked.

A separate enforcement safety policy must define those behaviours.

## 4.6 Synchronization Scope

The approved synchronization scope is:

- Same-device configuration consistency across authorized interfaces belonging to the same PriorityX installation: V1 requirement.
- Local-network synchronization between separate PriorityX installations: future capability.
- Mandatory cloud synchronization: not planned.
- Mandatory accounts or external backend: not planned.

The same-device architecture must account for different interfaces and their platform-specific communication and storage boundaries.

## 4.7 PriorityX Installation Boundary

For configuration ownership purposes, a PriorityX installation represents one locally managed configuration authority domain.

It consists of the configuration service and the authorized interfaces or components registered to use that service.

Examples may include:

- CLI.
- Web dashboard.
- Browser extension and its authorized native messaging host.
- Android application components.

The following constraints apply:

- The exact installation registration, pairing, and discovery mechanisms remain implementation details to be specified in the supporting architecture documents.
- Components belonging to the same installation must use its single authoritative configuration service.
- An interface does not become part of an installation merely because it is installed on the same device.
- Independently installed components must establish an authorized relationship with the configuration service before accessing its configuration.
- A browser extension must not create an independent authoritative configuration simply because its platform provides separate extension storage.
- Multiple independent PriorityX installations on the same device are not automatically considered one configuration authority.

This definition establishes the logical ownership boundary without prematurely selecting platform-specific installation or registration mechanisms.

## 4.8 Repository Contract Responsibilities

The repository contract is the persistence boundary between the configuration service and the underlying storage implementation.

It must support the persistence responsibilities required by the approved architecture, including:

- Loading and retrieving persisted configuration.
- Persisting validated configuration candidates.
- Accessing and updating revision metadata.
- Creating and retrieving backups.
- Verifying persisted configuration and backup integrity.
- Accessing and updating transaction journal records.
- Supporting recovery-related reads and writes.
- Reporting storage and integrity failures through a defined error contract.

The repository must not become the configuration service.

The following responsibilities remain outside the repository:

- Interface authentication and authorization.
- User-facing configuration commands.
- Configuration business rules.
- Configuration-change notifications.
- Interface cache reconciliation.
- User approval and recovery interaction.

The repository must expose the necessary persistence capabilities without making shared core domain logic dependent on JSON files, filesystem paths, or a particular storage technology.

The exact repository methods, transaction boundaries, and error types remain subject to Stage 1 implementation design and review.

## 4.9 Transaction Journal Implementation Boundary

Decision 4.2.40 places transaction journal and recovery implementation before the full configuration service.

This ordering is intentional.

The transaction journal and recovery machinery must initially be implemented as lower-level persistence components that can be tested independently.

The following constraints apply:

- Stage 6 must not depend on the completed configuration service from Stage 7.
- Stage 6 must provide the transaction coordination and recovery capabilities required by the later configuration service.
- The lower-level transaction component may receive validated persistence operations and transaction data through explicitly defined interfaces.
- Configuration commands, interface authorization, and user-facing recovery workflows remain responsibilities of later service and integration stages.
- Stage 7 must integrate with the already reviewed transaction and recovery components rather than reimplementing their responsibilities.

The exact internal component boundaries and interfaces must be established during implementation design.

## 4.10 Automatic Transaction Recovery and User Approval

Automatic recovery and explicit user-approved restoration are separate operations.

Automatic recovery may reconcile an interrupted transaction only when the journal's durable commit decision and integrity evidence establish an unambiguous outcome.

It must not independently authorize:

- Replacing a corrupted active configuration with an older backup.
- Discarding a potentially newer valid configuration.
- Reinitializing an installation whose initialization state is missing or corrupted.
- Choosing between ambiguous configuration states.

When recovery requires a potentially lossy restoration of an older configuration, Decision 4.2.8 applies and explicit user approval is mandatory.

---

# 5. Supporting Architecture Documents

The following documents must define the implementation-level architecture consistently with this decision register.

| Document | Responsibility |
|---|---|
| `docs/PERSISTENCE.md` | Repository boundary, JSON storage, file layout, integrity, backups, and persistence guarantees. |
| `docs/CONFIGURATION-SERVICE.md` | Configuration ownership, service API, authorization, lifecycle, updates, revisions, notifications, and caching. |
| `docs/RECOVERY.md` | Initialization, corruption handling, transaction journal, backup restoration, crash recovery, and recovery failure handling. |

### Documentation rules

- Supporting architecture documents must remain consistent with this register.
- Supporting documents do not independently approve or change architectural decisions.
- Changes to approved decisions require explicit owner approval and corresponding register updates.
- Implementation details that remain unresolved must be clearly identified rather than presented as already approved.
- Any contradiction discovered during documentation review must be resolved before Phase 4.2 is declared complete.

---

# 6. Phase 4.2 Completion Criteria

Phase 4.2 is complete only when:

1. All 40 architectural decisions are documented accurately.
2. `docs/PERSISTENCE.md` has been reviewed and approved.
3. `docs/CONFIGURATION-SERVICE.md` has been reviewed and approved.
4. `docs/RECOVERY.md` has been reviewed and approved.
5. The three supporting documents contain no unresolved contradictions with this register.
6. Crash-consistency assumptions and limitations are explicitly documented.
7. Platform-specific limitations are identified.
8. Unnecessary architectural complexity has been challenged.
9. The existing architecture, security, development, product, and decision documents have been checked for conflicting descriptions.
10. The user explicitly approves Phase 4.2.

**No Phase 4.3 implementation may begin before these completion criteria are satisfied.**

---

# 7. Status

| Item | Status |
|---|---|
| Decisions 4.2.1–4.2.40 | Approved |
| Canonical decision register (`PHASE-4.2-DECISIONS.md`) | Approved |
| `docs/PERSISTENCE.md` | Reviewed and approved |
| `docs/CONFIGURATION-SERVICE.md` | Reviewed and approved |
| `docs/RECOVERY.md` | Reviewed and approved |
| `ARCHITECTURE.md` | Reviewed and approved |
| `DEVELOPMENT.md` | Reviewed and approved |
| `SECURITY.md` | Reviewed and approved |
| `PRD.md` | Reviewed and approved |
| `DECISIONS.md` | Reviewed and approved |
| Final cross-document audit | Completed; minor documentation corrections pending |
| Phase 4.2 | In progress — awaiting final corrections and explicit phase approval |
| Phase 4.3 implementation | Not started; not authorized |

The individual architectural decisions and supporting documents have been reviewed and approved.

The final cross-document audit found no material architectural contradictions. The identified documentation corrections have now been incorporated and verified.

All documented Phase 4.2 requirements are satisfied. The phase remains in progress pending explicit user approval of Phase 4.2 as a whole.

Approval of individual architectural decisions and supporting documents does not independently constitute approval of the entire phase.

Phase 4.3 implementation must not begin until the user has explicitly approved Phase 4.2.

**End of Phase 4.2 decision register.**