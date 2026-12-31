# PriorityX Repository Contract

**Document:** `docs/REPOSITORY.md`
**Phase:** 4.3.1 — Repository Contract
**Status:** Proposed — awaiting final review and approval
**Scope:** Repository interface, storage adapter boundary, persistence operations and acceptance criteria.

---

## 1. Purpose

The repository is the persistence boundary between PriorityX's transaction infrastructure and its underlying storage implementation.

It provides platform-independent operations for reading, writing and verifying persisted configuration, revision metadata, backups and transaction journal records.

The repository must remain independent of platform-specific filesystem APIs and must not become a configuration service or transaction coordinator.

## 2. Architectural boundaries

### 2.1 Repository responsibilities

The repository is responsible for:

- Reading persisted configuration.
- Validating configuration using the shared core.
- Persisting validated configuration candidates.
- Reading and writing revision metadata.
- Creating and retrieving backups.
- Verifying persisted backup integrity.
- Reading and writing transaction journal records.
- Translating storage failures into structured repository errors.
- Returning independent snapshots without exposing mutable internal state.

### 2.2 Responsibilities outside the repository

The repository must not own:

- Configuration business rules.
- User-facing configuration commands.
- Authentication and authorization.
- Transaction coordination or commit decisions.
- Crash recovery decisions.
- Backup restoration approval.
- Configuration notifications.
- Interface cache reconciliation.
- First-install initialization policy.

The transaction coordinator determines how multiple repository operations form a recoverable transaction.

The configuration service owns authoritative configuration operations and authorized configuration changes.

### 2.3 Dependency direction

```text
Configuration Service
        |
        v
Transaction Coordinator
        |
        v
Repository
        |
        v
Platform Storage Adapter
        |
        v
Underlying Storage
```

The repository depends on the shared core for configuration validation.

The shared core must never depend on the repository.

---

## 3. Repository package

The repository will be a separate package:

```text
packages/
├── core/
└── repository/
    ├── package.json
    ├── src/
    │   ├── index.js
    │   ├── repository.js
    │   ├── errors.js
    │   └── validation.js
    └── test/
```

This is the proposed initial organization, not a requirement to expose internal modules.

The repository package will eventually be registered as an npm workspace.

### 3.1 Public API

The package exposes only:

```js
export { createRepository } from "./repository.js";
```

Internal validation, storage handling, error translation and implementation details remain private.

### 3.2 Construction

Repository construction uses dependency injection:

```js
const repository = createRepository({
  storage: platformStorageAdapter
});
```

Construction validates that the supplied adapter implements all required operations.

An incomplete adapter causes construction to fail with a clear dependency/configuration error.

Construction must not:

- Perform filesystem operations.
- Create directories or files.
- Create default configuration.
- Initialize revision metadata.
- Initialize the transaction journal.
- Attempt recovery.

Construction and initialization are separate operations.

---

## 4. Repository operation contract

All nine repository operations are asynchronous and return promises.

Unless otherwise specified, they use this result envelope:

**Success:**

```js
{
  ok: true,
  value: {}
}
```

**Failure:**

```js
{
  ok: false,
  error: {
    code: "REPOSITORY_ERROR_CODE",
    message: "Safe explanatory message."
  }
}
```

An optional `details` property may contain safe diagnostic context or an underlying validation code.

Ordinary results must not expose raw filesystem paths, file contents, stack traces or sensitive diagnostics.

### 4.1 `readConfiguration()`

**Signature:**

```js
readConfiguration()
```

Reads the active configuration and its associated revision metadata.

**Success:**

```js
{
  ok: true,
  value: {
    configuration: {},
    metadata: {
      revision: 1,
      revisionId: "unique-id"
    }
  }
}
```

Requirements:

- Read the active configuration.
- Validate it using core's `validateConfiguration()`.
- Read and validate its associated revision metadata.
- Verify the integrity of the stored records.
- Detect configuration/revision inconsistencies.
- Return independent snapshots.
- Never create defaults or repair missing data.

Configuration and revision metadata must be returned together to avoid callers independently pairing inconsistent states.

**Possible failures:**

