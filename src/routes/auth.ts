import express from 'express';
import { registerUser, authUser, updateUserProfile, getUsers, addContact } from '../controllers/authController';
import { protect } from '../middleware/authMiddleware';

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', authUser);
router.put('/profile', protect, updateUserProfile);
router.get('/users', protect, getUsers);
router.post('/contacts', protect, addContact);

export default router;
