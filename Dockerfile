FROM nginx:1.27-alpine
COPY index.html programok.html assets/ /usr/share/nginx/html/
EXPOSE 80
