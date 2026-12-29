# PriorityX Development Guide

## 1. Development principles

PriorityX development follows these principles:

- Keep the shared core platform-neutral.
- Maintain clear separation between domain logic, application services, configuration management, transaction coordination, repositories, and platform adapters.
- Prefer explicit modules and narrow interfaces over speculative abstraction.
- Add dependencies only when a concrete requirement justifies them.
- Keep feature work incremental, independently testable, and reviewable.
- Document assumptions and platform limitations that have not yet been verified.
- Validate external input at appropriate trust boundaries.
- Avoid hidden state, implicit persistence, and silent fallback behavior.
- Preserve the approved architecture and previously accepted decisions.
- Do not proceed to a dependent implementation stage until the current stage has been reviewed and approved.

Implementation reports are not sufficient evidence of correctness. Tests, source inspection, and relevant platform validation must support completion claims.

## 2. Repository setup

PriorityX uses a monorepo with npm workspaces for JavaScript packages.

The root package manages shared JavaScript development tooling and scripts.

The repository currently targets:

- Node.js 22 or later.
- npm 10 or later.
- JavaScript ES Modules.
- Jest for JavaScript testing.
- Webpack for web-dashboard bundling.

The root package should define:

- `private: true`
- npm workspaces for applicable JavaScript packages.
- Root test scripts.
- Package-specific test scripts where appropriate.
- Lint and build scripts as the corresponding tooling is introduced.
- A Node.js engine requirement.

The Android application is managed through Gradle and should not be forced into npm workspaces.

### Dependency rules

Dependencies should be introduced only when a concrete implementation requirement exists.

Current architectural expectations include:

- Jest for JavaScript testing.
- Webpack for dashboard bundling.
- Standard JavaScript JSON parsing and serialization.
- Platform APIs for filesystem and browser integration.

A command parser, UI framework, database driver, or additional abstraction must have a documented justification before introduction.

Documentation-only work should not introduce unnecessary runtime dependencies.

## 3. Package rules

### `packages/core`

Responsibilities:

- Contains platform-neutral domain logic.
- Contains pure application services.
- Contains the approved configuration model and validation.
- Uses JavaScript ES Modules.
- Exposes a deliberate public package API.
- Provides focused unit and integration tests.

Restrictions:

- No Node.js filesystem imports.
- No browser globals or DOM dependencies.
- No WebExtensions APIs.
- No Android SDK or WebView dependencies.
- No database drivers.
- No platform-specific persistence implementation.
- No authoritative configuration-service implementation tied to a particular platform.

The core must remain independently testable.

### `packages/cli`

Responsibilities:

- Owns Node.js-specific CLI integration.
- Owns command parsing and interactive user experience.
- Communicates with the authoritative configuration service through an authorized client.
- Converts user commands into supported configuration-service operations.
- Formats results and returns documented exit codes.

Restrictions:

- Must not access the authoritative repository directly.
- Must not bypass configuration-service authorization.
- Must not independently write configuration files.
- Must not claim OS-wide enforcement without a separately implemented and approved mechanism.

### `packages/web-dashboard`

Responsibilities:

- Uses HTML, CSS, and vanilla JavaScript.
- Uses Webpack for bundling.
- Owns dashboard UI and presentation logic.
- Communicates with the authorized configuration service.
- Displays configuration, service status, and relevant errors.

Restrictions:

- Must not maintain an independent authoritative configuration.
- Must not use browser storage as an alternative authoritative configuration repository.
- Must not imply that the dashboard itself performs filtering.

Temporary presentation state and non-authoritative cache data may be stored locally when justified.

The deployment and communication mechanism between the dashboard and configuration service must be explicitly defined.

### `packages/browser-extension`

Responsibilities:

- Owns the WebExtensions manifest and browser integration.
- Owns request interception and extension lifecycle.
- Uses shared policy evaluation where technically supported.
- Obtains configuration through an authorized relationship with the configuration service.
- Maintains temporary revision-aware configuration cache data where necessary.

Restrictions:

- Must not establish independent authoritative configuration storage.
- Must not independently modify authoritative configuration.
- Must not treat stale cache data as authoritative.
- Must not place browser-specific request interception inside the shared core.

Browser permissions and supported-browser behavior must be validated against the selected browser and manifest version.

### `packages/android`

Responsibilities:

- Uses Kotlin and Gradle.
- Owns Android-specific UI, permissions, lifecycle, and platform integration.
- Implements the approved Android configuration-service relationship.
- Uses Android app-private storage for applicable local persistence.
- Implements the selected Android enforcement mechanism.

Restrictions:

- Must not share Android enforcement code with the browser extension.
- Must not introduce unrestricted JavaScript-to-native interfaces.
- Must not bypass configuration-service authorization.
- Must not assume that a WebView is required for all Android functionality.

