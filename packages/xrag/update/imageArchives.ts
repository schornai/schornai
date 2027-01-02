// Only images built by XRAG receive this label. Keep the installer allowlist
// and the archive names in sync with what the bundler actually builds.
export const xragImageLabel = "ai.schorn.xrag.image";

// A downstream Dockerfile can inherit the label. Check the last BuildKit
// history entry too, so extra layers on top of our images disqualify them.
export const imageBuilds: Record<
  string,
  { dockerfile: string; context: string; finalStep: string }
> = {
  "aibox-web:latest": {
    dockerfile: "apps/web/Dockerfile",
    context: ".",
    finalStep: 'CMD ["node" "apps/web/server.js"]',
  },
  "aibox-realtime:latest": {
    dockerfile: "apps/realtime/Dockerfile",
    context: ".",
    finalStep: 'CMD ["node" "./apps/realtime/appRealtime.js"]',
  },
  "aibox-proxy:latest": {
    dockerfile: "apps/proxy/Dockerfile",
    context: "apps/proxy",
    finalStep:
      "COPY nginx.conf.template /etc/nginx/templates/default.conf.template # buildkit",
  },
  "aibox-db-migrate:latest": {
    dockerfile: "packages/xrag/update/database/migration/Dockerfile",
    context: ".",
    finalStep: 'ENTRYPOINT ["/bin/sh" "/app/migrate-entrypoint.sh"]',
  },
};

export function imageArchiveName(reference: string) {
  return `${reference.replaceAll(/\W/gu, "_")}.tar`;
}
