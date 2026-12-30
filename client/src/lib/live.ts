import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useAuth } from './auth.tsx';
import { useToast } from './toast.tsx';

interface Change {
  ticketId: number;
  subject: string;
  kind: 'created' | 'message' | 'assistant' | 'updated';
  actorId: number | null;
}
interface Typing {
  ticketId: number;
  userId: number;
  name: string;
}

let socket: Socket | undefined;
const typingListeners = new Set<(typing: Typing) => void>();

/** Keeps every open screen fresh. Returns whether the live connection is up. */
export function useLiveUpdates(): boolean {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const showToast = useToast();
  const [connected, setConnected] = useState(false);
  const userId = user?.id;
  const customer = user?.role === 'customer';

  useEffect(() => {
    if (!userId) return;
    const live = io();
    socket = live;
    live.on('connect', () => {
      setConnected(true);
      // Catch up on anything that changed while we were offline
      queryClient.invalidateQueries();
    });
    live.on('disconnect', (reason) => {
      setConnected(false);
      // The server ends the connection when our role changes, so join again with the new role
      if (reason === 'io server disconnect') live.connect();
    });
    // Socket.IO retries lost connections by itself, but not when the server's login check failed.
    // That also happens if the database is briefly unavailable, so try again.
    let retry: ReturnType<typeof setTimeout>;
    live.on('connect_error', (err) => {
      if (!live.active && err.message !== 'unauthorized') retry = setTimeout(() => live.connect(), 3000);
    });
    live.on('typing', (typing: Typing) => typingListeners.forEach((listener) => listener(typing)));
    live.on('ticket:changed', (change: Change) => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['ticket', change.ticketId] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      const mine = change.actorId === userId;
      const alreadyOpen = window.location.pathname === `/app/tickets/${change.ticketId}`;
      if (mine || alreadyOpen || change.kind === 'updated') return;
      if (change.kind === 'assistant' && !customer) return; // agents do not need a notice for each AI answer
      const text = change.kind === 'created' ? 'New ticket' : 'New reply';
      showToast(`${text}: ${change.subject}`, { to: `/app/tickets/${change.ticketId}` });
    });
    return () => {
      clearTimeout(retry);
      live.disconnect();
    };
  }, [userId, customer, queryClient, showToast]);

  return connected;
}

let lastSent = 0;
/** Tells the other side that we are typing, at most once every two seconds. */
export function sendTyping(ticketId: number) {
  if (Date.now() - lastSent < 2000) return;
  lastSent = Date.now();
  socket?.emit('typing', ticketId);
}

/** The first name of the person typing on this ticket, or null. */
export function useTyping(ticketId: number, myId: number): string | null {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const listener = (typing: Typing) => {
      if (typing.ticketId !== ticketId || typing.userId === myId) return;
      setName(typing.name);
      clearTimeout(timer);
      timer = setTimeout(() => setName(null), 3500);
    };
    typingListeners.add(listener);
    return () => {
      typingListeners.delete(listener);
      clearTimeout(timer);
      setName(null);
    };
  }, [ticketId, myId]);
  return name;
}
