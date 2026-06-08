import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/authRoutes.js'; 
import profileRoutes from './routes/profileRoutes.js';
import meetingRoutes from './routes/meetingRoutes.js';
import userRoutes from './routes/userRoutes.js';
import http from 'http';
import { Server } from 'socket.io';
import documentRoutes from './routes/documentRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';

import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';


// Agora SDK Import
import pkg from 'agora-access-token';
const { RtcTokenBuilder, RtcRole } = pkg;

dotenv.config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*", 
    methods: ["GET", "POST"]
  }
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cors({ origin: "*" }));
// --- SECURITY MIDDLEWARES ---
app.use(helmet()); // Secure HTTP headers
app.use(mongoSanitize()); // Prevent NoSQL Injection (SQL Injection alternative for MongoDB)

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB successfully connected!"))
  .catch((err) => console.log("❌ MongoDB connection error:", err));

// ==========================================
// 1. AGORA TOKEN ROUTE (Naya Code)
// ==========================================
app.get('/api/agora/token', (req, res) => {
  const { channelName, uid } = req.query;

  if (!channelName) {
    return res.status(400).json({ error: 'channelName is required' });
  }

  const uidInt = uid ? parseInt(uid) : 0;
  
  // Token expire hone ka time (1 hour)
  const expirationTimeInSeconds = 3600;
  const currentTimestamp = Math.floor(Date.now() / 1000);
  const privilegeExpiredTs = currentTimestamp + expirationTimeInSeconds;

  try {
    const token = RtcTokenBuilder.buildTokenWithUid(
      process.env.AGORA_APP_ID,
      process.env.AGORA_APP_CERTIFICATE,
      channelName,
      uidInt,
      RtcRole.PUBLISHER,
      privilegeExpiredTs
    );

    res.json({ token, uid: uidInt });
  } catch (error) {
    console.error("Token generation failed:", error);
    res.status(500).json({ error: "Failed to generate token" });
  }
});

// ==========================================
// 2. SOCKET.IO - STATUS & SIGNALING 
// ==========================================
const activeCalls = {};
const onlineUsers = new Set(); 
const lastSeenMap = {}; 

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // --- Real-time Status Sync ---
  socket.on('request-sync', () => {
    socket.emit('sync-statuses', {
      online: Array.from(onlineUsers),
      lastSeen: lastSeenMap
    });
  });

  socket.on('register', (userId) => {
    socket.join(userId);
    socket.userId = userId; 
    onlineUsers.add(userId);
    io.emit('user-status-changed', { userId: userId, isOnline: true });
  });

  // --- Call Ringing Signals ---
  socket.on('initiate-call', ({ targetUserId, callerId, callerName, roomId }) => {
    activeCalls[roomId] = { targetUserId, callerId };
    socket.to(targetUserId).emit('incoming-call', { callerName, callerId, roomId });
  });

  socket.on('call-declined', ({ roomId, targetName }) => {
    const call = activeCalls[roomId];
    if (call) {
      socket.to(call.callerId).emit('call-declined', { targetName });
      delete activeCalls[roomId];
    }
  });

  socket.on('call-no-answer', ({ roomId, targetName }) => {
    const call = activeCalls[roomId];
    if (call) {
      socket.to(call.callerId).emit('call-no-answer', { targetName });
      delete activeCalls[roomId];
    }
  });

  socket.on('cancel-call', ({ roomId }) => {
    const call = activeCalls[roomId];
    if (call) {
      socket.to(call.targetUserId).emit('call-cancelled', { roomId });
      delete activeCalls[roomId];
    }
  });

  socket.on('end-active-call', ({ roomId }) => {
    socket.to(roomId).emit('active-call-ended');
  });

  // --- Disconnect & Offline Status ---
  socket.on('disconnect', () => {
    console.log('User disconnected from server:', socket.id);
    if (socket.userId) {
      onlineUsers.delete(socket.userId);
      const now = new Date().toISOString();
      lastSeenMap[socket.userId] = now;
      io.emit('user-status-changed', { 
        userId: socket.userId, 
        isOnline: false, 
        lastSeen: now 
      });
    }
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/meetings', meetingRoutes);
app.use('/api/users', userRoutes);
app.use('/uploads', express.static('uploads')); 
app.use('/api/transactions', transactionRoutes);
app.use('/api/documents', documentRoutes);
app.get('/', (req, res) => res.send("Nexus Backend is Running!"));

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Server is running on port ${PORT}`));