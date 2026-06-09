import express from 'express';
import User from '../models/User.js';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import path from 'path';

const router = express.Router();

// ==========================================
// MULTER SETUP (Image Upload ke liye)
// ==========================================
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/'); // Make sure 'uploads' folder exists in backend root!
  },
  filename: function (req, file, cb) {
    // Unique name for every image
    cb(null, 'avatar-' + Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

// ==========================================
// 1. UPLOAD AVATAR ROUTE
// ==========================================
router.post('/avatar-upload', upload.single('avatar'), async (req, res) => {
  try {
    const { userId } = req.body;
    if (!req.file) return res.status(400).json({ error: "No image file provided" });

    // Image ka URL generate karein
    const avatarUrl = `${process.env.BACKEND_URL || 'http://localhost:5000'}/uploads/${req.file.filename}`;

    // Database mein update karein
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { avatarUrl: avatarUrl },
      { new: true } // Return updated document
    ).select('-password'); // Password hide karein


res.json({ 
  message: "Avatar uploaded successfully", 
  user: updatedUser,
  avatarUrl: avatarUrl // ✅ YE LINE HONA LAZMI HAI
});

} catch (error) {
    console.error("Avatar Upload Error:", error);
    res.status(500).json({ error: "Server error during avatar upload" });
  }
});

// ==========================================
// GET ALL USERS (with optional role filter)
// ==========================================
router.get('/', async (req, res) => {
  try {
    const { role } = req.query;
    // Agar role query mein hai tou filter karo, warna sab ko le aao
    const query = role ? { role } : {}; 
    const users = await User.find(query).select('-password');
    res.json(users);
  } catch (error) {
    console.error("Fetch Users Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 2. UPDATE PROFILE INFO (Name & Bio)
// ==========================================
router.put('/update-profile-info', async (req, res) => {
  try {
    const { userId, name, bio } = req.body;
    
    // Database mein name aur bio update karein
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { name, bio },
      { new: true }
    ).select('-password');

    res.json({ message: "Profile info updated successfully", user: updatedUser });
  } catch (error) {
    console.error("Profile Update Error:", error);
    res.status(500).json({ error: "Server error during profile update" });
  }
});

// ==========================================
// 3. CHANGE PASSWORD ROUTE
// ==========================================
router.put('/change-user-password', async (req, res) => {
  try {
    const { userId, currentPassword, newPassword } = req.body;
    const user = await User.findById(userId);

    if (!user) return res.status(404).json({ error: "User not found" });

    // 1. Puranay password ko verify karein (UserSchema ka apna method use kar ke)
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ error: "Current password is wrong!" });
    }

    // 2. Naya password set karein (User.js mein jo pre('save') banaya tha wo isay automatically hash kar dega)
    user.password = newPassword;
    await user.save();

    res.json({ message: "Password updated successfully" });
  } catch (error) {
    console.error("Password Change Error:", error);
    res.status(500).json({ error: "Server error during password change" });
  }
});

// GET single user by ID (Jo humne pehle banaya tha chat ke liye)
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;