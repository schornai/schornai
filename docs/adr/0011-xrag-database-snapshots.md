# Transfer a database as one current snapshot

XRAG replaces a confirmed database as a unit so linked rows, attachments and table grants agree at commit. A merge would need conflict rules for deletions and concurrent schema changes. The [import](../../supabase/migrations/20261220151000_xrag_databases.sql) checks the preview revision and active leases, discards the previous local history on replacement and generates no row events.

Following [ADR 0008](0008-xrag-resource-identities.md), the database has a global identity. Tables and rows retain their original UUIDs alongside destination keys so a later agent or automation import can resolve an exact table even after re-export. An unavailable table blocks the import. Matching by name could grant access to unrelated records.

The archive carries ordered tables and values in `files/tables.json` and each current attachment as a separate file. Unlike [repository files](0010-recoverable-xrag-imports.md), attachments receive fresh private paths. Only the metadata transaction binds them to rows. Interrupted transfers leave unbound drafts for the existing expiry job.
