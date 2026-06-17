import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import connectDB from './config/db';
import authRoutes from './routes/auth';
import chatRoutes from './routes/chat';
import http from 'http';
import { Server } from 'socket.io';
import User from './models/User';

dotenv.config();

connectDB();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});
app.set('io', io);

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/chats', chatRoutes);

app.get('/', (req, res) => {
  res.send('CipherChat API is running...');
});

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  socket.on('join', async (userId) => {
    socket.join(userId);
    (socket as any).userId = userId;
    console.log(`User ${userId} joined their room`);
    try {
      await User.findByIdAndUpdate(userId, { status: 'online' });
      io.emit('userStatusChanged', { userId, status: 'online' });
    } catch (err) {
      console.error('Failed to set user online status:', err);
    }
  });

  socket.on('disconnect', async () => {
    console.log('User disconnected:', socket.id);
    const userId = (socket as any).userId;
    if (userId) {
      try {
        await User.findByIdAndUpdate(userId, { status: 'offline', lastSeen: new Date() });
        io.emit('userStatusChanged', { userId, status: 'offline', lastSeen: new Date() });
      } catch (err) {
        console.error('Failed to set user offline status:', err);
      }
    }
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
