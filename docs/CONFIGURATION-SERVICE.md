# PriorityX Configuration Service Architecture

## Status

- **Authority:** Phase 4.2 approved decision register.
- **Scope:** Configuration ownership, service lifecycle, communication, authorization, revisions, transactions, notifications, and offline behavior.
- **Implementation status:** Architecture documentation only.

This document describes the approved configuration-service architecture. It does not implement a configuration service.

The Phase 4.2 decision register is authoritative. Technical choices not settled by approved decisions are identified as `UNRESOLVED IMPLEMENTATION DETAIL`.

## 1. Configuration Ownership

One configuration service is the authoritative owner of configuration for each PriorityX installation.

Interfaces do not maintain independent authoritative configurations.

The configuration service is responsible for:

- Loading configuration.
- Validating configuration.
- Coordinating configuration updates.
- Persisting configuration.
- Providing configuration through authorized communication mechanisms.

Platform-specific service implementations are permitted.

Such implementations must preserve:

- The shared configuration contract.
- Shared validation rules.
- The authoritative ownership model.

Temporary interface-level copies may exist, but they never become authoritative configuration sources.

The service does not introduce mandatory cloud access, accounts, internet connectivity, or telemetry.

Configuration ownership and enforcement lifecycle are separate.

Configuration-service failure does not automatically determine enforcement behavior.

## 2. Service Lifecycle

The configuration service uses a hybrid lifecycle.

Approved lifecycle behavior:

- Start when needed.
- Remain active while configuration operations or other service-dependent activities require it.
- Shut down after inactivity when safe.
- Use OS supervision where supported.
- Be aware of the user-session lifecycle.
- Keep configuration ownership lifecycle separate from enforcement lifecycle.

The configuration service is not required to remain active merely because enforcement is active.

Enforcement components may continue independently using the last successfully validated configuration when the configuration service is unavailable.

The operating system supervises service restart where supported.

After a crash or unexpected shutdown:

- The operating system restarts the service where supported.
- Startup loads and validates active configuration.
- Transaction-journal recovery is performed according to the approved recovery architecture.
- Corrupted configuration follows the explicit recovery procedure.
- Connected interfaces reconnect and refresh cached revisions.
- Unvalidated configuration never becomes authoritative.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact lifecycle modes.
- Transition thresholds.
- Platform-specific start, stop, and restart behavior.
- Exact OS supervision mechanism.
- Exact separation between service and enforcement processes on each platform.

## 3. Logical Service Contract and Platform Adapters

The configuration service has one logical service contract.

Platform-specific adapters translate platform communication into that service boundary.

The logical contract:

- Uses centralized validation.
- Uses explicit authentication and authorization.
- Is independent of platform-specific transport mechanics.

Platform-appropriate communication mechanisms may differ by platform.

Possible communication approaches include local IPC, local HTTP communication, native messaging, or Android-native service communication. These are examples of platform categories, not approved transport selections.

Every communication adapter must authenticate and authorize clients before permitting configuration operations.

Localhost alone is not a security boundary.

An independently installed component must establish an authorized relationship with the relevant configuration service before accessing or modifying its configuration.

This is particularly important for browser extensions, which must not become part of an installation merely because they are installed on the same device.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact IPC mechanisms.
- Exact transport protocols.
- Adapter interfaces.
- Message formats.
- Platform mappings.
- Exact service API signatures and error codes.
- Installation registration, pairing, and discovery mechanisms.

## 4. Configuration Service API Contract

The approved initial logical operations are:

- `getConfiguration()`
- `updateConfiguration()` — an internal complete-configuration update operation for cases such as import or restore. It is not a general interface-facing operation.
- `getServiceStatus()`
- `getRecoveryStatus()`
- `restoreBackup()`
- Change notifications.

`getConfiguration()` must provide the validated authoritative configuration together with its associated persistence revision metadata.

The exact method signatures, arguments, result types, and error codes remain unresolved.

The logical API must not be confused with platform-specific transports.

The service API must enforce authorization before allowing configuration operations.

Backup restoration requires explicit user approval.

Before requesting approval, the service must identify and verify the selected backup and communicate the potential loss of configuration changes made after that backup.

Restoration must not proceed without approval.

A successful restoration must create a new configuration revision:

- The new integer revision must be greater than the latest committed revision.
- A new unique revision ID must be generated.
- Historical revision metadata associated with the selected backup must not replace the current revision metadata.
- Restoration must be committed through the approved transaction mechanism.

Restoration changes the configuration content to an earlier state, but the restoration itself is a new configuration transaction.

## 5. Dedicated Authorized Configuration Commands

Dedicated authorized commands are the interface-facing operations.

