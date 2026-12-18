#!/usr/bin/env bash
# 仅在本机启动临时服务，不载入生产配置或账号库。
set -euo pipefail
cd "$(dirname "$0")/.."
site=$PWD
server=$(cd ../lateron-server && pwd)
binary=$server/apps/crdt_sync/build/cli/linux_x64/bundle/bin/crdt_sync
caddy=${CADDY_BIN:-caddy}
command -v "$caddy" >/dev/null || { echo '请安装 Caddy 或设置 CADDY_BIN。' >&2; exit 1; }
[[ -x $binary ]] || { echo '请先在后端 apps/crdt_sync 下运行 dart build cli。' >&2; exit 1; }
[[ -s dist/client/status/index.html ]] || bun run build
work=$(mktemp -d)
pids=()
cleanup() {
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
  wait || true
  rm -rf -- "$work"
}
trap cleanup EXIT
trap 'exit 0' INT TERM
export XDG_CONFIG_HOME=$work/config XDG_DATA_HOME=$work/data
export CRDT_DATABASE_PATH=$work/test.sqlite CRDT_PORT=8790
export BETTER_AUTH_SECRET=$(bun -e 'console.log(crypto.randomUUID())') BETTER_AUTH_URL=http://127.0.0.1:18078
export SQLITE_DATABASE_PATH=$work/account.sqlite
python3 - "$server" "$site" "$work" <<'PY'
from pathlib import Path
import re, socket, sys
server, site, work = map(Path, sys.argv[1:])
for port in (8790,18078,8098):
    with socket.socket() as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        sock.bind(('127.0.0.1',port))
config=(server/'deploy/Caddyfile').read_text()
snippet=config.split('api.whispera.ink {',1)[0]
website=config.split('\nwhispera.ink {\n',1)[1].split('www.whispera.ink {',1)[0]
local='{\n admin off\n}\n'+snippet+'http://127.0.0.1:8098 {\n bind 127.0.0.1\n'+website
local=local.replace('127.0.0.1:8787','127.0.0.1:18078')
local, replaced=re.subn(r'(^\s*root\s+\*\s+)\S+', lambda m: f'{m.group(1)}"{site}/dist/client"', local, flags=re.M)
if not replaced:
    raise SystemExit('未在 Caddyfile 的官网配置中找到 root 指令。')
(work/'Caddyfile').write_text(local)
PY
"$binary" init
"$binary" & pids+=("$!")
bun --no-env-file scripts/preview-api.ts & pids+=("$!")
"$caddy" run --config "$work/Caddyfile" & pids+=("$!")
echo '本地联调 http://127.0.0.1:8098/status，按 Ctrl+C 退出。'
wait -n
