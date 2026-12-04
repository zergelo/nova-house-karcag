FROM php:8.3-apache
RUN docker-php-ext-install curl >/dev/null 2>&1 || true
COPY index.html programok.html foglalas-teszt.php /var/www/html/
COPY assets /var/www/html/assets
COPY api /var/www/html/api
EXPOSE 80
