const http = require('http');
const https = require('https');
const axios = require('axios');
const cheerio = require('cheerio');
const crypto = require('crypto');

const SSE_PORT = 3101;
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
      serverInfo: { name: 'uley-websearch', version: '1.0.0' }
    }
  };
}

function handleToolsList(id) {
  return {
    jsonrpc: '2.0', id,
    result: {
      tools: [
        { name: 'web_search', description: 'Search DuckDuckGo', inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
        { name: 'fetch_page', description: 'Fetch page text content', inputSchema: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] } }
      ]
    }
  };
}

async function handleToolCall(id, name, args) {
  try {
    if (name === 'web_search') {
      const query = args.query;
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
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: results.join('\n\n') || 'No results' }] } };
    }
    if (name === 'fetch_page') {
      const html = await new Promise((resolve, reject) => {
        const client = args.url.startsWith('https') ? https : http;
        client.get(args.url, { timeout: 15000, headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
          let d = ''; res.on('data', c => d += c); res.on('end', () => resolve(d));
        }).on('error', reject);
      });
      const text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: text.slice(0, 8000) }] } };
    }
    return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Unknown tool: ' + name } };
  } catch (e) {
    return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: 'Error: ' + e.message }] } };
  }
}

function startMcpSseWebsearch() {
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
        } catch (e) { console.error('[MCP-WEBSEARCH] error:', e.message); }
        res.writeHead(202).end();
      });
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ULEY WebSearch MCP SSE Server');
  });

  server.listen(SSE_PORT, '0.0.0.0', () => {
    console.log(`[MCP-WEBSEARCH] SSE server on :${SSE_PORT}`);
  });
}

async function handleMessage(msg, res) {
  if (msg.method === 'initialize') return handleInitialize(msg.id);
  if (msg.method === 'notifications/initialized') return null;
  if (msg.method === 'tools/list') return handleToolsList(msg.id);
  if (msg.method === 'tools/call') return await handleToolCall(msg.id, msg.params.name, msg.params.arguments || {});
  return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Unknown method: ' + msg.method } };
}

module.exports = { startMcpSseWebsearch, handleMessage };

if (require.main === module) {
  startMcpSseWebsearch();
}
