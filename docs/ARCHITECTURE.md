# PriorityX Architecture

## 1. Architecture goals

PriorityX uses a monorepo with a small platform-neutral shared core. Platform adapters own operating-system and browser integration. The architecture is designed for a solo developer and AI-assisted incremental work: modules are explicit, dependencies point inward, and feature work can be validated in isolation.

The architecture has three layers:

1. **Shared domain and application logic:** JavaScript ES Modules with no platform APIs.
2. **Platform adapters:** Node.js, browser dashboard, Android, and WebExtensions integration.
3. **Delivery interfaces:** CLI, dashboard UI, Android UI, and extension UI/background logic.

## 2. Proposed monorepo structure

```text
priorityx/
├── package.json
├── package-lock.json
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── SECURITY.md
│   ├── DEVELOPMENT.md
│   └── DECISIONS.md
├── packages/
│   ├── core/
│   │   ├── package.json
│   │   └── src/
│   │       ├── domain/
│   │       │   ├── domain.js
│   │       │   ├── blocklist.js
│   │       │   ├── policy.js
│   │       │   └── schedule.js
│   │       ├── application/
│   │       │   ├── services/
│   │       │   └── ports/
│   │       ├── settings/
│   │       │   ├── schema.js
│   │       │   └── defaults.js
│   │       └── persistence/
│   │           ├── repository.js
│   │           └── json-repository.js
│   ├── cli/
│   │   ├── package.json
│   │   └── src/
│   │       ├── index.js
│   │       ├── commands/
│   │       ├── interactive/
│   │       └── adapters/
│   ├── web-dashboard/
│   │   ├── package.json
│   │   ├── webpack.config.js
│   │   ├── src/
│   │       ├── main.js
│   │       ├── ui/
│   │       └── adapters/
│   │   └── public/
│   ├── android/
│   │   ├── settings.gradle
│   │   ├── app/
│   │   └── shared-bridge/
│   └── browser-extension/
│       ├── package.json
│       ├── manifest.json
│       └── src/
│           ├── background/
│           ├── ui/
│           └── adapters/
└── tests/
    └── integration/
```

The structure is intentionally illustrative. The Android module may use Gradle and an Android-specific bridge; it should not be forced into npm workspaces merely for consistency.

## 3. npm workspaces

The root `package.json` should declare npm workspaces for JavaScript packages such as `packages/core`, `packages/cli`, `packages/web-dashboard`, and `packages/browser-extension`.

Recommended workspace rules:

- `core` is a library package with an explicit export map.
- `cli`, `web-dashboard`, and `browser-extension` depend on `core` through its package name.
- A workspace package does not import another package by a relative path outside its own directory.
- Jest is configured at the root or in a shared test configuration, not duplicated in every package unless a package has different needs.
- Android is managed with Gradle; JavaScript bridge code may be packaged as a workspace only if it materially simplifies integration.

No dependencies are needed to establish the architecture. A future implementation may add Jest for testing and Webpack for dashboard bundling because those requirements are explicit. Avoid adding a command parser, UI framework, or database library until a concrete need appears.

## 4. Shared core responsibilities

### 4.1 Domain modules

`domain/domain.js`

- Parse and normalize domain names.
- Validate domain syntax.
- Return explicit validation outcomes.
- Compare domains for exact host/subdomain matching.

It must not perform DNS resolution or network requests.

`domain/blocklist.js`

- Create, update, and remove blocklist entries.
- Define blocklist metadata and ownership.
- Detect duplicate entries.
- Keep list operations independent of persistence.

`domain/policy.js`

- Evaluate a domain against enabled blocklists and schedules.
- Return a decision plus a machine-readable reason.
- Accept a current local time as input for deterministic testing.
- Do not perform interception or mutate platform state.

`domain/schedule.js`

- Validate schedule definitions.
- Determine whether a schedule is active at a supplied local time.
- Support crossing-midnight schedules.
- Keep timezone behavior explicit.

### 4.2 Application services

Application services orchestrate domain operations and persistence. Examples:

- Add or remove a custom domain.
- Enable or disable a blocklist.
- Change protection settings.
- Evaluate a policy request.
- Export/import configuration.

Services depend on ports, not concrete persistence or platform implementations.

### 4.3 Ports

Ports are narrow interfaces expressed in JavaScript:

- `ConfigurationRepository`: load/save configuration.
- `TextStorage`: read/write a text document.
- `Clock`: now/current local time.
- `Logger`: optional diagnostics, with no telemetry behavior.
- `ListProvider`: future source for built-in list data.

