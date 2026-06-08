import Meeting from '../models/Meeting.js';
import mongoose from 'mongoose'; // <-- Yeh nayi line add karein

export const scheduleMeeting = async (req, res) => {
  try {
    const { entrepreneurId, title, date, time } = req.body;
    const investorId = req.user.id;

    // NAYA CHECK: Agar ID real MongoDB ki nahi hai (yani demo account hai)
    if (!mongoose.Types.ObjectId.isValid(entrepreneurId)) {
      return res.status(400).json({ message: "Aap demo account ke sath meeting nahi kar sakte. Real account use karein." });
    }

    // Conflict Detection
    const existingMeeting = await Meeting.findOne({
      date,
      time,
      $or: [{ investorId: investorId }, { entrepreneurId: entrepreneurId }]
    });

    if (existingMeeting) {
      return res.status(400).json({ message: "Time slot already booked. Double booking is not allowed." });
    }

    const newMeeting = new Meeting({
      investorId,
      entrepreneurId,
      title,
      date,
      time
    });

    await newMeeting.save();
    res.status(201).json({ message: "Meeting scheduled successfully", meeting: newMeeting });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ... baqi file wesi hi rahegi (getMeetings, acceptMeeting, waghera)

// 2. Logged-in User ki sari meetings fetch karna
export const getMeetings = async (req, res) => {
  try {
    // Sirf wo meetings fetch hongi jinme logged-in user shamil hai
    const meetings = await Meeting.find({
      $or: [{ investorId: req.user.id }, { entrepreneurId: req.user.id }]
    })
    .populate('investorId', 'email role') // Investor ki details sath laye
    .populate('entrepreneurId', 'email role'); // Entrepreneur ki details sath laye
    
    res.status(200).json(meetings);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// 3. Meeting Accept karna
export const acceptMeeting = async (req, res) => {
  try {
    const meeting = await Meeting.findByIdAndUpdate(req.params.id, { status: 'accepted' }, { new: true });
    if (!meeting) return res.status(404).json({ message: "Meeting not found" });
    res.status(200).json({ message: "Meeting accepted", meeting });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// 4. Meeting Reject karna
export const rejectMeeting = async (req, res) => {
  try {
    const meeting = await Meeting.findByIdAndUpdate(req.params.id, { status: 'rejected' }, { new: true });
    if (!meeting) return res.status(404).json({ message: "Meeting not found" });
    res.status(200).json({ message: "Meeting rejected", meeting });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};