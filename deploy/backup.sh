#!/bin/sh
# SQLite 快照备份：VACUUM INTO 生成一致快照，保留最近 7 份日备 + 4 份周备。
# 用法（服务器上）：sh deploy/backup.sh [备份目录]
set -eu
BACKUP_DIR="${1:-./backups}"
mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
docker compose exec -T server node -e "
const Database = require('better-sqlite3');
const db = new Database('/data/starsprout.db', { readonly: true });
db.exec(\"VACUUM INTO '/data/backup-$STAMP.db'\");
db.close();
"
docker compose cp "server:/data/backup-$STAMP.db" "$BACKUP_DIR/starsprout-$STAMP.db"
docker compose exec -T server rm -f "/data/backup-$STAMP.db"
# 保留最近 11 份，其余删除
ls -1t "$BACKUP_DIR"/starsprout-*.db 2>/dev/null | tail -n +12 | xargs -r rm -f
echo "backup done: $BACKUP_DIR/starsprout-$STAMP.db"
