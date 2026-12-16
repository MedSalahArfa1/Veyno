import type { AppNotification } from "./types";

type TokenProvider = (forceRefresh: boolean) => Promise<string | null>;
type MessageListener = (notification: AppNotification) => void;
type StatusListener = (connected: boolean) => void;

interface ServerMessage {
  type?: string;
  data?: AppNotification;
}

const INITIAL_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 30_000;

class NotificationSocket {
  private socket: WebSocket | null = null;
  private getToken: TokenProvider | null = null;
  private reconnectTimer: number | null = null;
  private messageListeners = new Set<MessageListener>();
  private statusListeners = new Set<StatusListener>();
  private connected = false;
  private stopped = true;
  private attempt = 0;
  private generation = 0;

  start(getToken: TokenProvider): void {
    this.getToken = getToken;
    this.stopped = false;
    this.attempt = 0;
    this.generation += 1;
    this.clearReconnectTimer();
    this.closeSocket();
    void this.connect(false, this.generation);
  }

  stop(): void {
    this.stopped = true;
    this.generation += 1;
    this.clearReconnectTimer();
    this.closeSocket();
    this.setConnected(false);
  }

  subscribe(listener: MessageListener): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  onStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.connected);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private setConnected(value: boolean): void {
    if (this.connected === value) return;
    this.connected = value;
    for (const listener of this.statusListeners) {
      listener(value);
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private closeSocket(): void {
    if (!this.socket) return;
    const current = this.socket;
    this.socket = null;
    current.onopen = null;
    current.onmessage = null;
    current.onerror = null;
    current.onclose = null;
    if (current.readyState === WebSocket.OPEN || current.readyState === WebSocket.CONNECTING) {
      current.close();
    }
  }

  private scheduleReconnect(forceRefresh: boolean, generation: number): void {
    if (this.stopped || generation !== this.generation) return;
    this.clearReconnectTimer();
    const delay = forceRefresh ? 0 : Math.min(INITIAL_BACKOFF_MS * 2 ** this.attempt, MAX_BACKOFF_MS);
    if (!forceRefresh) this.attempt += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      void this.connect(forceRefresh, generation);
    }, delay);
  }

  private async connect(forceRefresh: boolean, generation: number): Promise<void> {
    if (this.stopped || generation !== this.generation || !this.getToken) return;

    let token: string | null;
    try {
      token = await this.getToken(forceRefresh);
    } catch {
      if (!forceRefresh) {
        this.scheduleReconnect(false, generation);
      }
      return;
    }

    if (this.stopped || generation !== this.generation || !token) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const url = `${protocol}//${window.location.host}/ws/notifications?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    this.socket = ws;

    ws.onopen = () => {
      if (this.stopped || generation !== this.generation || this.socket !== ws) return;
      this.attempt = 0;
      this.setConnected(true);
    };

    ws.onmessage = (event: MessageEvent<string>) => {
      if (this.stopped || generation !== this.generation) return;
      try {
        const payload = JSON.parse(event.data) as ServerMessage;
        if (payload.type === "notification" && payload.data) {
          for (const listener of this.messageListeners) {
            listener(payload.data);
          }
        }
      } catch {
        // Ignore malformed frames.
      }
    };

    ws.onerror = () => {
      // The close handler manages reconnection.
    };

    ws.onclose = (event: CloseEvent) => {
      if (this.socket === ws) {
        this.socket = null;
      }
      if (this.stopped || generation !== this.generation) return;
      this.setConnected(false);
      // 4401 signals an expired/invalid access token; refresh once before reconnecting.
      const shouldRefresh = event.code === 4401 && !forceRefresh;
      if (event.code === 4401 && forceRefresh) return;
      this.scheduleReconnect(shouldRefresh, generation);
    };
  }
}

export const notificationSocket = new NotificationSocket();
