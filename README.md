# PriorityX

**Take control of your digital environment.**

PriorityX is a local-first, privacy-focused digital wellbeing and internet access control application designed to help users manage their online habits, restrict distracting websites and create a more intentional digital environment.

With an emphasis on privacy, user control and flexibility, PriorityX aims to provide multiple interfaces for managing internet access restrictions without requiring mandatory accounts, cloud infrastructure or external services.

> **Project status:** Phase 1 (project foundation) and Phase 2 (shared core domain foundation) are complete. Phase 3 architecture decisions are complete, but implementation has not started. The CLI, web dashboard, Android application and browser extension are not yet implemented.

---

## Table of Contents

- [Overview](#overview)
- [Project Status](#project-status)
- [Vision](#vision)
- [Planned Features](#planned-features)
- [Supported Platforms](#supported-platforms)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Current Public API](#current-public-api)
- [Verification](#verification)
- [Privacy and Security](#privacy-and-security)
- [Current Limitations](#current-limitations)
- [Development Roadmap](#development-roadmap)
- [Getting Started](#getting-started)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

The internet provides access to virtually unlimited information, entertainment and opportunities. However, it also creates an environment where distractions and harmful online content can easily interfere with productivity and personal wellbeing.

PriorityX aims to address this problem by giving users greater control over their internet access.

Rather than relying on a mandatory online account or cloud-based management system, PriorityX is being designed around a local-first architecture, keeping user configurations and restriction policies under the user's control.

The long-term goal is to provide a unified experience across desktop and mobile environments.

## Project Status

PriorityX currently has a completed project foundation and a platform-independent shared core.

| Phase | Status |
|---|---|
| Phase 1 — Project foundation | Completed |
| Phase 2 — Core domain foundation | Completed |
| Phase 3 — Architecture decisions | Completed; implementation not started |
| CLI, dashboard, Android and browser extension | Planned |

The current repository does not yet enforce website blocking. The shared core provides domain parsing, matching, blocklist operations, policy evaluation and schedule evaluation for future interfaces and application orchestration.

## Vision

To build an accessible, flexible and privacy-respecting digital wellbeing tool that empowers individuals to take control of their internet usage.

PriorityX is guided by three principles:

- **Privacy first:** User configurations should remain local by default.
- **User control:** Users should be able to define, customise and manage their own restrictions.
- **Cross-platform flexibility:** Multiple interfaces should provide access to a consistent set of core capabilities.

## Planned Features

The following capabilities are part of the product roadmap.

### Website Management
- Block distracting websites.
- Restrict access to adult websites.
- Create and manage custom domain blocklists.
- Add and remove domains from restriction lists.

### Scheduling and Policies
- Schedule website restrictions.
- Configure restriction policies.
- Manage protection settings.
- Define custom restriction rules.

### Multiple Interfaces
- Command-line interface for direct management.
- Local web dashboard for visual configuration.
- Android application for mobile device-level filtering.
- Browser extension for browser-specific filtering.

### Privacy and Local Storage
- Local configuration and data storage.
- No mandatory user accounts.
- No mandatory cloud infrastructure.
- Offline access to locally available restriction rules.

---

## Supported Platforms

PriorityX is being designed around four interfaces.

| Platform | Technology | Purpose |
|---|---|---|
| CLI | Node.js, JavaScript | Command-line and interactive management |
| Web Dashboard | HTML, CSS, JavaScript | Local visual management interface |
| Android | Kotlin, Android SDK | Mobile internet access control |
| Browser Extension | JavaScript, WebExtensions API | Browser-level website restrictions |

Platform support will be introduced incrementally.

Filtering capabilities may differ between platforms because operating systems and browsers expose different mechanisms for controlling network access.

---

## Technology Stack

The current and planned technology stack includes:

- **JavaScript (ES Modules):** Shared core logic and future CLI implementation.
- **Node.js:** Development runtime and planned CLI runtime.
- **HTML & CSS:** Web dashboard interface.
- **Webpack:** Web application bundling.
- **Kotlin:** Native Android development.
- **Android VPN Service:** Potential mechanism for Android device-level network filtering.
- **WebExtensions API:** Browser extension functionality.
- **Jest:** Automated testing for the shared core.
- **npm workspaces:** Monorepo package management.
- **JSON:** Planned initial local data persistence.
- **SQLite:** Potential future storage option.

The project will prioritise minimal dependencies and maintainable architecture.

---

## Architecture

PriorityX follows a modular monorepo architecture.

The repository separates shared business logic from platform-specific implementations.

This approach allows the CLI, web dashboard, Android application and browser extension to use consistent domain-management and policy logic without forcing them to share platform-dependent functionality.

The current architecture includes:

- **Core:** Domain validation, domain matching, blocklist operations, policy evaluation and schedule evaluation.
- **Tests:** Jest unit and integration tests for the shared core.
- **Documentation:** Product requirements, architecture, security, development and technical decisions.

The planned architecture also includes:

- **Storage:** Local persistence and data management.
- **CLI:** Command-line and interactive interfaces.
- **Web:** Local dashboard.
- **Android:** Native mobile integration and network filtering.
- **Extension:** Browser-specific filtering and management.

Platform-specific filtering mechanisms will remain separate from the shared core.

### Completed Phase 2 Core

#### Phase 2.1 — Domain Model, Normalisation and Validation

- `parseHostname(input)` provides canonical hostname parsing.
- Hostnames are lowercased and converted to ASCII/Punycode where applicable.
- DNS hostname and label constraints are validated.
- URLs, IP addresses, ports, paths, queries, fragments and unsupported patterns are rejected.
- Validation returns structured success and failure results.

#### Phase 2.2 — Domain Matching

- `matchesDomain(hostname, domain)` compares canonical hostnames.
- Exact hostname matches and subdomain matches are supported.
- Matching respects DNS label boundaries.
- Non-canonical input is rejected rather than silently normalised.
- Wildcards and regular-expression matching are not part of V1.

#### Phase 2.3 — Blocklist Management

- `addDomain(blocklist, domain)` adds a canonical domain.
- `removeDomain(blocklist, domain)` removes a canonical domain.
- `hasDomain(blocklist, domain)` checks exact membership.
- Operations are immutable.
- Duplicate entries are prevented.
- Adding an existing domain returns the `already_exists` status.
- Removing a missing domain returns the `not_found` status.
- Operation results use documented status values and structured errors.

#### Phase 2.4 — Policy Evaluation

- `evaluatePolicy(hostname, blocklist)` evaluates a canonical hostname against a blocklist.
- Returns blocked or allowed decisions with machine-readable reasons.
- Reports the most specific matching domain.
- Returns structured policy errors for invalid input.

#### Phase 2.5 — Scheduling

- `evaluateSchedule(schedule, currentTime)` evaluates a standalone weekly schedule.
- Uses ISO weekday numbering from Monday (`1`) through Sunday (`7`).
- Supports normal and overnight periods.
- Uses start-inclusive and end-exclusive interval boundaries.
- Supports multiple and overlapping periods.
- Uses caller-supplied device-local weekday and time instead of reading the system clock.

#### Phase 2.6 — Integration and Public API Review

- Added integration tests across domain parsing, matching, blocklist, policy and schedule modules.
- Verified the public API through `@priorityx/core`.
- Verified error-contract consistency.
- Verified blocklist, policy and schedule immutability behaviour.
- Verified cross-module independence.

---

## Current Public API

The shared core package is `@priorityx/core`.

The current public functions are:

| Function | Purpose |
|---|---|
| `parseHostname(input)` | Validate and canonicalise a hostname. |
| `matchesDomain(hostname, domain)` | Check exact or subdomain matching for canonical hostnames. |
| `addDomain(blocklist, domain)` | Return an immutable blocklist with a domain added. |
| `removeDomain(blocklist, domain)` | Return an immutable blocklist with a domain removed. |
| `hasDomain(blocklist, domain)` | Check exact membership in a valid blocklist. |
| `evaluatePolicy(hostname, blocklist)` | Return an allowed or blocked policy decision. |
| `evaluateSchedule(schedule, currentTime)` | Evaluate a supplied weekly schedule at a supplied local weekday and time. |

Example:

```javascript
import {
  parseHostname,
  evaluatePolicy
} from "@priorityx/core";

const parsed = parseHostname("Example.com");
const policy = evaluatePolicy("www.example.com", ["example.com"]);
```

Internal validation helpers are not public API.

---

## Verification

The current repository was verified with:

```bash
npm run test
npm audit
```

Current results:

- 6 test suites passed.
- 319 tests passed.
- `npm audit` reported 0 vulnerabilities.

The test command emits Node's VM Modules experimental warning, but the test suites complete successfully.

For focused core testing:

```bash
npm run test:core
```

---

## Privacy and Security

Privacy is a fundamental design principle of PriorityX.

The project intends to:

- Keep user configurations on the local device by default.
- Avoid mandatory accounts and cloud dependencies.
- Minimise external dependencies.
- Avoid unnecessary collection of personal information.
- Protect sensitive configuration data.
- Provide transparent control over restriction settings.

PriorityX will also document platform-specific limitations and security considerations rather than making unrealistic claims about preventing all possible bypasses.

---

## Current Limitations

The following limitations are known:

- Strict validation of every malformed Punycode A-label is not yet implemented.
- Browser compatibility has not yet been fully verified.
- Android WebView compatibility has not yet been verified.
- Persistence is not implemented.
- Configuration synchronization is not implemented.
- The CLI, web dashboard, Android application and browser extension are not yet implemented.
- Protection management and application-level orchestration are not yet implemented.
- The shared core does not enforce website blocking by itself.

PriorityX is not production-ready.

---

## Development Roadmap

Development proceeds incrementally.

| Phase | Focus | Status |
|---|---|---|
| 1 | Project foundation, requirements and architecture | Completed |
| 2 | Shared core domain foundation | Completed |
| 3 | Application services and protection management | Architecture decisions completed; implementation not started |
| 4 | Local persistence and configuration management integration | Planned |
| 5 | CLI implementation | Planned |
| 6 | Web dashboard | Planned |
| 7 | Browser extension | Planned |
| 8 | Android application | Planned |
| 9 | Integration, security testing and refinement | Planned |

Same-device configuration synchronization across connected PriorityX interfaces is a V1 requirement. Local-network synchronization between separate PriorityX installations is a future capability. Mandatory cloud synchronization is not planned. Configuration synchronization has not yet been implemented.

The roadmap may evolve as technical decisions are validated during development.

---

## Getting Started

PriorityX is currently in its early development stage. The shared core is available for development and testing, but the application interfaces are not yet implemented.

### Prerequisites

The development environment requires:

- Node.js 22 or newer.
- npm 10 or newer.
- Git

Additional platform-specific development tools will be required for Android and browser extension development.

### Install and test

```bash
npm install
npm run test
npm run test:core
npm audit
```

---

## Contributing

Contributions, suggestions and technical discussions are welcome.

As the project develops, contribution guidelines will provide information about:

- Development setup.
- Coding conventions.
- Testing requirements.
- Pull request procedures.
- Issue reporting.

For significant changes, opening an issue to discuss the proposed approach before implementation is encouraged.

---

## License

PriorityX is released under the [MIT License](LICENSE).

Copyright (c) 2026 Deolawage (Delight Ageloye).

---

**PriorityX — Take control of your digital environment.**
