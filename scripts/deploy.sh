#!/usr/bin/env bash
set -euo pipefail

# Ensure Node, npm, and pm2 are on PATH in non-interactive SSH sessions (including nvm)
export PATH="$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
if [ -s "$HOME/.nvm/nvm.sh" ]; then
  export NVM_DIR="$HOME/.nvm"
  # shellcheck disable=SC1091
  . "$NVM_DIR/nvm.sh"
fi
if [ -s "/root/.nvm/nvm.sh" ] && ! command -v npm >/dev/null 2>&1; then
  export NVM_DIR="/root/.nvm"
  # shellcheck disable=SC1091
  . "$NVM_DIR/nvm.sh"
fi
if [ -d "$HOME/.nvm/versions/node" ] && ! command -v npm >/dev/null 2>&1; then
  LATEST_NODE=$(ls -1 "$HOME/.nvm/versions/node" | sort -V | tail -n 1)
  [ -n "$LATEST_NODE" ] && export PATH="$HOME/.nvm/versions/node/$LATEST_NODE/bin:$PATH"
fi

APP_DIR="/var/www/Ducat-Assessment-Tool"
cd "$APP_DIR"

echo "========================================"
echo " Starting smart deploy: $(date -u)"
echo "========================================"

PREV="${PREV_COMMIT:-}"
NEW="${NEW_COMMIT:-$(git rev-parse HEAD)}"
FORCE_ALL="${DEPLOY_ALL:-false}"

if [ "$FORCE_ALL" = "true" ] || [ -z "$PREV" ] || [ "$PREV" = "$NEW" ]; then
  echo "Mode: FULL deploy (all apps)"
  CHANGED=""
  BACKEND_CHANGED=1
  STUDENT_CHANGED=1
  FACULTY_CHANGED=1
  ADMIN_CHANGED=1
  DOCKER_CHANGED=1
  PKG_BACKEND=1
  PKG_STUDENT=1
  PKG_FACULTY=1
  PKG_ADMIN=1
else
  CHANGED=$(git diff --name-only "$PREV" "$NEW" || true)
  echo "Changed files ($PREV..$NEW):"
  echo "$CHANGED"

  has_change() { echo "$CHANGED" | grep -qE "$1"; }

  BACKEND_CHANGED=0; has_change '^backend/' && BACKEND_CHANGED=1
  STUDENT_CHANGED=0; has_change '^student-frontend/' && STUDENT_CHANGED=1
  FACULTY_CHANGED=0; has_change '^faculty-frontend/' && FACULTY_CHANGED=1
  ADMIN_CHANGED=0;   has_change '^admin-frontend/' && ADMIN_CHANGED=1
  DOCKER_CHANGED=0;  has_change '^docker/' && DOCKER_CHANGED=1

  PKG_BACKEND=0; has_change '^backend/package(-lock)?\.json$' && PKG_BACKEND=1
  PKG_STUDENT=0; has_change '^student-frontend/package(-lock)?\.json$' && PKG_STUDENT=1
  PKG_FACULTY=0; has_change '^faculty-frontend/package(-lock)?\.json$' && PKG_FACULTY=1
  PKG_ADMIN=0;   has_change '^admin-frontend/package(-lock)?\.json$' && PKG_ADMIN=1
fi

build_frontend() {
  local dir="$1"
  local pkg_changed="$2"
  echo "--- Deploying $dir ---"
  cd "$APP_DIR/$dir"
  if [ "$pkg_changed" = "1" ] || [ ! -d "node_modules" ]; then
    echo "Installing dependencies in $dir..."
    npm install --no-audit --no-fund
  fi
  echo "Building $dir..."
  npm run build
  cd "$APP_DIR"
}

if [ "$DOCKER_CHANGED" = "1" ]; then
  echo "--- Rebuilding changed Docker images ---"
  build_img() {
    local folder="$1"
    local tag="$2"
    if [ "$FORCE_ALL" = "true" ] || [ -z "$CHANGED" ] || echo "$CHANGED" | grep -qE "^docker/${folder}/"; then
      echo "Building $tag from docker/$folder..."
      docker build -t "$tag" "docker/$folder"
    fi
  }
  build_img java codeassess-java
  build_img python codeassess-python
  build_img javascript codeassess-js
  build_img c codeassess-c
  build_img cpp codeassess-cpp
  build_img sql codeassess-sql
fi

if [ "$BACKEND_CHANGED" = "1" ] || [ "$DOCKER_CHANGED" = "1" ]; then
  echo "--- Deploying backend ---"
  cd "$APP_DIR/backend"
  if [ "$PKG_BACKEND" = "1" ] || [ ! -d "node_modules" ]; then
    echo "Installing backend dependencies..."
    npm install --no-audit --no-fund
  fi
  cd "$APP_DIR"
  echo "Restarting PM2 process CDT..."
  pm2 restart CDT
fi

[ "$STUDENT_CHANGED" = "1" ] && build_frontend "student-frontend" "$PKG_STUDENT"
[ "$FACULTY_CHANGED" = "1" ] && build_frontend "faculty-frontend" "$PKG_FACULTY"
[ "$ADMIN_CHANGED" = "1" ]   && build_frontend "admin-frontend"   "$PKG_ADMIN"

echo "--- Health check ---"
sleep 2
if curl -fsS http://127.0.0.1:5000/api/health > /dev/null; then
  echo "Backend health check PASSED!"
else
  echo "WARNING: Backend health check failed. Check 'pm2 logs CDT'."
  exit 1
fi

echo "========================================"
echo " Deploy finished cleanly: $(date -u)"
echo "========================================"
