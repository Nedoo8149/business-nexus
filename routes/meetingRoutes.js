import express from 'express';
import { scheduleMeeting, getMeetings, acceptMeeting, rejectMeeting } from '../controllers/meetingController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

// Sabhi routes ko 'protect' middleware se secure kiya hai taake sirf logged-in user access kar sakay
router.post('/schedule', protect, scheduleMeeting);
router.get('/', protect, getMeetings);
router.put('/:id/accept', protect, acceptMeeting);
router.put('/:id/reject', protect, rejectMeeting);

export default router;