- `REPOSITORY_CONFIGURATION_MISSING`
- `REPOSITORY_STORAGE_READ_FAILED`
- `REPOSITORY_CONFIGURATION_INVALID`
- `REPOSITORY_METADATA_INVALID`
- `REPOSITORY_INTEGRITY_CHECK_FAILED`
- `REPOSITORY_RECOVERY_REQUIRED`

### 4.2 `writeConfiguration(configuration)`

**Signature:**

```js
writeConfiguration(configuration)
```

**Success:**

```js
{
  ok: true,
  value: {
    written: true
  }
}
```

Requirements:

- Validate the candidate using core's `validateConfiguration()`.
- Reject invalid candidates before modifying persisted data.
- Never mutate the caller's object.
- Persist the supplied configuration.
- Read persisted data back and verify it matches the candidate before reporting success.
- Do not generate revision numbers or identifiers.
- Do not update revision metadata.
- Do not decide transaction commitment.
- Do not notify interfaces.

The transaction coordinator controls the relationship between configuration and revision metadata.

**Possible failures:**

- `REPOSITORY_CONFIGURATION_INVALID`
- `REPOSITORY_STORAGE_WRITE_FAILED`
- `REPOSITORY_STORAGE_PERMISSION_DENIED`
- `REPOSITORY_INTEGRITY_CHECK_FAILED`
- `REPOSITORY_RECOVERY_REQUIRED`

### 4.3 `readRevisionMetadata()`

**Signature:**

```js
readRevisionMetadata()
```

**Success:**

```js
{
  ok: true,
  value: {
    revision: 5,
    revisionId: "unique-revision-id"
  }
}
```

Requirements:

- Read persisted revision metadata.
- Validate its structure and values.
- Verify its integrity.
- Return an independent snapshot.
- Never generate replacement metadata.
- Never modify persisted data during a read.

Revision must be a positive, monotonically increasing integer.

Revision ID must uniquely identify a configuration state.

Timestamps and configuration contents are not part of this metadata structure.

**Possible failures:**

- `REPOSITORY_STORAGE_READ_FAILED`
- `REPOSITORY_METADATA_INVALID`
- `REPOSITORY_INTEGRITY_CHECK_FAILED`
- `REPOSITORY_RECOVERY_REQUIRED`

### 4.4 `writeRevisionMetadata(metadata)`

**Signature:**

```js
writeRevisionMetadata(metadata)
```

**Success:**

```js
{
  ok: true,
  value: {
    written: true
  }
}
```

Requirements:

- Validate metadata structure and values.
- Reject invalid metadata without modifying persisted data.
- Never mutate the supplied object.
- Verify persisted metadata after writing.
- Never generate revision numbers or revision IDs.
- Never decide whether a revision is legitimate in its transaction context.

The transaction coordinator owns revision generation and transaction sequencing.

**Possible failures:**

- `REPOSITORY_METADATA_INVALID`
- `REPOSITORY_STORAGE_WRITE_FAILED`
- `REPOSITORY_STORAGE_PERMISSION_DENIED`
- `REPOSITORY_INTEGRITY_CHECK_FAILED`
- `REPOSITORY_RECOVERY_REQUIRED`

### 4.5 `createBackup(configuration, metadata)`

**Signature:**

```js
createBackup(configuration, metadata)
```

**Success:**

```js
{
  ok: true,
  value: {
    backupId: "unique-backup-id",
    revision: 6,
    revisionId: "unique-revision-id"
  }
}
```

Requirements:

- Generate a unique opaque backup ID.
- Validate configuration using core's `validateConfiguration()`.
- Validate revision metadata.
- Never modify active configuration.
- Never mutate caller inputs.
- Never overwrite an existing backup.
- Persist and verify the backup before reporting success.
- Return the generated backup ID and associated revision metadata.
- Never independently perform backup retention cleanup.
- Never decide transaction commitment.

The transaction coordinator supplies the configuration and its associated revision metadata. The repository validates their individual structures; it does not independently prove their historical association.

#### Backup record schema

