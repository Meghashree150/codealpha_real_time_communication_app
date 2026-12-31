import mongoose from 'mongoose';
const userSchema = new mongoose.Schema({
  name: { type: String, required: true }, email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true }
}, { timestamps: true });
const roomSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true }, owner: { type: String, required: true },
  members: [String], strokes: [mongoose.Schema.Types.Mixed], messages: [mongoose.Schema.Types.Mixed]
}, { timestamps: true });
const fileSchema = new mongoose.Schema({
  room: { type: String, required: true, index: true }, uploader: String, storage: String,
  name: String, size: Number
}, { timestamps: true });
const User = mongoose.model('User', userSchema);
const Room = mongoose.model('Room', roomSchema);
const File = mongoose.model('SharedFile', fileSchema);
const plain = doc => doc ? { ...doc.toObject(), id: String(doc._id) } : null;
export const mongoStore = {
  async createUser(data) { return plain(await User.create(data)); },
  async findUser(email) { return plain(await User.findOne({ email })); },
  async userById(id) { if (!mongoose.isValidObjectId(id)) return null; return plain(await User.findById(id)); },
  async createRoom(data) { return plain(await Room.create(data)); },
  async findRoom(code) { return plain(await Room.findOne({ code })); },
  async addMember(code, id) { return plain(await Room.findOneAndUpdate({ code }, { $addToSet: { members: id } }, { new: true })); },
  async stroke(code, stroke) { await Room.updateOne({ code }, { $push: { strokes: { $each: [stroke], $slice: -2000 } } }); },
  async clearBoard(code) { await Room.updateOne({ code }, { $set: { strokes: [] } }); },
  async message(code, message) { await Room.updateOne({ code }, { $push: { messages: { $each: [message], $slice: -200 } } }); },
  async createFile(data) { return plain(await File.create(data)); },
  async listFiles(room) { return (await File.find({ room }).sort({ createdAt: -1 })).map(plain); },
  async findFile(id) { if (!mongoose.isValidObjectId(id)) return null; return plain(await File.findById(id)); }
};
