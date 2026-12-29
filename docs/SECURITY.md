# PriorityX Security and Privacy

## 1. Security and privacy goals

PriorityX is a local-first, privacy-focused digital wellbeing and internet access-control product.

The system should:

- Work without mandatory accounts, cloud services, or external network access.
- Avoid telemetry, analytics, and unnecessary data collection.
- Keep authoritative configuration on the user's device.
- Make network, filesystem, and platform access explicit.
- Validate configuration before accepting or using it.
- Protect configuration integrity across updates and interrupted transactions.
- Make recovery behavior explicit and prevent silent configuration replacement.
- Preserve user control over configuration, export, deletion, and backup restoration.
- Request only the permissions required by the selected platform implementation.
- Keep enforcement and configuration-management failure behavior separate.

PriorityX is a wellbeing tool, not an enterprise security boundary.

It must not be presented as preventing a determined device administrator or sufficiently privileged user from changing settings, disabling enforcement, or bypassing filtering.

Security claims must reflect actual implementation and verified platform behavior.

## 2. Data classification

### 2.1 Local configuration

Configuration contains:

- Domains and blocklists.
- Protection settings.
- Schedule definitions.
- Other explicitly approved configuration fields.

This information may reveal browsing interests, restrictions, or personal habits.

It must be treated as sensitive personal data and kept within the authorized local installation.

Access must be limited to components and processes that require it.

### 2.2 Persistence metadata

Persistence metadata may contain:

- Integer configuration revisions.
- Unique revision identifiers.
- Initialization metadata.
- Integrity checksums.
- Backup metadata.
- Transaction journal records.

Although this metadata does not necessarily contain browsing history, it can reveal configuration changes, installation state, and recovery activity.

It must receive appropriate integrity and access protections.

Persistence metadata is separate from the strict V1 configuration schema.

### 2.3 Derived policy state

Policy decisions, active schedules, and cached configuration may reveal which domains or categories are restricted.

Derived state must remain local.

It should not be transmitted to external services or unnecessarily retained.

### 2.4 Diagnostics

The initial architecture does not require a remote diagnostics service.

If diagnostics are introduced, they must:

- Be local-only by default.
- Be opt-in where appropriate.
- Avoid recording domains and browsing history.
- Avoid exposing configuration contents.
- Avoid unnecessary identifiers.
- Clearly document what information is collected and retained.

Diagnostic messages should identify error categories without unnecessarily exposing sensitive input.

### 2.5 Backups and exported files

Backups and exports may contain the complete local configuration.

They must be treated as sensitive data.

Users must be informed that exported files can reveal their configured restrictions and preferences.

Export operations must be explicit and must not silently transmit data.

## 3. Privacy and security boundaries

### 3.1 Local-first operation

- No cloud service or account is mandatory.
- No telemetry or analytics is required.
- Core policy evaluation must not require network access.
- Configuration must not be uploaded to external services.
- Browsing activity must not be transmitted to PriorityX services.
- Shared core modules must not contain network clients.
- Platform adapters must disclose relevant permissions and data access.

Optional future functionality must preserve these principles unless a separately approved product decision changes them.

### 3.2 Configuration authority

The configuration service is the authoritative configuration owner for one PriorityX installation.

Authorized interfaces belonging to that installation must obtain configuration and request changes through the approved service boundary.

Interfaces must not:

- Bypass service authorization.
- Directly modify authoritative repository files.
- Establish independent authoritative configuration copies.
- Treat temporary caches as authoritative.
- Overwrite newer configuration using stale cached state.

Same-device consistency applies to authorized interfaces belonging to the same installation.

Independent PriorityX installations on the same device are not automatically trusted or synchronized.

### 3.3 Authorization boundaries

Configuration access must follow least-privilege principles.

The approved architecture requires:

- Authorized configuration reads.
- Authorized configuration-change requests.
- Expected-revision checks for updates.
- Serialized configuration changes.
- Platform-backed identity verification where supported.
- Explicit handling of unauthorized requests.

The exact authentication and authorization mechanisms depend on platform capabilities.

