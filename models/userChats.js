import mongoose from "mongoose";

const userChatsSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  chats: [
    {
      _id: String,
      title: String,
      createdAt: { type: Date, default: Date.now }
    }
  ]
});

export default mongoose.models.UserChats || mongoose.model("UserChats", userChatsSchema);