A JavaScript bridge may be used where it provides a concrete benefit, but its scope must remain narrow and validated.

The Android enforcement mechanism and exact configuration-service implementation remain subject to their respective design decisions.

## 4. Dependency direction and component boundaries

The approved logical dependency direction is:

```text
Delivery Interfaces
        |
        v
Platform Adapters
        |
        v
Configuration Service
        |
        v
Transaction Coordination
        |
        v
Repository Contract
        |
        v
Platform Storage
```

The shared core supplies domain logic and pure application services to appropriate components.

### Dependency rules

- Domain modules must not depend on application services.
- Application services must not depend on concrete platform adapters.
- Configuration-service operations must use approved domain and application logic.
- The configuration service must not bypass transaction coordination for authoritative updates.
- Transaction coordination must use repository contracts rather than platform-specific storage details.
- Repositories must not become configuration services or transaction coordinators.
- Interfaces must not directly manipulate authoritative persistence files.
- Platform adapters must not redefine shared policy semantics.
- Shared core packages must not import platform-specific packages.

### Responsibility separation

**Shared core**

Owns domain rules, pure application operations, and the configuration model.

**Configuration service**

Owns authoritative configuration state for one installation, authorization of configuration operations, expected-revision checks, and coordination of changes.

**Transaction coordination**

Owns transaction execution, journal handling, and recovery mechanisms according to the approved persistence design.

**Repository**

Provides the persistence operations required by transaction infrastructure.

**Platform storage adapters**

Implement filesystem, Android storage, or other platform-specific persistence operations.

These responsibilities must not be collapsed into one component merely to reduce the number of files.

## 5. Coding conventions

### JavaScript

- Use ES Modules (`import` and `export`).
- Prefer named exports for reusable modules.
- Use explicit package entry points and export maps.
- Prefer pure functions for domain logic.
- Pass current time explicitly or through an approved clock port.
- Avoid hidden global state.
- Use descriptive names for domain concepts and operations.
- Keep modules focused on a clear responsibility.

### Validation and errors

- Validate untrusted input at the appropriate boundary.
- Use structured error classes or error codes for expected failures.
- Return predictable application and service outcomes.
- Avoid broad catches that hide failures.
- Do not silently substitute defaults when configuration is missing or invalid.
- Do not report persistence success before the approved transaction has committed.

### Comments

Comments should explain:

- Non-obvious constraints.
- Security-sensitive behavior.
- Important trade-offs.
- Platform-specific limitations.
- Reasons for decisions that may otherwise appear unusual.

Avoid comments that merely repeat what the code already communicates.

### Formatting

Formatting and linting rules should be consistent across the repository.

A formatter or linter should be introduced when its value justifies the dependency and configuration overhead.

Formatting changes should not be mixed unnecessarily with unrelated behavioral changes.

## 6. Testing strategy

Use Jest for JavaScript tests.

Tests should be organized around component responsibilities and the approved implementation stages.

### 6.1 Shared core unit tests

Cover:

- Hostname normalization and validation.
- Blocklist operations.
- Exact-host and subdomain matching.
- Policy evaluation.
- Schedule evaluation.
- Strict configuration validation.
- Default configuration creation.
- Pure application-service behavior.
- Structured success and failure results.

Domain and application tests should use deterministic inputs.

Time-dependent behavior must use explicit time values or fake clocks.

### 6.2 Configuration-service tests

Cover:

- Configuration reads.
- Authorized and unauthorized operations.
- Dedicated configuration commands.
- Expected-revision checks.
- Sequential update behavior.
- Revision and revisionId handling.
- Service status.
- Recovery status.
- Best-effort notifications.
- Client reconciliation after missed notifications.
- Failure behavior when persistence is unavailable.

### 6.3 Persistence tests

Cover:

- Repository contract behavior.
- JSON serialization and parsing.
- Full configuration validation before persistence.
- Temporary file handling.
- Atomic replacement where supported.
- Backup creation and immediate verification.
- Backup retention.
- Revision metadata integrity.
- Transaction journal integrity.
- Transaction coordination.
- Interrupted-transaction recovery.
- Explicit backup restoration.
- Preservation of unresolved recovery artifacts.
- Storage permission failures.
- Corruption and malformed data.

Failure and crash scenarios must be tested against the approved transaction protocol.

Atomic replacement tests must not be treated as proof of complete multi-file transactional consistency.

### 6.4 Interface tests

Cover:

- CLI command-to-service request mapping.
- CLI interactive request mapping.
- Dashboard controller-to-service behavior.
- Extension configuration-service communication.
- Extension cache reconciliation.
- Stale revision handling.
- Authorization failures.
- Structured error presentation.

Interfaces should use fake service clients where appropriate.

They must not require direct repository access for ordinary configuration operations.

### 6.5 Platform tests

Android:

