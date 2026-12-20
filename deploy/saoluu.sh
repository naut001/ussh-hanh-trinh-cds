#!/bin/sh
# Sao lưu dữ liệu hằng ngày. Chạy bằng cron của user usshcds hoặc root:
#   15 2 * * * /opt/ussh-cds/deploy/saoluu.sh
# Bản sao lưu chứa tài khoản (đã băm) và khóa ký phiên: giữ ở nơi chỉ quản trị viên đọc được.
set -eu
APP=/opt/ussh-cds
DEST=/var/backups/ussh-cds
KEEP_DAYS=30
umask 077
mkdir -p "$DEST"
STAMP=$(date +%Y%m%d-%H%M)
tar -czf "$DEST/ussh-cds-$STAMP.tar.gz" -C "$APP" data public/uploads
find "$DEST" -name 'ussh-cds-*.tar.gz' -mtime +$KEEP_DAYS -delete