The core should expose only the ports that a service actually needs. Do not create a generic repository abstraction with many unused methods.

### 4.4 Settings

Settings modules define:

- Current schema version.
- Defaults.
- Validation.
- Migration from older supported versions.

Settings validation must reject invalid states or return a structured validation result. It must never silently overwrite a user's configuration.

### 4.5 Persistence

The initial JSON repository is a platform-neutral persistence adapter that:

- Serializes and parses a JSON document.
- Delegates actual storage to a narrow `TextStorage` port.
- Validates configuration before save and after load.
- Exposes a repository interface compatible with future SQLite.

The Node.js CLI owns the concrete file-storage adapter, which performs file I/O, atomic replacement, backup handling, and platform-specific durability behavior. A browser or Android adapter supplies a different `TextStorage` implementation. The core JSON repository does not import Node.js or browser APIs.

SQLite is a future repository implementation, not a second domain model. It must preserve the same repository contract and migration semantics.

## 5. Core boundaries

The shared core may use:

- JavaScript ES Modules.
- Standard language constructs.
- Deterministic time supplied through a port.
- A platform-neutral configuration object.

The shared core must not import:

- `fs`, `node:*`, or Node.js globals.
- `window`, `document`, `fetch`, or browser globals.
- WebExtensions APIs.
- Android SDK or WebView APIs.
- A network client, telemetry SDK, or database driver.

Platform adapters may use these APIs and translate them to core ports.

## 6. Platform-specific filtering boundaries

Filtering is platform-specific by design.

### CLI

The CLI is primarily a management interface. It may support local process-level controls in a future phase, but it must not claim to enforce browser or OS-wide filtering.

### Web dashboard

The dashboard manages configuration and displays status. A static dashboard cannot enforce network filtering by itself.

### Android

Android filtering belongs in Kotlin/Android-specific code. The selected enforcement mechanism determines the required permissions and architecture. The Android adapter may invoke shared policy evaluation through a bridge, but it owns interception and lifecycle behavior.

### Browser extension

The extension filtering implementation belongs in extension background code and uses WebExtensions APIs. It owns browser permissions, request interception, and event lifecycle. It must not reuse Android VPN code.

The shared core may provide domain normalization and policy decisions. It must not contain interception logic.

## 7. Communication between interfaces and shared core

### CLI

```text
CLI command parser / interactive prompt
  -> CLI controller
  -> application service
  -> shared domain module
  -> configuration repository
  -> Node.js JSON adapter
```

The CLI command parser and interactive prompt are separate from controllers. Both produce the same application-service request shape.

### Web dashboard

```text
HTML UI event
  -> dashboard controller
  -> application service
  -> shared domain module
  -> browser persistence adapter
```

The browser adapter may use local storage or a local static-file API. The chosen browser persistence mechanism must be documented before implementation. A static web page cannot directly write arbitrary local files without an explicit browser capability or a local helper.

### Android

```text
Android UI / Android filtering service
  -> Kotlin adapter
  -> JavaScript bridge (where used)
  -> shared core application service
  -> Android persistence adapter
```

The bridge should expose only a small set of commands and results. Android-specific filtering remains Kotlin.

### Browser extension

```text
WebExtensions request event
  -> extension adapter
  -> shared policy evaluation
  -> allow/block decision
  -> browser-specific response
```

The extension may maintain a local configuration adapter and invoke shared policy evaluation. Extension UI uses the same configuration operations through an extension-specific controller.

## 8. CLI architecture

The CLI has two entry modes but one application core:

### Command mode

- Parse arguments.
- Validate command-specific options.
- Build an application request.
- Execute through the application service.
- Format output as human-readable text or JSON.
- Return a documented exit code.

Command mode is suitable for scripts and automation.

### Interactive mode

- Start only when no command is supplied or when explicitly requested.
- Present a menu or guided prompts.
- Convert user choices into the same application requests used by command mode.
- Confirm destructive operations.
- Use a separate renderer for output.

Interactive mode must not contain domain or policy logic.

### CLI composition

The `cli` package should compose dependencies at startup:

- Node.js JSON repository.
- Clock adapter.
- Console/logger adapter.
- Application services.
- Command parser.
- Interactive session.

The composition root is the only place where concrete adapters are selected. Tests should inject fake repositories and clocks.

## 9. Data model

The initial configuration should be a versioned document with these conceptual sections:

- `schemaVersion`
- `settings`
- `blocklists`
- `domains`
- `schedules`
- `metadata`