- JVM tests for suitable application and adapter logic.
- Instrumented tests where Android APIs require a real runtime.
- Manual device or emulator validation for permissions and lifecycle behavior.

Browser extension:

- Test request interception in supported browsers.
- Validate manifest permissions.
- Validate background lifecycle behavior.
- Test stale and unavailable configuration scenarios.

Dashboard:

- Test controllers and UI behavior where useful.
- Validate actual service communication in the selected deployment environment.

### 6.6 Test isolation

Tests should:

- Use temporary directories for filesystem operations.
- Use fake clocks where appropriate.
- Use fake repositories or storage adapters for isolated service tests.
- Avoid real network requests unless an explicit integration test requires them.
- Avoid relying on real browsing history or user data.
- Clean up temporary test artifacts.

A passing unit-test suite does not establish that platform enforcement works. Platform-specific claims require platform-specific evidence.

## 7. Suggested validation commands

Root scripts should expose consistent commands as the corresponding packages and tooling are implemented.

Expected command examples:

```bash
npm test
npm run test:core
npm run test:cli
npm run lint
npm run build:web
npm audit
```

The exact scripts must reflect actual package configuration.

Do not add scripts that point to nonexistent packages or tasks.

Android validation should use appropriate Gradle commands, for example:

```bash
./gradlew test
```

Additional instrumented or device tests should be introduced when the Android implementation requires them.

### Validation expectations

Before submitting an implementation stage:

1. Run targeted tests.
2. Run the relevant package test suite.
3. Run broader tests when integration behavior may be affected.
4. Run lint and build checks where configured.
5. Review dependency and security changes.
6. Inspect the Git diff.
7. Record actual command output and unresolved failures.

A test report must distinguish tests actually executed from tests merely planned.

## 8. Local JSON persistence

JSON is the initial configuration storage format.

It must be implemented behind the approved repository contract.

The repository provides persistence capabilities. It does not own configuration authorization, transaction coordination, or recovery decisions.

### 8.1 Repository responsibilities

The initial JSON repository should support the operations required by the approved transaction infrastructure.

Its responsibilities include:

- Reading stored configuration data.
- Writing or replacing stored data when requested by transaction infrastructure.
- Returning explicit storage and parsing failures.
- Respecting platform-specific storage constraints.
- Avoiding hidden repair or migration behavior.

The exact contract must be defined before implementation.

### 8.2 Transaction responsibilities

The approved persistence architecture requires:

- Candidate configuration validation.
- Backup creation and verification.
- Temporary-file writing and read-back verification.
- Atomic replacement where supported.
- Revision metadata handling.
- Transaction journal handling.
- Recovery after interrupted operations.

These responsibilities must follow the approved transaction design.

A repository implementation must not independently invent a different transaction protocol.

### 8.3 Storage failure behavior

- Invalid configuration must not be persisted as authoritative.
- A failed write must not be reported as successful.
- Corrupted configuration must not trigger silent default recreation.
- Required backup creation or verification failure must prevent an update from being accepted.
- Backup cleanup failure must not invalidate an already committed configuration.
- Unresolved recovery artifacts must be preserved.
- Ambiguous recovery must stop affected configuration operations.

### 8.4 Future storage implementations

SQLite may be considered if JSON becomes insufficient.

Any future repository implementation must:

- Respect the repository contract.
- Preserve the strict V1 configuration model.
- Preserve revision and revisionId requirements.
- Respect transaction and recovery requirements.
- Be justified through concrete performance, reliability, or maintenance needs.

Changing storage technology does not automatically eliminate the need for authorization or transaction design.

## 9. Configuration and migrations

### 9.1 Strict V1 configuration

The authoritative V1 configuration has this structure:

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

The schema is strict at every level.

The top-level object must contain exactly:

- `version`
- `blocklist`
- `protection`
- `schedule`

The `protection` object must contain exactly:

- `mode`
- `enabled`

The `schedule` object must contain exactly:

- `enabled`
- `periods`

Each schedule period must contain exactly:

- `days`
- `start`
- `end`

Missing properties and unexpected properties must be rejected.

Unknown fields must not be silently preserved or discarded.

### 9.2 Configuration validation

Configuration validation must cover the complete configuration object.

The public core configuration API is limited to:

- `createDefaultConfiguration()`
- `validateConfiguration(configuration)`

The default factory must return a fresh V1 configuration.

Validation must not mutate the supplied object or perform filesystem operations.

Internal validation helpers must remain private unless a separately approved public requirement exists.

### 9.3 Defaults and initialization

Defaults may be used during verified first-install initialization or explicit initialization.

A missing configuration after successful initialization is a failure condition, not evidence of a new installation.

Corrupted or missing initialization metadata must not be silently reconstructed.

The configuration service must follow the approved initialization and recovery procedures.

