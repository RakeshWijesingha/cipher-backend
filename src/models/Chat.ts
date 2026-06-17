import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: String, required: true },
  timestamp: { type: Number, default: () => Date.now() },
  type: { type: String, default: 'text', enum: ['text', 'image', 'voice'] },
  status: { type: String, default: 'sent', enum: ['sent', 'delivered', 'read'] },
  aiAnalysis: {
    label: { type: String, default: 'Safe' },
    reason: { type: String },
    isAnalyzing: { type: Boolean, default: false }
  },
  blockchain: {
    hash: { type: String },
    verified: { type: Boolean, default: false }
  },
  reactions: { type: Map, of: String, default: {} }
}, { timestamps: true });

const chatSchema = new mongoose.Schema({
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  messages: [messageSchema],
  isGroup: { type: Boolean, default: false },
  groupName: { type: String },
  isFavorite: { type: Boolean, default: false },
  customLists: [{ type: String }]
}, { timestamps: true });

const Chat = mongoose.model('Chat', chatSchema);
export default Chat;
