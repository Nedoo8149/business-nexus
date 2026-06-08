import mongoose from 'mongoose';

const meetingSchema = new mongoose.Schema({
  investorId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  entrepreneurId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  title: { 
    type: String, 
    required: true 
  },
  date: { 
    type: Date, 
    required: true 
  },
  time: { 
    type: String, 
    required: true 
  },
  status: { 
    type: String, 
    enum: ['pending', 'accepted', 'rejected', 'completed'],
    default: 'pending' 
  },
  link: { 
    type: String // Video call ka link store karne k liye (Milestone 4 me use hoga)
  }
}, { timestamps: true });

export default mongoose.model('Meeting', meetingSchema);