`updateConfiguration()` remains an internal service operation for complete-replacement cases such as:

- Import.
- Restore.

Interface-facing operations must use dedicated commands rather than arbitrary partial configuration replacement.

Examples include:

- `addDomain()`
- `removeDomain()`
- `setProtectionMode()`
- `updateSchedule()`

The service applies authorized commands internally and validates the complete resulting configuration before persistence.

The exact command names, payloads, authorization mapping, and error behavior remain unresolved.

## 6. Authentication and Authorization

Authentication and authorization use OS-backed mechanisms where supported.

Approved security constraints:

- Process or component identity must be verified where platform capabilities permit.
- Role-based permissions are required.
- Least-privilege access is required.
- Platform-specific security adapters are required.
- Localhost alone is not a security boundary.
- The service must not automatically trust all local applications.
- Every communication adapter must authenticate and authorize clients before permitting configuration operations.

Initial permission direction:

| Component | Initial permission direction |
|---|---|
| CLI | Read and request authorized configuration changes |
| Dashboard | Read and request authorized configuration changes |
| Browser extension | Read configuration and request authorized changes |
| Enforcement engine | Read-only |

Authentication identifies the requesting client.

Authorization determines whether that client may perform the requested operation.

The permission direction is not a complete authorization matrix.

User approval is a separate requirement for potentially destructive operations, such as restoring a backup.

An authenticated and authorized client must not bypass explicit user approval where the operation requires it.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact OS authentication mechanisms.
- Exact identity model.
- Exact roles and permission matrix.
- Exact platform-specific security adapters.
- Exact command-level authorization rules.

## 7. Single-Instance Configuration Service

One authoritative configuration service instance is active per installation.

Additional launches connect to the existing instance where possible.

Process-level locking prevents competing instances from becoming authoritative owners.

Configuration writes are serialized.

The single-instance requirement protects configuration ownership and prevents competing services from independently coordinating writes.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact duplicate-instance detection.
- Exact process-level locking mechanism.
- Exact stale-lock handling.
- Exact platform-specific enforcement.

## 8. Sequential Writes and Revision Conflict Detection

Configuration writes are sequential.

Revision-based conflict detection is used.

Stale updates are rejected rather than silently overwriting newer configuration.

Each update must identify the revision on which it is based.

The configuration service checks the expected revision before applying the update.

A stale client must retrieve the latest authoritative configuration and resolve its intended change against that state before retrying.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact sequencing mechanism.
- Exact stale-update response.
- Exact conflict-resolution behavior.
- Exact retry behavior.

## 9. Revision Metadata

Persistence revision metadata contains two separate values:

- An integer revision.
- A unique revision ID.

Configuration schema versioning remains separate from persistence revision metadata.

The integer revision supports ordered comparison.

The unique revision ID identifies a particular revision.

Revision metadata is maintained separately from the V1 configuration schema.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact field names.
- Exact generation strategy.
- Exact serialization format.
- Exact comparison rules.
- Exact metadata storage representation.

## 10. Atomic Configuration Transactions

Configuration updates use atomic transactions.

The approved logical update process includes:

1. Verify authorization.
2. Check the expected revision.
3. Apply the requested operation to a copy of the configuration.
4. Validate the complete resulting configuration.
5. Submit the validated candidate and transaction data to the approved lower-level transaction mechanism.
6. Complete persistence and revision commitment according to the journal-controlled transaction protocol.
7. Notify interfaces only after successful transaction commitment.

The transaction journal's durable commit decision is authoritative.

The successful completion of an individual persistence operation does not independently establish that the configuration transaction committed.

If a crash occurs after the journal records its durable commit decision but before all persisted artifacts are reconciled, recovery must complete reconciliation according to that committed decision.

If the durable commit decision was not established, the previous committed configuration remains authoritative.

If a transaction fails before the journal's durable commit decision:

- The previous committed configuration remains authoritative.
- No partial update is exposed as committed configuration.

Active configuration, revision metadata, backups, and journal state must be reconciled according to the journal's durable commit decision during recovery.

### 10.1 Transaction Coordination Boundary

The transaction journal and recovery machinery are lower-level persistence components.

Under the approved incremental implementation sequence:

- Stage 6 implements and tests transaction coordination and recovery independently of the completed configuration service.
- Stage 6 must provide the transaction capabilities required by the later configuration service.
- The lower-level transaction component receives validated persistence operations and transaction data through explicitly defined interfaces.
- Stage 7 integrates the configuration service with the reviewed transaction and recovery components.
- The configuration service must not independently reimplement the journal or its recovery responsibilities.

Responsibility boundaries:

