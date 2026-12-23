# PriorityX Development Guide

## 1. Development principles

- Keep the shared core platform-neutral.
- Prefer explicit modules and narrow interfaces over speculative abstraction.
- Add dependencies only when a concrete requirement needs them.
- Keep feature work incremental and testable.
- Document assumptions that are not yet proven.
- Do not implement application features until the architecture review is complete.

## 2. Repository setup

The repository is intended to use npm workspaces for JavaScript packages.

The root package should eventually define:

- `private: true`
- `workspaces` for JavaScript packages.
- Root test and lint scripts.
- A Node.js engine requirement.

The Android application should be managed with Gradle and should not depend on npm workspaces unless a bridge package is clearly useful.

No dependencies are required for documentation-only foundation work. Future setup should add:

- **Jest:** required by the product architecture for JavaScript tests.
- **Webpack:** required by the web dashboard for bundling.
- No command parser or UI framework unless a specific implementation need is demonstrated.

## 3. Package rules

### `packages/core`

- Contains all platform-neutral domain and application logic.
- Uses ES Modules.
- Exposes a package entry point and explicit exports.
- Has no browser, Android, Node.js, or WebExtensions imports.
- Has focused unit tests.

### `packages/cli`

- Depends on `core`.
- Owns Node.js adapters and CLI UX.
- Separates argument parsing, command controllers, interactive prompts, and output formatting.
- Has no filtering implementation that claims OS-wide enforcement.

### `packages/web-dashboard`

- Depends on `core`.
- Uses HTML, CSS, and vanilla JavaScript.
- Uses Webpack for bundling.
- Owns browser persistence and UI adapters.
- Does not imply that the dashboard itself enforces filtering.

### `packages/browser-extension`

- Depends on `core`.
- Owns the manifest and WebExtensions integration.
- Keeps request interception in extension background code.
- Uses shared policy evaluation only for decisions.

### `packages/android`

- Uses Gradle and Kotlin.
- Owns Android permissions, lifecycle, filtering, and persistence.
- May use a narrow bridge to shared JavaScript logic.
- Must not share Android filtering code with the browser extension.

## 4. Dependency direction

Allowed dependency direction:

```text
interfaces -> application services -> domain modules
                                  -> ports
platform adapters -> ports
```

Rules:

- Domain modules do not depend on application services.
- Application services do not depend on concrete adapters.
- Interfaces do not directly manipulate persistence files.
- Platform adapters do not define policy semantics.
- Shared core packages do not import platform packages.

## 5. Coding conventions

- Use ES Modules (`import` / `export`) in shared JavaScript.
- Use named exports for reusable modules and a single package entry point when appropriate.
- Prefer pure functions for domain logic.
- Pass current time as an explicit argument or through a clock port.
- Use structured error classes or error codes for expected failures.
- Validate external input at the trust boundary.
- Avoid broad catches and silent fallback behavior.
- Keep comments limited to non-obvious constraints or trade-offs.
- Use descriptive names for policies, blocklists, schedules, and repository methods.

Formatting and linting tools should be chosen only after the first package exists. A formatting tool is not required to establish the architecture.

## 6. Testing strategy

Use Jest for JavaScript tests.

### Unit tests

- Domain normalization.
- Blocklist operations.
- Policy evaluation.
- Schedule behavior.
- Settings validation and migration.
- Pure application services using fake ports.

### Integration tests

- JSON repository load/save/migration.
- CLI command mapping.
- CLI interactive request mapping.
- Dashboard controller-to-service behavior.
- Extension adapter contract.

### Platform tests

- Android adapter and lifecycle tests.
- Browser extension tests in supported browsers.
- Manual validation for permission prompts and filtering behavior.

Tests should use fake clocks and fake repositories. They must not make network requests or depend on real browsing data.

## 7. Suggested validation commands

When packages are created, root scripts should provide commands similar to:

```text
npm test
npm run test:core
npm run test:cli
npm run lint
npm run build:web
```

Exact scripts should be added only with the packages they run. Android validation should use Gradle tasks and device/emulator tests.

## 8. Local JSON persistence

The first repository implementation should:

- Validate configuration before writing.
- Write to a temporary file.
- Replace the target atomically where supported.
- Keep a backup when replacement fails.
- Validate after loading.
- Return explicit errors for corruption or unsupported versions.

The repository contract should contain only operations needed by application services. A future SQLite repository must implement the same contract.

Do not use a JSON library until a standard platform API is insufficient. JSON parsing and serialization are available in JavaScript.

## 9. Configuration and migrations

- Every configuration document has a schema version.
- Defaults are defined in one place.
- A migration accepts only a known older version.
- A migration produces a validated current-version document.
- A migration backup is created before the file is changed.
- Unknown fields are preserved or rejected explicitly, but never silently discarded.

## 10. CLI workflow

Command mode:

1. Parse arguments.
2. Validate command options.
3. Compose application services.
4. Execute a request.
5. Render output.
6. Return an exit code.

Interactive mode:

1. Start a session.
2. Render a menu or prompt.
3. Convert input to the same application request.
4. Execute through the same service.
5. Render a result.
6. Confirm destructive operations.

The interactive prompt layer must not contain policy logic.

## 11. Feature branch and review expectations

Because the workspace is not currently a Git repository, repository conventions cannot yet be inferred. Before implementation:

- Initialize or connect the repository.
- Decide branch and commit conventions.
- Define protected branch or review expectations if collaboration is introduced.

For each implementation phase:

- Keep changes scoped to the phase.
- Add tests for behavior introduced by the change.
- Run targeted tests before broader tests.
- Document unresolved platform limitations.
- Do not introduce dependencies without a documented reason.

## 12. Definition of done for architecture

Architecture work is complete when:

- The five documents are reviewed.
- Open product questions are resolved or explicitly accepted as deferred.
- The package boundaries are approved.
- The persistence contract is accepted.
- The CLI architecture is accepted.
- Security and privacy assumptions are accepted.

Implementation should begin only after human review.
