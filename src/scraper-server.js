const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SCRAPER_PORT = 3113;
const SCRAPER_DIR = path.join(__dirname, '..', 'scraper_data');
if (!fs.existsSync(SCRAPER_DIR)) fs.mkdirSync(SCRAPER_DIR, { recursive: true });

const RESULTS_FILE = path.join(SCRAPER_DIR, 'results.json');
const CATEGORIES_FILE = path.join(SCRAPER_DIR, 'categories.json');
const JOB_FILE = path.join(SCRAPER_DIR, 'job.json');

let results = [];
try { results = JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8')); } catch(e) { results = []; }
let siteCategories = { categories: [] };
try { siteCategories = JSON.parse(fs.readFileSync(CATEGORIES_FILE, 'utf8')); } catch(e) { siteCategories = { categories: [] }; }

function saveResults() { try { fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2)); } catch(e) {} }
function saveCategories() { try { fs.writeFileSync(CATEGORIES_FILE, JSON.stringify(siteCategories, null, 2)); } catch(e) {} }

function sendJson(res, data, statusCode) {
  if (statusCode) res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  'Connection': 'keep-alive',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
};

const sessions = new Map();

function fetchUrl(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const u = new URL(url);
    const opts = {
      hostname: u.hostname,
      port: u.port || (url.startsWith('https') ? 443 : 80),
      path: u.pathname + u.search,
      method: 'GET',
      timeout: timeoutMs || 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,ru;q=0.8',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Upgrade-Insecure-Requests': '1'
      },
      rejectUnauthorized: false
    };
    const req = client.request(opts, (res) => {
      let data = '';
      const maxSize = 1024 * 1024;
      res.on('data', c => { if (data.length < maxSize) data += c; });
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout (' + timeoutMs + 'ms)')); });
    req.end();
  });
}

function extractData(html, url) {
  const text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const emails = [...new Set((text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || []).filter(e => !e.includes('.png') && !e.includes('.jpg')))];
  const phones = [...new Set((text.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{2,4}[-.\s]?\d{2,4}[-.\s]?\d{2,4}/g) || []).filter(p => p.replace(/\D/g, '').length >= 7))];
  let company_name = '';
  const cp = [/(?:company|firm|business|организация|компания|предприятие|ООО|ИП|АО|ЗАО)\s*(?:name|title)?[:\s]*["']?([^"'\n,]{2,80})["']?/i, /(?:ООО|ИП|АО|ЗАО)\s[«"]([^»"]+)[»"]/, /<title>([^<|]+)/i];
  for (const p of cp) { const m = text.match(p); if (m) { company_name = m[1].trim(); break; } }
  if (!company_name) { try { const u = new URL(url); company_name = u.hostname.replace('www.', '').split('.')[0].charAt(0).toUpperCase() + u.hostname.replace('www.', '').split('.')[0].slice(1); } catch(e) {} }
  let country = '', cc = text.match(/(Latvia|Lithuania|Estonia|Russia|Ukraine|Poland|Germany|France|Italy|Spain|UK|USA|Canada|Australia)/i);
  if (cc) country = cc[1];
  let ceo_name = '';
  const ceoP = [/(?:ceo|director|founder|owner|president|генеральный директор|директор|основатель|руководитель|CEO|ген\.\s*директор)\s*[:\s]*["']?([A-Za-zА-Яа-я\s-]{2,40})["']?/i];
  for (const p of ceoP) { const m = text.match(p); if (m) { ceo_name = m[1].trim(); break; } }
  let industry = '';
  const iP = [/(?:industry|sector|field|niche|category|отрасль|сфера|категория|индустрия)\s*[:\s]*["']?([A-Za-zА-Яа-я\s-]{2,40})["']?/i];
  for (const p of iP) { const m = text.match(p); if (m) { industry = m[1].trim(); break; } }
  const domain = url.replace(/https?:\/\/(www\.)?/, '').split('/')[0];
  const name = company_name || domain;
  const prices = [...new Set((text.match(/(?:€|EUR|USD|price|cost|цена|стоимость)\s*[:\s]*(\d+[.,]?\d*)/gi) || []))].map(p => { const n = parseFloat(p.replace(/[^\d.,]/g, '').replace(',', '.')); return isNaN(n) ? null : { name, price: n }; }).filter(p => p && p.price > 0);
  return { company_name: name, email: emails[0] || '', phone: phones[0] || '', ceo_name, country, industry, domain, url, prices: prices.slice(0, 10), products: [] };
}

async function scrapeUrl(url, prompt) {
  const useLlm = prompt && prompt !== 'fast' && prompt !== 'smart';
  const html = await fetchUrl(url, useLlm ? 30000 : 20000);
  let data = extractData(html, url);
  if (useLlm) {
    try {
      const cleanText = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 6000);
      const llmPrompt = prompt === 'smart' ? 'Extract business/company data from this HTML as JSON. Fields: company_name, email, phone, ceo_name, country, industry, address, products (array of {name, price}). Return ONLY valid JSON.\n\nHTML:\n' + cleanText : prompt + '\n\nHTML:\n' + cleanText;
      const response = await fetch('http://localhost:3001/v1/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'Main_combo', messages: [{ role: 'user', content: llmPrompt }], max_tokens: 2000, temperature: 0.1 })
      });
      if (response.ok) {
        const json = await response.json();
        if (json.choices && json.choices[0]) {
          const llmText = json.choices[0].message.content;
          const jsonMatch = llmText.match(/\{[\s\S]*\}/);
          if (jsonMatch) { try { const llmData = JSON.parse(jsonMatch[0]); data = { ...data, ...llmData }; } catch(e) {} }
        }
      }
    } catch(e) { console.log('[SCRAPER] LLM enhancement failed:', e.message); }
  }
  return data;
}

function handleMcpMessage(msg, client) {
  if (msg.method === 'initialize') return { jsonrpc: '2.0', id: msg.id, result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'uley-scraper', version: '1.0.0' } } };
  if (msg.method === 'notifications/initialized') return null;
  if (msg.method === 'tools/list') return { jsonrpc: '2.0', id: msg.id, result: { tools: [{ name: 'scrape_url', description: 'Scrape a URL for business data', inputSchema: { type: 'object', properties: { url: { type: 'string' }, prompt: { type: 'string' } }, required: ['url'] } }] } };
  if (msg.method === 'tools/call' && msg.params.name === 'scrape_url') {
    const { url, prompt } = msg.params.arguments || {};
    return scrapeUrl(url, prompt || 'fast').then(data => {
      results.push({ ...data, scraped_at: new Date().toISOString() });
      saveResults();
      return { jsonrpc: '2.0', id: msg.id, result: { content: [{ type: 'text', text: JSON.stringify(data) }] } };
    }).catch(e => ({ jsonrpc: '2.0', id: msg.id, result: { content: [{ type: 'text', text: JSON.stringify({ error: e.message, url }) }] } }));
  }
  return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Unknown method: ' + msg.method } };
}

