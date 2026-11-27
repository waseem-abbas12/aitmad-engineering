import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { authenticateToken } from '../middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../../');

/**
 * Media storage strategy
 * ----------------------
 * On Vercel the filesystem is ephemeral, so uploads are pushed to Vercel Blob
 * (public — images are meant to be publicly served). Vercel auto-injects
 * BLOB_READ_WRITE_TOKEN once a Blob store is linked to the project.
 * Locally we keep writing to assets/uploads on disk.
 */
const useBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const UPLOADS_DIR = path.join(ROOT_DIR, 'assets', 'uploads');

if (!useBlob) {
  try {
    if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  } catch (e) {
    console.warn('Notice creating uploads directory:', e.message);
  }
}

const ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.svg', '.gif'];

function cleanName(originalname) {
  const ext = path.extname(originalname).toLowerCase();
  const base = path.basename(originalname, ext)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base}-${Date.now()}${ext}`;
}

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_EXT.includes(ext)) cb(null, true);
  else cb(new Error('Only image files (.jpg, .png, .webp, .svg, .gif) are allowed'), false);
};

// Disk locally, memory on Vercel (so we can stream the buffer to Blob).
const storage = useBlob
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (req, file, cb) => cb(null, UPLOADS_DIR),
      filename: (req, file, cb) => cb(null, cleanName(file.originalname))
    });

const upload = multer({ storage, fileFilter, limits: { fileSize: 15 * 1024 * 1024 } });

const router = express.Router();

// GET /api/media - List uploaded media
router.get('/', async (req, res) => {
  try {
    const files = [];

    if (useBlob) {
      const { list } = await import('@vercel/blob');
      const { blobs } = await list({ prefix: 'uploads/' });
      blobs.forEach(b => {
        files.push({
          name: b.pathname.replace(/^uploads\//, ''),
          url: b.url,
          size: b.size,
          updatedAt: b.uploadedAt
        });
      });
    } else if (fs.existsSync(UPLOADS_DIR)) {
      fs.readdirSync(UPLOADS_DIR).forEach(f => {
        const stat = fs.statSync(path.join(UPLOADS_DIR, f));
        if (stat.isFile()) {
          files.push({ name: f, url: `assets/uploads/${f}`, size: stat.size, updatedAt: stat.mtime });
        }
      });
    }

    // Always include the pre-existing project photos (full-size only).
    const projectsDir = path.join(ROOT_DIR, 'assets', 'projects');
    if (fs.existsSync(projectsDir)) {
      fs.readdirSync(projectsDir).forEach(f => {
        const stat = fs.statSync(path.join(projectsDir, f));
        if (stat.isFile() && !f.includes('-thumb')) {
          files.push({ name: f, url: `assets/projects/${f}`, size: stat.size, updatedAt: stat.mtime });
        }
      });
    }

    files.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    res.json({ success: true, files });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/media/upload (Protected)
router.post('/upload', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    if (useBlob) {
      const { put } = await import('@vercel/blob');
      const filename = cleanName(req.file.originalname);
      const blob = await put(`uploads/${filename}`, req.file.buffer, {
        access: 'public',
        contentType: req.file.mimetype,
        addRandomSuffix: false
      });
      return res.json({
        success: true,
        message: 'File uploaded successfully',
        url: blob.url,
        filename,
        size: req.file.size
      });
    }

    const relativeUrl = `assets/uploads/${req.file.filename}`;
    res.json({
      success: true,
      message: 'File uploaded successfully',
      url: relativeUrl,
      filename: req.file.filename,
      size: req.file.size
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/media/:filename (Protected)
// For Blob, pass the full blob URL (encoded) as :filename.
router.delete('/:filename', authenticateToken, async (req, res) => {
  try {
    const raw = decodeURIComponent(req.params.filename);

    if (useBlob) {
      const { del } = await import('@vercel/blob');
      const target = raw.startsWith('http') ? raw : `uploads/${path.basename(raw)}`;
      await del(target);
      return res.json({ success: true, message: 'File deleted' });
    }

    const filename = path.basename(raw);
    const target = path.join(UPLOADS_DIR, filename);
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
      return res.json({ success: true, message: 'File deleted' });
    }
    res.status(404).json({ success: false, message: 'File not found or cannot be deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
