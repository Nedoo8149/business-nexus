import express from 'express';
import Message from '../models/Message.js';

const router = express.Router();

// routes/messageRoutes.js mein sab se upar yeh route add karein
router.get('/conversations/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    // Un tamam messages ko dhoondo jahan user ya tou sender hai ya receiver
    const messages = await Message.find({
      $or: [{ sender: userId }, { receiver: userId }]
    }).sort({ createdAt: -1 });

    // Unique conversations nikalne ka logic
    const conversationsMap = new Map();
    
    for (let msg of messages) {
      // Pata lagao ke dusra banda kaun hai
      const partnerId = msg.sender.toString() === userId ? msg.receiver.toString() : msg.sender.toString();
      
      if (!conversationsMap.has(partnerId)) {
        conversationsMap.set(partnerId, {
          partnerId,
          lastMessage: msg.text,
          timestamp: msg.createdAt,
          unreadCount: msg.status !== 'seen' && msg.receiver.toString() === userId ? 1 : 0
        });
      } else if (msg.status !== 'seen' && msg.receiver.toString() === userId) {
        conversationsMap.get(partnerId).unreadCount++;
      }
    }

    res.json(Array.from(conversationsMap.values()));
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch conversations" });
  }
});
// Get messages for a specific conversation
router.get('/:conversationId', async (req, res) => {
  try {
    const messages = await Message.find({
      conversationId: req.params.conversationId
    }).sort({ createdAt: 1 }); // Purane messages pehle, naye baad mein
    
    res.status(200).json(messages);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch messages" });
  }
});

export default router;