import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

// User schema (inline for serverless)
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minLength: 6 },
  avatar: { type: String, default: '' },
  plan: { type: String, enum: ['free', 'creator', 'enterprise'], default: 'free' },
  credits: { type: Number, default: 2 },
  totalMinutesDubbed: { type: Number, default: 0 },
  projectsCompleted: { type: Number, default: 0 },
}, { timestamps: true });

const User = mongoose.models.User || mongoose.model('User', userSchema);

const connectDB = async () => {
  if (mongoose.connection.readyState === 0) {
    const MONGO_URI = process.env.MONGOOSE_URL || 'mongodb+srv://soul:soul1234@souldub.fnbjhyi.mongodb.net/souldub';
    await mongoose.connect(MONGO_URI, { dbName: 'souldub' });
  }
};

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    const JWT_SECRET = process.env.JWT_SECRET || 'souldub_secret_key_2026_ultra_secure';
    const decoded = jwt.verify(token, JWT_SECRET);

    await connectDB();

    const { name, avatar } = req.body;
    const user = await User.findById(decoded.id);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (name) user.name = name;
    if (avatar) user.avatar = avatar;

    await user.save();

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        plan: user.plan,
        credits: user.credits,
        avatar: user.avatar,
      }
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}
