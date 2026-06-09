// ==========================================
// 1. IMPORTS
// ==========================================
import express from 'express';
import http from 'http';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import { Server } from 'socket.io';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

// Route Imports
import authRoutes from './routes/authRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import meetingRoutes from './routes/meetingRoutes.js';
import userRoutes from './routes/userRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import messageRoutes from './routes/messageRoutes.js';

// Models
import User from './models/User.js';
import Message from './models/Message.js';

// Agora SDK Import
import pkg from 'agora-access-token';
const { RtcTokenBuilder, RtcRole } = pkg;

// ==========================================
// 2. SETUP & INITIALIZATION
// ==========================================
dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// ==========================================
// 3. MIDDLEWARES
// ==========================================
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cors({ origin: "*" }));

// Security Middlewares
app.use(helmet({
  crossOriginResourcePolicy: false, // Images ko block hone se roknay ke liye
}));
app.use(mongoSanitize());

// ==========================================
// 4. UPLOADS DIRECTORY & STATIC FILES
// ==========================================
const avatarsDir = path.join(__dirname, 'uploads', 'avatars');
if (!fs.existsSync(avatarsDir)) {
  fs.mkdirSync(avatarsDir, { recursive: true });
  console.log('📁 Created uploads/avatars directory');
}

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// ==========================================
// 5. MULTER CONFIGURATION
// ==========================================
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, avatarsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `avatar-${uniqueSuffix}${ext}`);
  }
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp|heic|heif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = file.mimetype.startsWith('image/');

    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed (JPG, PNG, GIF, WEBP)'));
    }
  }
});

// ==========================================
// 6. DATABASE CONNECTION
// ==========================================
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB successfully connected!"))
  .catch((err) => console.log("❌ MongoDB connection error:", err));

// ==========================================
// 7. CUSTOM APIS (Agora, Profile, Password)
// ==========================================

// Agora Token Route
app.get('/api/agora/token', (req, res) => {
  const { channelName, uid } = req.query;

  if (!channelName) {
    return res.status(400).json({ error: 'channelName is required' });
  }

  const uidInt = uid ? parseInt(uid) : 0;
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

// Upload Avatar
app.post('/api/users/avatar-upload', avatarUpload.single('avatar'), async (req, res) => {
  console.log('📤 Avatar upload request received');
  try {
    const { userId } = req.body;

    if (!userId) return res.status(400).json({ error: 'UserId is required' });
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    console.log('📁 File received:', req.file.originalname);
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;

    const existingUser = await User.findById(userId);
    if (existingUser?.avatarUrl && existingUser.avatarUrl.includes('/uploads/avatars/')) {
      const oldPath = path.join(__dirname, existingUser.avatarUrl);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
        console.log('🗑️ Old avatar deleted');
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { avatarUrl },
      { new: true }
    ).select('-password');

    if (!updatedUser) return res.status(404).json({ error: 'User not found' });

    console.log('✅ Avatar updated for user:', userId);
    res.json({ message: 'Avatar updated successfully!', user: updatedUser });
  } catch (error) {
    console.error('❌ Avatar upload error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update Profile Info (Name, Bio)
app.put('/api/users/update-profile-info', async (req, res) => {
  console.log('📝 Profile update request received');
  try {
    const { userId, name, bio } = req.body;

    if (!userId) return res.status(400).json({ error: 'UserId is required' });

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (bio !== undefined) updateData.bio = bio;

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      updateData,
      { new: true }
    ).select('-password');

    if (!updatedUser) return res.status(404).json({ error: 'User not found' });

    console.log('✅ Profile updated for user:', userId);
    res.json({ message: 'Profile updated successfully!', user: updatedUser });
  } catch (error) {
    console.error('❌ Profile update error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Change Password
app.put('/api/users/change-user-password', async (req, res) => {
  console.log('🔒 Password change request received');
  try {
    const { userId, currentPassword, newPassword } = req.body;

    if (!userId || !currentPassword || !newPassword) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Current password is incorrect!' });

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters!' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    console.log('✅ Password changed for user:', userId);
    res.json({ message: 'Password changed successfully!' });
  } catch (error) {
    console.error('❌ Password change error:', error);
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 8. STANDARD ROUTERS
// ==========================================
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/meetings', meetingRoutes);
app.use('/api/users', userRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/messages', messageRoutes);

app.get('/', (req, res) => res.send("Nexus Backend is Running!"));

// ==========================================
// 9. SOCKET.IO (Chat & Signaling)
// ==========================================
const activeCalls = {};
const onlineUsers = new Set();
const lastSeenMap = {};

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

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

  socket.on('send_message', async (data) => {
    try {
      const { conversationId, sender, receiver, text } = data;
      let initialStatus = 'sent';
      if (onlineUsers.has(receiver)) initialStatus = 'delivered';

      const newMessage = await Message.create({
        conversationId,
        sender,
        receiver,
        text,
        status: initialStatus
      });

      socket.emit('message_ack', newMessage);
      if (onlineUsers.has(receiver)) {
        socket.to(receiver).emit('receive_message', newMessage);
      }
    } catch (error) {
      console.error("Message send error:", error);
    }
  });

  socket.on('mark_as_seen', async ({ conversationId, userId, senderId }) => {
    try {
      await Message.updateMany(
        { conversationId, sender: senderId, status: { $ne: 'seen' } },
        { status: 'seen' }
      );
      if (onlineUsers.has(senderId)) {
        socket.to(senderId).emit('messages_seen_update', { conversationId });
      }
    } catch (error) {
      console.error("Mark as seen error:", error);
    }
  });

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
    io.emit('active-call-ended', { roomId });
  });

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

// ==========================================
// 10. GLOBAL ERROR HANDLERS
// ==========================================
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File size too large. Max 5MB allowed.' });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
});

// ==========================================
// 11. START SERVER
// ==========================================
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Server is running on port ${PORT}`));