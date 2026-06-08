import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
  // Kis user ne transaction ki hai
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  
  // Transaction ki qisam
  type: { type: String, enum: ['Deposit', 'Withdraw', 'Transfer'], required: true },
  
  // Kitni amount
  amount: { type: Number, required: true },
  
  // Transaction ka status
  status: { type: String, enum: ['Pending', 'Completed', 'Failed'], default: 'Pending' },
  
  // Agar 'Transfer' hai tou kisko bheje gaye (receiver)
  receiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, 
  
  // Stripe/PayPal waghera ki taraf se aane wali mock ID
  referenceId: { type: String, default: null } 
}, { timestamps: true });

export default mongoose.model('Transaction', transactionSchema);