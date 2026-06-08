import express from 'express';
import { getUsers, getUserById } from '../controllers/userController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

// protect middleware yahan se hata dein taake dropdown ki list fetch ho sake
router.get('/', getUsers); 
router.get('/:id', protect, getUserById);

export default router;