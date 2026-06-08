import User from '../models/User.js';

export const getUsers = async (req, res) => {
  try {
    // Agar frontend se role pass kiya jaye (jaise sirf investors chahiye ya sirf entrepreneurs)
    const { role } = req.query; 
    
    let query = {};
    if (role) {
      query.role = role;
    }

    // Saare users database se nikalein, magar unka password hide kar dein
    const users = await User.find(query).select('-password');
    res.status(200).json(users);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Ek specific user ko ID se fetch karne k liye
// controllers/userController.js

export const getUserById = async (req, res) => {
  try {
    let user = await User.findById(req.params.id).select('-password');
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // --- PERMANENT WALLET NUMBER FIX (Force Update to DB) ---
    if (!user.walletNumber) {
      // 1. Ek dafa 10-digit number banao
      const permanentNumber = Math.floor(1000000000 + Math.random() * 9000000000).toString();
      
      // 2. Direct MongoDB mein force save karo (Yeh kabhi fail nahi hoga)
      await User.updateOne(
        { _id: user._id },
        { $set: { walletNumber: permanentNumber } }
      );
      
      // 3. Current request ke liye user object ko update kar do
      user.walletNumber = permanentNumber;
    }

    res.status(200).json(user);
  } catch (error) {
    console.error("Error fetching user:", error);
    res.status(500).json({ error: 'Server Error' });
  }
};

// Sirf un users ko fetch karo jin se user connected hai
export const getMyConnections = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate('connections', 'name role');
    res.status(200).json(user.connections);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch connections' });
  }
};