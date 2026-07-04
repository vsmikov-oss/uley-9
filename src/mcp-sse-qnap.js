// SSE MCP server for QNAP backend — provides existing MCP tools via SSE transport
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const crypto = require('crypto');

const SSE_PORT = 3100;
const SSE_HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  'Connection': 'keep-alive',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
};

const SANDBOX_DIR = process.env.SANDBOX_DIR || '/app/sandbox';
if (!fs.existsSync(SANDBOX_DIR)) fs.mkdirSync(SANDBOX_DIR, { recursive: true });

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
      serverInfo: { name: 'uley-cluster-qnap', version: '1.0.0' }
    }
  };
}

function handleToolsList(id) {
  return {
    jsonrpc: '2.0', id,
    result: {
      tools: [
        { name: 'web_search', description: 'Поиск в DuckDuckGo', inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
        { name: 'fetch_page', description: 'Получить текст страницы', inputSchema: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] } },
        { name: 'shell_exec', description: 'Выполнить shell команду (осторожно)', inputSchema: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] } },
        { name: 'sandbox_save', description: 'Сохранить файл в песочницу', inputSchema: { type: 'object', properties: { filename: { type: 'string' }, content: { type: 'string' } }, required: ['filename', 'content'] } },
        { name: 'file_read', description: 'Прочитать файл из песочницы', inputSchema: { type: 'object', properties: { filename: { type: 'string' } }, required: ['filename'] } },
        { name: 'file_list', description: 'Список файлов в песочнице', inputSchema: { type: 'object', properties: { directory: { type: 'string' } } } },
        { name: 'system_info', description: 'Информация о системе', inputSchema: { type: 'object', properties: {} } }
      ]
    }
  };
}

async function fetchHtml(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const req = client.get(url, { timeout: 15000, headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
  });
}

async function handleToolCall(id, name, args) {
  try {
    if (name === 'web_search') {
      const query = args.query;
      const axios = require('axios');
      const cheerio = require('cheerio');
      const searchRes = await axios.get('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query),
        { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 10000 });
      const $ = cheerio.load(searchRes.data);
      const results = [];
      $('.result').each((i, el) => {
        if (i >= 5) return;
        const title = $(el).find('.result__a').text().trim();
        const snippet = $(el).find('.result__snippet').text().trim();
        const href = $(el).find('.result__a').attr('href') || '';
        results.push(`${title}\n${snippet}\n${href}`);
      });
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: results.join('\n\n') || 'Нет результатов' }] } };
    }
    if (name === 'fetch_page') {
      const html = await fetchHtml(args.url);
      const text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: text.slice(0, 8000) }] } };
    }
    if (name === 'shell_exec') {
      const result = await new Promise((resolve) => {
        exec(args.command, { timeout: 30000 }, (err, stdout, stderr) => {
          resolve((stdout || '') + (stderr ? '\n' + stderr : '') || (err ? err.message : ''));
        });
      });
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: result.slice(0, 6000) }] } };
    }
    if (name === 'sandbox_save') {
      const safe = path.basename(args.filename).replace(/\//g, '_');
      fs.writeFileSync(path.join(SANDBOX_DIR, safe), args.content);
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: `Saved ${safe}` }] } };
    }
    if (name === 'file_read') {
      const safe = path.basename(args.filename).replace(/\//g, '_');
      const content = fs.readFileSync(path.join(SANDBOX_DIR, safe), 'utf8');
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: content.slice(0, 8000) }] } };
    }
    if (name === 'file_list') {
      const dir = args.directory || '';
      const target = path.join(SANDBOX_DIR, dir);
      const files = fs.readdirSync(target);
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: files.join('\n') }] } };
    }
    if (name === 'system_info') {
      const os = require('os');
      const info = `Hostname: ${os.hostname()}\nPlatform: ${os.platform()}\nCPUs: ${os.cpus().length}\nTotal Memory: ${(os.totalmem()/1024/1024/1024).toFixed(2)} GB\nFree Memory: ${(os.freemem()/1024/1024/1024).toFixed(2)} GB\nUptime: ${(os.uptime()/3600).toFixed(2)}h`;
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: info }] } };
    }
    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } };
  } catch (e) {
    return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: `Error: ${e.message}` }] } };
  }
}

async function handleMessage(msg, res) {
  if (msg.method === 'initialize') return handleInitialize(msg.id);
  if (msg.method === 'notifications/initialized') return null;
  if (msg.method === 'tools/list') return handleToolsList(msg.id);
  if (msg.method === 'tools/call') return await handleToolCall(msg.id, msg.params.name, msg.params.arguments || {});
  return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: `Unknown method: ${msg.method}` } };
}

function startMcpSseServer() {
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
        } catch (e) { console.error('[MCP-SSE-QNAP] error:', e.message); }
        res.writeHead(202).end();
      });
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ULEY MCP SSE Server (QNAP)');
  });

  server.listen(SSE_PORT, '0.0.0.0', () => {
    console.log(`[MCP-SSE-QNAP] SSE MCP server on :${SSE_PORT}`);
  });
}

module.exports = { startMcpSseServer, handleMessage };

if (require.main === module) {
  startMcpSseServer();
}