| Component | Responsibility |
|---|---|
| Configuration service | Authorized commands, configuration business rules, expected-revision checks, candidate creation, and complete configuration validation |
| Transaction coordination and recovery component | Transaction execution, journal-controlled commitment, and interrupted-transaction reconciliation |
| Repository | Persistence operations, configuration and revision storage, backups, journal records, and recovery-related storage access |
| Platform adapters | Platform-specific communication, authentication, and authorization integration |

The repository does not become the transaction coordinator or configuration service.

The exact internal component boundaries and interfaces remain subject to implementation design and review.

The exact crash-consistent ordering is not yet approved. It must be formally specified and tested before transaction implementation begins.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact transaction boundary.
- Exact journal state machine.
- Exact commit protocol.
- Exact rollback and reconciliation behavior.
- Exact ordering between configuration, revision metadata, journal, and backup.
- Exact durability guarantees.
- Exact interfaces between the configuration service and transaction component.

## 11. Notifications and Revision Reconciliation

Configuration change notifications are best-effort.

Notifications:

- Occur after successful transaction commitment.
- Signal that configuration may have changed.
- Do not contain or replace authoritative configuration.

Interfaces must retrieve authoritative configuration or revision state from the configuration service.

Revision reconciliation is the fallback mechanism.

Interfaces reconcile through:

- Reconnection checks.
- Periodic revision checks.

Missed notifications must not permanently leave an interface using an outdated cache without an opportunity to reconcile.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact notification transport.
- Exact notification payload.
- Exact reconciliation trigger.
- Exact stale-state behavior.

## 12. Thirty-Second Revision Checks and Backoff

Revision checks begin at an initial 30-second interval.

An immediate revision check occurs on reconnection.

Failed revision checks use exponential backoff.

After successful recovery:

- Normal 30-second revision checks resume.

The 30-second interval is the approved initial interval, not a guarantee that all platforms must use an identical scheduling mechanism.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact scheduling mechanism.
- Exact initial retry delay.
- Exact multiplier.
- Exact maximum delay.
- Exact jitter behavior.
- Exact reset behavior.

## 13. Revision-Aware Interface Caching

Interfaces use revision-aware caching.

Interface caches include:

- The integer revision.
- The unique revision ID.

Cached configuration never becomes authoritative.

Caches may be used for display and offline read-only behavior.

Caches must be reconciled against authoritative revision state when communication becomes available.

A stale cache must not overwrite newer authoritative configuration.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact cache representation.
- Exact invalidation rules.
- Exact stale-state display.
- Exact cache expiration behavior.

## 14. Read-Only Offline Interface Mode

Interfaces may operate in a read-only offline mode.

When the configuration service is unavailable:

- Interfaces may display their last cached configuration.
- Cached configuration may be outdated.
- Cached configuration must not be treated as authoritative.
- Offline interfaces cannot commit configuration changes.
- Offline modifications and deferred synchronization are not supported.

Existing enforcement continues using the last successfully validated configuration.

Configuration-service failure alone does not determine enforcement behavior.

When service connectivity returns, interfaces must reconnect and reconcile cached revision state.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact offline scope.
- Exact stale-state indication.
- Exact re-entry behavior.
- Exact behavior when cached configuration is unavailable.

## 15. Startup and First-Installation Initialization

### 15.1 First Installation

First installation uses explicit initialization.

Defaults are created only during verified first-time initialization.

Missing configuration after initialization must not trigger default recreation.

### 15.2 Initialization Metadata

Initialization metadata is separate from configuration data.

It must:

- Be validated independently.
- Be checked for consistency with active configuration during startup.
- Be protected against accidental modification or deletion.
- Have its integrity verified.

Missing or corrupted initialization metadata causes fail-safe behavior.

Initialization metadata must not be automatically reconstructed.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact initialization sequence.
- Exact metadata fields.
- Exact storage representation.
- Exact initialization verification procedure.
- Exact fail-safe recovery behavior.

## 16. Fail-Safe Service Startup

Configuration-service startup is fail-safe.

Configuration operations must stop when a valid configuration cannot be established.

The service must not:

- Silently create default configuration.
- Silently discard user data.
- Treat unvalidated configuration as authoritative.
- Automatically reconstruct corrupted initialization metadata.

Available data must be preserved where possible.

The service must provide recovery guidance.

Failure cases include:

- Corrupted active configuration without a valid backup.
- Unexpected missing configuration after successful initialization.
- Storage permission failure.
- Corrupted or missing initialization metadata.
- Unresolved or ambiguous transaction recovery.
- Failure to establish a valid authoritative configuration state.

Configuration-service failure alone does not determine enforcement behavior.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact startup failure status.
- Exact user-facing error representation.
- Exact recovery guidance.
- Exact service state while recovery is pending.

