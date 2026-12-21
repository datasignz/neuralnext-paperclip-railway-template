# NeuralNext Paperclip production sandbox bridge

This is the isolated production deployment of Paperclip's Cloudflare Sandbox bridge.

- Worker: `neuralnext-paperclip-production-bridge`
- Runtime: Cloudflare Sandbox SDK with a separate Durable Object namespace.
- Container concurrency: one.
- Gemini CLI is included in the image; credentials are injected at task start from Paperclip secrets and are not baked into the image.
- Every bridge request requires the `BRIDGE_AUTH_TOKEN` Worker secret, matched by a Paperclip secret binding.
- Keep `keepAlive=false` and `reuseLease=false` for the single approved production task.

Source is copied from the reviewed staging bridge implementation and deployed independently with this production-only Worker name and Durable Object namespace.

Cloudflare build root: `cloudflare/paperclip-production-bridge`. The production Worker must be built from this branch, not the default branch.
