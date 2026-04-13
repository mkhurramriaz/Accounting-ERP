# Build stage
FROM node:20-alpine as build

WORKDIR /app

COPY package*.json ./
# Legacy peer deps may be required based on earlier npm install output
RUN npm install --legacy-peer-deps

COPY . .

ARG VITE_BACKEND_SERVER
ARG VITE_FILE_BASE_URL
ARG VITE_WEBSITE_URL

ENV VITE_BACKEND_SERVER=$VITE_BACKEND_SERVER
ENV VITE_FILE_BASE_URL=$VITE_FILE_BASE_URL
ENV VITE_WEBSITE_URL=$VITE_WEBSITE_URL

RUN npm run build

# Serve stage
FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
