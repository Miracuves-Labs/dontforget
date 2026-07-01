"use client";
import { useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "http://127.0.0.1:3001";

export type RealtimeEvent =
  | "task:created"
  | "task:updated"
  | "task:deleted"
  | "list:created"
  | "list:updated"
  | "list:deleted";

export function useRealtime(handler: (event: RealtimeEvent, payload: unknown) => void) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) return;

    const socket: Socket = io(WS_URL, {
      auth: { token },
      transports: ["websocket"],
      reconnection: true,
      reconnectionDelay: 2000,
    });

    const events: RealtimeEvent[] = [
      "task:created", "task:updated", "task:deleted",
      "list:created", "list:updated", "list:deleted",
    ];
    events.forEach((ev) => {
      socket.on(ev, (payload: unknown) => handlerRef.current(ev, payload));
    });

    return () => { socket.disconnect(); };
  }, []);
}
