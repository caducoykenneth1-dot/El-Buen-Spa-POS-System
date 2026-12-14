#!/usr/bin/env bash
set -Eeuo pipefail

repo_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
test_dir="$(mktemp -d)"
trap 'rm -rf -- "${test_dir}"' EXIT
mkdir -p "${test_dir}/bin"
mkdir -p "${test_dir}/backups"
touch "${test_dir}/backups/spa-pos-expired.sql.gz"
touch -d '16 days ago' "${test_dir}/backups/spa-pos-expired.sql.gz"

cat > "${test_dir}/bin/docker" <<'MOCK'
#!/usr/bin/env bash
printf 'CREATE DATABASE spa_pos;\n'
MOCK
chmod +x "${test_dir}/bin/docker"

BACKUP_DIR="${test_dir}/backups" \
BACKUP_RETENTION_DAYS=14 \
PATH="${test_dir}/bin:${PATH}" \
  bash "${repo_root}/scripts/backup-mysql.sh"

backup_file="$(find "${test_dir}/backups" -maxdepth 1 -type f -name 'spa-pos-*.sql.gz' -print -quit)"
test -n "${backup_file}"
gzip -t "${backup_file}"
gzip -cd "${backup_file}" | grep -q 'CREATE DATABASE spa_pos;'
test ! -e "${test_dir}/backups/spa-pos-expired.sql.gz"

if BACKUP_DIR="${test_dir}/invalid" BACKUP_RETENTION_DAYS=0 \
  PATH="${test_dir}/bin:${PATH}" bash "${repo_root}/scripts/backup-mysql.sh" 2>/dev/null; then
  echo "Expected invalid retention to fail" >&2
  exit 1
fi
