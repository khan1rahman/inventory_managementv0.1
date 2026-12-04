FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends sqlite3 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /workspace
COPY database/ /workspace/database/
COPY scripts/ /workspace/scripts/
CMD ["sh", "-c", "python /workspace/database/init_database.py && exec tail -f /dev/null"]
