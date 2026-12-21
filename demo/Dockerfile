# Demo site image: build with Node, serve the static files from nginx as a non-root user on port 8080.
# Base images are pinned by digest; Dependabot proposes updates.
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
# version.json is what the deploy check reads to know which build is live.
ARG COMMIT=unknown
RUN printf '{"commit":"%s"}\n' "$COMMIT" > dist/version.json

# Serve from plain Alpine with Alpine's own nginx package. apk upgrade pulls in every
# security fix released since the pinned base was built, so the image scan only
# fails on problems that have no fix yet.
FROM alpine:3.25@sha256:69447917796609cfd4bc55d0e4989e311549510ca3c5ee4eb768e25dce5f78bc
LABEL org.opencontainers.image.source=https://github.com/samuel-nnadi/golden-path-ci
RUN apk upgrade --no-cache && apk add --no-cache nginx
COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
# Run as the nginx user the package creates, never root.
USER nginx
EXPOSE 8080
CMD ["nginx", "-e", "/dev/stderr", "-g", "daemon off;"]