### 9.4 Schema version and persistence revision

The configuration `version` identifies the schema format.

Persistence revision metadata is separate and includes:

- A monotonically increasing integer revision.
- A unique revision identifier.

Revision metadata must not be added to the strict V1 configuration object.

### 9.5 Migrations

V1 validation must not silently accept unsupported configuration versions.

Future schema migrations must:

- Accept only explicitly supported source versions.
- Produce a validated target-version configuration.
- Preserve the original data until the migration process is safely committed.
- Follow the approved backup and transaction requirements.
- Be tested for successful migration and failure recovery.
- Be documented as a separate, reviewed change.

No speculative migration framework should be introduced before an actual schema transition requires it.

## 10. CLI workflow

The CLI has command mode and interactive mode.

Both modes must use the same authorized configuration-service client.

### 10.1 Command mode

1. Parse arguments.
2. Validate command-specific options.
3. Build the appropriate service request.
4. Execute the request through the authorized configuration-service client.
5. Render the result.
6. Return a documented exit code.

Command mode must not access the repository directly.

### 10.2 Interactive mode

1. Start an interactive session.
2. Render a menu or prompt.
3. Collect and validate user input.
4. Convert the input into the same service request used by command mode.
5. Execute through the authorized configuration-service client.
6. Render the result.
7. Confirm destructive operations where required.

The interactive prompt layer must not contain policy logic or persistence implementation.

### 10.3 Shared behavior

Both modes should reuse:

- Configuration-service client.
- Request validation.
- Error translation.
- Output formatting where appropriate.
- Exit-code definitions where applicable.

Interactive mode must not implement a separate configuration-management path.

## 11. Git workflow and review expectations

PriorityX is maintained in an existing Git repository.

Git is the source-control system for implementation and documentation changes.

### 11.1 Change scope

For each implementation or documentation stage:

- Keep changes scoped to the approved work.
- Avoid unrelated refactoring.
- Review changes before committing.
- Do not mix generated artifacts or local environment files into commits.
- Preserve a clear history of architectural decisions.

### 11.2 Branches and commits

Use descriptive commit messages that identify the type and purpose of the change.

Examples:

```text
docs(architecture): update configuration ownership model
docs(development): clarify persistence implementation rules
feat(core): add configuration validation
test(core): cover schedule boundary conditions
```

Branching conventions may evolve if collaboration is introduced.

### 11.3 Review expectations

Before a change is considered complete:

- Inspect the source changes.
- Inspect the test changes.
- Review the complete Git diff.
- Check for accidental generated files.
- Run `git diff --check`.
- Verify that documentation agrees with implementation.
- Record actual test results.
- Identify remaining limitations.

A successful commit does not automatically mean the implementation stage is approved.

### 11.4 AI-assisted development

AI-generated code and documentation must be reviewed.

Review should verify:

- Architectural boundaries.
- Correctness of behavior.
- Error handling.
- Security implications.
- Test quality.
- Dependency changes.
- Compatibility with approved decisions.

Do not accept an implementation solely because an AI agent reports that it is complete.

Where a feature is security-sensitive or persistence-sensitive, inspect the actual implementation and relevant failure tests.

## 12. Definition of done

A development stage is complete only when its deliverables satisfy the applicable requirements.

### General requirements

- Implementation matches the approved architecture.
- Public interfaces are deliberate and documented.
- No unrelated platform dependency has entered the shared core.
- Tests cover the introduced behavior.
- Actual validation commands have been executed.
- Failures and limitations are documented.
- Git changes have been inspected.
- Relevant documentation has been updated.
- The stage has received explicit review and approval.

### Persistence-specific requirements

Where applicable:

- Configuration validation follows the strict V1 schema.
- Persistence metadata remains separate from configuration data.
- Repository and transaction responsibilities remain distinct.
- Revision conflict detection is enforced.
- Backup and journal behavior follows the approved design.
- Recovery behavior is tested.
- Unresolved recovery artifacts are preserved.
- Configuration-service and enforcement failure behavior remain separate.

### Architecture documentation completion

The architecture documentation baseline includes:

- `ARCHITECTURE.md`
- `SECURITY.md`
- `DEVELOPMENT.md`
- `PRD.md`
- `DECISIONS.md`
- `PERSISTENCE.md`
- `CONFIGURATION-SERVICE.md`
- `RECOVERY.md`
- `PHASE-4.2-DECISIONS.md`

The documents must be reviewed together for:

- Consistent terminology.
- Matching component responsibilities.
- Consistent configuration and persistence models.
- Matching authorization boundaries.
- Consistent recovery and failure behavior.
- Agreement on same-installation configuration consistency.
- Explicitly deferred product and platform decisions.

Architecture documentation is not complete merely because individual documents exist.

Implementation must follow the approved architecture and must not silently introduce new architectural decisions.