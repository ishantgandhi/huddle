// Message type numbers for the websocket protocol. Used by rooms, protocol helpers, and handlers.

// Outer Yjs message types (y-websocket protocol)
/** Sync messages between clients and the room doc. Used in rooms.ts and handlers/sync.ts. */
export const MSG_SYNC = 0;
/** Cursor and presence updates. Used in rooms.ts and handlers/awareness.ts. */
export const MSG_AWARENESS = 1;
/** Client asks the server to start a model run. Used in index.ts and handlers/run.ts. */
export const MSG_RUN = 4;
/** Server sends run start/chunk/end/error/snapshot events. Used in protocol.ts. */
export const MSG_RUN_EVENT = 5;

/** Client sends hello message to the server. Used in index.ts and handlers/hello.ts. */
export const MSG_HELLO = 6;

/** Server sends room event to the client. Used in rooms.ts and handlers/room.ts. */
export const MSG_ROOM_EVENT = 7;

/** Server sends share key to the client. Used in rooms.ts and handlers/share.ts. */
export const MSG_SHARE_KEY = 8;

/** Client sets room locked on/off (host only). Used in index.ts and handlers/lock.ts. */
export const MSG_LOCK = 9;

/** Client sends lock room message to the server. Used in index.ts and handlers/lock.ts. */
export const MSG_LOCK_ROOM = 9;

/** Max chat turns sent to the model (then trimmed/merged). Used by history.ts. */
export const MAX_HISTORY_MESSAGES = 20;

