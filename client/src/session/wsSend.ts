import * as encoding from "lib0/encoding";
import {
  MSG_HELLO,
  MSG_LOCK,
  MSG_RUN,
  MSG_SHARE_KEY,
  type Mode,
} from "../protocol";

/** Send hello (optional host token + mode claim). */
export function sendHello(
  ws: WebSocket,
  payload: { hostToken?: string; mode?: Mode },
) {
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MSG_HELLO);
  encoding.writeVarString(
    encoder,
    JSON.stringify(payload.hostToken ? payload : {}),
  );
  ws.send(encoding.toUint8Array(encoder));
}

/** Host only: lock or unlock the room. */
export function sendRoomLock(ws: WebSocket, locked: boolean) {
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MSG_LOCK);
  encoding.writeVarString(encoder, JSON.stringify({ locked }));
  ws.send(encoding.toUint8Array(encoder));
}

/** Host only: share or clear the shared API key. */
export function sendShareKey(ws: WebSocket, apiKey: string | null) {
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MSG_SHARE_KEY);
  encoding.writeVarString(encoder, JSON.stringify({ apiKey }));
  ws.send(encoding.toUint8Array(encoder));
}

/** Ask the server to start a model run. */
export function sendRun(
  ws: WebSocket,
  options: { apiKey?: string; senderId: string; senderName: string | null },
) {
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MSG_RUN);
  encoding.writeVarString(
    encoder,
    JSON.stringify({
      apiKey: options.apiKey || undefined,
      senderId: options.senderId,
      senderName: options.senderName,
    }),
  );
  ws.send(encoding.toUint8Array(encoder));
}
