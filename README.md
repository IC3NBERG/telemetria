# Telemetria

**F1 2025 Telemetry Desktop App** — UDP parser, SQLite persistence, live dashboard, and real-time race strategy assistant.

Built with Electron + React + TypeScript. 100% local, no cloud dependencies. Designed for the pit wall.

---

## Features

- **16 packet types** parsed from the F1 2025 UDP stream
- **Live dashboard** with throttle/brake/steer gauges, gear display, delta times, tyre widget
- **SQLite persistence** via worker thread — WAL mode, batch upserts, no game lag
- **Session lifecycle** — UID-based detection, watchdog timeout, interrupted session resumption
- **Race Assistant** — 1Hz strategy engine with tyre wear, fuel, damage, pit window, and undercut/overcut alerts; damage triggers immediate push
- **Export** — full session JSON/CSV export with telemetry, lap data, and event log
- **Session browser** — historical session list with lap-by-lap replay
- **UDP recorder/replay** — capture real UDP traffic to `.f1telemetry` files for offline testing
- **Throttled renderer** (25Hz default) — no perf impact on the game
- **Cross-platform** — packaged for macOS (.dmg), Windows (.exe), Linux (.AppImage)

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                   Electron Main                      │
│                                                      │
│  UDP Listener ──► Frame Gap Detector                  │
│       │                                              │
│       ▼                                              │
│  Packet Parser (16 types)                             │
│       │                                              │
│       ├──► Session Manager (UID/watchdog)             │
│       ├──► Worker Thread ──► SQLite (WAL, upsert)     │
│       └──► RendererStream (25Hz throttle)            │
│               │                                      │
│               ▼                                      │
│  RaceAssistantEngine (1Hz tick + feedNow on damage)   │
│       │                                              │
│       ▼                                              │
│  IPC (contextBridge, contextIsolation)                │
└───────────────────────┬─────────────────────────────┘
                        │
┌───────────────────────▼─────────────────────────────┐
│                Electron Renderer                      │
│                                                      │
│  TelemetryContext (React) ←── IPC batch updates       │
│       │                                              │
│       ├──► Dashboard (LiveTelemetry, TyreWidget, …)   │
│       ├──► RaceAssistant (advice cards + status)      │
│       ├──► SessionList                                │
│       └──► ExportPanel                                │
└─────────────────────────────────────────────────────┘
```

---

## Packet Types Supported

| ID | Packet | Status |
|----|--------|--------|
| 0 | Motion | Parsed, persisted |
| 1 | Session | Parsed, persisted |
| 2 | Lap Data | Parsed, persisted |
| 3 | Event | Parsed, forwarded to renderer |
| 4 | Participants | Parsed, logged |
| 5 | Car Setups | Parsed, persisted |
| 6 | Car Telemetry | Parsed, merged into live frames |
| 7 | Car Status | Parsed, merged into live frames |
| 8 | Final Classification | Parsed, stubbed |
| 10 | Car Damage | Parsed, merged + triggers feedNow |
| 11 | Session History | Parsed, stubbed |
| 12 | Tyre Sets | Parsed, stubbed |
| 19 | Motion Ex | Parsed |
| 20 | Time Trial | Parsed |
| 21 | Lap Positions | Parsed |

---

## Prerequisites

- **Node.js** 22+
- **npm** 10+
- **Python 3** (required by `electron-rebuild` for native modules)

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Rebuild native module (better-sqlite3 for your Electron version)
npx electron-rebuild -f -w better-sqlite3

# 3. Launch in dev mode (Vite hot-reload + Electron)
npm run dev
```

This starts everything — the Electron window opens automatically with the UI connected to the UDP listener on `127.0.0.1:20777`.

### F1 2025 Setup

In the game settings:
- **UDP Telemetry**: ON
- **UDP IP Address**: `127.0.0.1`
- **UDP Port**: `20777`
- **UDP Send Rate**: `60 Hz`

---

## Packaging for Distribution

```bash
npm run build   # build renderer + electron
npm run package # package into platform installer
```

Output in `release/`:
- **macOS**: `.dmg`
- **Windows**: `.exe` (NSIS installer)
- **Linux**: `.AppImage`

### First Launch (macOS)

If Gatekeeper blocks the app:

```bash
xattr -d com.apple.quarantine /Applications/Telemetria.app
```

This applies once per version update.

---

## Developer Tools

### Record UDP Traffic

```bash
npx tsx tools/udp-recorder.ts session-fp1.f1telemetry
```

Captures all UDP packets to a binary file for later replay.

### Replay Recorded Session

```bash
npx tsx tools/udp-replay.ts session-fp1.f1telemetry
```

Replays packets at original timing. Optional speed multiplier:

```bash
npx tsx tools/udp-replay.ts session-f1.f1telemetry 20777 2.0
```

---

## Project Structure

```
├── electron/
│   ├── database/         # SQLite schema, worker thread, repository
│   ├── ipc/              # IPC handler registration
│   ├── packet-parser/    # 16 packet type parsers
│   ├── race-assistant/   # Strategy engine (engine.ts) + runtime (index.ts)
│   ├── session/          # Session lifecycle manager
│   ├── settings/         # electron-store persistence
│   ├── utils/            # Frame gap detector, renderer stream
│   ├── main.ts           # Entry point
│   ├── preload.ts        # contextBridge API
│   ├── packet-router.ts  # Routes packets to handlers
│   └── udp-listener.ts   # UDP socket
├── src/
│   ├── components/       # React components
│   │   ├── Dashboard/
│   │   ├── Export/
│   │   ├── LiveTelemetry/
│   │   ├── RaceAssistant/
│   │   └── SessionPanel/
│   ├── context/          # TelemetryContext (React state)
│   ├── hooks/            # useTelemetry hooks
│   ├── styles/           # CSS
│   └── main.tsx          # React entry
├── shared/
│   └── types.ts          # Shared IPC types
├── tools/
│   ├── udp-recorder.ts   # UDP capture utility
│   └── udp-replay.ts     # UDP replay utility
└── scripts/
    ├── build.mjs         # Vite + esbuild build script
    └── dev.mjs           # Concurrent dev launcher
```

---

## Configuration

Settings are persisted via `electron-store` in the user config directory. Defaults:

| Key | Default | Description |
|-----|---------|-------------|
| `udpPort` | `20777` | UDP listen port |
| `udpIp` | `127.0.0.1` | UDP bind address |
| `rendererThrottleHz` | `25` | Max IPC updates per second to renderer |
| `sessionTimeoutSeconds` | `8` | Seconds without packets before marking session as interrupted |

---

## Data Flow

| Layer | Frequency | Description |
|-------|-----------|-------------|
| UDP listener | 60 Hz | Raw packets from game |
| Frame gap detector | per-packet | Rejects duplicates, out-of-order |
| Packet parser | per-packet | Parses raw bytes → typed objects |
| DB worker | batch | Upserts telemetry/laps/events in batches |
| Renderer Stream | 25 Hz | Throttled IPC to UI |
| Race Assistant tick | 1 Hz | Full strategy analysis |
| Race Assistant feedNow | on damage | Immediate push for damage events |

---

## License

MIT
