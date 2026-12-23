# PriorityX Security and Privacy

## 1. Security and privacy goals

PriorityX is local-first and privacy-focused. The system should:

- Work without accounts or mandatory network access.
- Avoid telemetry and analytics.
- Keep configuration on the user's device.
- Make network and file access explicit.
- Validate configuration before use.
- Fail safely without silently disabling protection.
- Preserve the user's control over export, deletion, and backup.

PriorityX is a wellbeing tool, not an enterprise security boundary. It should not be presented as preventing a determined device administrator from changing settings or bypassing filtering.

## 2. Data classification

### Local configuration

Configuration contains domains, blocklists, schedules, and settings. It may reveal browsing interests or restrictions and should be treated as sensitive personal data.

### Derived policy state

Policy decisions and active schedules may reveal which categories or domains are protected. They should remain local.

### Diagnostics

The initial architecture does not require diagnostics. If diagnostics are added, they must be local-only, opt-in, and free of domain or browsing history by default.

### Exported files

An export can contain all local configuration. It must be clearly identified, and the user must decide when and where to share it.

## 3. Privacy boundaries

- No cloud service, account, telemetry, or analytics is mandatory.
- No network request is required for core policy evaluation.
- Built-in list updates must be opt-in and must not send browsing activity.
- The application must not upload domains, policy decisions, schedules, or settings.
- Shared modules must not use a network client.
- Platform adapters must disclose permissions and data access.

The web dashboard, extension, and Android app may have platform-specific storage and permission models. Their privacy statements must describe those mechanisms precisely.

## 4. Threat model

### Relevant threats

- Accidental or malicious modification of configuration.
- A malformed JSON file causing a crash or unsafe policy result.
- Concurrent writes causing lost configuration.
- Malicious domain input causing unexpected behavior.
- A compromised platform adapter altering policy decisions.
- Excessive Android or browser permissions.
- A WebView bridge exposing dangerous native operations.
- An extension permission being broader than necessary.
- Accidental export or disclosure of configuration.
- A stale or compromised built-in list changing behavior.

### Trust boundaries

- **User configuration:** untrusted input that must be validated.
- **Platform APIs:** trusted only within the permissions granted to the application.
- **Shared core:** trusted domain logic with no platform capability.
- **Platform adapters:** trusted to translate API events correctly.
- **Built-in list data:** trusted data but still validated and versioned.
- **Exports/imports:** untrusted input until schema and content validation succeeds.

## 5. Security controls

### Configuration validation

- Validate schema version and all fields.
- Reject unknown versions with an explicit error.
- Reject malformed domains and schedules.
- Use allowlisted fields for imports.
- Do not silently repair invalid configuration.

### Safe persistence

- Write to a temporary file in the same directory.
- Flush where supported.
- Atomically rename where supported.
- Preserve a backup when replacement fails.
- Validate before save and after load.
- Detect and report corruption.

Atomic file replacement is platform-dependent. The adapter must describe its guarantee and avoid claiming stronger durability than the platform provides.

### Safe policy evaluation

- Apply deny-by-default only when the configuration explicitly requires it.
- Keep policy decisions deterministic.
- Do not allow malformed schedules to produce an active policy.
- Do not catch and ignore policy errors.

### Least privilege
- Return a reason for every decision.

- Request only the permissions needed by the selected platform mechanism.
- Keep browser permissions limited to required hosts or active-tab behavior.
- Keep Android bridge methods narrowly scoped.
- Do not request broad storage, network, or accessibility permissions without a documented need.

### WebView and bridge safety

- Expose only explicit, allowlisted commands.
- Validate every JavaScript-to-native argument.
- Avoid passing arbitrary URLs or shell commands to native code.
- Do not expose filesystem paths or unrestricted command execution.
- Treat WebView content as untrusted.
- Use secure WebView settings appropriate to the selected Android API.

### Extension safety

- Keep the extension manifest minimal.
- Avoid broad host permissions unless filtering requires them.
- Validate the configuration and policy input before request interception.
- Do not execute imported configuration as code.
- Keep extension UI and background data boundaries clear.

## 6. Failure behavior

The system should fail safely and visibly:

- A corrupt configuration must not be overwritten automatically.
- A failed save must return an error and preserve the prior file when possible.
- A malformed policy input must produce an error, not an allow decision.
- A platform adapter failure must be surfaced to the user.
- A list loading failure must not silently disable protection.

If a platform requires a fail-open or fail-closed choice, the choice must be explicit and documented. The default for a malformed configuration should not be to allow traffic without warning.

## 7. Data lifecycle

### Creation

- Create defaults from a versioned schema.
- Do not collect identifiers or analytics.

### Use

- Keep configuration in memory only as long as needed.
- Avoid logging domains or policy decisions.

### Backup and export

- Export only on user request.
- Label exported files as potentially sensitive.
- Prefer a format that is easy to inspect and validate.

### Deletion

- Provide a clear mechanism for deleting local configuration.
- Explain whether platform storage or browser data is also removed.
- Do not retain hidden copies beyond documented backups.

### Migration

- Back up before schema migration.
- Validate the migrated result.
- Never silently discard unknown fields.

## 8. Security review checkpoints

Before each interface implementation:

1. Review required permissions.
2. Review storage and export behavior.
3. Review all trust boundaries.
4. Review the failure mode.
5. Review logging and diagnostics.
6. Run targeted tests for malformed input and persistence failures.

Before Android filtering:

- Validate the selected enforcement mechanism.
- Review VPN or accessibility permission UX.
- Review WebView bridge exposure.
- Test lifecycle and process-death behavior.

Before browser-extension filtering:

- Review manifest permissions.
- Test request interception on supported browsers.
- Validate private/incognito behavior.
- Confirm that no browsing data leaves the browser.

## 9. Known limitations

- Local configuration can be read or changed by a user with device access.
- PriorityX cannot prevent a determined administrator from disabling OS-level controls.
- A browser extension cannot control traffic outside its browser profile.
- Android filtering depends on platform and OEM behavior.
- Static adult-content lists cannot guarantee complete coverage.
- Local-first data has no cloud recovery unless the user creates a backup.
