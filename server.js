'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'wishes.json');
const ADMIN_USER = process.env.ADMIN_USER;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const MAX_BODY_BYTES = 4096;

if (!ADMIN_USER || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
  console.error('Set ADMIN_USER and ADMIN_PASSWORD (at least 12 characters) before starting the server.');
  process.exit(1);
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function unauthorized(res) {
  res.writeHead(401, {
    'WWW-Authenticate': 'Basic realm="Birthday wishes", charset="UTF-8"',
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8'
  });
  res.end('Authentication required');
}

function safeEqual(left, right) {
  const leftHash = crypto.createHash('sha256').update(left).digest();
  const rightHash = crypto.createHash('sha256').update(right).digest();
  return crypto.timingSafeEqual(leftHash, rightHash);
}

function isAdmin(req) {
  const match = /^Basic\s+([A-Za-z0-9+/]+=*)$/i.exec(req.headers.authorization || '');
  if (!match) return false;

  const decoded = Buffer.from(match[1], 'base64').toString('utf8');
  const separator = decoded.indexOf(':');
  if (separator < 0) return false;

  const username = decoded.slice(0, separator);
  const password = decoded.slice(separator + 1);
  return safeEqual(username, ADMIN_USER) && safeEqual(password, ADMIN_PASSWORD);
}

async function readWishes() {
  let contents;
  try {
    contents = await fs.readFile(DATA_FILE, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }

  const wishes = JSON.parse(contents);
  if (!Array.isArray(wishes)) throw new Error('Stored wishes file must contain an array.');
  return wishes;
}

let writeQueue = Promise.resolve();
function saveWish(text) {
  const operation = writeQueue.then(async () => {
    const wishes = await readWishes();
    const savedWish = { wish: text, createdAt: new Date().toISOString() };
    wishes.push(savedWish);

    const temporaryFile = `${DATA_FILE}.${process.pid}.tmp`;
    await fs.writeFile(temporaryFile, JSON.stringify(wishes, null, 2), 'utf8');
    await fs.rename(temporaryFile, DATA_FILE);
    return savedWish;
  });
  writeQueue = operation.catch(() => {});
  return operation;
}

async function readRequestBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error('Request body is too large.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/sinh-nhat.html')) {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    res.end(await fs.readFile(path.join(ROOT, 'sinh-nhat.html')));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/wishes') {
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
      sendJson(res, 415, { error: 'Content-Type must be application/json.' });
      return;
    }

    let payload;
    try {
      payload = await readRequestBody(req);
    } catch (error) {
      sendJson(res, error.statusCode || 400, { error: 'Invalid request body.' });
      return;
    }

    if (!payload || typeof payload.wish !== 'string') {
      sendJson(res, 400, { error: 'A wish is required.' });
      return;
    }
    const text = payload.wish.trim();
    if (!text || text.length > 120) {
      sendJson(res, 400, { error: 'The wish must contain 1 to 120 characters.' });
      return;
    }

    try {
      const savedWish = await saveWish(text);
      sendJson(res, 201, { saved: true, createdAt: savedWish.createdAt });
    } catch (error) {
      console.error('Could not save wish:', error);
      sendJson(res, 500, { error: 'Could not save the wish.' });
    }
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/wishes') {
    if (!isAdmin(req)) {
      unauthorized(res);
      return;
    }

    try {
      const wishes = await readWishes();
      sendJson(res, 200, { wishes });
    } catch (error) {
      console.error('Could not display wishes:', error);
      sendJson(res, 500, { error: 'Could not load wishes.' });
    }
    return;
  }

  if (req.method === 'GET' && url.pathname === '/wishes') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(await fs.readFile(path.join(ROOT, 'dieu-uoc.html')));
    return;
  }

  sendJson(res, 404, { error: 'Not found.' });
}

async function main() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const server = http.createServer((req, res) => {
    handleRequest(req, res).catch(error => {
      console.error('Request failed:', error);
      if (!res.headersSent) sendJson(res, 500, { error: 'Internal server error.' });
      else res.destroy();
    });
  });

  server.listen(PORT, HOST, () => {
    console.log(`Birthday page: http://${HOST}:${PORT}/`);
    console.log(`Wish inbox:    http://${HOST}:${PORT}/wishes`);
  });
}

main().catch(error => {
  console.error('Could not start server:', error);
  process.exit(1);
});
