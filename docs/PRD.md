# PriorityX Product Requirements Document

## 1. Purpose

PriorityX is a local-first digital wellbeing and internet-access control application. It helps a person block distracting websites, restrict adult websites, manage custom domain blocklists, schedule restrictions, and control protection settings without requiring an account, cloud service, telemetry, or mandatory backend.

The initial product is a foundation for four interfaces:

1. Node.js CLI with command and interactive modes.
2. Web dashboard built with HTML, CSS, vanilla JavaScript, and Webpack.
3. Android application built with Kotlin, Android SDK, and WebView.
4. Browser extension built with JavaScript and the WebExtensions API.

This document describes product requirements, not implementation.

## 2. Users and jobs

### Primary user

A person who wants to reduce access to distracting or harmful websites on devices they control.

### Jobs to be done

- Create and maintain domain blocklists.
- Enable an adult-content restriction profile.
- Temporarily or permanently block a domain.
- Schedule restrictions by day and time.
- Review whether protection is active.
- Change protection settings without creating an account.
- Export or back up local configuration when needed.

### Assumed usage

- A user may operate one or more interfaces belonging to the same PriorityX installation on one device.
- Authorized interfaces belonging to the same installation share one authoritative configuration.
- Separate PriorityX installations on the same device are independent unless a future synchronization capability explicitly connects them.
- Local data belongs to the user and remains on the device unless the user explicitly exports or shares it.
- Protection may be intentionally bypassable by the same user; PriorityX is not a security boundary against a determined administrator or device owner.

## 3. Product principles

- **Local-first:** all core behavior and persistence work offline.
- **Privacy-by-default:** no telemetry, account, mandatory cloud synchronization, or remote configuration.
- **Configuration consistency:** authorized interfaces belonging to the same PriorityX installation use one authoritative configuration and reflect committed changes made through other authorized interfaces.
- **Explicit control:** protection changes are user-initiated and understandable.
- **Platform honesty:** filtering behavior must reflect the real capabilities of each platform.
- **Small core:** shared logic contains domain policy and state, not browser or Android APIs.
- **Incremental architecture:** persistence and interfaces can evolve without rewriting domain logic.

## 4. Product scope

### 4.1 Domain management

The product must support:

- Adding, removing, and listing custom domains.
- Normalizing domains for consistent matching.
- Detecting duplicate or equivalent entries.
- Keeping a domain entry in a named blocklist.
- Supporting an explicit domain-validation result rather than silently accepting malformed input.

The initial matching model is exact host and subdomain matching. Wildcards and regular expressions are not required for the first implementation.

### 4.2 Blocklists

The product must support:

- A custom blocklist owned by the user.
- A built-in adult-content blocklist profile, if and when a maintained list is selected.
- A blocklist catalog that distinguishes built-in data from user data.
- Enable/disable state for each blocklist.
- Clear provenance and update state for built-in lists.

The first release should not claim that a static adult list is comprehensive. The architecture should allow a list provider or future rule source, but no remote list service is required.

### 4.3 Policy

The product must evaluate a requested domain against enabled blocklists and schedules.

Policy evaluation must return a decision and a reason, for example:

- Allowed.
- Blocked by a custom blocklist.
- Blocked by an adult-content profile.
- Blocked by a schedule.

The policy module is platform-neutral. It does not perform network interception.

### 4.4 Scheduling

The product must support schedules that define when a restriction is active.

The initial model should support:

- Day-of-week selection.
- Start and end time.
- Local device time.
- A schedule that crosses midnight.
- Explicit handling of schedules with no active period.

The schedule model does not make a policy active by itself; the interface or platform adapter must evaluate it at the appropriate time.

### 4.5 Protection settings

The product must support settings such as:

- Master protection enabled/disabled.
- Enabled blocklists.
- Schedule enabled/disabled.
- Confirmation or safety settings needed by a platform.

Settings are typed, validated, and versioned. Unknown settings must not silently corrupt a valid configuration.

### 4.6 Persistence

The initial persistence format is local JSON.

The product must:

- Read and write a complete configuration atomically where the platform permits.
- Validate configuration data before applying it.
- Preserve and verify recoverable copies or backups according to the persistence and recovery requirements.
- Detect corrupted or invalid configuration data.
- Avoid silently recreating default configuration after a previously initialized installation loses or corrupts its configuration.
- Provide a recovery path when configuration corruption or interrupted persistence operations prevent normal operation.
- Require explicit user approval before restoring an older backup.
- Reject stale configuration updates rather than silently overwriting newer committed changes.
- Keep persistence behind an interface so SQLite can replace JSON later if justified.

Configuration schema changes must be handled through explicitly designed and validated migration procedures. Unsupported or invalid configuration versions must not be silently accepted or rewritten.

The initial implementation must not require a database server.

## 5. Interface requirements

### 5.1 CLI

- Support direct commands for scripting.
- Support an interactive mode for guided use.
- Use the same application service and domain modules as other interfaces.
- Print machine-readable output when requested.
- Return meaningful exit codes.
- Keep interactive prompts separate from command parsing and business logic.