Localhost communication alone must not be treated as proof of authorization.

The system must not assume that every local process is trusted.

### 3.4 Platform boundaries

The dashboard, browser extension, CLI, and Android application have different security models.

Their storage, permissions, communication, and lifecycle behavior must be documented separately.

A platform adapter must not receive broader permissions simply because another platform requires them.

The shared core must remain free of platform capabilities.

## 4. Threat model

### 4.1 Relevant threats

PriorityX should account for:

- Accidental or malicious configuration modification.
- Malformed JSON causing crashes or incorrect behavior.
- Unexpected configuration properties bypassing validation.
- Concurrent updates causing lost configuration.
- Stale interfaces overwriting newer revisions.
- Interrupted persistence operations leaving inconsistent artifacts.
- Corrupted or manipulated transaction journals.
- Invalid or tampered backup files.
- Malicious domain input causing unexpected policy behavior.
- Unauthorized local processes accessing configuration.
- A compromised platform adapter altering policy decisions.
- Excessive Android or browser permissions.
- A WebView bridge exposing dangerous native operations.
- Extension permissions being broader than necessary.
- Accidental export or disclosure of configuration.
- A compromised or stale built-in list changing behavior.
- Failure to preserve the last committed configuration during an unsuccessful update.

### 4.2 Trust boundaries

**User configuration**

Treat configuration as untrusted until complete schema validation succeeds.

**Configuration-service clients**

Treat client requests as untrusted until authorization, input validation, and revision checks succeed.

**Platform APIs**

Trust only within the capabilities and permissions granted to the application. Platform APIs must not be assumed to provide stronger guarantees than their documented behavior.

**Shared core**

Treat shared domain logic as trusted application code with no platform capabilities.

**Platform adapters**

Trust adapters to translate platform events correctly, but validate their inputs and outputs at component boundaries.

**Repository and storage**

Treat persisted files and metadata as potentially corrupted or modified.

**Transaction journal**

Treat journal records as security-sensitive recovery state. Invalid or inconsistent journal data must not be silently ignored.

**Built-in list data**

Validate and version list data before use. A trusted distribution source does not eliminate the need for validation.

**Imports and exports**

Treat imported configuration as untrusted until authorization, format, schema, and content validation succeed.

## 5. Security controls

### 5.1 Configuration validation

The configuration model must follow the approved strict V1 schema.

Controls include:

- Validate the schema version.
- Validate every required field.
- Reject missing properties.
- Reject unexpected properties.
- Reject unsupported configuration versions.
- Validate domains and schedule definitions.
- Validate complete configuration objects rather than isolated fields alone.
- Avoid silent repair or default substitution.
- Validate imported configuration before accepting it.

The V1 configuration has exactly the approved top-level fields:

- `version`
- `blocklist`
- `protection`
- `schedule`

Nested objects also enforce exact property sets.

Unknown fields must be rejected rather than silently preserved or discarded.

The public core configuration API consists of:

- `createDefaultConfiguration()`
- `validateConfiguration(configuration)`

Internal validation helpers must not be exposed unnecessarily.

### 5.2 Authorized configuration operations

All authoritative configuration changes must pass through the configuration service.

Security controls include:

- Authenticate or identify the requesting component using available platform capabilities.
- Authorize the requested operation.
- Validate operation arguments.
- Require the expected configuration revision.
- Reject stale updates.
- Serialize configuration changes.
- Validate the complete candidate configuration.
- Persist changes through approved transaction infrastructure.
- Publish change notifications only after a successful commit.

Interfaces must not gain unrestricted access to the repository.

The internal full-configuration update operation must not become an unrestricted public interface.

Dedicated configuration commands should be preferred for ordinary changes.

### 5.3 Safe persistence

Persistence must follow the approved transaction architecture.

Controls include:

- Validate candidate configuration before persistence.
- Use restrictive storage permissions where supported.
- Write temporary files in the appropriate storage location.
- Use atomic replacement where supported.
- Read back and verify candidate data.
- Create and verify required backups.
- Maintain revision metadata separately from configuration data.
- Maintain transaction journal integrity.
- Preserve the last committed configuration.
- Detect and report corruption.
- Avoid claiming durability guarantees beyond actual platform capabilities.

