// WebSocket connection manager for Crik.
// Handles connect/disconnect, auto-reconnect with exponential backoff,
// ping/pong latency measurement, an outbound message queue that flushes
// on connect, and a typed event-handler registry.

import type { ClientMessage, ServerMessage } from '@shared/types/network.js';
import { NETWORK } from '@shared/constants/index.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ServerMessageType = ServerMessage['type'];
type MessageHandler<T extends ServerMessage> = (payload: T['payload']) => void;

/** Extract the payload type for a given ServerMessage discriminant. */
type PayloadFor<T extends ServerMessageType> = Extract<
  ServerMessage,
  { type: T }
>['payload'];

// ---------------------------------------------------------------------------
// WsClient
// ---------------------------------------------------------------------------

export class WsClient {
  private ws: WebSocket | null = null;

  /** Handler registry: message type -> callback. One handler per type. */
  private messageHandlers: Map<string, MessageHandler<ServerMessage>> =
    new Map();

  /** Messages queued while the socket is not yet open. */
  private sendQueue: ClientMessage[] = [];

  private reconnectAttempts: number = 0;
  private readonly maxReconnectAttempts: number = 5;

  /** setTimeout handle for the next reconnect attempt, or 0 if none. */
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  /** setInterval handle for heartbeat pings, or null if inactive. */
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  /** Timestamp of the last outgoing ping, used to compute RTT. */
  private pingSentAt: number = 0;

  /** Most-recently measured round-trip latency in milliseconds. */
  private _latency: number = 0;

  /** URL saved from the initial connect() call so reconnects reuse it. */
  private url: string = '';

  /** Whether a deliberate disconnect() was requested (suppresses reconnect). */
  private intentionalClose: boolean = false;

  // ---------------------------------------------------------------------------
  // Public interface
  // ---------------------------------------------------------------------------

  /**
   * Open a WebSocket connection to the given URL.
   * Returns a Promise that resolves once the connection is open,
   * or rejects if the initial connection fails (not a reconnect attempt).
   */
  connect(url: string): Promise<void> {
    this.url = url;
    this.intentionalClose = false;
    this.reconnectAttempts = 0;
    return this.openSocket();
  }

