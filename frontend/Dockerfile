# Docker frontend: build React với Vite, sau đó phục vụ qua nginx lightweight.
# Nginx reverse-proxy /api sang backend, giúp tránh CORS khi chạy Docker Compose.
FROM node:22-alpine AS builder
WORKDIR /client
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /client/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
