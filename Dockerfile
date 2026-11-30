FROM nginx:1.27-alpine
COPY index.html programok.html /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets
EXPOSE 80