  /**
   * Close the connection and cancel any pending reconnect attempts.
   * Does nothing if already disconnected.
   */
  disconnect(): void {
    this.intentionalClose = true;
    this.stopHeartbeat();
    this.clearReconnectTimer();
    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }
    console.log('[WsClient] Disconnected.');
  }

  /**
   * Send a ClientMessage to the server.
   * If the socket is not yet open, the message is queued and sent on connect.
   */
  send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      this.sendQueue.push(msg);
    }
  }

  /**
   * Register a handler for a specific ServerMessage type.
   * Registering a second handler for the same type replaces the first.
   */
  on<T extends ServerMessageType>(
    type: T,
    handler: (payload: PayloadFor<T>) => void,
  ): void {
    // The cast is safe because we always call handlers with the matching payload.
    this.messageHandlers.set(
      type,
      handler as MessageHandler<ServerMessage>,
    );
  }

  /**
   * Remove the handler for the given ServerMessage type.
   */
  off(type: ServerMessageType): void {
    this.messageHandlers.delete(type);
  }

  /** Whether the WebSocket is currently in the OPEN state. */
  get connected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  /** Last measured round-trip time in milliseconds (0 until first pong). */
  get latency(): number {
    return this._latency;
  }

  // ---------------------------------------------------------------------------
  // Internal helpers
  // ---------------------------------------------------------------------------

  /**
   * Create a new WebSocket and wire up its event callbacks.
   * Returns a Promise resolved on 'open' or rejected on the first 'error'/'close'
   * before open fires.  Reconnect attempts do not use this promise path --
   * they proceed silently.
   */
  private openSocket(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let settled = false;

      console.log(
        `[WsClient] Connecting to ${this.url}` +
        (this.reconnectAttempts > 0
          ? ` (attempt ${this.reconnectAttempts + 1}/${this.maxReconnectAttempts + 1})`
          : ''),
      );

      const ws = new WebSocket(this.url);
      this.ws = ws;

      ws.onopen = () => {
        console.log('[WsClient] Connection open.');
        this.reconnectAttempts = 0;
        this.startHeartbeat();
        this.flushQueue();

        if (!settled) {
          settled = true;
          resolve();
        }
      };

      ws.onmessage = (event: MessageEvent) => {
        this.handleRawMessage(event.data as string);
      };

      ws.onerror = (event: Event) => {
        console.error('[WsClient] WebSocket error:', event);
        if (!settled) {
          settled = true;
          reject(new Error('WebSocket connection error'));
        }
      };

      ws.onclose = (event: CloseEvent) => {
        console.log(
          `[WsClient] Connection closed. code=${event.code} reason="${event.reason}" clean=${event.wasClean}`,
        );
        this.stopHeartbeat();
        this.ws = null;

        if (!settled) {
          settled = true;
          reject(new Error(`WebSocket closed before open (code ${event.code})`));
        }

        if (!this.intentionalClose) {
          this.scheduleReconnect();
        }
      };
    });
  }

  /**
   * Parse and dispatch an incoming JSON message frame.
   * Silently drops frames that are not valid ServerMessage objects.
   */
  private handleRawMessage(raw: string): void {
    let msg: unknown;
    try {
      msg = JSON.parse(raw) as unknown;
    } catch {
      console.warn('[WsClient] Received non-JSON frame, ignoring.');
      return;
    }

    if (
      typeof msg !== 'object' ||
      msg === null ||
      !('type' in msg) ||
      typeof (msg as Record<string, unknown>)['type'] !== 'string'
    ) {
      console.warn('[WsClient] Received malformed message, ignoring:', msg);
      return;
    }

    const { type, payload } = msg as { type: string; payload: unknown };

    const handler = this.messageHandlers.get(type);
    if (handler) {
      handler(payload as ServerMessage['payload']);
    } else {
      // Unhandled message type -- log at debug level only.
      console.debug(`[WsClient] No handler registered for message type "${type}".`);
    }
  }

  /**
   * Drain the outbound queue after a successful (re)connect.
   */
  private flushQueue(): void {
    if (this.sendQueue.length === 0) return;
    console.log(`[WsClient] Flushing ${this.sendQueue.length} queued message(s).`);
    for (const msg of this.sendQueue) {
      this.send(msg);
    }
    this.sendQueue = [];
  }

  // ---------------------------------------------------------------------------
  // Heartbeat (ping / pong)
  // ---------------------------------------------------------------------------

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (!this.connected) return;
      this.pingSentAt = performance.now();
      this.send({ type: 'ping', payload: { timestamp: this.pingSentAt } });
    }, NETWORK.HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  /**
   * Called by the pong handler in ServerAdapter to record RTT.
   */
  recordPong(): void {
    if (this.pingSentAt > 0) {
      this._latency = Math.round(performance.now() - this.pingSentAt);
      this.pingSentAt = 0;
    }
  }

  // ---------------------------------------------------------------------------
  // Reconnect with exponential backoff
  // ---------------------------------------------------------------------------

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error(
        '[WsClient] Max reconnect attempts reached. Giving up.',
      );
      // Dispatch a synthetic 'error' handler call so the app can react.
      const handler = this.messageHandlers.get('error');
      if (handler) {
        handler({
          code: 'CONNECTION_LOST',
          message: 'Could not reconnect to the server after several attempts.',
        } as ServerMessage['payload']);
      }
      return;
    }

    // 1 s, 2 s, 4 s, 8 s, 16 s
    const delayMs = Math.pow(2, this.reconnectAttempts) * 1000;
    this.reconnectAttempts++;

    console.log(
      `[WsClient] Reconnecting in ${delayMs}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})...`,
    );

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket().catch((err: unknown) => {
        // openSocket already triggers scheduleReconnect via onclose, so we
        // just swallow the rejection here to avoid unhandled-rejection noise.
        console.debug('[WsClient] Reconnect attempt failed:', err);
      });
    }, delayMs);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}
