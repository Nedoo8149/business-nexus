import express from 'express';
import { getProfile, updateProfile } from '../controllers/profileController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

// protect middleware yeh yakeeni banayega k sirf logged-in user hi API access kare
router.get('/', protect, getProfile);
router.put('/', protect, updateProfile);

export default router;