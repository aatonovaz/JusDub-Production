import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import axios from 'axios';
import FormData from 'form-data';
import Project from '../models/Project.js';
import User from '../models/User.js';
import { authenticateToken } from '../middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// python backend url
const PYTHON_BACKEND_URL = process.env.PYTHON_BACKEND_URL || 'http://127.0.0.1:8000';

// Multer storage config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.mp4', '.avi', '.mov', '.mkv', '.webm', '.wav', '.mp3'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Allowed: MP4, AVI, MOV, MKV, WebM, WAV, MP3'));
    }
  },
});

// Create project with file upload
router.post('/', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    const { name, targetLanguage, dialect, bgmPreservation, hitlMode, lipSync } = req.body;

    const project = new Project({
      userId: req.user.id,
      name: name || `Project ${Date.now()}`,
      originalFileName: req.file ? req.file.originalname : 'simulation',
      filePath: req.file ? `/uploads/${req.file.filename}` : '',
      fileSize: req.file ? req.file.size : 0,
      targetLanguage: targetLanguage || 'Hindi',
      dialect: dialect || 'Formal',
      settings: {
        bgmPreservation: bgmPreservation === 'true' || bgmPreservation === true,
        hitlMode: hitlMode === 'true' || hitlMode === true,
        lipSync: lipSync === 'true' || lipSync === true,
      },
      status: 'processing',
    });

    await project.save();

    // Call Python Backend if file exists
    if (req.file) {
      try {
        const formData = new FormData();
        const filePath = path.join(__dirname, '..', 'uploads', req.file.filename);

        formData.append('video', fs.createReadStream(filePath));
        formData.append('target_language', project.targetLanguage);
        formData.append('dialect', project.dialect);
        formData.append('preserve_bgm', String(project.settings.bgmPreservation));
        formData.append('hitl_mode', String(project.settings.hitlMode));
        formData.append('enable_lip_sync', String(project.settings.lipSync));

        console.log(`📡 Sending job to Python Backend: ${PYTHON_BACKEND_URL}/api/dub`);

        const response = await axios.post(`${PYTHON_BACKEND_URL}/api/dub`, formData, {
          headers: {
            ...formData.getHeaders(),
          },
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
        });

        if (response.data && response.data.job_id) {
          project.externalJobId = response.data.job_id;
          project.status = 'processing';
          project.processingLogs.push({
            message: `Job started on backend. Job ID: ${response.data.job_id}`,
            type: 'success'
          });
          await project.save();
          console.log(`✅ Job started successfully. External ID: ${project.externalJobId}`);
        }
      } catch (axErr) {
        console.error('❌ Failed to call Python backend:', axErr.message);
        if (axErr.response) {
          console.error('Response data:', axErr.response.data);
        }
        project.processingLogs.push({
          message: `Failed to start backend job: ${axErr.message}`,
          type: 'error'
        });
        project.status = 'failed';
        await project.save();
      }
    }

    res.status(201).json({ project });
  } catch (err) {
    console.error('Create project error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all projects for user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const projects = await Project.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ projects });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single project
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, userId: req.user.id });
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // POLL Python Backend if job is active
    if (project.externalJobId && ['processing', 'uploading'].includes(project.status)) {
      try {
        const response = await axios.get(`${PYTHON_BACKEND_URL}/api/job/${project.externalJobId}`);
        const jobData = response.data;

        if (jobData) {
          // Map status
          if (jobData.status === 'completed') project.status = 'completed';
          if (jobData.status === 'failed') project.status = 'failed';
          if (jobData.status === 'review_ready') project.status = 'review'; // Map to review

          // Map logs/progress if available (assuming Python backend returns basic status for now)
          // You might need to enhance the Python backend to return logs or segments here

          if (project.status === 'completed' && jobData.output_video_url) {
            // The Python backend likely returns a local path or a relative URL
            // We need to map it to our serving logic if it's in the 'outputs' folder
            // For now, let's assume the Python backend returns a filename or path we can serve
            project.results = {
              ...project.results,
              dubbedVideoUrl: jobData.output_video_url
            };
          }

          await project.save();
        }
      } catch (pollErr) {
        console.error(`⚠️ Polling failed for job ${project.externalJobId}:`, pollErr.message);
      }
    }

    res.json({ project });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Simulate processing - adds mock logs and segments (Keep for legacy/testing if needed, but primary is now Python)
router.post('/:id/process', authenticateToken, async (req, res) => {
  // ... (Old simulation logic, maybe kept for fallback or removed)
  // For now, let's just return current project state or maybe trigger a retry?
  // We will leave the old simulation logic but warn it's a simulation
  try {
    const project = await Project.findOne({ _id: req.params.id, userId: req.user.id });
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // If it has an external ID, maybe we are trying to retry?
    // For now, let's keep the existing simulation logic but mark it clearly
    // Or we could disable it. Let's disable it to avoid confusion with real backend.

    return res.status(400).json({ error: "Use the main upload endpoint to start processing." });

  } catch (err) {
    console.error('Process error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update segments (HitL review)
router.put('/:id/segments', authenticateToken, async (req, res) => {
  try {
    const { segments } = req.body;
    const project = await Project.findOne({ _id: req.params.id, userId: req.user.id });
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    project.segments = segments;
    await project.save();

    // TODO: Send updates to Python backend if it supports it
    // if (project.externalJobId) { ... }

    res.json({ project });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Approve and complete project
router.post('/:id/approve', authenticateToken, async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, userId: req.user.id });
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // If connected to Python backend, send approval signal
    if (project.externalJobId) {
      try {
        await axios.post(`${PYTHON_BACKEND_URL}/api/job/${project.externalJobId}/translation`, {
          segments: project.segments // Send approved segments
        });
        // The backend will continue processing
        project.status = 'processing'; // Back to processing for final dub
        await project.save();
        return res.json({ project, message: "Approved and sent to backend for final processing" });
      } catch (err) {
        console.error("Failed to approve on backend:", err.message);
      }
    }

    // Fallback/Legacy logic
    project.status = 'completed';
    await project.save();

    await User.findByIdAndUpdate(req.user.id, {
      $inc: { projectsCompleted: 1, totalMinutesDubbed: 2 },
    });

    res.json({ project });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete project
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    await Project.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    res.json({ message: 'Project deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
