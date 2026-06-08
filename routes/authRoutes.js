import express from 'express';
import { register, login, verifyOTP } from '../controllers/authController.js';

const router = express.Router();

// Registration ka route
router.post('/register', register);

// Login ka route
router.post('/login', login);

router.post('/verify-otp', verifyOTP);

export default router;