function createScraperHandler(basePath) {
  return (req, res) => {
    const u = new URL(req.url, 'http://localhost');
    const method = req.method;
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (method === 'OPTIONS') return res.writeHead(200).end();

    if (u.pathname === '/sse' && method === 'GET') {
      res.writeHead(200, SSE_HEADERS);
      const sessionId = crypto.randomUUID();
      sessions.set(sessionId, res);
      res.write('event: endpoint\ndata: /messages/' + sessionId + '\n\n');
      req.on('close', () => sessions.delete(sessionId));
      return;
    }

    if (u.pathname.startsWith('/messages/') && method === 'POST') {
      let body = '';
      req.on('data', c => body += c);
      req.on('end', async () => {
        try {
          const msg = JSON.parse(body);
          const sessionId = u.pathname.replace('/messages/', '');
          const client = sessions.get(sessionId);
          if (!client) return res.writeHead(404).end();
          const response = await handleMcpMessage(msg, client);
          if (response) client.write('event: message\ndata: ' + JSON.stringify(response) + '\n\n');
        } catch(e) { console.error('[SCRAPER-SSE] error:', e.message); }
        res.writeHead(202).end();
      });
      return;
    }

    if (u.pathname === '/results/import' && method === 'POST') {
      let body = '';
      req.on('data', c => body += c);
      req.on('end', async () => {
        try {
          const { urls, prompt } = JSON.parse(body);
          if (!urls || !Array.isArray(urls) || urls.length === 0) return sendJson(res, { error: 'No URLs provided' }, 400);
          const out = [];
          for (const url of urls) {
            try {
              const data = await scrapeUrl(url.trim(), prompt || 'fast');
              const entry = { ...data, url: url.trim(), scraped_at: new Date().toISOString() };
              results.push(entry);
              out.push({ url, status: 'ok', company_name: data.company_name, email: data.email, phone: data.phone, country: data.country, industry: data.industry });
            } catch (e) {
              out.push({ url, status: 'error', error: e.message });
            }
          }
          saveResults();
          sendJson(res, { total: results.length, results: out });
        } catch(e) { sendJson(res, { error: e.message }, 400); }
      });
      return;
    }

    if (u.pathname === '/' || u.pathname === '/ui' || u.pathname === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(getScraperHtml(basePath));
      return;
    }

    if (u.pathname === '/results/count') return sendJson(res, { total: results.length });
    if (u.pathname === '/results/data') return sendJson(res, { total: results.length, results: results.slice(-200) });
    if (u.pathname === '/categories') {
      if (method === 'GET') return sendJson(res, siteCategories);
      if (method === 'POST') {
        let body = '';
        req.on('data', c => body += c);
        req.on('end', () => { try { siteCategories = JSON.parse(body); saveCategories(); sendJson(res, { saved: true }); } catch(e) { sendJson(res, { error: e.message }, 400); } });
        return;
      }
    }
    if (u.pathname === '/job') {
      if (method === 'GET') { let j = {}; try { j = JSON.parse(fs.readFileSync(JOB_FILE, 'utf8')); } catch(e) {} return sendJson(res, j); }
      if (method === 'POST') {
        let body = '';
        req.on('data', c => body += c);
        req.on('end', () => { try { fs.writeFileSync(JOB_FILE, JSON.stringify(JSON.parse(body), null, 2)); sendJson(res, { saved: true }); } catch(e) { sendJson(res, { error: e.message }, 400); } });
        return;
      }
    }
    if (u.pathname === '/health') return sendJson(res, { status: 'ok', results: results.length, categories: siteCategories.categories.length });

    if (u.pathname === '/results/csv') {
      const csv = ['URL,Company,Email,Phone,Country,Industry,Date,' + new Date().toISOString().slice(0,10)];
      for (const r of results) csv.push('"' + (r.url||'') + '","' + (r.company_name||'') + '","' + (r.email||'') + '","' + (r.phone||'') + '","' + (r.country||'') + '","' + (r.industry||'') + '","' + (r.scraped_at||'') + '"');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="scraper_results.csv"');
      return res.end(csv.join('\n'));
    }

    res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ULEY Lead Scraper');
  };
}

