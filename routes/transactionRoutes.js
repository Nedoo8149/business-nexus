import express from 'express';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';

const router = express.Router();

// --- STRIPE SANDBOX SIMULATION ---
const simulateStripePayment = async (amount) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        id: `pi_test_${Math.random().toString(36).substr(2, 9)}`,
        status: 'succeeded'
      });
    }, 1200); // 1.2 sec delay to feel like real Stripe API
  });
};


// --- NEW: VERIFY WALLET NUMBER ---
router.get('/verify-wallet/:walletNumber', async (req, res) => {
  try {
    const user = await User.findOne({ walletNumber: req.params.walletNumber });
    if (!user) return res.status(404).json({ error: 'Invalid Wallet Number. Koi account nahi mila.' });
    
    // Agar user ka name nahi hai, tou email ke pehle hissay ko (e.g. naveed8122) title bana dega
    const accountTitle = user.name || user.email.split('@')[0];
    
    res.status(200).json({ name: accountTitle, role: user.role, _id: user._id });
  } catch (error) {
    res.status(500).json({ error: 'Server error during verification' });
  }
});

// --- 1. DEPOSIT (Stripe Sandbox API) ---
router.post('/deposit', async (req, res) => {
  try {
    const { userId, amount } = req.body;
    const depositAmount = Number(amount);

    if (depositAmount <= 0) return res.status(400).json({ error: 'Invalid amount' });

    // 1. Call Stripe Sandbox
    const stripeResponse = await simulateStripePayment(depositAmount);

    // 2. Update Database Balance
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    user.walletBalance = (user.walletBalance || 0) + depositAmount;
    await user.save();

    // 3. Save Transaction History
    const transaction = new Transaction({
      user: userId,
      type: 'Deposit',
      amount: depositAmount,
      status: stripeResponse.status === 'succeeded' ? 'Completed' : 'Failed',
      referenceId: stripeResponse.id
    });
    await transaction.save();

    res.status(200).json({ message: 'Deposit successful via Stripe', balance: user.walletBalance });
  } catch (error) {
    res.status(500).json({ error: 'Deposit failed' });
  }
});

// --- 2. WITHDRAW (Strict Validation) ---
router.post('/withdraw', async (req, res) => {
  try {
    const { userId, amount } = req.body;
    const withdrawAmount = Number(amount);

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // STRICT CHECK: Agar balance kam hai tou error do
    if ((user.walletBalance || 0) < withdrawAmount) {
      return res.status(400).json({ error: 'Insufficient balance! Apke pas itne paise nahi hain.' });
    }

    user.walletBalance -= withdrawAmount;
    await user.save();

    const transaction = new Transaction({
      user: userId,
      type: 'Withdraw',
      amount: withdrawAmount,
      status: 'Completed',
      referenceId: `MOCK_WIT_${Date.now()}`
    });
    await transaction.save();

    res.status(200).json({ message: 'Withdrawal successful', balance: user.walletBalance });
  } catch (error) {
    res.status(500).json({ error: 'Withdrawal failed' });
  }
});

// --- 3. TRANSFER API (Updated for Wallet Number) ---
router.post('/transfer', async (req, res) => {
  try {
    // Ab receiverId ki jagah receiverWalletNumber aayega
    const { senderId, receiverWalletNumber, amount } = req.body;
    const transferAmount = Number(amount);

    const sender = await User.findById(senderId);
    // Wallet number se receiver ko dhoondo
    const receiver = await User.findOne({ walletNumber: receiverWalletNumber });

    if (!sender) return res.status(404).json({ error: 'Sender not found' });
    if (!receiver) return res.status(404).json({ error: 'Receiver not found. Invalid Wallet Number.' });
    
    if (sender._id.toString() === receiver._id.toString()) {
      return res.status(400).json({ error: 'Aap apne aap ko funds transfer nahi kar sakte' });
    }

    if ((sender.walletBalance || 0) < transferAmount) {
      return res.status(400).json({ error: 'Insufficient balance for transfer' });
    }

    // Transfer Logic
    sender.walletBalance -= transferAmount;
    receiver.walletBalance = (receiver.walletBalance || 0) + transferAmount;
    await sender.save();
    await receiver.save();

    const transaction = new Transaction({
      user: senderId,
      type: 'Transfer',
      amount: transferAmount,
      receiverId: receiver._id,
      status: 'Completed',
      referenceId: `NEX_${Date.now().toString().slice(-6)}` // Short reference ID
    });
    await transaction.save();

    res.status(200).json({ message: 'Transfer successful', balance: sender.walletBalance });
  } catch (error) {
    console.error("Transfer error:", error);
    res.status(500).json({ error: 'Transfer failed' });
  }
});

// --- 3. GET TRANSACTION HISTORY (Fixed) ---
router.get('/history/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;
    // .populate lagana zaroori tha taake sender/receiver ki details (name/email) frontend ko mil sakein
    const transactions = await Transaction.find({
      $or: [{ user: userId }, { receiverId: userId }]
    })
    .populate('user', 'name email')
    .populate('receiverId', 'name email')
    .sort({ createdAt: -1 });

    res.status(200).json(transactions);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

export default router;