#!/usr/bin/env node
/*
 * A small web server for the page, needs only Node.js. The page also works on double-click; the
 * server is for an iPad in the same network.
 *
 *     npm start                only for this computer
 *     npm run start:wlan       also for other devices in the network, shows the address
 */
'use strict';

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 8000;
const IS_OPEN = process.argv.includes('--wlan');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

/** The file for an address. Nothing outside the project and nothing hidden, like .git. */
function fileFor(address) {
  let name = decodeURIComponent(new URL(address, 'http://localhost').pathname);
  if (name.endsWith('/')) {
    name += 'index.html';
  }
  const file = path.join(ROOT, name);
  const isInside = file.startsWith(ROOT + path.sep);
  const isHidden = path.relative(ROOT, file).split(path.sep).some((part) => part.startsWith('.'));
  if (!isInside || isHidden) {
    throw new Error('Not allowed: ' + address);
  }
  return file;
}

function answer(request, response) {
  try {
    const file = fileFor(request.url);
    const content = fs.readFileSync(file);
    const type = TYPES[path.extname(file)] || 'application/octet-stream';
    // no-store: after a change, a reload is enough
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    response.end(content);
  } catch (error) {           // no such file, or not allowed
    response.writeHead(404, { 'Content-Type': TYPES['.txt'] });
    response.end('Not found');
  }
}

function showAddresses() {
  console.log(`http://localhost:${PORT}/`);
  if (!IS_OPEN) {
    return;
  }
  for (const network of Object.values(os.networkInterfaces()).flat()) {
    if (network.family === 'IPv4' && !network.internal) {
      console.log(`http://${network.address}:${PORT}/`);
    }
  }
}

http.createServer(answer).listen(PORT, IS_OPEN ? '0.0.0.0' : '127.0.0.1', showAddresses);
