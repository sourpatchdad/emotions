# The demo's image: a finished web build and nginx, and nothing that has to be built. The workflow that publishes it
# (.github/workflows/demo-publish.yml) takes this file and nginx.conf from main, never from an experiment.
FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY site /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
