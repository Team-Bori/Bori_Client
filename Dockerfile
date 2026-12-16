# 행보관 웹 이미지: 빌드한 정적 파일 + /api·/ws를 API 컨테이너(app:8080)로 넘기는 nginx.
# GitHub Actions에서 빌드해 GHCR에 올린다(.github/workflows/docker-publish.yml).
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src src
RUN npm run build

FROM nginx:stable-alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
