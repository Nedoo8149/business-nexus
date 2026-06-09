import express from 'express';
import { register, login, verifyOTP } from '../controllers/authController.js';

const router = express.Router();


// 1. User Registration
router.post('/register', register);

// 2. User Login (Initiates OTP)
router.post('/login', login);

// 3. OTP Verification
router.post('/verify-otp', verifyOTP);

export default router;