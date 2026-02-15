import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

// Project schema
const segmentSchema = new mongoose.Schema({
  chunkId: Number,
  startTime: String,
  endTime: String,
  originalText: String,
  translatedText: String,
  edited: { type: Boolean, default: false },
});

const projectSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true },
  originalFileName: { type: String, required: true },
  filePath: { type: String, default: '' },
  fileSize: { type: Number, default: 0 },
  duration: { type: Number, default: 0 }, // in seconds
  targetLanguage: { type: String, required: true },
  dialect: { type: String, default: 'Formal' },
  settings: {
    bgmPreservation: { type: Boolean, default: true },
    hitlMode: { type: Boolean, default: true },
    lipSync: { type: Boolean, default: false },
  },
  status: {
    type: String,
    enum: ['uploading', 'processing', 'review', 'completed', 'failed'],
    default: 'uploading',
  },
  segments: [segmentSchema],
  processingLogs: [{
    message: String,
    timestamp: { type: Date, default: Date.now },
    type: { type: String, enum: ['info', 'success', 'error', 'warning'], default: 'info' },
  }],
  results: {
    dubbedVideoUrl: String,
    dubbedAudioUrl: String,
    lseD: Number,
    lseC: Number,
    processingTime: Number,
    segmentsProcessed: Number,
    bgmStatus: String,
  },
}, { timestamps: true });

const Project = mongoose.models.Project || mongoose.model('Project', projectSchema);

const authenticateToken = (req) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    throw new Error('Access denied. No token provided.');
  }

  const JWT_SECRET = process.env.JWT_SECRET || 'souldub_secret_key_2026_ultra_secure';
  const decoded = jwt.verify(token, JWT_SECRET);
  return decoded;
};

const connectDB = async () => {
  if (mongoose.connection.readyState === 0) {
    const MONGO_URI = process.env.MONGOOSE_URL || 'mongodb+srv://soul:soul1234@souldub.fnbjhyi.mongodb.net/souldub';
    await mongoose.connect(MONGO_URI, { dbName: 'souldub' });
  }
};

export default async function handler(req, res) {
  try {
    await connectDB();
    const user = authenticateToken(req);

    if (req.method === 'GET') {
      // Get user's projects
      const projects = await Project.find({ userId: user.id })
        .sort({ createdAt: -1 })
        .limit(50);
      
      return res.json(projects);
    }

    if (req.method === 'POST') {
      // Create new project (simulation mode for now)
      const { name, targetLanguage, dialect, bgmPreservation, hitlMode, lipSync } = req.body;

      const project = new Project({
        userId: user.id,
        name: name || `Project ${Date.now()}`,
        originalFileName: 'simulation.mp4',
        targetLanguage: targetLanguage || 'Hindi',
        dialect: dialect || 'Formal',
        settings: {
          bgmPreservation: bgmPreservation !== undefined ? bgmPreservation : true,
          hitlMode: hitlMode !== undefined ? hitlMode : true,
          lipSync: lipSync !== undefined ? lipSync : false,
        },
        status: 'processing',
        processingLogs: [
          { message: 'Project created in simulation mode', type: 'info' }
        ]
      });

      await project.save();

      return res.status(201).json({
        id: project._id,
        message: 'Project created successfully',
        project: project
      });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Projects API error:', err);
    
    if (err.message.includes('token') || err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    
    res.status(500).json({ error: 'Server error' });
  }
}