## 17. OS-Supervised Restart

The operating system supervises configuration-service restart where supported.

Following an unexpected shutdown:

1. The operating system restarts the service where supported.
2. The service loads persisted state.
3. Configuration, persistence metadata, and journal integrity are checked.
4. Transaction recovery is performed where possible.
5. Active configuration is validated.
6. The service establishes authoritative configuration only after successful validation and reconciliation.
7. Connected interfaces reconnect and refresh cached revisions.

Restart must not bypass startup validation or transaction recovery.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact OS supervision mechanism.
- Exact platform-specific restart policy.
- Exact startup timeout and retry behavior.

## 18. Same-Device and Future Synchronization Scope

Same-device configuration consistency is a V1 requirement.

Connected PriorityX interfaces belonging to the same installation must use its authoritative configuration service and reconcile against authoritative revision state.

Being installed on the same physical device does not automatically make a component part of an installation.

Multiple independent PriorityX installations on the same device are not automatically synchronized or considered one configuration authority.

Independently installed components, including browser extensions, must establish an authorized relationship with the relevant configuration service before accessing its configuration.

Local-network synchronization between separate PriorityX installations is a future capability.

Mandatory cloud synchronization is not planned.

No mandatory accounts, internet connectivity, or telemetry are introduced.

Same-installation consistency, local-network synchronization, and cloud synchronization are separate capabilities.

`UNRESOLVED IMPLEMENTATION DETAIL`

- Exact same-device transport.
- Exact installation registration and pairing mechanism.
- Exact notification and reconciliation mechanism.
- Exact local-network synchronization boundary.
- Exact future conflict-resolution behavior.

## 19. Configuration Ownership and Enforcement Lifecycle

Configuration ownership and enforcement lifecycle are separate.

The configuration service owns configuration state.

Enforcement components own their enforcement lifecycle and consume validated configuration according to platform behavior.

Configuration-service failure does not automatically determine enforcement behavior.

Existing enforcement may continue using the last successfully validated configuration.

The configuration service is not required to remain active merely because enforcement remains active.

## 20. Existing Documentation Conflicts

### 20.1 Configuration Schema Mismatch

Existing `docs/ARCHITECTURE.md` describes a conceptual configuration containing:

```text
schemaVersion
settings
blocklists
domains
schedules
metadata
```

The authoritative V1 schema is:

```text
version
blocklist
protection
schedule
```

Existing architecture wording must be clarified to use the authoritative V1 schema.

Persistence metadata, revision information, initialization state, checksums, backup metadata, and transaction journal records remain separate from the strict V1 configuration object.

### 20.2 Migration Wording

Existing documentation may imply migration occurs during loading.

The approved decisions require:

- V1 loading rejects unsupported schema versions.
- Migration is explicit and separate.

Migration must not be silently performed during validation or loading.

### 20.3 Repository and TextStorage Boundary

Existing architecture documentation proposes:

- `ConfigurationRepository`
- `TextStorage`

The approved decision requires a repository abstraction with JSON initial storage.

The exact need for a separate `TextStorage` port remains unresolved.

Shared core domain logic remains independent of persistence mechanisms.

The repository must support the persistence responsibilities required by the approved architecture without becoming the configuration service or transaction coordinator.

### 20.4 Synchronization Terminology

ADR-016 describes mandatory cloud synchronization as unavailable.

The PRD requires same-device configuration consistency within one installation as V1 and local-network synchronization between separate installations as future scope.

Existing documentation must distinguish:

- Same-device interfaces belonging to the same installation.
- Multiple independent installations on the same device.
- Local-network synchronization between separate installations.
- Mandatory cloud synchronization.

## 21. Remaining Unresolved Implementation Details

The following details remain unresolved:

- Exact configuration-service API and method signatures.
- Exact communication transports.
- Exact adapter interfaces.
- Exact authentication and authorization mechanisms.
- Exact role and permission matrix.
- Exact process-level locking.
- Exact revision metadata representation.
- Exact revision ID generation.
- Exact conflict-response behavior.
- Exact cache representation and stale-state display.
- Exact offline re-entry behavior.
- Exact lifecycle transition thresholds.
- Exact initialization metadata fields.
- Exact startup failure status.
- Exact notification transport.
- Exact reconciliation protocol.
- Exact revision-check scheduling and backoff parameters.
- Exact same-device installation registration and transport.
- Exact interfaces between the configuration service and transaction component.
- Exact local-network synchronization boundary.
- Exact transaction state machine and commit protocol.
- Exact error-code taxonomy.

These items must not be treated as approved implementation decisions.

---

**End of document.**