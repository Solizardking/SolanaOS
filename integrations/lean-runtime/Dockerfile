FROM rust:1.93.1-slim-bookworm AS build
SHELL ["/bin/bash","-o","pipefail","-c"]
ENV DEBIAN_FRONTEND=noninteractive ELAN_HOME=/opt/elan PATH=/opt/elan/bin:$PATH
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl zstd xz-utils python3 && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://raw.githubusercontent.com/leanprover/elan/master/elan-init.sh -o /tmp/elan-init.sh && sh /tmp/elan-init.sh -y --default-toolchain none && rm /tmp/elan-init.sh && elan toolchain install leanprover/lean4:v4.34.0
WORKDIR /work
COPY verification/guardian-v1/SkillPolicy.lean verification/guardian-v1/Guardian.lean /work/model/
COPY crates/kit-core/src/guardian_v1.rs crates/kit-core/src/guardian_v1.rs
COPY verification/guardian-v1/runtime/main.rs verification/guardian-v1/runtime/main.rs
COPY verification/guardian-v1/runtime/verify-process.py verify-process.py
RUN rustc --edition=2024 --test verification/guardian-v1/runtime/main.rs -o /tmp/test && /tmp/test
RUN rustc --edition=2024 -C opt-level=2 verification/guardian-v1/runtime/main.rs -o /tmp/guardian
RUN cd model && ELAN_TOOLCHAIN=leanprover/lean4:v4.34.0 lean -DwarningAsError=true -o SkillPolicy.olean SkillPolicy.lean && ELAN_TOOLCHAIN=leanprover/lean4:v4.34.0 LEAN_PATH=/work/model lean -DwarningAsError=true --run Guardian.lean > /tmp/oracle.csv
RUN python3 verify-process.py && echo 'ea51e31c4702432bc9f805b5a2bccaab220d2e923146361ac086510890351b97  /tmp/guardian' | sha256sum -c -
FROM node:22-bookworm-slim
WORKDIR /app
COPY --from=build /tmp/guardian /usr/local/bin/guardian
COPY server.mjs server.test.mjs ./
USER node
RUN node --test server.test.mjs
EXPOSE 8080
CMD ["node","server.mjs"]
