import { io, Socket } from "socket.io-client";

const URL = (import.meta as any).env?.VITE_API_URL ?? "http://localhost:4000";

let socket: Socket | null = null;
let activeToken: string | undefined;
let reqCounter = 0;

function storedToken() {
  try {
    return localStorage.getItem("token") ?? undefined;
  } catch {
    return undefined;
  }
}

export function connectSocket(token?: string) {
  const next = token ?? storedToken();
  if (!socket) {
    activeToken = next;
    socket = io(URL, {
      auth: { token: next },
      transports: ["websocket"],
      reconnectionDelay: 500,
      reconnectionDelayMax: 4000,
    });
    return socket;
  }
  if (next !== activeToken) {
    activeToken = next;
    socket.auth = { token: next };
    socket.disconnect().connect();
  } else if (!socket.connected) {
    socket.connect();
  }
  return socket;
}

export function getSocket() {
  if (!socket) connectSocket();
  return socket;
}

export function request<T = any>(command: string, payload?: any): Promise<T> {
  const s = getSocket()!;
  const reqId = `r${++reqCounter}`;
  return new Promise((resolve, reject) => {
    let settled = false;
    const handler = (msg: any) => {
      if (msg?.reqId !== reqId) return;
      settled = true;
      s.off("response", handler);
      clearTimeout(timer);
      if (msg.error) reject(new Error(msg.error));
      else resolve(msg.data as T);
    };
    const timer = setTimeout(() => {
      if (settled) return;
      s.off("response", handler);
      reject(new Error("The server took too long to answer. Try again."));
    }, 10000);
    s.on("response", handler);
    s.emit("request", { command, payload, reqId });
  });
}

export function on(event: string, cb: (...args: any[]) => void) {
  const s = getSocket()!;
  s.on(event, cb);
  return () => {
    s.off(event, cb);
  };
}

export function emit(event: string, ...args: any[]) {
  getSocket()!.emit(event, ...args);
}
