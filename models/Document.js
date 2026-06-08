import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  fileName: { type: String, required: true },
  fileUrl: { type: String, required: true },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // Naya Feature: Kis user ko yeh document nazar aayega
  sharedWith: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, 
  version: { type: String, default: '1.0' },
  status: { type: String, enum: ['Pending', 'Signed', 'Rejected'], default: 'Pending' },
  signatureUrl: { type: String, default: null }
}, { timestamps: true });

export default mongoose.model('Document', documentSchema);