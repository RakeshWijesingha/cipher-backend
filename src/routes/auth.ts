import express from 'express';
import { registerUser, authUser, updateUserProfile, getUsers, addContact, logoutUser } from '../controllers/authController';
import { protect } from '../middleware/authMiddleware';

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', authUser);
router.post('/logout', protect, logoutUser);
router.put('/profile', protect, updateUserProfile);
router.get('/users', protect, getUsers);
router.post('/contacts', protect, addContact);

export default router;