Atomic replacement of an individual file does not guarantee consistency across configuration, revision metadata, backups, and journal records.

The transaction journal and approved recovery protocol are responsible for resolving interrupted multi-artifact operations.

The exact journal state machine and commit protocol must follow their separately approved design. Security documentation must not invent a different protocol.

### 5.4 Integrity protection

SHA-256 checksums are used to detect accidental corruption and unexpected changes to persisted data.

Checksums may protect:

- Configuration data.
- Revision metadata.
- Initialization metadata.
- Backup metadata.
- Transaction journal records.

A checksum does not prove authenticity when an attacker can modify both the data and its checksum.

SHA-256 integrity checks must not be presented as protection against a privileged attacker.

Operating-system permissions and process authorization remain primary V1 access controls.

### 5.5 Backup protection

The persistence architecture requires:

- Immediate backup verification after creation.
- Re-verification before restoration.
- Retention of up to five recent valid backups.
- Preservation of artifacts needed by unresolved transactions.
- Protection against cleanup operations deleting active or recovery-critical data.

If required backup creation or verification fails, the configuration update must not be accepted.

A backup cleanup failure must not invalidate an already committed configuration.

Backup restoration requires explicit user approval.

Restoration must use the approved transaction mechanisms and create a new monotonically increasing revision and unique revision identifier.

### 5.6 Safe policy evaluation

Policy evaluation must:

- Use deterministic domain and schedule logic.
- Validate inputs before relying on them.
- Return explicit decisions and reasons.
- Avoid hidden network dependencies.
- Avoid silently ignoring evaluation errors.
- Prevent malformed schedules from being treated as valid active restrictions.
- Keep platform enforcement behavior separate from policy calculation.

A policy evaluation error must be surfaced to the relevant enforcement adapter.

The adapter must apply its documented safety policy rather than silently converting every error into an allow decision.

### 5.7 Least privilege

Each component should receive only the permissions required for its responsibilities.

Examples:

- CLI processes should not receive unrestricted access to configuration storage when service-mediated operations are sufficient.
- Dashboard communication should be limited to its authorized configuration-service interface.
- Browser extension permissions should be limited to the functionality required for filtering and management.
- Android permissions should be justified by the selected enforcement mechanism.
- WebView bridges should expose narrowly scoped operations.
- Enforcement components should not receive configuration-write privileges.

Broad filesystem, network, accessibility, or host permissions must have documented justification.

### 5.8 WebView and bridge safety

Where Android uses a WebView bridge:

- Expose only explicit, allowlisted commands.
- Validate every JavaScript-to-native argument.
- Validate data returned to JavaScript.
- Avoid passing arbitrary URLs or shell commands to native code.
- Do not expose unrestricted filesystem access.
- Do not expose unrestricted command execution.
- Treat WebView content as untrusted.
- Restrict navigation to approved destinations.
- Use secure WebView settings appropriate to the selected Android API.
- Keep configuration-service authorization outside unrestricted JavaScript control.

The bridge must not become an alternative route around the configuration service.

### 5.9 Extension safety

The browser extension must:

- Keep its manifest permissions minimal.
- Avoid unnecessary host permissions.
- Validate configuration and policy inputs.
- Keep request interception in extension background code.
- Avoid executing imported configuration as code.
- Keep extension UI and background responsibilities separate.
- Use authorized configuration-service communication.
- Treat local extension storage as temporary, non-authoritative cache.
- Reconcile cached configuration using revision metadata.
- Never use stale cached state to overwrite authoritative configuration.

Private and incognito behavior must be explicitly reviewed for each supported browser.

## 6. Failure behavior

PriorityX must fail visibly and according to explicit component-specific safety policies.

Failure behavior must distinguish configuration management, persistence, policy evaluation, and enforcement.

### 6.1 Configuration validation failure