### 5.2 Web dashboard

- Run entirely in a browser or as a local static application.
- Use HTML, CSS, and vanilla JavaScript.
- Use Webpack only for bundling and development tooling.
- Communicate with shared core modules through an adapter.
- Not require a server or account as a mandatory cloud dependency.
- Use the authorized configuration service for configuration access and changes rather than maintaining an independent authoritative configuration.

The web dashboard is a management interface. It does not itself enforce filtering unless paired with a platform-specific enforcement mechanism.

### 5.3 Android application

- Use Kotlin and Android SDK.
- Use WebView for the dashboard UI where appropriate.
- Keep Android filtering and policy enforcement in Kotlin or Android-specific adapters.
- Keep shared domain logic in JavaScript ES Modules where a bridge is practical.
- Do not assume Android VPN filtering can reuse browser-extension filtering code.
- Access authoritative configuration through the authorized configuration-service boundary.

Android filtering is subject to Android permissions, VPN APIs, foreground-service rules, battery constraints, and OEM behavior.

### 5.4 Browser extension

- Use JavaScript and WebExtensions APIs.
- Keep filtering in extension-specific code.
- Use shared policy evaluation where practical.
- Respect browser permission and manifest restrictions.
- Clearly state which browser traffic is covered.
- Access authoritative configuration through an authorized relationship with the relevant PriorityX installation.
- Treat extension-local configuration storage as temporary, non-authoritative cache rather than an independent source of truth.

The extension cannot control traffic outside its browser profile or outside the APIs granted by its manifest.

### 5.5 Configuration Synchronisation

PriorityX must provide a consistent configuration experience across authorized interfaces belonging to the same PriorityX installation.

When a user creates, modifies, or removes a domain, blocklist, schedule, or protection setting through one authorized interface, the committed change must become available to other authorized interfaces belonging to that same installation.

Requirements:

- Maintain a consistent configuration format across interfaces.
- Maintain one authoritative configuration owner per installation.
- Prevent interfaces from independently maintaining conflicting authoritative configurations.
- Route configuration changes through authorized configuration operations.
- Validate configuration changes before committing them.
- Detect stale updates and reject changes based on outdated revisions.
- Notify connected interfaces when configuration changes have been committed.
- Treat notifications as best-effort signals rather than guaranteed delivery.
- Reconcile configuration state when an interface reconnects or detects that its cached revision may be outdated.
- Periodically check for newer configuration revisions when notifications are unavailable.
- Initially use a 30-second periodic revision check, subject to later performance evaluation.
- Clearly indicate when an interface is displaying outdated or unavailable configuration.
- Handle unavailable interfaces without losing committed changes.
- Permit read-only access to cached configuration when the authoritative service is unavailable, while clearly identifying the data as potentially stale.
- Do not accept offline configuration changes for later automatic synchronization.
- Avoid mandatory cloud infrastructure or external synchronization services.

Same-installation configuration consistency is a V1 requirement.

Separate PriorityX installations on the same device are not automatically synchronized. Local-network synchronization between multiple installations is a planned future capability and must be addressed separately in the architecture.

Cross-network and cloud synchronization are not currently planned.

The implementation architecture must be reviewed before selecting or changing a synchronization mechanism.

## 6. Functional acceptance criteria

The architecture foundation is complete when:

- A developer can identify every module and its responsibility.
- Shared logic has no imports from browser, Android, Node.js, or extension APIs.
- Platform-specific filtering implementations are separate.
- Every interface has a defined communication path to shared logic.
- Configuration ownership and authorized access paths are defined.
- JSON persistence is represented by a replaceable repository boundary.
- Persistence and configuration-service responsibilities are clearly separated.
- Transaction coordination and recovery responsibilities are defined.
- Configuration revision and conflict-handling requirements are documented.
- CLI command and interactive-mode architecture is explicit.
- Security, privacy, risks, limitations, and roadmap are documented.

Feature implementation is intentionally out of scope for this phase.

## 7. Non-goals

- A mandatory backend or cloud synchronization.
- Accounts, authentication-as-a-service, or remote identity.
- Telemetry or analytics.
- React, Vue, Angular, or another frontend framework.
- Android VPN implementation.
- Browser extension implementation.
- A comprehensive adult-content list.
- A security product intended to resist a determined device administrator.
- Remote configuration or mandatory remote list updates.
- Automatic synchronization between independent PriorityX installations in V1.

## 8. Open product questions

These questions require human review before feature implementation:

1. Should the first adult-content profile use a bundled list, a curated list provider, or only an opt-in placeholder?
2. Which Android enforcement mechanism is the target: VPN, accessibility service, DNS, or a combination?
3. Should the web dashboard run as a static local page, a local server, or both?
4. Which browsers and minimum browser versions are supported initially?
5. Is domain-only filtering sufficient for the first release, or is URL-path filtering required?

The architecture deliberately does not resolve these as assumptions.