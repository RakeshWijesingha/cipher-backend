import { Request, Response } from 'express';
import User from '../models/User';
import jwt from 'jsonwebtoken';

const generateToken = (id: string) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'secret', {
    expiresIn: '30d',
  });
};

export const registerUser = async (req: Request, res: Response): Promise<void> => {
  const { name, phone, password } = req.body;

  try {
    const userExists = await User.findOne({ phone });

    if (userExists) {
      res.status(400).json({ message: 'User already exists' });
      return;
    }

    const user = await User.create({
      name,
      phone,
      password,
    });

    if (user) {
      res.status(201).json({
        _id: user._id,
        name: user.name,
        phone: user.phone,
        avatar: user.avatar,
        token: generateToken(user._id as unknown as string),
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const authUser = async (req: Request, res: Response): Promise<void> => {
  const { phone, password } = req.body;

  try {
    const user = await User.findOne({ phone });

    if (user && (await (user as any).matchPassword(password))) {
      res.json({
        _id: user._id,
        name: user.name,
        phone: user.phone,
        avatar: user.avatar,
        token: generateToken(user._id as unknown as string),
      });
    } else {
      res.status(401).json({ message: 'Invalid phone or password' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const updateUserProfile = async (req: any, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      user.name = req.body.name || user.name;
      user.status = req.body.status || user.status;
      
      if (req.body.password) {
        user.password = req.body.password;
      }

      const updatedUser = await user.save();

      res.json({
        _id: updatedUser._id,
        name: updatedUser.name,
        phone: updatedUser.phone,
        avatar: updatedUser.avatar,
        status: updatedUser.status,
        token: generateToken(updatedUser._id as unknown as string),
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};
export const getUsers = async (req: any, res: Response): Promise<void> => {
  const { search } = req.query;
  
  try {
    let query: any = { _id: { $ne: req.user._id } };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(query).select('name avatar status');
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const addContact = async (req: any, res: Response): Promise<void> => {
  const { phone } = req.body;

  try {
    const contactUser = await User.findOne({ phone });
    if (!contactUser) {
      res.status(404).json({ message: 'User with this phone number not found' });
      return;
    }

    if (contactUser._id.toString() === req.user._id.toString()) {
      res.status(400).json({ message: 'You cannot add yourself as a contact' });
      return;
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    const alreadyContact = (user as any).contacts.some(
      (id: any) => id.toString() === contactUser._id.toString()
    );

    if (alreadyContact) {
      res.status(400).json({ message: 'User is already in your contacts' });
      return;
    }

    (user as any).contacts.push(contactUser._id);
    await user.save();

    res.status(200).json({ message: 'Contact added successfully', contact: contactUser });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const logoutUser = async (req: any, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user._id);
    if (user) {
      user.status = 'offline';
      user.lastSeen = new Date();
      await user.save();
      
      const io = req.app.get('io');
      if (io) {
        io.emit('userStatusChanged', {
          userId: user._id,
          status: 'offline'
        });
      }
    }
    res.status(200).json({ message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

