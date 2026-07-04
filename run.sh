#!/usr/bin/env bash
set -e

APP_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$APP_DIR"

# ── Colori ────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; NC='\033[0m'

banner() {
  echo -e "${CYAN}"
  echo "  ╔══════════════════════════════════════╗"
  echo "  ║       TELEMETRIA F1 2025             ║"
  echo "  ║       Terminal Launcher              ║"
  echo "  ╚══════════════════════════════════════╝"
  echo -e "${NC}"
}

# ── Auto‑update ───────────────────────────────────────────
auto_update() {
  if ! command -v git &>/dev/null; then
    echo -e "${YELLOW}⚠ git non trovato, salto auto‑update${NC}"
    return
  fi

  if [ ! -d .git ]; then
    echo -e "${YELLOW}⚠ non è un repository git, salto auto‑update${NC}"
    return
  fi

  echo -e "${CYAN}⟳ Controllo aggiornamenti...${NC}"

  GIT_HEAD_BEFORE=$(git rev-parse HEAD 2>/dev/null || true)

  git fetch origin 2>&1 | while IFS= read -r line; do
    echo -e "  ${line}"
  done

  LOCAL=$(git rev-parse HEAD 2>/dev/null || true)
  REMOTE=$(git rev-parse @{upstream} 2>/dev/null || true)

  if [ "$LOCAL" != "$REMOTE" ] && [ -n "$REMOTE" ]; then
    echo -e "${YELLOW}⟳ Nuova versione disponibile, aggiorno...${NC}"
    git pull --ff-only 2>&1 | while IFS= read -r line; do
      echo -e "  ${line}"
    done
    echo -e "${GREEN}✓ Aggiornato a $(git log --oneline -1)${NC}"
  else
    echo -e "${GREEN}✓ Già all'ultima versione${NC}"
  fi
}

# ── Dipendenze ────────────────────────────────────────────
check_deps() {
  if ! command -v python3 &>/dev/null; then
    echo -e "${RED}✗ python3 non trovato. Installa Python 3.9+${NC}"
    exit 1
  fi

  PYTHON_OK=$(python3 -c "import sys; v=sys.version_info; print('ok' if v.major==3 and v.minor>=9 else 'no')" 2>/dev/null)
  if [ "$PYTHON_OK" != "ok" ]; then
    echo -e "${RED}✗ Serve Python 3.9+, hai $(python3 --version)${NC}"
    exit 1
  fi

  echo -e "${CYAN}⟳ Verifico dipendenze Python...${NC}"
  python3 -c "
import importlib.metadata
import subprocess, sys
required = ['flask', 'flask-socketio', 'simple-websocket']
missing = []
for pkg in required:
    try:
        importlib.metadata.distributions()
        __import__(pkg.replace('-', '_'))
    except:
        missing.append(pkg)
if missing:
    print('MISSING:' + ','.join(missing))
    sys.exit(0)
print('OK')
" 2>/dev/null | while IFS= read -r line; do
    if [ "${line:0:8}" = "MISSING:" ]; then
      pkgs="${line#MISSING:}"
      echo -e "${YELLOW}⟳ Installazione dipendenze: $pkgs${NC}"
      pip3 install $pkgs 2>&1 | tail -2
      echo -e "${GREEN}✓ Dipendenze installate${NC}"
    elif [ "$line" = "OK" ]; then
      echo -e "${GREEN}✓ Dipendenze OK${NC}"
    fi
  done
}

# ── Esegui ────────────────────────────────────────────────
banner
auto_update
check_deps

echo ""
echo -e "${GREEN}🚀 Avvio Telemetria F1 2025...${NC}"
echo ""
exec python3 app.py
