# Huddle

A multiplayer AI prompt sandbox where people share a link, edit one prompt together with live cursors, and watch one model response stream to everyone.

Status: in active development. The core app works locally. A hosted demo is coming soon.

<!-- TODO: add live demo URL -->
<!-- TODO: add demo GIF -->

I built this to learn how real-time collaboration and streamed model calls fit together in one small product.

## What works today

- Shared prompt editing with live cursors and presence (who's in the room)
- Generated blob avatars and friendly display names
- Rooms joined by URL (`?room=…`), with an editable room title
- Invite copies the room link
- Shared chat history for everyone in the room (stored in the Yjs doc)
- One Gemini response streamed to every client in the room
- One run at a time per room (others get a busy signal)
- Bring-your-own-key: each person pastes a Gemini API key in the UI; there is no server-side model key

## In progress / planned

Not finished yet:

- Room run modes (`host-runs`, `shared-key`, `own-key`). Host claim and settings sync exist; the run path does not enforce modes yet.
- Deployment / a hosted demo

## How it works

Each room has a Yjs document on the server. That doc is the source of truth for the shared editor text (`codemirror`), chat messages (`messages`), and room metadata (`meta`). Clients connect over a WebSocket and sync with the usual Yjs sync and awareness messages. Awareness carries cursors and presence (name, avatar seat, color).

The Node server also speaks a few app-specific message types. Framing is simple: the first varuint is the type, then a payload when needed.

```
  browser  <── wss ──>  HTTPS/WS server  ──>  Gemini (caller's key)
     │                      │
     │   Yjs sync (0)       │  fan-out chunks
     │   awareness (1)      │
     │   run (4) ───────────┘
     │   run events (5)
     │   hello (6) / room events (7)
```

| Type | Direction | Purpose |
|------|-----------|---------|
| 0 | both | Yjs document sync |
| 1 | both | Awareness (cursors / presence) |
| 4 | client → server | Start a model run (JSON: `apiKey`, `senderId`, `senderName`) |
| 5 | server → client | Run lifecycle (`start`, `chunk`, `end`, `error`, `busy`, `needs_key`, `snapshot`, …) |
| 6 | client → server | Hello (optional host token + mode) |
| 7 | server → client | Room settings (`mode`, `isHost`) |

When someone hits Run, the server takes the shared prompt, appends a user turn to the shared messages array, clears the editor text, calls Gemini with that person's key, and broadcasts `chunk` events to every open socket in the room. A room-level lock stops a second run until the first finishes or the room empties.

Every Yjs document update is appended to a SQLite `updates` table (`server/huddle.db`). Room host settings (token hash + mode) live in `room_settings`. When the last client leaves, the in-memory room is torn down; reloading that history into a new room instance is not wired up yet.

## Tech stack

- Client: React, Vite, CodeMirror, Yjs, y-websocket, y-codemirror.next, Framer Motion
- Server: Node, `ws`, Yjs, y-protocols, better-sqlite3, Vercel AI SDK + `@ai-sdk/google`
- npm workspaces (`client`, `server`)

## Run it locally

### Prerequisites

- Node.js (this repo uses current npm workspaces)
- A Gemini API key from Google AI Studio (you paste it in the app UI)
- Local TLS certs for the server (see below)

### Install

```bash
npm install
```

### HTTPS certificates

The server reads:

- `server/certs/cert.pem`
- `server/certs/key.pem`

Those files are gitignored. Create them once. With [mkcert](https://github.com/FiloSottile/mkcert):

```bash
mkdir -p server/certs
mkcert -key-file server/certs/key.pem -cert-file server/certs/cert.pem localhost 127.0.0.1
```

Or with openssl:

```bash
mkdir -p server/certs
openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout server/certs/key.pem \
  -out server/certs/cert.pem \
  -days 365 \
  -subj "/CN=localhost"
```

Browsers and the Vite client will need to trust a self-signed cert (mkcert does that for you; openssl usually means a one-time browser exception for `https://localhost:1234`).

### Env files

- `server/.env` — loaded by the server on boot (optional; the app does not require a server-side Gemini key)
- `client/.env.development` — sets `VITE_SITE_URL=http://localhost:5173` for Open Graph absolute URLs in `index.html`
- `client/.env.example` — documents `VITE_SITE_URL`

### Start

```bash
npm run dev
```

That starts both workspaces:

- Client: [http://localhost:5173](http://localhost:5173)
- Server: [https://localhost:1234](https://localhost:1234) (WebSocket on the same port)

Or separately:

```bash
npm run dev -w server
npm run dev -w client
```

Open the client, start or join a room, paste your Gemini API key in the composer, and run. The app has no server-side model key; each person uses their own.

## Security notes

- The API key is kept in React state for the tab (not written to `localStorage` by the app).
- On Run, the client sends the key in the type-4 payload. The server uses it for that call only as a local variable and does not put it on the shared Yjs doc or in SQLite.
- The UI only shows the last four characters of the key after you save it.

## Benchmarks (local)

Measured on localhost (`wss://localhost:1234`) on 2026-12-15. These are local-machine numbers, not WAN numbers.

| What | Result |
|------|--------|
| Edit propagation to 20 concurrent clients | median **4 ms**, p95 **9 ms** (30 trials; latency until the last peer saw each marker) |
| Compaction after a 2,000-edit session | **2,286 → 1** rows; stored bytes **40,438 → 6,820** (83.1% smaller); compact time **204 ms** |

Edit propagation measures how long a Yjs text insert takes to reach every other client in one process. Compaction measures stored update rows/bytes in SQLite (not the on-disk file size; SQLite does not shrink the file without `VACUUM`).

## Project structure

```
huddle/
  package.json          # workspaces + `npm run dev`
  client/               # Vite React app
    index.html          # title, OG/Twitter tags, icons
    public/             # og.png, icon.png
    src/
      App.tsx           # room connect, hello, run, UI wiring
      avatar.tsx        # blob avatars
      components/       # Home, join, chat, composer, people, top bar
      protocol.ts       # MSG_* constants shared with the server framing
  server/
    certs/              # local TLS (gitignored)
    huddle.db           # SQLite (gitignored)
    src/
      index.ts          # HTTPS + WebSocket entry
      rooms.ts          # in-memory rooms, sync fan-out, update logging
      db.ts             # SQLite updates + room_settings
      handlers/         # sync, awareness, hello, run
      protocol.ts       # encode/parse helpers
      history.ts        # chat → model messages
```

## .gitignore check

Covered today: `node_modules/`, `dist/`, `.env`, `server/certs/`, `*.db` (+ wal/shm).

Missing or worth tightening: `server/bench/results/` is not ignored (the folder exists). `client/.env.development` is tracked (it only has the public site URL, not a secret). There is no `LICENSE` file in the repo, so this README has no license section.
