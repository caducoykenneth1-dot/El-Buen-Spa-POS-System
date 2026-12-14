#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

repo_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
backup_dir="${BACKUP_DIR:-${repo_root}/backups}"
retention_days="${BACKUP_RETENTION_DAYS:-14}"

if [[ ! "${retention_days}" =~ ^[1-9][0-9]*$ ]]; then
  echo "BACKUP_RETENTION_DAYS must be a positive whole number" >&2
  exit 2
fi

mkdir -p -- "${backup_dir}"
chmod 700 -- "${backup_dir}"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
destination="${backup_dir}/spa-pos-${timestamp}-$$.sql.gz"
temporary_file="$(mktemp "${backup_dir}/.spa-pos-${timestamp}.XXXXXX")"
trap 'rm -f -- "${temporary_file}"' EXIT

docker compose exec -T mysql sh -ec 'export MYSQL_PWD="${MYSQL_ROOT_PASSWORD}"; exec mysqldump --user=root --single-transaction --routines --triggers --events --databases "${MYSQL_DATABASE}"' | gzip -c > "${temporary_file}"

gzip -t -- "${temporary_file}"
mv -- "${temporary_file}" "${destination}"
trap - EXIT

find "${backup_dir}" -maxdepth 1 -type f -name 'spa-pos-*.sql.gz' -mtime "+$((retention_days - 1))" -delete

printf 'Database backup created: %s\n' "${destination}"