```json
{
  "backupId": "unique-backup-id",
  "configuration": {
    "version": 1,
    "blocklist": [],
    "protection": {
      "mode": "manual",
      "enabled": false
    },
    "schedule": {
      "enabled": false,
      "periods": []
    }
  },
  "metadata": {
    "revision": 6,
    "revisionId": "unique-revision-id"
  },
  "checksum": "sha256-checksum"
}
```

The SHA-256 checksum covers:

- `backupId`
- `configuration`
- `metadata`

The checksum field itself is excluded.

Checksum generation must use deterministic serialization and a defined encoding.

SHA-256 detects accidental corruption; it does not establish authenticity or protect against deliberate tampering.

Successfully created backups are immutable.

**Possible failures:**

- `REPOSITORY_CONFIGURATION_INVALID`
- `REPOSITORY_METADATA_INVALID`
- `REPOSITORY_BACKUP_CREATION_FAILED`
- `REPOSITORY_STORAGE_PERMISSION_DENIED`
- `REPOSITORY_INTEGRITY_CHECK_FAILED`
- `REPOSITORY_RECOVERY_REQUIRED`

A failed backup must not be reported as successful or left eligible for ordinary retrieval. Recovery-critical artifacts must not be deleted merely as cleanup.

### 4.6 `listBackups()`

**Signature:**

```js
listBackups()
```

**Success:**

```js
{
  ok: true,
  value: [
    {
      backupId: "backup-6",
      revision: 6,
      revisionId: "rev-6"
    },
    {
      backupId: "backup-5",
      revision: 5,
      revisionId: "rev-5"
    }
  ]
}
```

Requirements:

- Return backup metadata only.
- Return an empty array if no backups exist.
- Return backups in descending revision order.
- Use deterministic `backupId` ordering for equal revisions.
- Include only backups whose records pass structural and integrity checks.
- Exclude individually corrupted backups.
- Never delete or repair corrupted backups.
- Never perform retention cleanup.

If the backup directory cannot be read reliably, return `REPOSITORY_STORAGE_READ_FAILED`.

A corrupted individual backup must not prevent other valid backups from being listed.

### 4.7 `readBackup(backupId)`

**Signature:**

```js
readBackup(backupId)
```

**Success:**

```js
{
  ok: true,
  value: {
    backupId: "backup-6",
    configuration: {},
    metadata: {
      revision: 6,
      revisionId: "rev-6"
    }
  }
}
```

Requirements:

1. Validate the backup identifier.
2. Locate the requested backup.
3. Verify its SHA-256 checksum.
4. Validate its configuration using core.
5. Validate its revision metadata.
6. Return independent snapshots.

Never repair a backup or return partially validated data.

**Failure mapping:**

| Situation                                | Error code                          |
| ---------------------------------------- | ----------------------------------- |
| Invalid backup identifier                | `REPOSITORY_BACKUP_INVALID`         |
| Backup does not exist                    | `REPOSITORY_BACKUP_NOT_FOUND`       |
| Invalid backup configuration or metadata | `REPOSITORY_BACKUP_INVALID`         |
| Checksum verification fails              | `REPOSITORY_INTEGRITY_CHECK_FAILED` |
| Storage read failure                     | `REPOSITORY_STORAGE_READ_FAILED`    |
| Recovery required                        | `REPOSITORY_RECOVERY_REQUIRED`      |

### 4.8 `readTransactionJournal()`

**Signature:**

```js
readTransactionJournal()
```

**Success:**

```js
{
  ok: true,
  value: {
    journal: {}
  }
}
```

Requirements:

- Read the persisted journal.
- Validate its structure against the approved journal schema.
- Verify its integrity.
- Return an independent snapshot.
- Never modify or automatically repair it.
- Never interpret transaction outcomes.
- Never initiate recovery.
- Never silently create a replacement journal.

The complete journal schema is deferred to Phase 4.3.6 and must be defined before its implementation.

A missing journal during normal operation returns `REPOSITORY_JOURNAL_INVALID`. First-install initialization is handled separately.

**Possible failures:**

- `REPOSITORY_JOURNAL_READ_FAILED`
- `REPOSITORY_JOURNAL_INVALID`
- `REPOSITORY_INTEGRITY_CHECK_FAILED`
- `REPOSITORY_RECOVERY_REQUIRED`

