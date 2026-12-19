FROM docker.io/cloudflare/sandbox:0.7.0

RUN apt-get update \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    bash \
    ca-certificates \
    coreutils \
    curl \
    findutils \
    git \
    tar \
  && rm -rf /var/lib/apt/lists/*

RUN npm install --global --omit=dev @google/gemini-cli@0.60.0 \
  && npm cache clean --force

WORKDIR /workspace
