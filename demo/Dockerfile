# Demo site image: build with Node, serve the static files from unprivileged nginx on port 8080.
# Base images are pinned by digest; Dependabot proposes updates.
FROM node:24-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
# version.json is what the deploy check reads to know which build is live.
ARG COMMIT=unknown
RUN printf '{"commit":"%s"}\n' "$COMMIT" > dist/version.json

FROM nginxinc/nginx-unprivileged:1.30-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
LABEL org.opencontainers.image.source=https://github.com/samuel-nnadi/golden-path-ci
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 8080
