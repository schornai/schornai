# IMPORTANT: Node.js Version Maintenance
# This Dockerfile uses Node.js 26.12.1-slim, which was the latest LTS version at the time of writing.
# To ensure security and compatibility, regularly update the NODE_VERSION ARG to the latest LTS version.
ARG NODE_VERSION=26.14.0-slim

FROM node:${NODE_VERSION}

# Decode the selected audio track for external transcription, including voice duration checks.
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

ENV PORT=9000

# Copy package-related files first to leverage Docker's caching mechanism
COPY package.json package-lock.json ./
COPY apps/realtime/package.json ./apps/realtime/

# Install project dependencies with frozen lockfile for reproducible builds
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund --workspace apps/realtime

# Copy application source code
COPY ./apps/realtime/dist/rollup/appRealtime.js ./apps/realtime/appRealtime.js

# The bundled AI SDK resolves its HTTP client from the emitted entry point.
RUN node -e "const load = require('node:module').createRequire('/app/apps/realtime/appRealtime.js'); load('undici'); if (load('tus-js-client').defaultOptions.httpStack.getName() !== 'NodeHttpStack') throw new Error('XRAG requires Node TUS transport')"

USER node

# Start server
CMD ["node", "./apps/realtime/appRealtime.js"]
