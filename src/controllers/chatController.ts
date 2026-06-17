import { Request, Response } from 'express';
import Chat from '../models/Chat';
import User from '../models/User';
import { analyzeMessageSafety } from '../services/aiService';
import { hashMessage } from '../services/blockchainService';

export const markAsRead = async (req: any, res: Response): Promise<void> => {
  const { chatId } = req.params;

  try {
    const chat = await Chat.findById(chatId);
    if (!chat) {
      res.status(404).json({ message: 'Chat not found' });
      return;
    }

    let updated = false;
    chat.messages.forEach((msg: any) => {
      const senderId = String(msg.sender || msg.senderId);
      if (senderId !== String(req.user._id) && msg.status !== 'read') {
        msg.status = 'read';
        updated = true;
      }
    });

    if (updated) {
      // Also update chat unreadCount to 0 for this user (if implemented), but we'll just save messages
      await chat.save();
      chat.participants.forEach(participantId => {
        req.app.get('io').to(participantId.toString()).emit('messagesRead', {
          chatId: chat._id
        });
      });
    }

    res.status(200).json({ message: 'Messages marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

export const getChats = async (req: any, res: Response): Promise<void> => {
  try {
    const chats = await Chat.find({
      participants: { $in: [req.user._id] }
    })
    .populate('participants', 'name avatar status')
    .sort({ updatedAt: -1 });

    const chatsWithUnreadCount = chats.map(chat => {
      const chatObj: any = chat.toObject();
      const currentUserId = String(req.user._id);
      
      let unread = 0;
      if (chatObj.messages && Array.isArray(chatObj.messages)) {
        chatObj.messages.forEach((msg: any) => {
          const senderId = String(msg.sender || msg.senderId);
          if (senderId !== currentUserId && msg.status !== 'read') {
            unread++;
          }
        });
      }
      chatObj.unreadCount = unread;
      return chatObj;
    });

    res.json(chatsWithUnreadCount);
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

    const timestamp = Date.now();
    const senderId = String(req.user._id);

    // Generate real SHA-256 blockchain hash
    const blockchainHash = hashMessage(senderId, content, timestamp);

    const newMessage = {
      sender: req.user._id,
      content,
      status: 'sent',
      timestamp,
      aiAnalysis: { label: 'Safe', isAnalyzing: true },
      blockchain: { hash: blockchainHash, verified: false }
    };

    chat.messages.push(newMessage as any);
    await chat.save();

    const savedMessage = chat.messages[chat.messages.length - 1];

    // Emit immediately so the UI is responsive
    chat.participants.forEach(participantId => {
      req.app.get('io').to(participantId.toString()).emit('newMessage', {
        chatId: chat._id,
        message: savedMessage
      });
    });

    res.status(201).json(savedMessage);

    // Run AI analysis asynchronously (non-blocking)
    analyzeMessageSafety(content).then(async (analysis) => {
      try {
        const updatedChat = await Chat.findById(chatId);
        if (!updatedChat) return;

        const msg: any = updatedChat.messages.id(savedMessage._id);
        if (msg) {
          msg.aiAnalysis = { label: analysis.label, reason: analysis.reason, isAnalyzing: false };
          await updatedChat.save();

          // Notify all participants of the AI analysis result
          updatedChat.participants.forEach(participantId => {
            req.app.get('io').to(participantId.toString()).emit('aiAnalysisComplete', {
              chatId: updatedChat._id,
              messageId: savedMessage._id,
              aiAnalysis: msg.aiAnalysis
            });
          });
        }
      } catch (err) {
        console.error('AI analysis update failed:', err);
      }
    });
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
