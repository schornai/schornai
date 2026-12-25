# Potentially unused package files

Generated with `npm run test:scope`. Production imports, re-exports, literal dynamic imports, require calls and type imports are scanned with the TypeScript parser. Test imports never make production code appear used.

Review each candidate before removal. Framework entry points, build scripts, configuration, Python subprocesses and nonliteral dynamic imports can be used without a static import. The inventory includes modules whose only callers are tests.

## No incoming production import

- `packages/database/eslint.config.ts`
- `packages/database/src/aiModel/getAIModelsByType.ts`
- `packages/database/src/documentRepositories/fileToMarkdown.ts`
- `packages/database/src/scheduler/cancelJob.ts`
- `packages/database/src/user/deleteUserAvatar.ts`
- `packages/database/src/user/ensureAdmin.ts`
- `packages/database/src/user/updateUserAvatar.ts`
- `packages/desktop-app/eslint.config.mts`
- `packages/desktop-app/forge.config.ts`
- `packages/desktop-app/postcss.config.js`
- `packages/desktop-app/src/main.ts`
- `packages/desktop-app/src/preload.ts`
- `packages/desktop-app/src/renderer.ts`
- `packages/desktop-app/src/renderer/components/FindBoxesScreen.tsx`
- `packages/desktop-app/vite.main.config.ts`
- `packages/desktop-app/vite.preload.config.ts`
- `packages/desktop-app/vite.renderer.config.ts`
- `packages/realtime/eslint.config.ts`
- `packages/realtime/src/documents/reindex/setReindexStates.ts`
- `packages/service/rollup.config.mjs`
- `packages/service/src/bootstrap.ts`
- `packages/service/src/dev.ts`
- `packages/service/src/main.ts`
- `packages/ui/eslint.config.ts`
- `packages/ui/src/components/header.tsx`
- `packages/utils/eslint.config.ts`
- `packages/utils/src/getLocalized.ts`
- `packages/xrag/eslint.config.mjs`
- `packages/xrag/ollamaModel/createXRAG.ts`
- `packages/xrag/update/bundleUpdate.mts`
- `packages/xrag/update/scripts/echoDockerEnv.ts`
- `packages/xrag/update/scripts/generateSetupFromReadme.ts`
- `packages/xrag/update/scripts/modules/dockerLoadImages.mts`
- `packages/xrag/update/update.mts`

## Outside the apps dependency graph

These files may be used by standalone package applications or tools, even when they have incoming imports.

- `packages/database/eslint.config.ts`
- `packages/database/src/aiModel/getAIModelsByType.ts`
- `packages/database/src/documentRepositories/fileToMarkdown.ts`
- `packages/database/src/scheduler/cancelJob.ts`
- `packages/database/src/user/deleteUserAvatar.ts`
- `packages/database/src/user/ensureAdmin.ts`
- `packages/database/src/user/isAdmin.ts`
- `packages/database/src/user/updateUserAvatar.ts`
- `packages/desktop-app/eslint.config.mts`
- `packages/desktop-app/forge.config.ts`
- `packages/desktop-app/postcss.config.js`
- `packages/desktop-app/src/main.ts`
- `packages/desktop-app/src/main/lib/broadcastIPCMessage.ts`
- `packages/desktop-app/src/main/lib/findBoxes.ts`
- `packages/desktop-app/src/main/lib/findLocalBoxes.ts`
- `packages/desktop-app/src/main/lib/getOwnIPv4.ts`
- `packages/desktop-app/src/main/lib/merge.ts`
- `packages/desktop-app/src/main/lib/pingBox.ts`
- `packages/desktop-app/src/main/lib/raceAll.ts`
- `packages/desktop-app/src/main/setupIPC.ts`
- `packages/desktop-app/src/main/trustedBox.ts`
- `packages/desktop-app/src/preload.ts`
- `packages/desktop-app/src/preload/exposeInMainWorld.ts`
- `packages/desktop-app/src/renderer.ts`
- `packages/desktop-app/src/renderer/App.tsx`
- `packages/desktop-app/src/renderer/components/FindBoxesScreen.tsx`
- `packages/desktop-app/src/renderer/components/FoundBoxTableRow.tsx`
- `packages/desktop-app/vite.main.config.ts`
- `packages/desktop-app/vite.preload.config.ts`
- `packages/desktop-app/vite.renderer.config.ts`
- `packages/eslint-config/base.ts`
- `packages/eslint-config/react-strict.ts`
- `packages/eslint-config/react.ts`
- `packages/eslint-config/strict.ts`
- `packages/realtime/eslint.config.ts`
- `packages/realtime/src/documents/reindex/_types.ts`
- `packages/realtime/src/documents/reindex/setReindexStates.ts`
- `packages/service/rollup.config.mjs`
- `packages/ui/eslint.config.ts`
- `packages/ui/postcss.config.mjs`
- `packages/ui/src/components/header.tsx`
- `packages/utils/eslint.config.ts`
- `packages/utils/src/getLocalized.ts`
- `packages/xrag/eslint.config.mjs`
- `packages/xrag/ollamaModel/createXRAG.ts`
- `packages/xrag/update/build/images.mts`
- `packages/xrag/update/build/workspace.mts`
- `packages/xrag/update/bundleUpdate.mts`
- `packages/xrag/update/scripts/echoDockerEnv.ts`
- `packages/xrag/update/scripts/generateSetupFromReadme.ts`
- `packages/xrag/update/scripts/modules/copy.mts`
- `packages/xrag/update/scripts/modules/dockerLoadImages.mts`
- `packages/xrag/update/scripts/modules/getBundlePaths.mts`
- `packages/xrag/update/update.mts`

## Unresolved internal imports

None.
