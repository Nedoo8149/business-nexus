import mongoose from 'mongoose';
import bcrypt from 'bcryptjs'; // Naya package

const userSchema = new mongoose.Schema({
   name: {
    type: String,
    default: '', // ✅ YE ADD KARO
  },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['entrepreneur', 'investor'], required: true },
   avatarUrl: {
    type: String,
    default: '', // ✅ YE ADD KARO
  },
  bio: {
    type: String,
    default: '', // ✅ YE ADD KARO
  },
  walletBalance: { type: Number, default: 0 },
  walletNumber: { type: String, sparse: true },
  // NAYA FIELD: 2FA OTP ke liye
 // --- NAYI LINE: OTP ke liye (Isko lazmi add karein) ---
  otp: { 
    type: String, 
    default: null 
  }
}, { timestamps: true });

// NAYA LOGIC: Password save hone se pehle automatically Hash (Secure) hoga
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// NAYA LOGIC: Login ke waqt Encrypted Password ko match karne ka function
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

export default mongoose.model('User', userSchema);