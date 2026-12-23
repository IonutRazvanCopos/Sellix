import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fileUpload from 'express-fileupload';
import { createServer } from 'http';
import { Server } from 'socket.io';

import authRoutes from './routes/user/auth';
import listingRoutes from './routes/home/listingRoutes';
import categoryRoutes from './routes/home/categoryRoutes';
import userRoutes from './routes/user/userRoutes';
import { setupChatSocket } from './socket/chatSocket';
import messageRoutes from './routes/messages';
import adminRoutes from './routes/user/adminRoutes';

const app = express();
const PORT = Number(process.env.PORT || 3000);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
if (!process.env.JWT_SECRET || !process.env.DATABASE_URL) throw new Error('Missing required environment variables');
app.disable('x-powered-by');

app.use(express.json({ limit: '100kb' }));
app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
app.use(fileUpload({ limits: { fileSize: 5 * 1024 * 1024, files: 10 }, abortOnLimit: true, safeFileNames: true }));
app.use((_req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); next(); });
app.use('/uploads', (req, res, next) => {
  if (!/\.(jpe?g|png|webp)$/i.test(req.path)) return res.sendStatus(404);
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  next();
}, express.static('public/uploads'));

app.use('/api', authRoutes);
app.use('/api/listings', listingRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/users', userRoutes);
app.use('/api/messages', messageRoutes);

const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

app.set('io', io);
setupChatSocket(io);

httpServer.listen(PORT);