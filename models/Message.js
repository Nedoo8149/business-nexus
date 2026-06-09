import mongoose from 'mongoose';

const MessageSchema = new mongoose.Schema({
  conversationId: {
    type: String, // Agar ID string hai tou string rakhein, warna ObjectId
    required: true
  },
  sender: {
    type: String,
    required: true
  },
  receiver: {
    type: String,
    required: true
  },
  text: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['sent', 'delivered', 'seen'],
    default: 'sent' 
  }
}, { timestamps: true });

// ES Module export
const Message = mongoose.model('Message', MessageSchema);
export default Message;