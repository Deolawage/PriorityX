# PriorityX

**Take control of your digital environment.**

PriorityX is a local-first, privacy-focused digital wellbeing and internet access control application designed to help users manage their online habits, restrict distracting websites and create a more intentional digital environment.

With an emphasis on privacy, user control and flexibility, PriorityX aims to provide multiple interfaces for managing internet access restrictions without requiring mandatory accounts, cloud infrastructure or external services.

> **Project status:** Early development. Architecture and technical foundations are currently being established. Features described below represent the project's intended direction and may not yet be implemented.

---

## Table of Contents

- [Overview](#overview)
- [Vision](#vision)
- [Planned Features](#planned-features)
- [Supported Platforms](#supported-platforms)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Privacy and Security](#privacy-and-security)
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

The planned technology stack includes:

- **JavaScript (ES Modules):** Shared application logic and CLI.
- **Node.js:** Runtime for the CLI and supporting development tools.
- **HTML & CSS:** Web dashboard interface.
- **Webpack:** Web application bundling.
- **Kotlin:** Native Android development.
- **Android VPN Service:** Intended mechanism for Android device-level network filtering.
- **WebExtensions API:** Browser extension functionality.
- **Jest:** Automated testing.
- **JSON:** Initial local data persistence.
- **SQLite:** Potential future storage option.

The project will prioritise minimal dependencies and maintainable architecture.

---

## Architecture

PriorityX is intended to follow a modular monorepo architecture.

The application will separate shared business logic from platform-specific implementations.

This approach allows the CLI, web dashboard, Android application and browser extension to use consistent domain-management and policy logic without forcing them to share platform-dependent functionality.

The planned architecture includes:

- **Core:** Domain validation, blocklist management, restriction policies and settings.
- **Storage:** Local persistence and data management.
- **CLI:** Command-line and interactive interfaces.
- **Web:** Local dashboard.
- **Android:** Native mobile integration and network filtering.
- **Extension:** Browser-specific filtering and management.

Platform-specific filtering mechanisms will remain separate from the shared core.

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

## Development Roadmap

Development will proceed incrementally.

| Phase | Focus | Status |
|---|---|---|
| 1 | Product requirements and architecture | In progress |
| 2 | Monorepo and development environment | Planned |
| 3 | Shared core functionality | Planned |
| 4 | Local persistence and testing | Planned |
| 5 | CLI implementation | Planned |
| 6 | Web dashboard | Planned |
| 7 | Browser extension | Planned |
| 8 | Android application | Planned |
| 9 | Integration, security testing and refinement | Planned |

The roadmap may evolve as technical decisions are validated during development.

---

## Getting Started

PriorityX is currently in its early development stage.

Installation and usage instructions will be added as the initial implementation becomes available.

### Prerequisites

The planned development environment includes:

- Node.js
- npm
- Git

Additional platform-specific development tools will be required for Android and browser extension development.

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
