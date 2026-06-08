import mongoose from 'mongoose';

const profileSchema = new mongoose.Schema({
  userId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  bio: { type: String },
  startupHistory: { type: String }, // Entrepreneur ke liye
  investmentPreferences: { type: String } // Investor ke liye
}, { timestamps: true });

export default mongoose.model('Profile', profileSchema);