const standaloneServer = http.createServer(createScraperHandler(''));
standaloneServer.listen(SCRAPER_PORT, '0.0.0.0', () => {
  console.log('[SCRAPER] Standalone on :' + SCRAPER_PORT + '/');
});

function mountScraperRoutes(app) {
  app.get('/scraper', (req, res) => res.redirect('/scraper/ui'));
  app.all('/scraper/ui', (req, res) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.send(getScraperHtml('/scraper')); });
  app.get('/scraper/sse', (req, res) => {
    res.writeHead(200, SSE_HEADERS);
    const sessionId = crypto.randomUUID();
    sessions.set(sessionId, res);
    res.write('event: endpoint\ndata: /scraper/messages/' + sessionId + '\n\n');
    req.on('close', () => sessions.delete(sessionId));
  });
  app.post('/scraper/messages/:sessionId', async (req, res) => {
    const sessionId = req.params.sessionId;
    const client = sessions.get(sessionId);
    if (!client) return res.status(404).json({ error: 'Not found' });
    const response = await handleMcpMessage(req.body, client);
    if (response) client.write('event: message\ndata: ' + JSON.stringify(response) + '\n\n');
    res.json({ ok: true });
  });
  app.post('/scraper/results/import', async (req, res) => {
    const { urls, prompt } = req.body || {};
    if (!urls || !Array.isArray(urls) || urls.length === 0) return res.status(400).json({ error: 'No URLs' });
    const out = [];
    for (const url of urls) {
      try {
        const data = await scrapeUrl(url.trim(), prompt || 'fast');
        const entry = { ...data, url: url.trim(), scraped_at: new Date().toISOString() };
        results.push(entry);
        out.push({ url, status: 'ok', company_name: data.company_name, email: data.email, phone: data.phone, country: data.country, industry: data.industry });
      } catch (e) {
        out.push({ url, status: 'error', error: e.message });
      }
    }
    saveResults();
    res.json({ total: results.length, results: out });
  });
  app.get('/scraper/results/count', (req, res) => res.json({ total: results.length }));
  app.get('/scraper/results/data', (req, res) => res.json({ total: results.length, results: results.slice(-200) }));
  app.get('/scraper/categories', (req, res) => res.json(siteCategories));
  app.post('/scraper/categories', (req, res) => { try { siteCategories = req.body; saveCategories(); res.json({ saved: true }); } catch(e) { res.status(400).json({ error: e.message }); } });
  app.get('/scraper/job', (req, res) => { let j = {}; try { j = JSON.parse(fs.readFileSync(JOB_FILE, 'utf8')); } catch(e) {} res.json(j); });
  app.post('/scraper/job', (req, res) => { try { fs.writeFileSync(JOB_FILE, JSON.stringify(req.body, null, 2)); res.json({ saved: true }); } catch(e) { res.status(400).json({ error: e.message }); } });
  app.get('/scraper/results/csv', (req, res) => {
    const csv = ['URL,Company,Email,Phone,Country,Industry,Date,' + new Date().toISOString().slice(0,10)];
    for (const r of results) csv.push('"' + (r.url||'') + '","' + (r.company_name||'') + '","' + (r.email||'') + '","' + (r.phone||'') + '","' + (r.country||'') + '","' + (r.industry||'') + '","' + (r.scraped_at||'') + '"');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="scraper_results.csv"');
    res.send(csv.join('\n'));
  });
  app.get('/scraper/health', (req, res) => res.json({ status: 'ok', results: results.length, categories: siteCategories.categories.length }));
  console.log('[SCRAPER] Routes mounted on /scraper (port 3001)');
}

function getScraperHtml(basePath) {
  return require('fs').readFileSync(__dirname + '/scraper-ui.html', 'utf8')
    .replace(/__INIT_COUNT__/g, results.length)
    .replace(/__INIT_CATS__/g, siteCategories.categories ? siteCategories.categories.length : 0)
    .replace(/__BASEPATH__/g, basePath || '');
}

module.exports = { mountScraperRoutes };
if (require.main === module) {
  const express = require(`express`);
  const app = express();
  app.use(express.json());
  mountScraperRoutes(app);
  app.listen(3001, () => console.log(`[SCRAPER] Dev mode on :3001/scraper/ui`));
}
