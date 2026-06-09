import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Profile from '../models/Profile.js';

const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET || 'nexus_super_secret_key', { expiresIn: '1d' });
};

// ==========================================
// 1. User Registration
// ==========================================
export const register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const newUser = new User({
      name, 
      email,
      password, // Plain text jayega, Mongoose khud hash karega
      role
    });
    await newUser.save();

    const newProfile = new Profile({ userId: newUser._id });
    await newProfile.save();

    const token = generateToken(newUser._id, newUser.role);
    
    res.status(201).json({ 
      message: "Registered successfully!",
      token, 
      user: {
        _id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        avatarUrl: newUser.avatarUrl,
        bio: newUser.bio,
        walletBalance: newUser.walletBalance,
        walletNumber: newUser.walletNumber
      } 
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ==========================================
// 2. User Login (Updated with Fallback Data)
// ==========================================
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    let isPasswordCorrect = false;
    if (typeof user.matchPassword === 'function') {
      isPasswordCorrect = await user.matchPassword(password);
    } else {
      isPasswordCorrect = await bcrypt.compare(password, user.password);
    }

    if (!isPasswordCorrect && user.password !== password) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    
    user.otp = otp;
    await user.save(); 

    console.log(`\n=================================`);
    console.log(`📧 NEW LOGIN REQUEST FOR: ${email}`);
    console.log(`🔐 GENERATED OTP SAVED IN DB: ${otp}`);
    console.log(`=================================\n`);

    const token = generateToken(user._id, user.role);

    // FIX: Yahan user object lazmi bhej rahe hain taake frontend direct login flow mein crash na ho
    res.status(200).json({ 
      message: "OTP sent to your email", 
      require2FA: true, 
      userId: user._id,
      mockOtp: otp,
      token, // Direct auth ke liye
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        walletBalance: user.walletBalance,
        walletNumber: user.walletNumber
      }
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ==========================================
// 3. Verify OTP
// ==========================================
export const verifyOTP = async (req, res) => {
  try {
    const { userId, otp } = req.body;
    const user = await User.findById(userId);

    console.log(`🔍 VERIFYING OTP: Frontend sent [${otp}] | Database has [${user?.otp}]`);

    if (!user || String(user.otp).trim() !== String(otp).trim()) {
      console.log(`❌ ERROR: OTP Mismatch!`);
      return res.status(400).json({ message: 'Invalid or Expired OTP' });
    }

    console.log(`✅ SUCCESS: OTP Matched! Logging in...`);

    user.otp = null;
    await user.save();

    const token = generateToken(user._id, user.role);

    res.status(200).json({ 
      message: "Logged in successfully!",
      token, 
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        walletBalance: user.walletBalance,
        walletNumber: user.walletNumber
      } 
    });
  } catch (error) {
    res.status(500).json({ message: 'OTP Verification Failed', error: error.message });
  }
};