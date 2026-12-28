# Build upstream Paperclip from a pinned ref.
FROM node:22-bookworm AS paperclip-build
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    git \
    && rm -rf /var/lib/apt/lists/*
RUN corepack enable

# Staging build target: tested NeuralNext Gemini MCP adapter fork.
ARG PAPERCLIP_REPO=https://github.com/datasignz/paperclip.git
ARG PAPERCLIP_REF=codex/staging-low-trust-secret-binding-editor-20261222
ARG PAPERCLIP_COMMIT=54da22bce2f04f434648916ab5ca4a68d8b793c8

WORKDIR /paperclip
RUN git clone --depth 1 --branch "${PAPERCLIP_REF}" "${PAPERCLIP_REPO}" . \
    && test "$(git rev-parse HEAD)" = "${PAPERCLIP_COMMIT}"
RUN git apply patches/neuralnext-engage-staging-fixes.patch
COPY patches/gemini-local-api-bridge.patch /tmp/gemini-local-api-bridge.patch
RUN git apply /tmp/gemini-local-api-bridge.patch
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @paperclipai/ui build
RUN pnpm --filter @paperclipai/plugin-sdk build
RUN pnpm --filter @paperclipai/server build
RUN test -f server/dist/index.js

# Runtime image (direct Paperclip server, no wrapper).
FROM node:22-bookworm
ENV NODE_ENV=production
ENV CLAUDE_CODE_BUBBLEWRAP=1
# Match upstream production image defaults (paperclipai/paperclip Dockerfile) so
# agent tooling, OpenCode, and config paths behave the same in containers.
ENV HOME=/paperclip \
    PAPERCLIP_INSTANCE_ID=default \
    PAPERCLIP_CONFIG=/paperclip/instances/default/config.json \
    OPENCODE_ALLOW_ALL_MODELS=true \
    GEMINI_SANDBOX=false

RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    git \
    jq \
    openssh-client \
    ripgrep \
    tini \
    && rm -rf /var/lib/apt/lists/*
RUN corepack enable

WORKDIR /app
COPY --from=paperclip-build /paperclip /app
COPY google-antigravity-adapter /app/extensions/google-antigravity-adapter
RUN mkdir -p /app/extensions/google-antigravity-adapter/node_modules/@paperclipai \
    && ln -s /app/packages/adapter-utils /app/extensions/google-antigravity-adapter/node_modules/@paperclipai/adapter-utils

WORKDIR /wrapper
COPY package.json /wrapper/package.json
RUN npm install --omit=dev && npm cache clean --force
COPY src /wrapper/src
COPY scripts/entrypoint.sh /wrapper/entrypoint.sh
COPY scripts/bootstrap-ceo.mjs /wrapper/template/bootstrap-ceo.mjs
COPY scripts/register-google-antigravity-adapter.mjs /wrapper/scripts/register-google-antigravity-adapter.mjs
RUN chmod +x /wrapper/entrypoint.sh

# Optional local adapters/tools parity with upstream Dockerfile.
# Pinned (not @latest): an unpinned upstream release could break builds for
# every new deploy of this template with no warning. Bump deliberately.
RUN npm install --global --omit=dev \
    @anthropic-ai/claude-code@2.1.280 \
    @openai/codex@0.156.1 \
    opencode-ai@1.18.32 \
    @google/gemini-cli@0.60.0
RUN npm install --global --omit=dev tsx@4.23.15

# Google Antigravity CLI for the staging ACP adapter. Pin the official Linux x64
# release and its GitHub-provided SHA-256 so rebuilds do not drift.
ARG ANTIGRAVITY_CLI_VERSION=1.5.31
ARG ANTIGRAVITY_CLI_SHA256=5aa8b7ef5fe9c5d008bfceeb9db6ad9519f5a4be4b32d15711e5991e9138d076
ENV AGY_CLI_DISABLE_AUTO_UPDATE=true
RUN set -eux; \
    curl --fail --silent --show-error --location --retry 2 --connect-timeout 15 --max-time 180 \
      "https://github.com/google-antigravity/antigravity-cli/releases/download/${ANTIGRAVITY_CLI_VERSION}/agy_cli_linux_x64.tar.gz" \
      -o /tmp/agy-cli.tar.gz; \
    echo "${ANTIGRAVITY_CLI_SHA256}  /tmp/agy-cli.tar.gz" | sha256sum -c -; \
    tar -xzf /tmp/agy-cli.tar.gz -C /tmp antigravity; \
    install -m 0755 /tmp/antigravity /usr/local/bin/agy; \
    /usr/local/bin/agy --version | grep -F "${ANTIGRAVITY_CLI_VERSION}"; \
    rm -f /tmp/agy-cli.tar.gz /tmp/antigravity
RUN mkdir -p /paperclip \
    && chown -R node:node /app /paperclip /wrapper

# Railway sets PORT at runtime and this process binds to it.
# Entrypoint runs as root, fixes /paperclip volume permissions, then execs as node.
EXPOSE 3100
# tini, not node, is PID 1. The entrypoint ends in `exec`, so without an init
# node inherits PID 1 and never wait()s the orphans the kernel re-parents onto
# it — agent runs spawn git/claude/esbuild/sh descendants that outlive their
# leader, so they pile up as permanent zombies until the cgroup pid limit is
# exhausted and every fork() in the container fails.
ENTRYPOINT ["/usr/bin/tini", "--", "/wrapper/entrypoint.sh"]
CMD ["node", "/wrapper/src/server.js"]