- Reject malformed configuration.
- Do not silently repair it.
- Do not automatically recreate defaults after initialization.
- Do not treat invalid configuration as committed.
- Return a structured error.
- Preserve available evidence needed for recovery.

### 6.2 Configuration-service failure

A configuration-service failure prevents normal authoritative configuration operations.

When the service is unavailable:

- Interfaces must not perform direct repository writes.
- Interfaces may display previously cached configuration as stale.
- Interfaces must not accept offline configuration changes.
- Deferred configuration writes must not be queued.
- Reconnection must trigger authoritative revision reconciliation.

A configuration-service failure does not automatically require enforcement to stop.

Enforcement may continue using the last successfully validated configuration according to its separate safety policy.

### 6.3 Persistence failure

A persistence failure must not be reported as a successful configuration update.

The system must:

- Preserve the last committed configuration where possible.
- Follow the approved transaction recovery protocol.
- Preserve unresolved journal and recovery artifacts.
- Avoid exposing uncommitted candidates as authoritative configuration.
- Stop affected configuration operations when recovery is ambiguous.

### 6.4 Transaction recovery failure

If transaction artifacts establish an unambiguous outcome, automatic reconciliation may proceed according to the approved journal protocol.

If the outcome cannot be established safely:

- Stop affected configuration operations.
- Preserve relevant artifacts.
- Report the recovery problem.
- Require user intervention where appropriate.

Automatic transaction reconciliation is different from restoring an older backup.

Older-backup restoration requires explicit user approval.

### 6.5 Policy evaluation failure

Malformed policy input or an evaluation error must produce an explicit failure result.

The enforcement adapter must not silently convert the error into a normal allow decision.

Its response must follow the documented enforcement safety policy.

### 6.6 Enforcement failure

Enforcement failure is distinct from configuration-service failure.

A configuration service may remain operational while a platform enforcement component fails.

Likewise, enforcement may remain active while configuration management is unavailable.

Each platform must explicitly document its behavior when:

- Enforcement cannot initialize.
- The last validated configuration is unavailable.
- The enforcement component unexpectedly terminates.
- Required platform permissions are revoked.
- The platform denies a filtering operation.

The product must not claim universal fail-open or fail-closed behavior across platforms.

### 6.7 Built-in list loading failure

A built-in list loading failure must be reported.

The system must not silently claim that protection is active when required list data is unavailable.

Any fallback behavior must be explicitly documented and tested.

## 7. Data lifecycle

### 7.1 Creation and initialization

- Create defaults only during verified first-install initialization or explicit initialization.
- Validate the generated default configuration.
- Keep initialization metadata separate from configuration data.
- Do not collect user identifiers or analytics.
- Do not treat missing configuration after initialization as a new installation.
- Do not silently reconstruct missing or corrupted initialization metadata.

Initialization must follow the approved configuration-service and persistence architecture.

### 7.2 Use

- Keep configuration in memory only as long as needed.
- Avoid logging domains or policy decisions.
- Avoid unnecessary copies of configuration data.
- Keep temporary cache data non-authoritative.
- Protect configuration access through the authorized service boundary.
- Avoid transmitting browsing activity or configuration contents.

### 7.3 Backup and export

Backups are part of the approved persistence architecture.

They must be:

- Created and verified according to the transaction protocol.
- Protected by appropriate storage permissions.
- Retained according to the approved retention policy.
- Preserved when required for unresolved transaction recovery.

The retention target is up to five recent valid backups.

Export functionality, when implemented, must:

- Require explicit user action.
- Identify the exported file as potentially sensitive.
- Validate the export format.
- Avoid automatic external transmission.
- Explain where the file is saved.

Export format and detailed import/export behavior remain subject to their respective product decisions.

### 7.4 Deletion

PriorityX must provide a clear mechanism for deleting local configuration.

Deletion behavior must explain:

- Which configuration files are removed.
- Whether backups are removed.
- Whether transaction and recovery artifacts are removed.
- Whether browser extension storage is affected.
- Whether Android application data is affected.
- Whether operating-system-level enforcement state requires separate cleanup.

