import type { Server as HttpServer } from 'node:http';
import { parse } from 'node:querystring';
import { Server } from 'socket.io';
import { db } from './db.ts';
import { COOKIE_NAME, userFromToken } from './middleware/auth.ts';
import type { User } from './types.ts';

let io: Server | undefined;

/** Real staff and demo staff listen in separate rooms, so demo visitors never hear about real tickets. */
const staffRoom = (isDemo: boolean) => (isDemo ? 'staff:demo' : 'staff:all');

export function startRealtime(server: HttpServer) {
  io = new Server(server);

  // A socket logs in with the same cookie as normal requests
  io.use(async (socket, next) => {
    try {
      const cookies = parse(socket.handshake.headers.cookie ?? '', '; ');
      const user = await userFromToken(cookies[COOKIE_NAME] as string | undefined);
      if (!user) return next(new Error('unauthorized'));
      socket.data.user = user;
      next();
    } catch (err) {
      next(err as Error);
    }
  });

  io.on('connection', (socket) => {
    const { id, name, role, is_demo } = socket.data.user as User;
    socket.join(`user:${id}`);
    if (role !== 'customer') socket.join(staffRoom(is_demo));

    // "Kabir is typing". The access rule is the same as in the API: check it before telling anyone.
    let lastTyping = 0;
    socket.on('typing', async (ticketId: unknown) => {
      if (!Number.isInteger(ticketId) || Date.now() - lastTyping < 1000) return;
      lastTyping = Date.now();
      try {
        const { rows } = await db.query<{ customer_id: number; is_demo: boolean }>(
          'SELECT t.customer_id, c.is_demo FROM tickets t JOIN users c ON c.id = t.customer_id WHERE t.id = $1',
          [ticketId],
        );
        const ticket = rows[0];
        const allowed = ticket && (role === 'customer' ? ticket.customer_id === id : !is_demo || ticket.is_demo);
        if (!allowed) return;
        let target = socket.to(`user:${ticket.customer_id}`).to(staffRoom(false));
        if (ticket.is_demo) target = target.to(staffRoom(true));
        target.emit('typing', { ticketId, userId: id, name: name.split(' ')[0] });
      } catch (err) {
        console.error('Typing notice failed:', (err as Error).message);
      }
    });
  });
}

export interface TicketChange {
  ticketId: number;
  subject: string;
  customerId: number;
  customerIsDemo: boolean;
  kind: 'created' | 'message' | 'assistant' | 'updated';
  actorId: number | null;
  /** Internal notes are announced to staff only */
  staffOnly?: boolean;
}

/**
 * Tells open browsers that a ticket changed. We send only the id and subject.
 * Each browser then fetches the ticket through the API, where the access rules run again.
 */
export function announce(change: TicketChange) {
  if (!io) return;
  let target = io.to(staffRoom(false));
  if (change.customerIsDemo) target = target.to(staffRoom(true));
  if (!change.staffOnly) target = target.to(`user:${change.customerId}`);
  const { ticketId, subject, kind, actorId } = change;
  target.emit('ticket:changed', { ticketId, subject, kind, actorId });
}

/** After a role change the user must reconnect, so they land in the right rooms. */
export function reconnectUser(userId: number) {
  io?.in(`user:${userId}`).disconnectSockets(true);
}
