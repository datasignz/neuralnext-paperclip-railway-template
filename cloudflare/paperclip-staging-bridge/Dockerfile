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
  && mkdir -p /opt/paperclip/bin /opt/paperclip/lib \
  && ln -s "$(command -v gemini)" /opt/paperclip/gemini-real \
  && npm cache clean --force

COPY gemini-settings.mjs /opt/paperclip/lib/gemini-settings.mjs
COPY gemini-wrapper.mjs /opt/paperclip/bin/gemini
RUN chmod 0555 /opt/paperclip/bin/gemini

ENV GEMINI_SANDBOX=false
ENV PATH="/opt/paperclip/bin:${PATH}"

WORKDIR /workspace

