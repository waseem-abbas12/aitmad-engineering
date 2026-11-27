import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defaultCMSData } from './database/default_data.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../');

const LOCAL_DB_PATH = path.join(__dirname, 'database', 'cms_data.json');
const KV_KEY = 'aitmaad_cms_data';

/**
 * Persistence strategy
 * --------------------
 * Vercel is serverless — the filesystem (/tmp) is ephemeral and not shared
 * between invocations, so CMS edits made there vanish. On Vercel we therefore
 * persist the whole CMS document in Vercel KV (private, holds password hashes
 * safely). Locally (or any server with a real disk) we keep using the JSON file
 * and continue auto-syncing the static data/*.js modules.
 *
 * KV is used only when its env vars are present (Vercel auto-injects
 * KV_REST_API_URL / KV_REST_API_TOKEN once a KV store is linked to the project).
 */
const useKV = Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);

let kv = null;
async function getKV() {
  if (!useKV) return null;
  if (!kv) ({ kv } = await import('@vercel/kv'));
  return kv;
}

// Warm-instance cache so repeated calls in one invocation don't re-hit KV/disk.
let memoryDB = null;

function seedDefault() {
  return JSON.parse(JSON.stringify(defaultCMSData));
}

export async function getDB() {
  if (memoryDB) return memoryDB;

  // 1) Vercel KV
  if (useKV) {
    try {
      const store = await getKV();
      const data = await store.get(KV_KEY);
      if (data) {
        memoryDB = data;
        return memoryDB;
      }
      // First boot on KV — seed it from bundled defaults.
      memoryDB = seedDefault();
      await store.set(KV_KEY, memoryDB);
      return memoryDB;
    } catch (err) {
      console.error('KV read failed, falling back to bundled defaults:', err.message);
      memoryDB = seedDefault();
      return memoryDB;
    }
  }

  // 2) Local filesystem
  try {
    if (fs.existsSync(LOCAL_DB_PATH)) {
      memoryDB = JSON.parse(fs.readFileSync(LOCAL_DB_PATH, 'utf-8'));
      return memoryDB;
    }
  } catch (err) {
    console.warn('Fallback to bundled default CMS data:', err.message);
  }

  memoryDB = seedDefault();
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(memoryDB, null, 2), 'utf-8');
  } catch (e) {
    console.warn('Notice writing initial DB:', e.message);
  }
  return memoryDB;
}

export async function saveDB(data) {
  memoryDB = data;

  // 1) Vercel KV
  if (useKV) {
    try {
      const store = await getKV();
      await store.set(KV_KEY, data);
    } catch (e) {
      console.error('KV write failed:', e.message);
    }
    return;
  }

  // 2) Local filesystem (+ static sync for the public site)
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.warn('Could not write DB to disk:', e.message);
  }
  syncStaticFiles(data);
}

// Auto-syncs CMS database to frontend static modules (local/VPS mode only).
export function syncStaticFiles(data) {
  try {
    if (data.projects) {
      const projectsClean = data.projects.map(p => { const c = { ...p }; delete c.id; return c; });
      fs.writeFileSync(
        path.join(ROOT_DIR, 'data', 'projects.js'),
        `/**\n * Aitmaad Engineering - Projects Data Model\n * Auto-synced from Aitmaad CMS Backend\n */\n\nexport const projects = ${JSON.stringify(projectsClean, null, 2)};\n`,
        'utf-8'
      );
    }

    if (data.testimonials) {
      const testClean = data.testimonials.map(t => ({ ...t }));
      fs.writeFileSync(
        path.join(ROOT_DIR, 'data', 'testimonials.js'),
        `/**\n * Aitmaad Engineering - Testimonials Data Model\n * Auto-synced from Aitmaad CMS Backend\n */\n\nexport const testimonials = ${JSON.stringify(testClean, null, 2)};\n`,
        'utf-8'
      );
    }

    if (data.services) {
      const servClean = data.services.map(s => { const c = { ...s }; delete c.id; return c; });
      fs.writeFileSync(
        path.join(ROOT_DIR, 'data', 'services.js'),
        `/**\n * Aitmaad Engineering - Services Data Model\n * Auto-synced from Aitmaad CMS Backend\n */\n\nexport const services = ${JSON.stringify(servClean, null, 2)};\n`,
        'utf-8'
      );
    }

    fs.writeFileSync(
      path.join(ROOT_DIR, 'data', 'site-content.json'),
      JSON.stringify({
        siteSettings: data.siteSettings,
        heroContent: data.heroContent,
        metrics: data.metrics,
        clientsMarquee: data.clientsMarquee
      }, null, 2),
      'utf-8'
    );
  } catch (err) {
    console.error('Error auto-syncing static files:', err);
  }
}
