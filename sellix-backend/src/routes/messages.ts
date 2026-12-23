import express from 'express';
import { Server } from 'socket.io';
import prisma from '../config/prisma';
import { AuthRequest, verifyToken } from '../middlewares/authMiddleware';
import { userRoom } from '../socket/chatSocket';

const router = express.Router();
router.use(verifyToken);
const validId = (id: unknown): id is number =>
  typeof id === 'number' && Number.isSafeInteger(id) && id > 0;

router.get('/:userId', async (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  if (Number(req.params.userId) !== userId) return res.status(403).json({ message: 'Access denied.' });
  const listingId = req.query.listingId === undefined ? undefined : Number(req.query.listingId);
  if (listingId !== undefined && !validId(listingId)) return res.status(400).json({ message: 'Invalid listing.' });

  try {
    const conversations = await prisma.conversation.findMany({
      where: { participants: { some: { id: userId } }, ...(listingId ? { listingId } : {}) },
      include: {
        listing: { select: { id: true, title: true, images: true } },
        participants: { select: { id: true, username: true, avatar: true } },
        messages: {
          where: { OR: [{ senderId: userId }, { receiverId: userId }] },
          orderBy: { timestamp: 'asc' },
        },
      },
    });
    res.set('Cache-Control', 'no-store').json(conversations);
  } catch {
    res.status(500).json({ message: 'Could not load conversations.' });
  }
});

router.post('/send', async (req: AuthRequest, res) => {
  const senderId = req.user!.userId;
  const { receiverId, listingId, content } = req.body;
  if (!validId(receiverId) || !validId(listingId) || receiverId === senderId ||
      typeof content !== 'string' || !content.trim() || content.trim().length > 4000) {
    return res.status(400).json({ message: 'Invalid message.' });
  }
  if (req.body.senderId !== undefined && req.body.senderId !== senderId) {
    return res.status(403).json({ message: 'Access denied.' });
  }

  try {
    const listing = await prisma.listing.findUnique({
      where: { id: listingId }, select: { userId: true, approved: true, visible: true },
    });
    if (!listing || (listing.userId !== senderId && listing.userId !== receiverId)) {
      return res.status(404).json({ message: 'Conversation unavailable.' });
    }
    const receiver = await prisma.user.findUnique({ where: { id: receiverId }, select: { id: true } });
    if (!receiver) return res.status(404).json({ message: 'Conversation unavailable.' });

    let conversation = await prisma.conversation.findFirst({
      where: {
        listingId,
        AND: [
          { participants: { some: { id: senderId } } },
          { participants: { some: { id: receiverId } } },
          { participants: { every: { id: { in: [senderId, receiverId] } } } },
        ],
      },
    });
    if (!conversation) {
      // Only a buyer can initiate a chat on an approved, public listing.
      if (!listing.approved || !listing.visible || listing.userId !== receiverId) {
        return res.status(404).json({ message: 'Conversation unavailable.' });
      }
      conversation = await prisma.conversation.create({
        data: { listingId, participants: { connect: [{ id: senderId }, { id: receiverId }] } },
      });
    }
    const message = await prisma.message.create({
      data: { senderId, receiverId, content: content.trim(), listingId, conversationId: conversation.id },
    });
    const io: Server | undefined = req.app.get('io');
    io?.to([userRoom(senderId), userRoom(receiverId)]).emit('receiveMessage', message);
    res.status(201).json(message);
  } catch {
    res.status(500).json({ message: 'Could not send message.' });
  }
});
export default router;
