FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip pandoc git curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/sync-env
COPY package.json requirements.txt ./
# 若仓库已提交 package-lock.json，则使用严格可复现的 npm ci；首次构建尚未生成 lockfile 时回退 npm install
COPY package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi \
    && pip3 install --no-cache-dir --break-system-packages -r requirements.txt

ENV PATH="/opt/sync-env/node_modules/.bin:${PATH}"
