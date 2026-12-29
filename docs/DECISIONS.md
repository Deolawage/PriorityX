# PriorityX Architecture Decisions

This document records technical decisions made for the architecture foundation. It is intentionally separate from the PRD and implementation guide.

## ADR-001: Use a monorepo

**Status:** Accepted

**Decision:** Use one monorepo for shared core, CLI, web dashboard, browser extension, and architecture documentation. Manage Android with Gradle within the same repository.

**Rationale:** A monorepo makes shared contracts visible and keeps a solo developer from maintaining multiple repositories. It also allows focused changes across interfaces without introducing a remote package registry.

**Trade-off:** Workspace and build tooling are more complex than separate repositories. Android remains a separate build system.

## ADR-002: Use JavaScript ES Modules for the shared core

**Status:** Accepted

**Decision:** Implement shared domain and application logic as JavaScript ES Modules.

**Rationale:** ES Modules are the common language boundary for Node.js, Webpack, browser extension, and a possible Android bridge.

**Trade-off:** Android cannot execute JavaScript without a runtime or bridge. The architecture therefore keeps Android filtering native and uses shared logic only where a bridge is justified.

## ADR-003: Keep the shared core platform-neutral

**Status:** Accepted

**Decision:** The shared core must not import browser, Node.js, Android, or WebExtensions APIs.

**Rationale:** Platform neutrality keeps policy and settings testable and prevents a browser or Android API from becoming an accidental domain dependency.

**Trade-off:** Some platform behavior must be translated into ports or adapters, and the core cannot directly perform network interception or file operations.

## ADR-004: Separate domain, application, and platform concerns

**Status:** Accepted

**Decision:** Use domain modules for domain/blocklist/policy/schedule semantics, application services for orchestration, ports for external capabilities, and platform adapters for concrete APIs.

The configuration service is the authoritative owner of configuration for one PriorityX installation. It coordinates authorized configuration operations and persistence without exposing repository access directly to interfaces.

The repository is responsible for storage operations behind its contract. Transaction coordination and recovery are separate responsibilities from the repository and are integrated into the configuration service through explicit boundaries.

**Rationale:** This is the smallest useful separation for testability and future persistence or interface changes. Explicit ownership boundaries prevent interfaces, application services, and storage adapters from independently becoming configuration authorities.

**Trade-off:** The architecture introduces several modules with distinct responsibilities. This requires explicit composition and coordination, but avoids a single generic "service" abstraction or duplicated persistence logic.

## ADR-005: Use local JSON initially

**Status:** Accepted

**Decision:** Use a versioned local JSON document as the initial persistence format behind a repository port.

The repository contract provides storage operations without exposing platform-specific filesystem behavior to the application layer.

Transaction coordination, journal handling, and recovery are not responsibilities of the repository itself. They operate through defined persistence boundaries and are integrated by the configuration service.

**Rationale:** JSON is inspectable, requires no database server, and supports local-first operation. Keeping storage behind a repository contract allows persistence details to change without coupling domain or application logic to a particular storage implementation.

**Trade-off:** JSON has limited concurrency and no transactional query model. Atomic replacement is platform-dependent, and multi-artifact transaction consistency requires additional coordination and recovery mechanisms.

## ADR-006: Permit SQLite through the repository port later

**Status:** Accepted

**Decision:** Define repository operations independently of JSON and allow a future SQLite implementation to replace the JSON repository if a concrete requirement justifies it.

SQLite is not a V1 requirement. The initial implementation uses local JSON storage.

**Rationale:** The domain and application layers should not change when storage changes. Keeping the repository contract narrow preserves this option without committing the project to database infrastructure prematurely.

**Trade-off:** The repository contract must remain narrow, and migration semantics must be designed carefully if another storage implementation is introduced.

## ADR-007: Use npm workspaces for JavaScript packages

**Status:** Accepted

**Decision:** Use npm workspaces for `core`, `cli`, `web-dashboard`, and `browser-extension`.

**Rationale:** Workspaces provide local package linking and one lockfile without a remote registry.

**Trade-off:** The root package and workspace scripts require maintenance. Android remains a separate Gradle project.

## ADR-008: Use Jest for JavaScript testing

**Status:** Accepted

**Decision:** Use Jest for shared core, CLI, dashboard controller, and extension adapter tests.

**Rationale:** Jest is explicitly required and supports unit and integration testing with fake clocks and repositories.

**Trade-off:** Jest adds dependencies and configuration. It is not required in the documentation-only foundation phase.