### 4.9 `writeTransactionJournal(journal)`

**Signature:**

```js
writeTransactionJournal(journal)
```

**Success:**

```js
{
  ok: true,
  value: {
    written: true
  }
}
```

Requirements:

- Validate the complete journal structure against the approved schema.
- Reject missing, unexpected or invalid properties.
- Never mutate the caller's object.
- Persist the supplied journal contents without silently changing them.
- Verify persisted contents before reporting success.
- Never decide whether a transaction should commit or roll back.
- Never replace the journal with an empty or default journal after failure.

The transaction coordinator determines whether a journal state is legitimate in its transaction context.

**Failure mapping:**

| Situation                            | Error code                             |
| ------------------------------------ | -------------------------------------- |
| Invalid journal structure            | `REPOSITORY_JOURNAL_INVALID`           |
| Journal write failure                | `REPOSITORY_JOURNAL_WRITE_FAILED`      |
| Storage permission denied            | `REPOSITORY_STORAGE_PERMISSION_DENIED` |
| Persisted journal fails verification | `REPOSITORY_INTEGRITY_CHECK_FAILED`    |
| Recovery required                    | `REPOSITORY_RECOVERY_REQUIRED`         |

---

## 5. Storage adapter contract

The storage adapter provides primitive storage operations.

It must not understand PriorityX configurations, revisions, backups or transaction journals.

### 5.1 Required operations

```js
readFile(key)
writeFile(key, contents)
replaceFile(sourceKey, destinationKey)
deleteFile(key)
listFiles(directoryKey)
fileExists(key)
```

All operations are asynchronous.

### 5.2 Data representation

File contents are exchanged as UTF-8 text strings.

The repository owns JSON serialization, deserialization and validation.

The adapter owns underlying storage mechanics.

### 5.3 Logical storage keys

The repository uses logical relative storage keys rather than absolute filesystem paths.

Examples:

```text
configuration.json
revision.json
journal.json
backups/backup-6.json
```

The platform adapter resolves logical keys to physical storage locations internally.

### 5.4 Path safety

The adapter must reject:

- Absolute paths.
- Path traversal segments such as `..`.
- Empty keys.
- Null bytes.
- Paths that resolve outside the configured storage root.

Path resolution and containment checks must occur inside the adapter.

### 5.5 Operation guarantees

- `readFile()` returns complete contents or fails.
- `writeFile()` creates a new file and fails if the destination already exists.
- `replaceFile()` replaces the destination with complete source contents without exposing partially written destination contents.
- `replaceFile()` preserves the source file.
- `deleteFile()` reports deletion success or failure.
- `listFiles()` returns a complete listing or fails.
- `fileExists()` distinguishes a missing file from an actual storage error.

Atomic replacement guarantees vary by platform and storage mechanism. Each adapter must document and test its actual guarantees.

These guarantees do not replace the broader transaction journal and recovery protocol.

### 5.6 Adapter error handling

The adapter reports low-level failures through rejected promises.

The repository catches and translates these into stable structured errors.

Permission failures must remain distinguishable from general storage failures.

Raw platform errors must not leak through ordinary repository results.

---

## 6. Initialization boundary

Repository construction and first-install initialization are separate.

A dedicated initialization component outside the repository owns first-install initialization.

It is responsible for:

- Establishing that the installation is genuinely new.
- Creating the required storage structure.
- Creating the default configuration.
- Creating initial revision metadata.
- Creating the initial transaction journal.
- Creating and verifying initialization metadata.
- Verifying the complete initial state.

Ordinary repository reads must never silently create missing configuration, revision metadata or journal records.

Missing or corrupted initialization metadata must not be treated as proof of a new installation.

---

## 7. Error taxonomy

The repository uses the following approved error categories and stable codes.

