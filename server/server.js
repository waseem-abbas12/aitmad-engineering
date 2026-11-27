import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';

import { apiLimiter, sanitizeBody } from './middleware/security.js';
import authRoutes from './routes/auth.js';
import projectsRoutes from './routes/projects.js';
import servicesRoutes from './routes/services.js';
import testimonialsRoutes from './routes/testimonials.js';
import clientsRoutes from './routes/clients.js';
import contentRoutes from './routes/content.js';
import mediaRoutes from './routes/media.js';
import inquiriesRoutes from './routes/inquiries.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../');

const app = express();
const PORT = process.env.PORT || 3000;

// Trust the platform proxy (needed for correct client IP in rate limiting on Vercel).
app.set('trust proxy', 1);

// Security headers. CSP is relaxed because the frontend loads Tailwind/GSAP/Three
// from CDNs and uses inline config; tighten once assets are self-hosted (see roadmap).
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// CORS — allow configured origins only. Set ALLOWED_ORIGINS as a comma-separated
// list in the environment (e.g. "https://aitmaadengineering.com,https://www.aitmaadengineering.com").
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, cb) {
    // Allow same-origin / server-to-server (no Origin header) and configured origins.
    // When no list is set (local dev), allow all so nothing breaks locally.
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return cb(null, true);
    }
    return cb(new Error('Not allowed by CORS'));
  },
  credentials: true
}));

// Body parsing — tighter limits. Media goes through multer (own 15MB limit),
// so JSON/urlencoded bodies never need to be large.
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Sanitize all incoming bodies (stored-XSS defense) + general rate limit.
app.use(sanitizeBody);
app.use('/api/', apiLimiter);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/services', servicesRoutes);
app.use('/api/testimonials', testimonialsRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/inquiries', inquiriesRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    service: 'Aitmaad Engineering CMS Engine v1.0'
  });
});

// Serve static frontend files
app.use(express.static(ROOT_DIR));

// Fallback middleware (Express 5 compliant)
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, message: 'API endpoint not found' });
  }
  if (req.path.startsWith('/admin')) {
    return res.sendFile(path.join(ROOT_DIR, 'admin', 'index.html'));
  }
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(`🚀 Aitmaad Engineering CMS Server Running on Port ${PORT}`);
    console.log(`🌐 Website URL:   http://localhost:${PORT}`);
    console.log(`🛠️ Admin Portal:  http://localhost:${PORT}/admin`);
    console.log(`======================================================\n`);
  });
}

export default app;
