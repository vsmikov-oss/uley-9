const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const crypto = require('crypto');

const SSE_PORT = 3102;
const SANDBOX_DIR = process.env.SANDBOX_DIR || path.join(__dirname, '..', 'sandbox');
if (!fs.existsSync(SANDBOX_DIR)) fs.mkdirSync(SANDBOX_DIR, { recursive: true });

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  'Connection': 'keep-alive',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
};

const sessions = new Map();

function sendSSE(res, data) {
  res.write(`event: message\ndata: ${JSON.stringify(data)}\n\n`);
}

function handleInitialize(id) {
  return {
    jsonrpc: '2.0', id,
    result: {
      protocolVersion: '2024-11-05',
      capabilities: { tools: {}, logging: {} },
      serverInfo: { name: 'uley-filesystem', version: '1.0.0' }
    }
  };
}

function handleToolsList(id) {
  return {
    jsonrpc: '2.0', id,
    result: {
      tools: [
        { name: 'file_read', description: 'Read file from sandbox', inputSchema: { type: 'object', properties: { filename: { type: 'string' } }, required: ['filename'] } },
        { name: 'file_write', description: 'Write file to sandbox', inputSchema: { type: 'object', properties: { filename: { type: 'string' }, content: { type: 'string' } }, required: ['filename', 'content'] } },
        { name: 'file_list', description: 'List files in sandbox', inputSchema: { type: 'object', properties: { directory: { type: 'string' } } } },
        { name: 'shell_exec', description: 'Execute shell command (caution)', inputSchema: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] } }
      ]
    }
  };
}

async function handleToolCall(id, name, args) {
  try {
    if (name === 'file_read') {
      const safe = path.basename(args.filename).replace(/\//g, '_');
      const filePath = path.join(SANDBOX_DIR, safe);
      if (!fs.existsSync(filePath)) return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: 'File not found: ' + safe }] } };
      const content = fs.readFileSync(filePath, 'utf8');
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: content.slice(0, 8000) }] } };
    }
    if (name === 'file_write') {
      const safe = path.basename(args.filename).replace(/\//g, '_');
      fs.writeFileSync(path.join(SANDBOX_DIR, safe), args.content);
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: 'Saved ' + safe }] } };
    }
    if (name === 'file_list') {
      const dir = args.directory || '';
      const target = path.join(SANDBOX_DIR, dir);
      if (!fs.existsSync(target)) return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: 'Directory not found' }] } };
      const files = fs.readdirSync(target);
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: files.join('\n') }] } };
    }
    if (name === 'shell_exec') {
      const result = await new Promise((resolve) => {
        exec(args.command, { timeout: 30000 }, (err, stdout, stderr) => {
          resolve((stdout || '') + (stderr ? '\n' + stderr : '') || (err ? err.message : ''));
        });
      });
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: result.slice(0, 6000) }] } };
    }
    return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Unknown tool: ' + name } };
  } catch (e) {
    return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: 'Error: ' + e.message }] } };
  }
}

async function handleMessage(msg, res) {
  if (msg.method === 'initialize') return handleInitialize(msg.id);
  if (msg.method === 'notifications/initialized') return null;
  if (msg.method === 'tools/list') return handleToolsList(msg.id);
  if (msg.method === 'tools/call') return await handleToolCall(msg.id, msg.params.name, msg.params.arguments || {});
  return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Unknown method: ' + msg.method } };
}

function startMcpSseFilesystem() {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://localhost');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') return res.writeHead(200).end();

    if (u.pathname === '/sse') {
      res.writeHead(200, SSE_HEADERS);
      const sessionId = crypto.randomUUID();
      sessions.set(sessionId, res);
      res.write(`event: endpoint\ndata: /messages/${sessionId}\n\n`);
      req.on('close', () => sessions.delete(sessionId));
      return;
    }

    if (u.pathname.startsWith('/messages/') && req.method === 'POST') {
      let b = '';
      req.on('data', c => b += c);
      req.on('end', async () => {
        try {
          const msg = JSON.parse(b);
          const sessionId = u.pathname.replace('/messages/', '');
          const client = sessions.get(sessionId);
          if (client && msg.id !== undefined) {
            const response = await handleMessage(msg, client);
            if (response) sendSSE(client, response);
          }
        } catch (e) { console.error('[MCP-FILESYSTEM] error:', e.message); }
        res.writeHead(202).end();
      });
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ULEY Filesystem MCP SSE Server');
  });

  server.listen(SSE_PORT, '0.0.0.0', () => {
    console.log(`[MCP-FILESYSTEM] SSE server on :${SSE_PORT}`);
  });
}

module.exports = { startMcpSseFilesystem, handleMessage };

if (require.main === module) {
  startMcpSseFilesystem();
}