| Category       | Error codes                                                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Configuration  | `REPOSITORY_CONFIGURATION_INVALID`, `REPOSITORY_CONFIGURATION_MISSING`                                                           |
| Storage        | `REPOSITORY_STORAGE_READ_FAILED`, `REPOSITORY_STORAGE_WRITE_FAILED`, `REPOSITORY_STORAGE_PERMISSION_DENIED`                      |
| Integrity      | `REPOSITORY_INTEGRITY_CHECK_FAILED`, `REPOSITORY_METADATA_INVALID`                                                               |
| Backup         | `REPOSITORY_BACKUP_CREATION_FAILED`, `REPOSITORY_BACKUP_NOT_FOUND`, `REPOSITORY_BACKUP_INVALID`                                  |
| Journal        | `REPOSITORY_JOURNAL_READ_FAILED`, `REPOSITORY_JOURNAL_WRITE_FAILED`, `REPOSITORY_JOURNAL_INVALID`                                |
| Initialization | `REPOSITORY_INITIALIZATION_REQUIRED`, `REPOSITORY_INITIALIZATION_METADATA_MISSING`, `REPOSITORY_INITIALIZATION_METADATA_INVALID` |
| Recovery       | `REPOSITORY_RECOVERY_REQUIRED`, `REPOSITORY_RECOVERY_FAILED`                                                                     |

Repository-level failures describe persistence conditions.

The transaction coordinator interprets failures in transaction and recovery workflows.

The configuration service translates lower-level failures into application-level responses.

Interfaces display safe user-facing messages.

---

## 8. Data integrity and ownership

The repository must follow these rules:

1. Never mutate caller-supplied objects.
2. Never expose internal mutable references.
3. Return independent snapshots.
4. Validate configuration before persistence and after loading.
5. Validate revision metadata before persistence and after loading.
6. Verify backup integrity before returning backups.
7. Verify journal integrity before returning journal records.
8. Never silently reconcile inconsistent configuration and revision records.
9. Never silently repair corrupted data.
10. Never silently restore a backup.
11. Never silently initialize missing persisted data.

Configuration and revision metadata represent one logical configuration state even though they are stored separately.

If their relationship cannot be established reliably, the repository returns `REPOSITORY_RECOVERY_REQUIRED`. It must not guess which record is authoritative.

---

## 9. Acceptance criteria

Phase 4.3.1 is ready for implementation only when its contract satisfies these checks:

1. All nine repository methods have defined signatures and result contracts.
2. Invalid configuration and metadata are rejected.
3. Caller objects are never mutated.
4. Returned data is independent of internal storage state.
5. Backup creation, retrieval and integrity verification are defined.
6. Corrupted backups are excluded from listings.
7. Journal reads and writes validate structure and integrity.
8. Storage failures are translated into structured repository errors.
9. Repository construction rejects incomplete storage adapters.
10. Repository never silently initializes, repairs or recovers persisted data.
11. Core remains independent of the repository.
12. Repository does not perform transaction coordination.
13. The storage adapter enforces logical-key containment.
14. Platform-specific atomic replacement guarantees are documented and tested.
15. The repository and adapter contracts can be tested independently.

---

## 10. Deferred decisions

The following are intentionally not finalized in Phase 4.3.1:

- Complete transaction journal schema: Phase 4.3.6.
- Transaction state machine and durable commit protocol: Phase 4.3.6.
- Atomic file replacement implementation details: Phase 4.3.3.
- Backup creation and verification implementation details: Phase 4.3.4.
- Revision metadata persistence implementation: Phase 4.3.5.
- Transaction coordination and recovery implementation: Phase 4.3.6.
- Platform-specific adapter implementations.

These decisions must be finalized at their designated stages before implementation of those stages.

---

## 11. Approval status

| Item                                             | Status                             |
| ------------------------------------------------ | ---------------------------------- |
| Repository responsibilities and boundaries       | Approved                           |
| Nine repository operations                       | Approved                           |
| Repository construction and dependency injection | Approved                           |
| Six-method storage adapter interface             | Approved                           |
| Asynchronous operations                          | Approved                           |
| Logical storage keys and path safety             | Approved                           |
| Backup creation and retrieval contracts          | Approved                           |
| Backup record schema                             | Approved                           |
| Journal schema deferred to Phase 4.3.6           | Approved                           |
| Error handling                                   | Approved                           |
| Acceptance criteria                              | Approved                           |
| Consolidated document                            | Awaiting final review and approval |

**Phase 4.3.1 is complete.**
