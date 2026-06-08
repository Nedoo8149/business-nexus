import Profile from '../models/Profile.js';
import User from '../models/User.js';

// Get Profile API
export const getProfile = async (req, res) => {
  try {
    // req.user.id middleware se aayega
    const profile = await Profile.findOne({ userId: req.user.id }).populate('userId', 'email role');
    
    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }
    res.status(200).json(profile);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Update Profile API
export const updateProfile = async (req, res) => {
  try {
    const { bio, startupHistory, investmentPreferences } = req.body;
    
    let profile = await Profile.findOne({ userId: req.user.id });
    
    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }

    profile.bio = bio || profile.bio;
    profile.startupHistory = startupHistory || profile.startupHistory;
    profile.investmentPreferences = investmentPreferences || profile.investmentPreferences;

    const updatedProfile = await profile.save();
    res.status(200).json(updatedProfile);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};