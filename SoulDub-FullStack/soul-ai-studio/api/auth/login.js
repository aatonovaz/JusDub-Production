import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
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
  apiKeys: [{
    key: String,
    name: String,
    createdAt: { type: Date, default: Date.now },
    active: { type: Boolean, default: true },
  }],
}, { timestamps: true });

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.models.User || mongoose.model('User', userSchema);

const generateToken = (user) => {
  const JWT_SECRET = process.env.JWT_SECRET || 'souldub_secret_key_2026_ultra_secure';
  return jwt.sign(
    { id: user._id, email: user.email, name: user.name, plan: user.plan },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

const connectDB = async () => {
  if (mongoose.connection.readyState === 0) {
    const MONGO_URI = process.env.MONGOOSE_URL || 'mongodb+srv://soul:soul1234@souldub.fnbjhyi.mongodb.net/souldub';
    await mongoose.connect(MONGO_URI, { dbName: 'souldub' });
  }
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    await connectDB();
    
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken(user);

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        plan: user.plan,
        credits: user.credits,
        avatar: user.avatar,
        totalMinutesDubbed: user.totalMinutesDubbed,
        projectsCompleted: user.projectsCompleted,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error' });
  }
}