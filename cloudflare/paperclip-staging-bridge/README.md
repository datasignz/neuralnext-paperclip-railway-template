# NeuralNext Paperclip staging sandbox bridge

This directory contains a staging-only deployment of Paperclip's official Cloudflare Sandbox bridge.

- Upstream source: `paperclipai/paperclip`, commit `a809d70ca15f4f862f2a045c14e18fed6309962b`, under `packages/plugins/sandbox-providers/cloudflare/bridge-template/`.
- Cloudflare Worker: `neuralnext-paperclip-staging-bridge`.
- Container size: `standard-2`, with at most one concurrent instance.
- The container image includes Gemini CLI `0.60.0` for the staging agent runtime. No API credentials are baked into the image.
- Every bridge request requires the `BRIDGE_AUTH_TOKEN` Worker secret; configure the matching value as a secret on the Paperclip staging environment.
- Use `keepAlive=false` and `reuseLease=false` for the staging probe and first task; Paperclip destroys the sandbox when the run releases its lease.

## Cloudflare Workers Builds

Connect this public repository to a separate staging Worker, set the root directory to `cloudflare/paperclip-staging-bridge`, build command to `npm install && npm run typecheck`, and deploy command to `npm run deploy`. Workers Builds performs the Dockerfile image build remotely, so a local Docker engine is not needed.

## Source and license

The bridge implementation is based on the upstream Paperclip template and retains its MIT license. This staging copy intentionally sets `max_instances` to 1.
