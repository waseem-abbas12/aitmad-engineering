import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const HOST = 'aitmaadengineering.com';
const EXPECTED_KEY = '8f4c2e9a1b7d40639e5a2c8f1d4b7a0e';
const KEY_FILENAME = `${EXPECTED_KEY}.txt`;
const KEY_LOCATION = `https://${HOST}/${KEY_FILENAME}`;
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const MAX_BATCH_SIZE = 10000;

function decodeXmlEntities(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function readVerificationKey() {
  const keyPath = path.join(ROOT_DIR, KEY_FILENAME);
  if (!fs.existsSync(keyPath)) {
    throw new Error(`IndexNow key file missing at ${keyPath}`);
  }
  const key = fs.readFileSync(keyPath, 'utf8').trim();
  if (key !== EXPECTED_KEY) {
    throw new Error(`Key mismatch in ${KEY_FILENAME}: expected ${EXPECTED_KEY}, got ${key}`);
  }
  return key;
}

function extractUrlsFromSitemap(sitemapPath) {
  if (!fs.existsSync(sitemapPath)) {
    throw new Error(`Sitemap not found at ${sitemapPath}`);
  }
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const locRegex = /<loc>\s*([^<]+?)\s*<\/loc>/gi;
  const urls = new Set();

  let match;
  while ((match = locRegex.exec(xml)) !== null) {
    const rawUrl = decodeXmlEntities(match[1].trim());
    try {
      const parsed = new URL(rawUrl);
      if (parsed.hostname === HOST && parsed.protocol === 'https:') {
        urls.add(parsed.toString());
      } else {
        console.warn(`Skipping non-matching URL: ${rawUrl}`);
      }
    } catch {
      console.warn(`Skipping invalid URL in sitemap: ${rawUrl}`);
    }
  }

  return Array.from(urls);
}

async function submitBatch(key, urlList, dryRun) {
  const payload = {
    host: HOST,
    key,
    keyLocation: KEY_LOCATION,
    urlList
  };

  if (dryRun) {
    console.log('[DRY RUN] Would POST to', INDEXNOW_ENDPOINT);
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const response = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8'
    },
    body: JSON.stringify(payload)
  });

  const bodyText = await response.text();
  console.log(`IndexNow response: HTTP ${response.status} ${response.statusText}`);
  if (bodyText) {
    console.log(`Response body: ${bodyText}`);
  }

  if (!response.ok) {
    throw new Error(`IndexNow submission failed with status ${response.status}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const sitemapPath = path.join(ROOT_DIR, 'sitemap.xml');

  const key = readVerificationKey();
  const urls = extractUrlsFromSitemap(sitemapPath);

  if (urls.length === 0) {
    throw new Error(`No valid URLs found for host ${HOST} in ${sitemapPath}`);
  }

  console.log(`Loaded ${urls.length} URL(s) from ${sitemapPath}`);

  for (let i = 0; i < urls.length; i += MAX_BATCH_SIZE) {
    const batch = urls.slice(i, i + MAX_BATCH_SIZE);
    await submitBatch(key, batch, dryRun);
  }

  console.log(dryRun ? 'Dry run completed successfully.' : 'IndexNow submission completed successfully.');
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
