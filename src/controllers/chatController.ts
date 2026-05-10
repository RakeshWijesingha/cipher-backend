import { Request, Response } from 'express';
import Chat from '../models/Chat';
import User from '../models/User';

export const getChats = async (req: any, res: Response): Promise<void> => {
  try {
    const chats = await Chat.find({
      participants: { $in: [req.user._id] }
    })
    .populate('participants', 'name avatar status')
    .sort({ updatedAt: -1 });

    res.json(chats);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createChat = async (req: any, res: Response): Promise<void> => {
  const { recipientId } = req.body;

  try {
    const recipient = await User.findById(recipientId);
    if (!recipient) {
      res.status(404).json({ message: 'Recipient not found' });
      return;
    }

    // Check if chat already exists
    const existingChat = await Chat.findOne({
      isGroup: false,
      participants: { $all: [req.user._id, recipientId] }
    }).populate('participants', 'name avatar status');

    if (existingChat) {
      res.json(existingChat);
      return;
    }

    const newChat = await Chat.create({
      participants: [req.user._id, recipientId],
      messages: []
    });

    const populatedChat = await Chat.findById(newChat._id).populate('participants', 'name avatar status');
    res.status(201).json(populatedChat);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const sendMessage = async (req: any, res: Response): Promise<void> => {
  const { chatId, content } = req.body;

  try {
    const chat = await Chat.findById(chatId);
    if (!chat) {
      res.status(404).json({ message: 'Chat not found' });
      return;
    }

    const newMessage = {
      sender: req.user._id,
      content,
      timestamp: Date.now(),
      aiAnalysis: { label: 'Safe', isAnalyzing: false },
      blockchain: { hash: '0x' + Math.random().toString(16).substr(2, 64), verified: true }
    };

    chat.messages.push(newMessage as any);
    await chat.save();

    res.status(201).json(newMessage);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const createGroup = async (req: any, res: Response): Promise<void> => {
  const { name, participants } = req.body;

  try {
    const allParticipants = Array.from(new Set([...participants, req.user._id.toString()]));

    const newChat = await Chat.create({
      participants: allParticipants,
      isGroup: true,
      groupName: name,
      messages: []
    });

    const populatedChat = await Chat.findById(newChat._id).populate('participants', 'name avatar status');
    res.status(201).json(populatedChat);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};