Deletion must not accidentally remove unresolved recovery artifacts while an active installation still depends on them.

A complete uninstall or explicit data-removal operation must define how all PriorityX-owned storage is handled.

PriorityX must not retain undocumented hidden copies.

### 7.5 Migration

The V1 configuration schema is strict.

Unsupported versions and unexpected properties must be rejected.

Future migrations must:

- Support only explicitly approved source versions.
- Validate the source format.
- Preserve the original configuration until the migration is safely committed.
- Create and verify required backups.
- Validate the complete migrated configuration.
- Follow transaction and recovery requirements.
- Document migration failures and recovery behavior.

Persistence revision metadata is separate from the configuration schema version.

A configuration migration must not confuse schema-version changes with revision changes.

No speculative migration framework should be introduced before an actual migration requirement exists.

## 8. Security review checkpoints

Security review is required throughout implementation.

### 8.1 General review

Before approving an implementation stage:

1. Review changed trust boundaries.
2. Review authorization requirements.
3. Review storage and data-access behavior.
4. Review error and failure handling.
5. Review logging and diagnostics.
6. Test malformed and unexpected input.
7. Review dependency and permission changes.
8. Verify that the implementation matches approved architecture documents.

### 8.2 Configuration-service review

Before approving configuration-service implementation:

- Verify configuration ownership.
- Verify client authorization.
- Verify expected-revision enforcement.
- Verify serialized update behavior.
- Verify that interfaces cannot bypass the service.
- Verify that stale configuration cannot overwrite newer state.
- Verify that notifications do not become the sole consistency mechanism.

### 8.3 Persistence and recovery review

Before approving persistence implementation:

- Verify repository boundaries.
- Review atomic replacement guarantees.
- Review backup creation and verification.
- Review metadata integrity.
- Review journal integrity.
- Test interrupted transactions.
- Test ambiguous recovery.
- Test backup restoration.
- Verify that unresolved recovery artifacts are preserved.
- Verify that recovery does not silently create defaults.

### 8.4 Android review

Before Android filtering:

- Validate the selected enforcement mechanism.
- Review permission UX.
- Review Android service lifecycle.
- Review process-death and restart behavior.
- Review WebView bridge exposure where applicable.
- Test device and OEM differences.
- Verify that Android enforcement failure behavior is explicit.

### 8.5 Browser-extension review

Before browser-extension filtering:

- Review manifest permissions.
- Test request interception in supported browsers.
- Validate private/incognito behavior.
- Review extension storage and cache handling.
- Verify configuration-service authorization.
- Confirm that browsing activity and configuration data do not leave the browser through undocumented mechanisms.

### 8.6 Privacy review

Before introducing a new external integration or data collection capability:

- Document the exact data involved.
- Document why the data is needed.
- Identify where the data is stored.
- Identify whether it leaves the device.
- Define retention and deletion behavior.
- Require an explicit product decision before introducing mandatory external services.

## 9. Known limitations

- Local configuration can be read or changed by a user with sufficient device access.
- PriorityX cannot prevent a determined administrator from disabling operating-system-level controls.
- SHA-256 checksums detect corruption but do not independently establish authenticity.
- Filesystem atomic replacement does not guarantee complete multi-file transaction consistency or power-loss durability.
- Actual persistence guarantees depend on the selected platform and storage APIs.
- A browser extension cannot control traffic outside its supported browser environment.
- Android filtering depends on the selected enforcement mechanism, platform capabilities, and OEM behavior.
- Static adult-content lists cannot guarantee complete coverage.
- A local-first installation does not automatically provide cloud recovery.
- Backup recovery depends on valid available backups and intact recovery metadata.
- Independent PriorityX installations do not automatically share configuration.
- Local-network synchronization between separate installations is not a V1 capability.
- Browser extension storage is not an authoritative configuration repository.
- Enforcement behavior during service outages and platform failures must be defined separately for each supported platform.
- PriorityX cannot guarantee that every website or application will be filtered under every operating-system or browser configuration.

The product must communicate these limitations honestly and avoid claims that exceed verified implementation capabilities.