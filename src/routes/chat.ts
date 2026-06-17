import express from 'express';
import { getChats, createChat, sendMessage, createGroup, markAsRead } from '../controllers/chatController';
import { protect } from '../middleware/authMiddleware';

const router = express.Router();

router.get('/', protect, getChats);
router.post('/', protect, createChat);
router.post('/group', protect, createGroup);
router.post('/message', protect, sendMessage);
router.put('/:chatId/read', protect, markAsRead);

export default router;
