import bcrypt from 'bcryptjs'; // bcrypt ki jagah bcryptjs use karein (zyada stable hai)
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Profile from '../models/Profile.js';

const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET || 'nexus_super_secret_key', { expiresIn: '1d' });
};

// --- 1. User Registration ---
export const register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      name, // Name save kar rahe hain
      email,
      password: hashedPassword,
      role
    });
    await newUser.save();

    const newProfile = new Profile({ userId: newUser._id });
    await newProfile.save();

    const token = generateToken(newUser._id, newUser.role);
    res.status(201).json({ user: newUser, token, message: "Registered successfully!" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// --- 2. User Login (Updated OTP Save Logic) ---
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Password compare karna
    const isPasswordCorrect = await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect && user.password !== password) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    // 6-Digit Mock OTP Generate karein
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    
    // DIRECT SAVE KAREIN (updateOne ki jagah) taake schema strictly update ho
    user.otp = otp;
    await user.save(); 

    // Terminal par Mock Email dikhayen
    console.log(`\n=================================`);
    console.log(`📧 NEW LOGIN REQUEST FOR: ${email}`);
    console.log(`🔐 GENERATED OTP SAVED IN DB: ${otp}`);
    console.log(`=================================\n`);

    res.status(200).json({ 
      message: "OTP sent to your email", 
      require2FA: true, 
      userId: user._id,
      mockOtp: otp 
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// --- 3. Verify OTP (Updated Strict Comparison & Logging) ---
export const verifyOTP = async (req, res) => {
  try {
    const { userId, otp } = req.body;
    const user = await User.findById(userId);

    // Terminal par debug log taake pata chale masla kahan tha
    console.log(`🔍 VERIFYING OTP: Frontend sent [${otp}] | Database has [${user?.otp}]`);

    // STRICT COMPARISON: Dono ko strictly string bana kar aur spaces hata kar check karein
    if (!user || String(user.otp).trim() !== String(otp).trim()) {
      console.log(`❌ ERROR: OTP Mismatch!`);
      return res.status(400).json({ message: 'Invalid or Expired OTP' });
    }

    console.log(`✅ SUCCESS: OTP Matched! Logging in...`);

    // OTP successful hone par clear kar dein
    user.otp = null;
    await user.save();

    const token = generateToken(user._id, user.role);

    res.status(200).json({ user, token, message: "Logged in successfully!" });
  } catch (error) {
    res.status(500).json({ message: 'OTP Verification Failed', error: error.message });
  }
};