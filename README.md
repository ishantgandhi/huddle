# Huddle

A multiplayer prompt box you share by URL. Everyone edits one prompt together and watches one answer stream in.

Live: https://huddletogether.vercel.app/

## What it does

Share a room URL. Anyone with the link can join, no accounts. Everyone co-edits one prompt with live cursors. When someone presses Run, one Gemini call streams the reply to the whole room. Each person brings their own API key (or uses the host's, depending on the mode).

## Run modes

The host picks a mode when creating the room. The server enforces it.

- **own-key:** each person runs with their own API key.
- **host-runs:** everyone edits, only the host can press Run.
- **shared-key:** anyone can run on the host's key. The key lives in server memory only for the session. It is never stored or logged.

## How it works

Sync runs over a WebSocket server I wrote myself (no PartyKit or Liveblocks), backed by Yjs. Every document update is appended to a SQLite log. When the last client leaves, that log is compacted into one row. When the room reopens, the log is replayed so the prompt comes back. A run lock keeps only one model stream going at a time; a second Run while one is in flight gets a busy response.

## Run locally

You need Node.js. The server `dev` script expects TLS certs at `server/certs/cert.pem` and `server/certs/key.pem` (see `CERT_PATH` / `KEY_PATH` in `server/.env.example`).

```bash
npm install

mkdir -p server/certs
mkcert -key-file server/certs/key.pem -cert-file server/certs/cert.pem localhost 127.0.0.1

cp server/.env.example server/.env
cp client/.env.example client/.env

npm run dev
```

- Client: http://localhost:5173 (Vite may pick another port if 5173 is busy)
- Server: https://localhost:1234

Optional env vars are listed in `server/.env.example` and `client/.env.example`. There is no server-side model key; paste your own in the app when you run.

## Deployment

- **Server:** AWS Lightsail, Node behind Caddy for HTTPS and WebSockets, managed with systemd. Caddy terminates TLS, so the app leaves `CERT_PATH` and `KEY_PATH` unset.
- **Client:** Vercel (project root `client`).
- **CI:** GitHub Actions deploys the server on push to `main` (see `.github/workflows/deploy.yml`).
