# Huddle

A multiplayer prompt box: share a link, edit one prompt together with live cursors, and watch a single AI answer stream to everyone in the room.

Live: https://huddletogether.vercel.app

## What it does

Anyone with a room link can join without an account. Everyone edits the same prompt at the same time and sees each other's cursors. When someone presses Run, the prompt is sent to a model once and the reply streams to every person in the room together. The prompt and the chat live in one shared Yjs document, so everyone always sees the same state.

## Run modes

The host picks a mode when creating the room. The server enforces it.

- **Own key:** every person runs with their own API key, so nobody pays for anyone else.
- **Host runs:** everyone can edit, but only the host can press Run.
- **Shared key:** the host shares their key for the session and anyone can run on it. The key is held in server memory only and dropped when the last host leaves.

Keys from Anthropic, OpenAI and Gemini work. The provider is picked from the key prefix.

## How it works

**Sync.** The server is a small Node program built on `ws` and Yjs. It keeps one `Y.Doc` per room, sends a sync step 1 when a client connects, applies incoming updates, and forwards each update to every other socket in the room. Cursors and presence use the Yjs awareness protocol. The client side uses `y-websocket` and CodeMirror. On top of that I added a few app messages, framed as a leading varuint type and then a payload: run request, run events, hello (host token and mode), room events and share key.

**Update log.** Every document update is appended as a row in a SQLite `updates` table, next to a `room_settings` table that holds the mode and a hash of the host token. Compaction of that log and replaying it into a new room after everyone leaves are not built yet, so the log is write-only for now.

**One call, many readers.** When Run is pressed, the server takes the shared prompt, appends it to the shared chat array, clears the editor text, and starts one model call with the Vercel AI SDK. Each text chunk is broadcast to every open socket in the room. When the stream finishes, the full reply is written into the shared document so late joiners see it.

**The run lock.** Each room has a `running` flag. A second Run while one is in flight gets a `busy` event instead of starting another call. The flag clears when the stream ends, fails or times out (two minutes), and the call is aborted if the room empties. In shared key mode there is also a five second cooldown between runs on the host's key.

## Run locally

You need Node.js and a local TLS certificate, because the dev server uses `wss://`.

```bash
npm install

# one-time: create a local cert (mkcert shown, openssl also works)
mkdir -p server/certs
mkcert -key-file server/certs/key.pem -cert-file server/certs/cert.pem localhost 127.0.0.1

npm run dev
```

- Client: http://localhost:5173
- Server: https://localhost:1234

The `dev` script in `server/package.json` sets `CERT_PATH` and `KEY_PATH` to those files. With a self-signed cert (openssl instead of mkcert), open https://localhost:1234 once and accept the browser warning.

There is no server-side model key. Paste your own API key in the app when you run.

## Deployment

- **Server:** an AWS Lightsail instance. The Node server runs as a systemd service with `npm run build` then `npm start`, and Caddy sits in front of it to provide HTTPS and proxy WebSocket traffic. Caddy handles TLS, so the server itself runs plain HTTP and leaves `CERT_PATH` and `KEY_PATH` unset.
- **Client:** Vercel, with the project root set to `client`. `client/vercel.json` rewrites every path to `index.html` so room links work on refresh.
- **Config:** everything comes from environment variables. See `server/.env.example` and `client/.env.example` for the full lists.

| Where | Variable | Purpose |
|-------|----------|---------|
| server | `PORT`, `HOST` | Where the server listens (default 1234) |
| server | `DB_PATH` | SQLite file, folder is created if missing |
| server | `CERT_PATH`, `KEY_PATH` | Set both to serve HTTPS directly |
| server | `ANTHROPIC_MODEL`, `OPENAI_MODEL`, `GEMINI_MODEL` | Optional model overrides |
| client | `VITE_SERVER_URL` | Server address, `https` means `wss` |
| client | `VITE_SITE_URL` | Public site URL for the Open Graph tags |

## Benchmarks