## ADR-009: Use Webpack only for the web dashboard

**Status:** Accepted

**Decision:** Use Webpack for dashboard bundling and development tooling. Do not use a frontend framework.

**Rationale:** Webpack is an explicit requirement and can bundle ES Modules without imposing a component framework.

**Trade-off:** Webpack adds build complexity compared to direct browser modules. The dashboard should remain vanilla JavaScript.

## ADR-010: Keep platform filtering implementations separate

**Status:** Accepted

**Decision:** Android filtering and browser-extension filtering are separate implementations. Shared core provides domain normalization and policy decisions only.

**Rationale:** Android and browser filtering use different APIs, permissions, lifecycle behavior, and traffic coverage.

**Trade-off:** Some policy logic is shared, but interception code is duplicated by platform necessity.

## ADR-011: Keep Android filtering native

**Status:** Accepted

**Decision:** Android-specific filtering belongs in Kotlin/Android code. A JavaScript bridge is optional and should not be used in a request hot path without benchmarking.

**Rationale:** Android enforcement requires native permissions and lifecycle control. A bridge can add latency and complexity.

**Trade-off:** Shared policy logic may not be used in every Android decision unless a bridge is added.

## ADR-012: Treat the web dashboard as management, not enforcement

**Status:** Accepted

**Decision:** A static web dashboard manages configuration and status but does not enforce filtering by itself.

**Rationale:** A browser page cannot intercept general network traffic without a platform-specific extension or helper.

**Trade-off:** Users may expect the dashboard to block traffic; the UI must clearly communicate its role.

## ADR-013: Use explicit policy decisions and reasons

**Status:** Accepted

**Decision:** Policy evaluation returns a decision and machine-readable reason.

**Rationale:** This supports clear UI, logs, tests, and troubleshooting without coupling policy to presentation.

**Trade-off:** The result shape is slightly larger than a boolean, but it avoids ambiguous allow/block behavior.

## ADR-014: Use deterministic time input

**Status:** Accepted

**Decision:** Policy and schedule evaluation accept a supplied local time or clock port.

**Rationale:** Deterministic time makes schedule behavior testable and avoids direct platform time dependencies in core modules.

**Trade-off:** Application services must compose a clock adapter at startup.

## ADR-015: Avoid speculative dependencies and abstractions

**Status:** Accepted

**Decision:** Do not add a command parser, UI framework, database library, dependency-injection framework, or additional generic abstraction until a concrete implementation need is demonstrated.

The existing repository contract, configuration service, transaction coordination, and recovery boundaries are approved architectural components with defined responsibilities. They are not speculative abstractions and should not be replaced by overlapping or duplicate mechanisms.

**Rationale:** The product is designed for a solo developer and AI-assisted work. Fewer unnecessary dependencies and abstractions reduce maintenance and privacy risk. Explicit architecture components are retained where they solve identified ownership, persistence, and recovery requirements.

**Trade-off:** Early code may contain small, explicit composition logic that later tools could replace. The approved architecture also requires maintaining clear boundaries between components, but avoids introducing frameworks or duplicate layers without demonstrated value.

## ADR-016: No mandatory backend, account, or telemetry

**Status:** Accepted

**Decision:** The architecture has no mandatory backend, account, cloud synchronization, or telemetry.

Same-device configuration consistency across authorized interfaces belonging to one PriorityX installation is a V1 requirement. These interfaces use the installation's single authoritative configuration service.

Independent PriorityX installations on the same device do not automatically share configuration. Local-network synchronization between separate PriorityX installations remains a future capability. Cross-network and cloud synchronization are not currently planned.

**Rationale:** This is a product requirement and a privacy boundary. Keeping configuration local and authoritative within one installation avoids mandatory remote infrastructure while allowing its authorized interfaces to remain consistent.

**Trade-off:** Cross-device synchronization and remote recovery are intentionally unavailable. Separate installations require independent configuration management in V1.

## Unresolved decisions requiring human review

1. **Adult-content list source:** bundled list, curated provider, or placeholder profile.
2. **Android enforcement mechanism:** VPN, accessibility, DNS, or combination.
3. **Web dashboard persistence:** local storage, a local helper, or another mechanism.
4. **Supported browsers:** browser names and minimum versions.
5. **URL path filtering:** domain-only initial scope or path-aware rules.
6. **Local time semantics:** device local time only or explicit timezone support.
7. **Import/export format:** JSON only or an additional portable format.

These items are unresolved because choosing them now would invent product assumptions beyond the available requirements.