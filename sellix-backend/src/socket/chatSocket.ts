import { Server } from 'socket.io';
import { readToken } from '../middlewares/authMiddleware';
import prisma from '../config/prisma';

export const userRoom = (id: number) => `user:${id}`;

export function setupChatSocket(io: Server) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (typeof token !== 'string') throw new Error();
      const claims = readToken(token);
      const user = await prisma.user.findUnique({
        where: { id: claims.userId }, select: { id: true },
      });
      if (!user) throw new Error();
      socket.data.userId = user.id;
      socket.data.expiresAt = claims.exp * 1000;
      next();
    } catch {
      next(new Error('Authentication required'));
    }
  });

  io.on('connection', (socket) => {
    // Clients never select rooms or submit sender identity over the socket.
    const remaining = socket.data.expiresAt - Date.now();
    if (remaining <= 0) { socket.disconnect(true); return; }
    socket.join(userRoom(socket.data.userId));
    const timeout = setTimeout(() => socket.disconnect(true), Math.min(remaining, 2147483647));
    socket.on('disconnect', () => clearTimeout(timeout));
  });
}
