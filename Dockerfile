# Holds what the README's build commands made: the server program and the built pages.
FROM debian:trixie-slim
COPY build/paste_server /app/paste_server
COPY frontend/dist /app/frontend
# COPY keeps the host's access rules, which can shut out the user below.
RUN chmod -R a+rX /app && install -d -o 65534 -g 65534 -m 700 /data
ENV PASTE_PORT=8000 PASTE_DATA_FOLDER=/data PASTE_FRONTEND_FOLDER=/app/frontend
USER 65534:65534
VOLUME /data
CMD ["/app/paste_server"]