The exact JSON shape belongs in a schema design task. The architecture requires:

- Stable identifiers for blocklists and schedules.
- Explicit enable/disable state.
- Timestamps for local metadata only when needed.
- No secrets or account identifiers.
- Forward-compatible validation behavior.

## 10. Error handling

- Core operations return structured errors or throw domain-specific errors.
- Interfaces map errors to user-facing messages.
- Persistence failures are explicit and never reported as successful saves.
- Invalid configuration is not silently repaired.
- A migration may create a backup before changing a schema.

No broad catch-and-fallback behavior is allowed. An interface may catch a known error category to present a helpful message.

## 11. Testing architecture

Jest is the test runner for JavaScript packages.

Tests should cover:

- Domain normalization and validation.
- Blocklist duplicate and removal behavior.
- Policy decisions with deterministic time.
- Schedule crossing-midnight behavior.
- Settings validation and migration.
- JSON repository atomic-write behavior.
- CLI command and interactive request mapping.
- Adapter contracts with fake ports.

Platform-specific filtering needs platform tests:

- Android: instrumented or JVM tests for adapter behavior, plus manual device validation.
- Extension: browser test harness or manual browser validation.
- Web dashboard: DOM/controller tests only where they add value.

Tests must not rely on real network calls or real user data.

## 12. Architectural risks and limitations

### Browser dashboard cannot enforce filtering

A static web dashboard is a management UI, not an enforcement layer. Browser filtering requires a browser extension or another browser capability.

### Android enforcement is not yet selected

VPN, accessibility, DNS, and app-level controls have different permissions, coverage, battery impact, and user experience. A VPN is not interchangeable with browser-extension filtering.

### Domain matching is not URL filtering

Exact host/subdomain matching cannot enforce URL paths or page-specific rules. Path filtering requires a separate, more complex model.

### Adult lists are incomplete by nature

Any static list can become stale and cannot guarantee complete coverage. Product claims must be precise.

### Local JSON has concurrency limitations

Two processes writing the same JSON file can overwrite changes. A future SQLite repository may improve concurrency, but it does not automatically solve all locking or migration issues.

### Cross-device synchronization is absent

Local-first means data remains local unless the user explicitly exports it. Synchronization is intentionally not part of the foundation.

### Browser storage is origin-dependent

The dashboard's storage location and origin determine persistence behavior. A static file origin may not provide the expected storage semantics.

### Android bridge overhead

Crossing a JavaScript bridge for every network request can be too slow or costly. The bridge should be used for configuration and coarse policy decisions, while Android-specific enforcement remains native. A hot-path benchmark is required before choosing the bridge for request-by-request filtering.

### WebView security

An Android WebView can expand the attack surface. JavaScript-to-native interfaces must be narrowly scoped and validated.

## 13. Incremental development roadmap

### Phase 0: Architecture review

- Human review of this document set.
- Resolve open product questions.
- Approve the initial package and data model boundaries.

### Phase 1: Core foundation

- Create the npm workspace root and `core` package.
- Implement domain normalization and validation.
- Implement blocklist operations.
- Implement settings schema/defaults.
- Add focused Jest tests.
- Do not add platform adapters.

### Phase 2: Policy and persistence

- Implement deterministic policy evaluation.
- Implement schedule evaluation.
- Implement JSON repository behind the repository port.
- Add migration and atomic-write tests.
- Add application services.

### Phase 3: CLI

- Implement command mode.
- Implement interactive mode using the same services.
- Add JSON output and documented exit codes.
- Add Node.js adapter tests.

### Phase 4: Web dashboard

- Decide the local persistence mechanism.
- Add a static vanilla-JavaScript dashboard.
- Add Webpack only for bundling.
- Add controller/adaptor tests.
- Clearly label that it does not enforce filtering.

### Phase 5: Browser extension

- Choose supported browsers and manifest version.
- Implement extension-specific request interception.
- Integrate shared policy evaluation.
- Validate permissions and browser behavior.

### Phase 6: Android

- Decide the enforcement mechanism.
- Prototype the selected Android API and permission UX.
- Implement Android persistence and filtering adapters.
- Add a narrow JavaScript bridge only if it provides a clear benefit.
- Validate battery, lifecycle, and OEM behavior.

### Phase 7: Optional SQLite

- Add a SQLite repository behind the existing port.
- Define migration and concurrency behavior.
- Retain JSON import/export.
- Do not change domain or policy modules.

Each phase should end with tests and a documented limitation review.
