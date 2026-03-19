#!/usr/bin/env bash

set -euo pipefail

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "Error: pg_dump is required but not installed." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
DB_BACKUP_URL="${DIRECT_URL:-${DATABASE_URL:-}}"

if [[ -z "${DB_BACKUP_URL}" ]]; then
  echo "Error: set DIRECT_URL (preferred) or DATABASE_URL before running backup." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}" 2>/dev/null || true

TIMESTAMP="$(date -u +"%Y%m%dT%H%M%SZ")"
BACKUP_FILE="${BACKUP_DIR}/dontforget-${TIMESTAMP}.dump"

echo "Creating PostgreSQL backup at ${BACKUP_FILE}"
pg_dump "${DB_BACKUP_URL}" \
  --format=custom \
  --no-owner \
  --no-privileges \
  --verbose \
  --file "${BACKUP_FILE}"

chmod 600 "${BACKUP_FILE}" 2>/dev/null || true

if command -v shasum >/dev/null 2>&1; then
  shasum -a 256 "${BACKUP_FILE}" > "${BACKUP_FILE}.sha256"
fi

if [[ "${RETENTION_DAYS}" =~ ^[0-9]+$ ]]; then
  find "${BACKUP_DIR}" -type f \( -name '*.dump' -o -name '*.sha256' \) -mtime +"${RETENTION_DAYS}" -delete
fi

echo "Backup complete: ${BACKUP_FILE}"
