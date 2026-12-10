# Public clients receive JSON snapshots of a live chat

The public REST API and platform MCP perform chat operations through the same resource-authorized handlers. Each transport has its own OAuth resource so consent and bearer tokens are bound to the intended endpoint.

For a live chat the server subscribes to the existing Yjs document and emits a complete JSON snapshot when messages or generation state change. Reconnection starts with the latest snapshot. This lets a client recover after suspension using its existing OAuth grant and an ordinary HTTP connection. The server checks the grant and document permission before each disclosure. Snapshot size grows with the conversation, so the stream coalesces updates and honors backpressure. [Stream implementation](../../apps/web/lib/rest/chatEvents.ts)
