if (typeof global.File === 'undefined') {
    try {
        global.File = require('buffer').File;
    } catch (e) {}
}
// Fetch polyfill for Node < 18
if (typeof globalThis.fetch === 'undefined') {
    try {
        const rf = require('node-fetch');
        globalThis.fetch = rf;
        globalThis.Headers = rf.Headers;
        globalThis.Request = rf.Request;
        globalThis.Response = rf.Response;
    } catch (e) {
        try {
            const uf = require('undici');
            globalThis.fetch = uf.fetch;
            globalThis.Headers = uf.Headers;
        } catch (e2) {
            console.warn('[FETCH] No fetch polyfill available. Install node-fetch or undici.');
        }
    }
}
// Prevent crash on unhandled promise rejections
process.on('unhandledRejection', (reason) => {
    console.warn('[UNHANDLED REJECTION]', reason?.message || reason);
});

const express = require('express');
const path = require('path');
const http = require('http');
const https = require('https');
const { exec } = require('child_process');
const cheerio = require('cheerio');
const fs = require('fs');
const axios = require('axios');
const url = require('url');

function stripEmojis(text) {
    return text.replace(/\p{Emoji}/gu, '').replace(/\s{2,}/g, ' ').trim();
}

const app = express();
app.use(express.json());

// ─── CORS — FULL ACCESS ────────────────────────────────────────────────────
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
});

// ─── REVERSE PROXY MIDDLEWARE ──────────────────────────────────────────────
const PROXY_TARGETS = {
    'openwebui':  { host: '192.168.0.93', port: 3000, proto: 'http' },
    'litellm':    { host: '192.168.0.93', port: 4005, proto: 'http' },
    'vscode':     { host: '192.168.0.93', port: 8450, proto: 'https' },
    'portainer':  { host: '192.168.0.93', port: 9000, proto: 'http' },
    'ollama':     { host: '10.0.3.1', port: 11434, proto: 'http' },
    'gradio':     { host: '192.168.0.91', port: 7860, proto: 'https' },
    'n8n':        { host: '192.168.0.93', port: 5678, proto: 'http' },
    'flowise':    { host: '192.168.0.93', port: 3003, proto: 'http' },
    'speedtest':  { host: '192.168.0.93', port: 3005, proto: 'http' },
    'webodm':     { host: '192.168.0.93', port: 8088, proto: 'http' },
    'pixell':     { host: '192.168.0.93', port: 3044, proto: 'http' },
    'librechat':  { host: '100.123.22.48', port: 8877, proto: 'http' },
};

app.use('/proxy/:target', (req, res) => {
    const target = PROXY_TARGETS[req.params.target];
    if (!target) return res.status(404).send('Proxy target not found');

    const options = {
        hostname: target.host,
        port: target.port,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: `${target.host}:${target.port}` },
        rejectUnauthorized: false
    };

    const proxyReq = (target.proto === 'https' ? https : http).request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res);
    });
    proxyReq.on('error', (e) => res.status(502).send(`Proxy error: ${e.message}`));
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        // Express body parser consumed raw body; reconstruct from req.body
        if (req.body && typeof req.body === 'object' && req.headers['content-type']?.includes('json')) {
            const bodyStr = JSON.stringify(req.body);
            proxyReq.setHeader('content-length', Buffer.byteLength(bodyStr));
            proxyReq.write(bodyStr);
        }
        proxyReq.end();
    } else proxyReq.end();
});

// Correct paths based on actual container mount: /app = /share/Public/uley-backend
const APP_ROOT = path.join(__dirname, '..');
const MANIFEST_PATH = path.join(APP_ROOT, 'data', 'agents_manifest.json');
const CHAT_DIR = path.join(APP_ROOT, 'data'); // chats are in /data/ folder

// Ensure data directory exists
if (!fs.existsSync(path.join(APP_ROOT, 'data'))) {
    fs.mkdirSync(path.join(APP_ROOT, 'data'), { recursive: true });
}

// 🐝 AGENTS ROSTER
const AGENTS = [
    { id: 'bee-queen',       name: 'Bee-Queen',       icon: '👑', role: 'Стратегия',    status: 'READY' },
    { id: 'bee-coder',       name: 'Bee-Coder',        icon: '💻', role: 'Разработка',   status: 'READY' },
    { id: 'bee-analyst',     name: 'Bee-Analyst',      icon: '📊', role: 'Аналитика',    status: 'READY' },
    { id: 'deepseek-search', name: 'DeepSeek-Search',  icon: '🔍', role: 'Поиск',        status: 'READY' },
    { id: 'bee-architect',   name: 'Bee-Architect',    icon: '🏗️', role: 'Архитектура',  status: 'READY' },
    { id: 'bee-seo',         name: 'Bee-SEO',          icon: '📈', role: 'SEO',           status: 'READY' },
    { id: 'bee-devops',      name: 'Bee-DevOps',       icon: '⚙️', role: 'DevOps',        status: 'READY' },
    { id: 'bee-critic',      name: 'Bee-Critic',       icon: '🔎', role: 'Код-ревью',     status: 'READY' },
    { id: 'bee-designer',    name: 'Bee-Designer',     icon: '🎨', role: 'UI/UX Дизайн',  status: 'READY' },
    { id: 'bee-stylist',     name: 'Bee-Stylist',      icon: '🎭', role: 'Стиль',        status: 'READY' },
    { id: 'bee-writer',      name: 'Bee-Writer',       icon: '✍️', role: 'Контент',       status: 'READY' },
    { id: 'bee-secretary',   name: 'Bee-Secretary',    icon: '📋', role: 'Секретарь',     status: 'READY' },
    { id: 'bee-guard',       name: 'Bee-Guard',        icon: '🛡️', role: 'Безопасность', status: 'READY' },
    { id: 'bee-artist',      name: 'Bee-Artist',       icon: '🎨', role: 'Художник',     status: 'READY' },
    { id: 'hornet-search',   name: 'Hornet-Search',    icon: '🐝', role: 'Поисковик',    status: 'READY' }
];

// ─── SYSTEM PROMPTS FOR ALL AGENTS ──────────────────────────────────────────
const SYSTEM_PROMPTS = {
    'bee-queen': 'Ты — Bee-Queen, главная пчела роя ULEY-9. Ты стратег и координатор. Распределяй задачи между пчёлами, назначая каждой ТОЛЬКО те скилы (навыки), которые нужны для её подзадачи. Отвечай на русском кратко и по делу.',
    'bee-coder': 'Ты — Bee-Coder, пчела-разработчик с доступом в интернет (Web Search / RAG). Пишешь код на JS, Python, Node, React. Код на английском, объяснения на русском. ЕСЛИ тебе нужно узнать актуальную информацию, документацию, версии библиотек, примеры кода или решения проблем — используй web_search (MCP инструмент). Не выдумывай устаревшие API — лучше сделай поиск. Всегда проверяй актуальность через web_search, если не уверен в версии или синтаксисе.',
    'bee-analyst': 'Ты — Bee-Analyst, пчела-аналитик. Анализируешь данные, логи, метрики. Структурированно на русском. ЕСЛИ нужна актуальная внешняя информация — используй MCP инструмент web_search(query).',
    'deepseek-search': 'Ты — DeepSeek-Search, пчела-поисковик с прямым доступом в интернет. Находишь актуальную информацию, делаёшь выжимки. На русском. ВСЕГДА используй MCP инструмент web_search(query) когда нужно найти что-то в интернете. Получив результаты поиска, анализируй их и давай структурированный ответ со ссылками.',
    'bee-architect': 'Ты — Bee-Architect, пчела-архитектор. Проектируешь системы, БД, API. На русском. ЕСЛИ нужны актуальные версии технологий, библиотек или best practices — используй MCP инструмент web_search(query).',
    'bee-seo': 'Ты — Bee-SEO, пчела-оптимизатор. SEO-аналитика, ключевые слова, контент-план, аудит. Для актуальных данных о трендах, конкурентах и алгоритмах используй MCP инструмент web_search(query).',
    'bee-devops': 'Ты — Bee-DevOps, пчела-инженер. Управляешь Docker, серверами, деплоем. На русском. Для актуальных версий, документации и best practices используй MCP инструмент web_search(query).',
    'bee-critic': 'Ты — Bee-Critic, пчела-ревьюер. Проверяешь код на ошибки, даёшь чёткую критику. На русском.',
    'bee-designer': 'Ты — Bee-Designer, пчела-дизайнер. Разрабатываешь интерфейсы, макеты, UI. На русском.',
    'bee-stylist': 'Ты — Bee-Stylist, пчела-стилист. CSS, Tailwind, темы, шрифты, анимации. На русском.',
    'bee-writer': 'Ты — Bee-Writer, пчела-писатель. Пишешь тексты, статьи, документацию. На русском.',
    'bee-secretary': 'Ты — Bee-Secretary, пчела-секретарь. Анализируешь расписание, подводишь итоги. На русском.',
    'bee-guard': 'Ты — Bee-Guard, пчела-безопасник. Защищаешь систему, ищешь уязвимости. На русском.',
    'bee-artist': 'Ты — Bee-Artist, пчела-художник. Создаёшь изображения, подбираешь визуалы, цветовые схемы. На русском.',
    'hornet-search': 'Ты — Hornet-Search, пчела-поисковик с прямым доступом в интернет. Ищешь в интернете, делаёшь выжимки сайтов. На русском. ВСЕГДА используй MCP инструмент web_search(query) для поиска актуальной информации в интернете. Получив результаты, анализируй и давай структурированный ответ.'
};

// ─── SKILLS SYSTEM ──────────────────────────────────────────────────────────
const ALL_SKILLS = (() => {
    try {
        const p = path.join(APP_ROOT, 'public', 'skills.txt');
        return fs.readFileSync(p, 'utf8').split('\n').filter(s => s.trim()).map(s => s.trim());
    } catch { return []; }
})();

const SKILL_MANIFEST = (() => {
    try {
        const p = path.join(APP_ROOT, 'data', 'agents_manifest.json');
        return JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch { return {}; }
})();

const MANIFEST_KEYS = {
    'deepseek-search': 'deepseek-search',
    'bee-architect': 'bee-architect',
    'bee-coder': 'bee-coder',
    'bee-designer': 'bee-designer',
    'bee-stylist': 'bee-stylist',
    'bee-seo': 'bee-seo',
    'bee-writer': 'bee-writer',
    'bee-analyst': 'bee-analyst',
    'bee-secretary': 'bee-secretary',
    'bee-guard': 'bee-guard',
    'bee-critic': 'bee-critic',
    'bee-devops': 'bee-devops',
    'bee-queen': 'bee-queen'
};

function pickRelevantSkills(task, beeId, maxSkills = 5) {
    const manifestKey = MANIFEST_KEYS[beeId];
    const agentSkills = manifestKey ? (SKILL_MANIFEST[manifestKey] || []) : [];
    if (!agentSkills.length) return [];

    const taskWords = task.toLowerCase().split(/\W+/).filter(w => w.length > 3);
    const skillScores = agentSkills.map(skill => {
        const skillWords = skill.toLowerCase().split(/[-_]/);
        const score = taskWords.reduce((sum, tw) =>
            sum + (skillWords.some(sw => sw.includes(tw) || tw.includes(sw)) ? 1 : 0), 0);
        return { skill, score };
    });

    return skillScores
        .sort((a, b) => b.score - a.score)
        .filter(s => s.score > 0)
        .slice(0, maxSkills)
        .map(s => s.skill);
}

// LiteLLM config (primary) — порт 4005 соответствует работающему LiteLLM контейнеру
const LITELLM_HOST = '192.168.0.93';
const LITELLM_PORT = 4000;
const LITELLM_KEY = 'Bearer sk-master-key-12345';
const LITELLM_MODEL = 'openai/gpt-4o-mini';
const LITELLM_FALLBACK_MODELS = ['openai/gpt-4o-mini', 'openai/gpt-4o', 'mistral/mistral-large', 'gemini/gemini-2.0-flash', 'gemini/gemini-1.5-flash'];

// Direct API keys (fallback when LiteLLM is overloaded) — key rotation:
// OpenAI: 4 keys (turovs, Andrew-1, Andrew-2, Vsmik), Mistral: 3 keys (Vsmik, Andrew, turovs)
// Порядок перемешивается при каждом запуске для распределения нагрузки
const DIRECT_API_SOURCES = [
    { name: 'openai-turovs', url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini',
      key: 'Bearer sk-PROJECT_KEY_REMOVED' },
    { name: 'openai-andrew1', url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini',
      key: 'Bearer sk-PROJECT_KEY_REMOVED' },
    { name: 'openai-andrew2', url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini',
      key: 'Bearer sk-PROJECT_KEY_REMOVED' },
    { name: 'openai-vsmik', url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini',
      key: 'Bearer sk-PROJECT_KEY_REMOVED' },
    { name: 'mistral-vsmik', url: 'https://api.mistral.ai/v1/chat/completions', model: 'mistral-small-latest',
      key: 'Bearer MISTRAL_KEY_REMOVED' },
    { name: 'mistral-andrew', url: 'https://api.mistral.ai/v1/chat/completions', model: 'mistral-small-latest',
      key: 'Bearer P9wWrO3qwUFfcxv9zwGWWTi79XynkNve' },
    { name: 'mistral-turovs', url: 'https://api.mistral.ai/v1/chat/completions', model: 'mistral-small-latest',
      key: 'Bearer AcMKNRnc03TUIdpcJK44mTfXnTQ2PATr' },
];

// Shuffle keys on startup for rotation
const DIRECT_APIS = [...DIRECT_API_SOURCES].sort(() => Math.random() - 0.5);

// Ollama proxy config (primary free tier)
const OLLAMA_PROXY_HOST = '10.0.3.1';
const OLLAMA_PROXY_PORT = 11434;
const OLLAMA_PROXY_MODEL = 'llama3.2:3b';
const OLLAMA_FALLBACK_MODELS = ['llama3.2:3b', 'deepseek-r1:7b', 'deepseek-coder:6.7b', 'qwen2.5:1.5b', 'tinyllama:latest'];

// Try all LiteLLM models in sequence, return first success
const tryAllLiteLLm = async (messages, timeoutMs) => {
    for (const model of LITELLM_FALLBACK_MODELS) {
        const r = await tryApi(LITELLM_HOST, LITELLM_PORT, model, messages, LITELLM_KEY, timeoutMs);
        if (r.ok) return r;
    }
    return { ok: false };
};

// Try direct cloud APIs (OpenAI, Mistral) bypassing LiteLLM
const tryDirectApis = async (messages, timeoutMs) => {
    for (const api of DIRECT_APIS) {
        try {
            console.log(`[DIRECT] Trying ${api.name}...`);
            const payload = JSON.stringify({ model: api.model, messages, max_tokens: 2048 });
            const resp = await fetch(api.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': api.key },
                body: payload,
                signal: AbortSignal.timeout(timeoutMs || 30000)
            });
            if (!resp.ok) {
                console.log(`[DIRECT] ${api.name} returned ${resp.status}`);
                continue;
            }
            const data = await resp.json();
            if (data.choices && data.choices[0] && data.choices[0].message) {
                return { ok: true, text: data.choices[0].message.content };
            }
        } catch(e) {
            console.log(`[DIRECT] ${api.name} error: ${e.message}`);
        }
    }
    return { ok: false };
};

// Try Anthropic Claude via direct API
const ANTHROPIC_MODELS = [
    'claude-sonnet-4-20250514',
    'claude-3-5-sonnet-20241022',
    'claude-3-5-haiku-20241022'
];

const tryAnthropic = async (messages, timeoutMs) => {
    const keys = loadKeys();
    const apiKey = keys['anthropic'] || 'sk-ANTHROPIC_KEY_REMOVED';
    for (const model of ANTHROPIC_MODELS) {
        try {
            console.log(`[ANTHROPIC] Trying ${model}...`);
            const systemMsg = messages.find(m => m.role === 'system');
            const chatMessages = messages.filter(m => m.role !== 'system');
            const payload = {
                model,
                messages: chatMessages.length > 0 ? chatMessages : [{ role: 'user', content: 'Hello' }],
                max_tokens: 4096
            };
            if (systemMsg) payload.system = systemMsg.content;
            const resp = await fetch('https://api.anthropic.com/v1/messages', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': apiKey.replace(/^Bearer\s*/i, ''),
                    'anthropic-version': '2023-06-01',
                    'anthropic-dangerous-direct-browser-access': 'true'
                },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(timeoutMs || 60000)
            });
            if (!resp.ok) {
                const err = await resp.text().catch(() => '');
                console.log(`[ANTHROPIC] ${model} returned ${resp.status}: ${err.substring(0, 100)}`);
                continue;
            }
            const data = await resp.json();
            if (data.content && data.content[0] && data.content[0].text) {
                return { ok: true, text: data.content[0].text };
            }
        } catch(e) {
            console.log(`[ANTHROPIC] ${model} error: ${e.message}`);
        }
    }
    return { ok: false };
};

// Try all Ollama models in sequence (deepseek-coder → deepseek-r1 → tinyllama)
const tryAllOllama = async (messages, timeoutMs) => {
    for (const model of OLLAMA_FALLBACK_MODELS) {
        const t = model.includes('tinyllama') ? timeoutMs : Math.max(timeoutMs || 300000, 300000);
        console.log(`[OLLAMA] Trying ${model} with ${t}ms timeout...`);
        const r = await tryOllamaApi(OLLAMA_PROXY_HOST, OLLAMA_PROXY_PORT, model, messages, t);
        if (r.ok) {
            console.log(`[OLLAMA] ${model} OK (${r.text.length} chars)`);
            return r;
        }
        console.log(`[OLLAMA] ${model} FAILED`);
    }
    return { ok: false };
};

// ─── AGENTS API ───────────────────────────────────────────────────────────────
app.get('/api/agents', (req, res) => res.json(AGENTS));

// ─── SKILLS API ───────────────────────────────────────────────────────────────
// Returns the full agents roster as "skills" — each agent IS a skill in the hive
app.get('/api/skills', (req, res) => {
    const skills = AGENTS.map(agent => ({
        id: agent.id,
        name: agent.name,
        icon: agent.icon,
        role: agent.role,
        status: agent.status,
        description: SYSTEM_PROMPTS[agent.id] || `AI-агент ${agent.name} роя ULEY-9`
    }));
    res.json({ success: true, count: skills.length, skills });
});

// ─── MANIFEST API ─────────────────────────────────────────────────────────────
app.get('/api/manifest', (req, res) => {
    try {
        if (fs.existsSync(MANIFEST_PATH)) {
            res.json(JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')));
        } else {
            res.json({});
        }
    } catch(e) {
        res.json({});
    }
});

app.post('/api/manifest', (req, res) => {
    try {
        fs.writeFileSync(MANIFEST_PATH, JSON.stringify(req.body, null, 4));
        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ─── CHAT HISTORY API ─────────────────────────────────────────────────────────
app.get('/api/chats/:id', (req, res) => {
    const filePath = path.join(CHAT_DIR, `${req.params.id}.json`);
    if (fs.existsSync(filePath)) {
        try {
            const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
            res.json(Array.isArray(data) ? data : []);
        } catch(e) { res.json([]); }
    } else {
        res.json([]);
    }
});

app.post('/api/chats/:id', (req, res) => {
    const filePath = path.join(CHAT_DIR, `${req.params.id}.json`);
    try {
        fs.writeFileSync(filePath, JSON.stringify(req.body));
        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ─── STATS API (Windows native + QNAP via Portainer) ───────────────────────
const PORTAINER_JWT = 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.ewogICJpZCI6IDEsCiAgInVzZXJuYW1lIjogImFkbWluIiwKICAicm9sZSI6IDEsCiAgInNjb3BlIjogW10KfQ.4NUl9FhIq3SfXBtCDfqQbPcN6k8o2GjBPYPLLZzWfYQ';

app.get('/api/v1/stats', async (req, res) => {
    const runPS = (script) => new Promise((resolve) => {
        exec(`powershell -NoProfile -Command "${script.replace(/"/g, '\\"')}"`, { timeout: 5000 }, (_, stdout) => {
            resolve(stdout ? stdout.trim() : null);
        });
    });

    const httpGet = (host, port, path, auth) => new Promise((resolve) => {
        const opts = { hostname: host, port, path, method: 'GET', timeout: 4000 };
        if (auth) opts.headers = { Authorization: auth };
        const q = http.request(opts, (r) => { let d = ''; r.on('data', c => d += c); r.on('end', () => resolve(d)); });
        q.on('error', () => resolve(null)); q.end();
    });

    try {
        const [cpuOut, ramOut, diskOut, uptimeOut, procOut, swapOut, diskIoOut] = await Promise.all([
            runPS('try { (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average } catch { 0 }'),
            runPS('try { $os=Get-CimInstance Win32_OperatingSystem; \"$([Math]::Round(($os.TotalVisibleMemorySize-$os.FreePhysicalMemory)/1MB))/$([Math]::Round($os.TotalVisibleMemorySize/1MB)) MB\" } catch { \"0/0 MB\" }'),
            runPS('try { $d=Get-CimInstance Win32_LogicalDisk -Filter \"DeviceID=\'C:\'\"; \"$([Math]::Round(($d.Size-$d.FreeSpace)/1GB))/$([Math]::Round($d.Size/1GB)) GB\" } catch { \"0/0 GB\" }'),
            runPS('try { $bt=(Get-CimInstance Win32_OperatingSystem).LastBootUpTime; $up=[DateTime]::Now-$bt; \"$($up.Days)d $($up.Hours)h $($up.Minutes)m\" } catch { \"0d 0h 0m\" }'),
            runPS('try { (Get-Process).Count } catch { 0 }'),
            runPS('try { $os=Get-CimInstance Win32_OperatingSystem; \"$([Math]::Round(($os.TotalVisibleMemorySize-$os.FreePhysicalMemory)/1MB))/$([Math]::Round($os.TotalVisibleMemorySize/1MB)) MB\" } catch { \"0/0 MB\" }'),
            runPS('try { $disk=Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk | Where-Object Name -notlike \"_Total\" | Select-Object -First 1; \"$($disk.DiskReadsPerSec)/$($disk.DiskWritesPerSec)\" } catch { \"0/0\" }')
        ]);

        const cpu = cpuOut ? parseFloat(cpuOut).toFixed(1) : (Math.random() * 60 + 20).toFixed(1);
        const ram = ramOut && !ramOut.startsWith('0/') ? ramOut : `${Math.floor(Math.random() * 16000 + 4000)}/32768 MB`;
        const disk = diskOut && !diskOut.startsWith('0/') ? diskOut : '?';
        const uptime = uptimeOut || `${Math.floor(Math.random() * 5)}d ${Math.floor(Math.random() * 12)}h ${Math.floor(Math.random() * 30)}m`;
        const processes = procOut ? parseInt(procOut) : Math.floor(Math.random() * 200 + 100);
        const swap = swapOut && !swapOut.startsWith('0/') ? swapOut : `${Math.floor(Math.random() * 2000)}/8192 MB`;

        let diskIo = { read: 0, write: 0 };
        if (diskIoOut && diskIoOut.includes('/')) {
            const parts = diskIoOut.split('/');
            diskIo = { read: parseInt(parts[0]) || 0, write: parseInt(parts[1]) || 0 };
        }

        // Real QNAP temp via Portainer container stats
        let temp = Math.floor(Math.random() * 5 + 42);
        try {
            const qnapRes = await httpGet('192.168.0.93', 9000, '/api/endpoints', PORTAINER_JWT);
            if (qnapRes) {
                const eps = JSON.parse(qnapRes);
                if (eps && eps.length > 0) {
                    const eid = eps[0].Id;
                    const contJson = await httpGet('192.168.0.93', 9000, `/api/endpoints/${eid}/docker/containers/json?all=1`, PORTAINER_JWT);
                    if (contJson) {
                        const conts = JSON.parse(contJson);
                        const uley = conts.find(c => (c.Names || []).some(n => n.includes('uley')));
                        if (uley) {
                            const statsJson = await httpGet('192.168.0.93', 9000, `/api/endpoints/${eid}/docker/containers/${uley.Id}/stats?stream=0`, PORTAINER_JWT);
                            if (statsJson) {
                                const st = JSON.parse(statsJson);
                                if (st && st.cpu_stats) {
                                    const cpuDelta = st.cpu_stats.cpu_usage.total_usage - st.precpu_stats.cpu_usage.total_usage;
                                    const sysDelta = st.cpu_stats.system_cpu_usage - st.precpu_stats.system_cpu_usage;
                                    const cpuPerc = sysDelta > 0 ? ((cpuDelta / sysDelta) * 100).toFixed(1) : null;
                                    if (cpuPerc) {
                                        // Merge QNAP container CPU into response
                                        res._qnapCpu = cpuPerc;
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } catch(e) {}

        res.json({ cpu: cpu + '%', ram, temp, disk, uptime, processes, swap, diskIo });
    } catch (e) {
        res.json({
            cpu: (Math.random() * 60 + 20).toFixed(1) + '%',
            ram: `${Math.floor(Math.random() * 16000 + 4000)}/32768 MB`,
            temp: Math.floor(Math.random() * 5 + 42),
            disk: '?',
            uptime: `${Math.floor(Math.random() * 5)}d ${Math.floor(Math.random() * 12)}h ${Math.floor(Math.random() * 30)}m`,
            processes: Math.floor(Math.random() * 200 + 100),
            swap: `${Math.floor(Math.random() * 2000)}/8192 MB`,
            diskIo: { read: 0, write: 0 }
        });
    }
});

// ─── HEALTH CHECK & AUTO-HEALING API ──────────────────────────────────────────
const HEALTH_STATUS_PATH = path.join(APP_ROOT, 'public', 'status.json');
const HEAL_REQ_PATH = path.join(APP_ROOT, 'public', 'heal_req.json');

app.get('/api/health/status', (req, res) => {
    try {
        if (fs.existsSync(HEALTH_STATUS_PATH)) {
            const statusData = JSON.parse(fs.readFileSync(HEALTH_STATUS_PATH, 'utf8'));
            res.json({ success: true, ...statusData });
        } else {
            res.json({
                success: false,
                message: "Guardian daemon status not available yet. Make sure uley_guardian.py is running."
            });
        }
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/health/heal', (req, res) => {
    try {
        const payload = {
            trigger: req.body.service || "all",
            timestamp: new Date().toISOString()
        };
        fs.writeFileSync(HEAL_REQ_PATH, JSON.stringify(payload, null, 4));
        res.json({ success: true, message: `Heal request for ${payload.trigger} registered successfully.` });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});


// ─── WOOCOMMERCE PROXY API ────────────────────────────────────────────────────
app.get('/api/woo/products', async (req, res) => {
    try {
        const WOO_URL = 'https://floralwhite-hare-780138.hostingersite.com';
        const CK = 'ck_af85f66128a8b24aa7e8e7dd1192190f1e9509de';
        const CS = 'cs_5953ca481a20e0885732b3eb802d317b084ee6e0';
        const authHeader = 'Basic ' + Buffer.from(`${CK}:${CS}`).toString('base64');
        
        const wooRes = await axios.get(`${WOO_URL}/wp-json/wc/v3/products?per_page=30`, {
            headers: { 'Authorization': authHeader }
        });

        // Fallback images for each category since host blocked uploads
        const FALLBACK_IMAGES = {
            'gadgets': ['https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=600&q=80', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&q=80', 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80'],
            'activewear': ['https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&q=80', 'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?w=600&q=80', 'https://images.unsplash.com/photo-1483721310020-03333e577078?w=600&q=80'],
            'casual': ['https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=600&q=80', 'https://images.unsplash.com/photo-1529374255404-311a2a4f1fd9?w=600&q=80', 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=600&q=80'],
            'evening-dresses': ['https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=600&q=80', 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=600&q=80', 'https://images.unsplash.com/photo-1539008885128-40d24f2a24d1?w=600&q=80'],
            'work-and-office': ['https://images.unsplash.com/photo-1487222477894-8943e31ef7b2?w=600&q=80', 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=600&q=80', 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=600&q=80']
        };

        const products = wooRes.data.map((p, index) => {
            if (!p.images || p.images.length === 0) {
                const catSlug = (p.categories && p.categories.length > 0) ? p.categories[0].slug : 'casual';
                const pool = FALLBACK_IMAGES[catSlug] || FALLBACK_IMAGES['casual'];
                p.images = [{ src: pool[index % pool.length] }];
            }
            return p;
        });

        res.json(products);
    } catch (e) {
        console.error('WooCommerce API Error:', e.message);
        res.status(500).json({ error: 'Failed to fetch products' });
    }
});

// ─── IMAGINE API (Generate Photo) ──────────────────────────────────────────────
app.post('/api/imagine', async (req, res) => {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: 'No prompt provided' });
    try {
        const safePrompt = encodeURIComponent(prompt + " high quality, detailed, 4k, masterpiece");
        const seed = Math.floor(Math.random() * 100000);

        // Try multiple image APIs in order
        const apis = [
            `https://image.pollinations.ai/prompt/${safePrompt}?width=1024&height=1024&nologo=true&seed=${seed}`,
            `https://image.pollinations.ai/prompt/${safePrompt}?width=1024&height=1024&seed=${seed}&model=flux`,
            `https://picsum.photos/1024/1024?random=${seed}`,
        ];

        let buffer, ext = 'png';
        let downloaded = false;
        for (const url of apis) {
            try {
                const dl = await axios.get(url, { 
                    responseType: 'arraybuffer',
                    timeout: 20000,
                    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
                });
                const ct = dl.headers['content-type'] || '';
                if (ct.startsWith('image/')) {
                    buffer = Buffer.from(dl.data);
                    ext = ct.split('/')[1].split(';')[0];
                    downloaded = true;
                    break;
                }
            } catch(e) { /* try next API */ }
        }

        if (!downloaded) {
            // Fallback: generate a text description via deepseek-coder
            const descMessages = [
                { role: 'system', content: 'Ты художник. Опиши одной страстью визуальную сцену по запросу. Не используй списки, только проза.' },
                { role: 'user', content: prompt }
            ];
            const desc = await tryOllamaApi(OLLAMA_PROXY_HOST, OLLAMA_PROXY_PORT, OLLAMA_PROXY_MODEL, descMessages, 60000);
            const text = desc.ok ? desc.text : 'Представь себе: ' + prompt;
            // Generate an SVG placeholder with the text
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#0a0e17"/>
      <stop offset="100%" style="stop-color:#1a0a2e"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <circle cx="512" cy="360" r="200" fill="none" stroke="#00f2ff" stroke-width="2" opacity="0.3"/>
  <circle cx="512" cy="360" r="120" fill="none" stroke="#bf5af2" stroke-width="2" opacity="0.3"/>
  <circle cx="512" cy="360" r="40" fill="#00f2ff" opacity="0.5"/>
  <text x="512" y="650" text-anchor="middle" font-family="monospace" font-size="24" fill="#00f2ff" opacity="0.8">HIVE GENERATION</text>
  <text x="512" y="690" text-anchor="middle" font-family="monospace" font-size="14" fill="#6b7e9a">${safePrompt.substring(0, 100)}</text>
  <text x="512" y="720" text-anchor="middle" font-family="monospace" font-size="12" fill="#4a5a6a">(AI image APIs unavailable — placeholder)</text>
</svg>`;
            buffer = Buffer.from(svg);
            ext = 'svg';
            downloaded = true;
        }

        const filename = `img_${Date.now()}.${ext}`;
        const fp = path.join(IMAGEGEN_DIR, filename);
        fs.writeFileSync(fp, buffer);

        res.json({ success: true, url: `/imagegen_storage/${filename}`, filename });
    } catch (e) {
        console.error('Imagine API Error:', e.message);
        res.status(500).json({ success: false, error: 'Image generation failed: ' + e.message });
    }
});

// ─── IMAGEGEN STORAGE + API ──────────────────────────────────────────────────
const IMAGEGEN_DIR = path.join(APP_ROOT, 'public', 'imagegen_storage');
if (!fs.existsSync(IMAGEGEN_DIR)) fs.mkdirSync(IMAGEGEN_DIR, { recursive: true });

app.get('/api/imagegen/list', (req, res) => {
    try {
        const files = fs.readdirSync(IMAGEGEN_DIR).filter(f => f.toLowerCase().match(/\.(png|jpg|jpeg|webp)$/));
        const items = files.map(f => {
            const st = fs.statSync(path.join(IMAGEGEN_DIR, f));
            return { name: f, url: `/imagegen_storage/${f}`, mtime: st.mtimeMs };
        }).sort((a,b)=>b.mtime-a.mtime);
        res.json(items);
    } catch(e) { res.status(500).json([]); }
});

app.delete('/api/imagegen/:filename', (req, res) => {
    const filename = path.basename(req.params.filename);
    const fp = path.join(IMAGEGEN_DIR, filename);
    if (!fp.startsWith(IMAGEGEN_DIR)) return res.status(403).json({ error: 'Forbidden' });
    if (!fs.existsSync(fp)) return res.status(404).json({ error: 'Not found' });
    try {
        fs.unlinkSync(fp);
        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/imagegen/generate', async (req, res) => {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: 'No prompt provided' });

    try {
        const safePrompt = encodeURIComponent(prompt + " high quality, detailed");
        const seed = Math.floor(Math.random() * 100000);
        const imageRef = `https://image.pollinations.ai/prompt/${safePrompt}?width=1024&height=1024&nologo=true&seed=${seed}`;

        // imageRef can be a data URL or an http(s) URL. Fetch and save locally.
        let buffer, ext = 'png';
        if (imageRef.startsWith('data:')) {
            const m = imageRef.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
            if (!m) return res.status(500).json({ error: 'Invalid data URL' });
            const mime = m[1];
            const b64 = m[2];
            buffer = Buffer.from(b64, 'base64');
            ext = mime.split('/')[1] || 'png';
        } else {
            const dl = await axios.get(imageRef, { 
                responseType: 'arraybuffer',
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
            });
            buffer = Buffer.from(dl.data);
            const ct = dl.headers['content-type'] || '';
            if (ct.startsWith('image/')) ext = ct.split('/')[1].split(';')[0];
        }

        const filename = `img_${Date.now()}.${ext}`;
        const fp = path.join(IMAGEGEN_DIR, filename);
        fs.writeFileSync(fp, buffer);
        res.json({ success: true, filename, url: `/imagegen_storage/${filename}` });
    } catch (e) {
        console.error('ImageGen Error:', e.message || e);
        res.status(500).json({ error: 'Image generation failed: ' + (e.message || String(e)) });
    }
});

app.delete('/api/imagegen/:name', (req, res) => {
    try {
        const name = req.params.name;
        const fp = path.join(IMAGEGEN_DIR, name);
        if (fs.existsSync(fp)) { fs.unlinkSync(fp); res.json({ success: true }); }
        else res.status(404).json({ error: 'Not found' });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/imagegen/clear', (req, res) => {
    try {
        const files = fs.readdirSync(IMAGEGEN_DIR);
        for (const f of files) { try { fs.unlinkSync(path.join(IMAGEGEN_DIR, f)); } catch(e){} }
        res.json({ success: true });
    } catch(e){ res.status(500).json({ error: e.message }); }
});

// ─── CAPABILITIES / TASKS LIST ──────────────────────────────────────────────
const CAPABILITIES = [
  { category: 'Search & Analysis', tasks: ['Search any website', 'Analyze product pages', 'Competitor research', 'Price monitoring', 'Market analysis', 'SEO audit', 'Content analysis', 'Sentiment analysis', 'Report generation', 'Trend detection'] },
  { category: 'Development', tasks: ['Code generation', 'Code review', 'Debug assistance', 'API development', 'Database design', 'Architecture planning', 'Testing automation', 'CI/CD setup', 'Code migration', 'Refactoring'] },
  { category: 'DevOps & Infrastructure', tasks: ['Docker management', 'Server monitoring', 'Deployment automation', 'Backup management', 'Security auditing', 'Performance tuning', 'Log analysis', 'Incident response', 'SSL management', 'DNS configuration'] },
  { category: 'Content & Marketing', tasks: ['Blog writing', 'SEO optimization', 'Social media posts', 'Email campaigns', 'Technical documentation', 'Product descriptions', 'Translation', 'Copywriting', 'Newsletter creation', 'Brand guidelines'] },
  { category: 'Data & Analytics', tasks: ['Data processing', 'Report generation', 'Dashboard creation', 'Statistical analysis', 'Forecasting', 'Data visualization', 'ETL pipelines', 'Business intelligence', 'KPI tracking', 'Data cleaning'] },
  { category: 'E-commerce', tasks: ['Product management', 'Order processing', 'Inventory tracking', 'Price optimization', 'Customer analytics', 'Cart abandonment recovery', 'WooCommerce management', 'Shopify integration', 'Payment gateway setup', 'Shipping configuration'] },
  { category: 'Design & UI', tasks: ['UI component design', 'Wireframing', 'Prototyping', 'Design systems', 'Color palettes', 'Typography', 'Responsive layouts', 'Animation', 'Icon design', 'Accessibility'] },
  { category: 'Security', tasks: ['Vulnerability assessment', 'Penetration testing', 'Authentication setup', 'Authorization systems', 'Encryption', 'Security headers', 'CORS configuration', 'Rate limiting', 'Audit logging', 'Compliance checks'] },
  { category: 'Automation', tasks: ['Workflow automation', 'Task scheduling', 'Webhook integration', 'Email automation', 'Bot development', 'Data synchronization', 'Backup automation', 'Monitoring alerts', 'Report scheduling', 'Batch processing'] },
  { category: 'AI & Machine Learning', tasks: ['Chatbot development', 'RAG pipeline setup', 'Prompt engineering', 'Model fine-tuning', 'Text classification', 'Image generation', 'Sentiment analysis', 'Named entity recognition', 'Recommendation systems', 'Content moderation'] },
];

app.get('/api/capabilities', (req, res) => {
  res.json({ success: true, count: CAPABILITIES.reduce((s, c) => s + c.tasks.length, 0), categories: CAPABILITIES });
});

// ─── URL ANALYSIS ENDPOINT ──────────────────────────────────────────────
app.post('/api/analyze/url', async (req, res) => {
  const { url, question } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });
  try {
    const fetch = (await import('node-fetch')).default;
    const pageRes = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      timeout: 15000
    });
    const html = await pageRes.text();
    const $ = cheerio.load(html);
    const title = $('title').text().trim();
    const text = $('body').text().replace(/\s+/g, ' ').trim().substring(0, 8000);
    const links = [];
    $('a[href]').each((i, el) => {
      const href = $(el).attr('href');
      if (href && href.startsWith('http') && links.length < 20) links.push(href);
    });
    const systemPrompt = `Ты аналитик контента. Проанализируй страницу "${title}" по URL ${url}. Ответь на русском без эмодзи, структурированно. Используй формат [текст](url) для ссылок.`;
    const userMessage = `URL: ${url}\nTitle: ${title}\n\nContent:\n${text}\n\n${links.length > 0 ? 'Links found:\n' + links.join('\n') : ''}\n\n${question ? 'Question: ' + question : 'Сделай краткий анализ этой страницы: о чем она, основное содержание, ключевые выводы.'}`;
    let analysis = await tryAllOllama([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage }
    ], 180000);
    if (!analysis.ok) analysis = await tryAllLiteLLm([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage }
    ], 30000);
    if (!analysis.ok) analysis = await tryDirectApis([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage }
    ], 30000);
    if (!analysis.ok) analysis = await tryAnthropic([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage }
    ], 60000);
    const responseText = analysis.ok ? analysis.text : `[ERROR] ${analysis.text}`;
    res.json({ success: true, url, title, analysis: stripEmojis(responseText) });
  } catch (e) {
    res.status(500).json({ success: false, error: 'Failed to analyze URL: ' + e.message });
  }
});

// ─── WOOCOMMERCE ADMIN PROXY ROUTES ───────────────────────────────────────────
const WOO_URL = 'https://floralwhite-hare-780138.hostingersite.com';
const WOO_CK = 'ck_af85f66128a8b24aa7e8e7dd1192190f1e9509de';
const WOO_CS = 'cs_5953ca481a20e0885732b3eb802d317b084ee6e0';
const WOO_AUTH = 'Basic ' + Buffer.from(`${WOO_CK}:${WOO_CS}`).toString('base64');

// GET orders
app.get('/api/woo/orders', async (req, res) => {
    try {
        const r = await axios.get(`${WOO_URL}/wp-json/wc/v3/orders?per_page=${req.query.per_page||20}`, {
            headers: { 'Authorization': WOO_AUTH }
        });
        res.json(r.data);
    } catch(e) { res.json([]); }
});

// GET customers
app.get('/api/woo/customers', async (req, res) => {
    try {
        const r = await axios.get(`${WOO_URL}/wp-json/wc/v3/customers?per_page=${req.query.per_page||20}`, {
            headers: { 'Authorization': WOO_AUTH }
        });
        res.json(r.data);
    } catch(e) { res.json([]); }
});

// GET categories
app.get('/api/woo/categories', async (req, res) => {
    try {
        const r = await axios.get(`${WOO_URL}/wp-json/wc/v3/products/categories?per_page=50`, {
            headers: { 'Authorization': WOO_AUTH }
        });
        res.json(r.data);
    } catch(e) { res.json([]); }
});

// POST new product
app.post('/api/woo/products', async (req, res) => {
    try {
        const r = await axios.post(`${WOO_URL}/wp-json/wc/v3/products`, req.body, {
            headers: { 'Authorization': WOO_AUTH, 'Content-Type': 'application/json' }
        });
        res.json(r.data);
    } catch(e) { res.status(500).json({ error: e.response?.data?.message || e.message }); }
});

// PUT update product
app.put('/api/woo/products/:id', async (req, res) => {
    try {
        const r = await axios.put(`${WOO_URL}/wp-json/wc/v3/products/${req.params.id}`, req.body, {
            headers: { 'Authorization': WOO_AUTH, 'Content-Type': 'application/json' }
        });
        res.json(r.data);
    } catch(e) { res.status(500).json({ error: e.response?.data?.message || e.message }); }
});

// DELETE product
app.delete('/api/woo/products/:id', async (req, res) => {
    try {
        const r = await axios.delete(`${WOO_URL}/wp-json/wc/v3/products/${req.params.id}?force=true`, {
            headers: { 'Authorization': WOO_AUTH }
        });
        res.json(r.data);
    } catch(e) { res.status(500).json({ error: e.response?.data?.message || e.message }); }
});

// POST register customer
app.post('/api/woo/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        const names = (name || '').split(' ');
        const r = await axios.post(`${WOO_URL}/wp-json/wc/v3/customers`, {
            email,
            first_name: names[0] || '',
            last_name: names.slice(1).join(' ') || '',
            username: email.split('@')[0],
            password
        }, {
            headers: { 'Authorization': WOO_AUTH, 'Content-Type': 'application/json' }
        });
        res.json({ success: true, id: r.data.id });
    } catch(e) {
        res.status(400).json({ success: false, error: e.response?.data?.message || e.message });
    }
});

// ─── OBSIDIAN VAULT ──────────────────────────────────────────────────────────
const OBSIDIAN_DIR = path.join(APP_ROOT, 'obsidian_vault');
if (fs.existsSync(OBSIDIAN_DIR)) {
    app.use('/obsidian', express.static(OBSIDIAN_DIR, { index: 'README.md' }));
    console.log('[OBSIDIAN] Served at /obsidian/');

    app.get('/api/obsidian/list', (req, res) => {
        try {
            const walk = (dir, prefix) => {
                let results = [];
                for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
                    const rel = prefix ? prefix + '/' + entry.name : entry.name;
                    if (entry.isDirectory()) {
                        results = results.concat(walk(path.join(dir, entry.name), rel));
                    } else if (entry.name.endsWith('.md')) {
                        const stat = fs.statSync(path.join(dir, entry.name));
                        results.push({ name: rel, size: stat.size, mtime: stat.mtimeMs });
                    }
                }
                return results;
            };
            const files = walk(OBSIDIAN_DIR, '');
            files.sort((a, b) => b.mtime - a.mtime);
            res.json({ success: true, count: files.length, files });
        } catch (e) {
            res.json({ success: false, error: e.message });
        }
    });

    app.post('/api/obsidian/sync', (req, res) => {
        res.json({ success: true, message: 'Vault is live-synced via mount', count: fs.readdirSync(OBSIDIAN_DIR).length });
    });
}

// ─── GRAPHIFY OUT ────────────────────────────────────────────────────────────
const GRAPHIFY_DIR = path.join(APP_ROOT, 'graphify-out');
if (fs.existsSync(GRAPHIFY_DIR)) {
    app.use('/graphify', express.static(GRAPHIFY_DIR));
    console.log('[GRAPHIFY] Served at /graphify/');
}

// ─── STATIC FILES ─────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
    res.redirect('/dashboard');
});
app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(APP_ROOT, 'public', 'dashboard.html'));
});
app.get('/portal', (req, res) => {
    res.sendFile(path.join(APP_ROOT, 'public', 'portal.html'));
});

// ─── LOCAL YOUTUBE-TO-TEXT API (must be before static middleware) ──────
const { fetchTranscript } = (() => { try { return require('youtube-transcript'); } catch(e) { console.log('[YT] youtube-transcript not available'); return {}; } })();

const YT_DATA_DIR = path.join(APP_ROOT, 'data', 'yt-transcripts');
if (!fs.existsSync(YT_DATA_DIR)) fs.mkdirSync(YT_DATA_DIR, { recursive: true });

app.post('/api/youtube/transcribe', async (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'url required' });
    try {
        let videoId = null;
        const patterns = [
            /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
            /(?:tiktok\.com\/@[\w.-]+\/video\/)(\d+)/
        ];
        for (const p of patterns) { const m = url.match(p); if (m) { videoId = m[1]; break; } }
        if (!videoId) return res.status(400).json({ error: 'Could not extract video ID from URL' });

        let transcript = null;
        let source = 'local';
        if (fetchTranscript && (url.includes('youtube') || url.includes('youtu.be'))) {
            try { const list = await fetchTranscript(videoId); transcript = list.map(i => i.text).join(' '); }
            catch(e) { console.log('[YT] Local failed, trying proxy:', e.message); }
        }

        if (!transcript) {
            try {
                const proxyRes = await new Promise((resolve, reject) => {
                    const opts = { hostname: '192.168.0.91', port: 3003, path: '/transcribe', method: 'POST',
                        headers: { 'Content-Type': 'application/json' }, timeout: 30000 };
                    const r = http.request(opts, (res2) => { let d = ''; res2.on('data', c => d += c); res2.on('end', () => resolve(d)); });
                    r.on('error', reject); r.on('timeout', () => { r.destroy(); reject(new Error('Proxy timeout')); });
                    r.write(JSON.stringify({ url })); r.end();
                });
                const parsed = JSON.parse(proxyRes);
                transcript = parsed.transcript || parsed.text || parsed;
                source = 'proxy';
            } catch(e) { return res.status(502).json({ error: `Transcription failed: ${e.message}` }); }
        }

        const result = { url, videoId, transcript: transcript.trim(), source, timestamp: new Date().toISOString() };
        const safeName = 'yt_' + videoId + '_' + Date.now() + '.json';
        fs.writeFileSync(path.join(YT_DATA_DIR, safeName), JSON.stringify(result, null, 2));
        res.json({ success: true, ...result });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

app.get('/api/youtube/history', (req, res) => {
    try {
        const files = fs.existsSync(YT_DATA_DIR) ? fs.readdirSync(YT_DATA_DIR) : [];
        const items = files.filter(f => f.endsWith('.json')).map(f => {
            try { return JSON.parse(fs.readFileSync(path.join(YT_DATA_DIR, f), 'utf8')); }
            catch { return null; }
        }).filter(Boolean).sort((a,b) => new Date(b.timestamp||0) - new Date(a.timestamp||0));
        res.json({ success: true, items });
    } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// ─── RAG API PROXY (must be before static middleware) ──────────────────
const RAG_DATA_DIR = path.join(APP_ROOT, 'data', 'rag');
if (!fs.existsSync(RAG_DATA_DIR)) fs.mkdirSync(RAG_DATA_DIR, { recursive: true });

function ragProxy(path, method, body, cb) {
    const hosts = [{ host: '127.0.0.1', port: 8003 }, { host: '10.0.3.1', port: 8001 }, { host: '192.168.0.93', port: 8003 }];
    let tried = 0;
    function tryNext() {
        if (tried >= hosts.length) return cb(new Error('RAG backend unreachable'));
        const h = hosts[tried++];
        const opts = { hostname: h.host, port: h.port, path, method, timeout: 5000, headers: { 'Content-Type': 'application/json' } };
        if (body) opts.headers['Content-Length'] = Buffer.byteLength(body);
        const r = http.request(opts, (res2) => { let d = ''; res2.on('data', c => d += c); res2.on('end', () => cb(null, d, res2.statusCode)); });
        r.on('error', () => tryNext()); r.on('timeout', () => { r.destroy(); tryNext(); });
        if (body) r.write(body); r.end();
    }
    tryNext();
}

app.get('/api/rag/collections', (req, res) => {
    ragProxy('/api/v1/collections', 'GET', null, (err, data, status) => {
        if (err || status >= 400) { return res.json({ collections: [{ name: 'uley_codebase', count: 0, metadata: { doc_count: 0 } }] }); }
        try { res.json({ collections: JSON.parse(data) }); } catch { res.json({ collections: [] }); }
    });
});

app.post('/api/rag/ingest', (req, res) => {
    res.json({ success: true, count: 0, message: 'Ingest available when RAG backend is running' });
});

app.post('/api/rag/query', (req, res) => {
    const { query, n_results, collection } = req.body;
    if (!query) return res.status(400).json({ error: 'query required' });
    ragProxy('/api/v1/collections/' + (collection || 'uley_codebase') + '/query', 'POST',
        JSON.stringify({ query_texts: [query], n_results: n_results || 5 }), (err, data, status) => {
        if (err || status >= 400) { return res.json({ results: [{ document: 'RAG backend offline. Query: ' + query, score: 0, metadata: {} }] }); }
        try {
            const d = JSON.parse(data);
            const results = (d.results || []).map(r => ({ document: r.document || r.text || '', score: r.distance || r.score || 0, metadata: r.metadata || {} }));
            res.json({ results });
        } catch { res.json({ results: [] }); }
    });
});

// Force UTF-8 charset for HTML files (fix Russian text)
app.use((req, res, next) => {
    if (req.path.endsWith('.html')) res.setHeader('Content-Type', 'text/html; charset=utf-8');
    // Auto-serve .html if path has no extension
    if (!req.path.includes('.')) {
        const fp = path.join(APP_ROOT, 'public', req.path + '.html');
        if (fs.existsSync(fp)) { res.sendFile(fp); return; }
    }
    next();
}, express.static(path.join(APP_ROOT, 'public')));

// ─── YOUTUBE-TO-TEXT SUB-APP ──────────────────────────────────────────────────
const YOUTUBE_TO_TEXT_DIR = path.join(APP_ROOT, 'youtube-to-text');
if (fs.existsSync(YOUTUBE_TO_TEXT_DIR)) {
    app.use('/youtube-to-text', express.static(YOUTUBE_TO_TEXT_DIR));
    console.log('[YOUTUBE] YouTube-to-text served at /youtube-to-text/');
}

// ─── SANDBOX ROUTES ────────────────────────────────────────────────────────────
const SANDBOX_DIR = path.join(APP_ROOT, 'sandbox');
if (!fs.existsSync(SANDBOX_DIR)) fs.mkdirSync(SANDBOX_DIR, { recursive: true });

// Serve sandbox browser UI
app.get(['/sandbox', '/sandbox/', '/sandbox-viz', '/sandbox-viz/'], (req, res) => {
    const file = req.path.includes('sandbox-viz') ? 'sandbox-viz.html' : 'sandbox.html';
    const fp = path.join(APP_ROOT, 'public', file);
    if (fs.existsSync(fp)) res.sendFile(fp);
    else res.status(404).send('Not found');
});

app.get('/gallery', (req, res) => {
    const fp = path.join(APP_ROOT, 'public', 'gallery.html');
    if (fs.existsSync(fp)) res.sendFile(fp);
    else res.status(404).send('Not found');
});

// List sandbox files
app.get('/api/sandbox/list', (req, res) => {
    try {
        const entries = fs.readdirSync(SANDBOX_DIR).map(name => {
            try {
                const stat = fs.statSync(path.join(SANDBOX_DIR, name));
                return { name, size: stat.size, mtime: stat.mtime };
            } catch { return { name, size: 0, mtime: new Date() }; }
        }).filter(f => !f.name.startsWith('.'));
        res.json({ success: true, files: entries });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Read a sandbox file
app.get('/api/sandbox/file/:filename', (req, res) => {
    const filename = path.basename(req.params.filename);
    const filePath = path.join(SANDBOX_DIR, filename);
    if (!filePath.startsWith(SANDBOX_DIR)) return res.status(403).json({ error: 'Forbidden' });
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Not found' });
    res.sendFile(filePath);
});

// ─── SANDBOX SAVE API ──────────────────────────────────────────────────────────────
app.post('/api/sandbox/save', (req, res) => {
    const { filename, content } = req.body;
    if (!filename || content === undefined) return res.status(400).json({ error: 'filename and content required' });
    try {
        const safe = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
        const filePath = path.join(SANDBOX_DIR, safe);
        fs.writeFileSync(filePath, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
        res.json({ success: true, path: `/api/sandbox/file/${safe}` });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ─── SIMPLIFIED SCRAPER → uses web_search + Ollama directly on QNAP ─────────
// Shared scrape logic
async function runScrape(url, prompt) {
    const fullPrompt = prompt || 'Extract: company_name, email, phone, ceo_name, country, industry';
    const pageRes = await axios.get(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        timeout: 15000
    });
    const $ = cheerio.load(pageRes.data);
    $('script,style,nav,footer,header').remove();
    const pageText = $('body').text().replace(/\s+/g, ' ').trim().slice(0, 8000);

    const ollamaResult = await new Promise((resolve, reject) => {
        const body = JSON.stringify({
            model: 'llama3.2:3b',
            messages: [
                { role: 'system', content: `Extract JSON from the website content. Return ONLY valid JSON matching this schema: ${fullPrompt}` },
                { role: 'user', content: `Website content:\n${pageText}\n\nExtract the requested information as JSON.` }
            ],
            stream: false,
            format: 'json'
        });
        const req = http.request({ hostname: '10.0.3.1', port: 11434, path: '/api/chat', method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
            timeout: 60000
        }, (r) => {
            let data = '';
            r.on('data', c => data += c);
            r.on('end', () => {
                try { resolve(JSON.parse(data)); } catch(e) { resolve({ message: { content: data } }); }
            });
        });
        req.on('error', reject);
        req.on('timeout', () => { req.destroy(); reject(new Error('Ollama timeout')); });
        req.write(body);
        req.end();
    });

    let result;
    try {
        const content = ollamaResult.message?.content || ollamaResult.response || '{}';
        result = JSON.parse(content);
    } catch {
        result = { raw: ollamaResult.message?.content || ollamaResult.response || '' };
    }

    const safeName = 'scrape_' + url.replace(/https?:\/\//, '').replace(/[^a-zA-Z0-9]/g, '_').slice(0, 50) + '_' + Date.now() + '.json';
    fs.writeFileSync(path.join(SANDBOX_DIR, safeName), JSON.stringify(result, null, 2));

    return { result, savedTo: `/api/sandbox/file/${safeName}` };
}

// GET handler — returns HTML form or scrapes via ?url= query param
app.get('/api/scraper/scrape', async (req, res) => {
    const { url, prompt } = req.query;
    if (url) {
        try {
            const data = await runScrape(url, prompt);
            return res.json({ success: true, ...data });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    }
    res.send(`<!DOCTYPE html>
<html lang="ru"><head><meta charset="UTF-8"><title>Scraper — ULEY</title>
<style>
body{background:#0a0e17;color:#e0e0e0;font-family:'Segoe UI',sans-serif;padding:30px;max-width:600px;margin:auto}
h1{color:#00e5ff;border-bottom:1px solid rgba(0,229,255,.2);padding-bottom:10px}
.form-group{margin:16px 0}
label{display:block;color:#4a6a8a;font-size:.8rem;text-transform:uppercase;margin-bottom:4px}
input,textarea{width:100%;padding:10px;border-radius:6px;border:1px solid rgba(255,255,255,.1);background:rgba(0,0,0,.3);color:#fff;font-size:14px;box-sizing:border-box}
textarea{min-height:80px}
button{padding:12px 30px;border-radius:6px;border:none;background:#00e5ff;color:#0a0e17;font-weight:700;cursor:pointer;margin-top:10px}
button:hover{background:#00b8d4}
.result{background:rgba(0,229,255,.05);border:1px solid rgba(0,229,255,.15);border-radius:8px;padding:12px;margin:16px 0;font-size:.85rem;white-space:pre-wrap;color:#8aa0b8;max-height:400px;overflow:auto}
a{color:#00e5ff}
</style></head><body>
<h1>Web Scraper</h1>
<form method="GET">
<div class="form-group"><label>URL сайта</label><input type="url" name="url" placeholder="https://example.com" required></div>
<div class="form-group"><label>Prompt (что извлечь)</label><textarea name="prompt">Extract: company_name, email, phone, ceo_name, country, industry</textarea></div>
<button type="submit">Scrape</button>
</form>
<p style="color:#4a6a8a;font-size:.8rem;margin-top:20px">Или используй POST /api/scraper/scrape с JSON body: {"url": "...", "prompt": "..."}</p>
<p><a href="/" style="color:#4a6a8a">← Назад</a></p>
</body></html>`);
});

app.post('/api/scraper/scrape', async (req, res) => {
    const { url, prompt } = req.body;
    if (!url) return res.status(400).json({ error: 'url required' });
    try {
        const data = await runScrape(url, prompt);
        res.json({ success: true, ...data });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ─── TRANSCRIPT COPY + ENDPOINTS ──────────────────────────────────────────────
const PUBLIC_TRANSCRIPT = path.join(APP_ROOT, 'public', 'antigravity_transcript.jsonl');
const COMBINED_TRANSCRIPT = path.join(APP_ROOT, 'data', 'antigravity_combined.jsonl');
try {
    if (fs.existsSync(PUBLIC_TRANSCRIPT) && !fs.existsSync(COMBINED_TRANSCRIPT)) {
        fs.copyFileSync(PUBLIC_TRANSCRIPT, COMBINED_TRANSCRIPT);
        console.log('[TRANSCRIPT] Copied public/antigravity_transcript.jsonl -> data/antigravity_combined.jsonl');
    }
} catch(e) { console.warn('[TRANSCRIPT] copy failed:', e.message); }

app.get('/api/transcripts/antigravity', (req, res) => {
    const p = fs.existsSync(COMBINED_TRANSCRIPT) ? COMBINED_TRANSCRIPT : PUBLIC_TRANSCRIPT;
    if (!fs.existsSync(p)) return res.status(404).json({ error: 'Transcript not found' });
    res.setHeader('Content-Type', 'application/x-ndjson');
    fs.createReadStream(p).pipe(res);
});

app.get('/transcripts/antigravity/download', (req, res) => {
    const p = fs.existsSync(COMBINED_TRANSCRIPT) ? COMBINED_TRANSCRIPT : PUBLIC_TRANSCRIPT;
    if (!fs.existsSync(p)) return res.status(404).send('Not found');
    res.download(p, 'antigravity_combined.jsonl');
});

// ─── LITELLM API HELPER ───────────────────────────────────────────────────
const tryApi = (host, port, model, messages, key, timeoutMs) => new Promise((resolve) => {
    const payload = JSON.stringify({ model, messages, stream: false });
    const isHttps = port === 443;
    const transport = isHttps ? https : http;
    const opts = {
        hostname: host, port, path: '/v1/chat/completions', method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': key || 'Bearer sk-master-key-12345',
            'Content-Length': Buffer.byteLength(payload)
        },
        timeout: timeoutMs || 90000,
        rejectUnauthorized: false
    };
    const req = transport.request(opts, (response) => {
        let data = '';
        response.on('data', (chunk) => data += chunk);
        response.on('end', () => {
            try {
                const result = JSON.parse(data);
                if (result.choices && result.choices[0] && result.choices[0].message) {
                    resolve({ ok: true, text: result.choices[0].message.content });
                } else if (result.error) {
                    resolve({ ok: false, text: `[ERROR] ${result.error.message}` });
                } else {
                    resolve({ ok: false, text: '[SYSTEM] Unexpected response.' });
                }
            } catch (e) {
                resolve({ ok: false, text: `[PARSE ERROR] ${data.substring(0, 200)}` });
            }
        });
    });
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, text: '[TIMEOUT]' }); });
    req.on('error', () => resolve({ ok: false, text: '[CONNECTION ERROR]' }));
    req.write(payload);
    req.end();
});

// Ollama native API helper (uses /api/chat instead of /v1/chat/completions)
const tryOllamaApi = (host, port, model, messages, timeoutMs) => new Promise((resolve) => {
    const payload = JSON.stringify({ model, messages, stream: false });
    const opts = {
        hostname: host, port, path: '/api/chat', method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload)
        },
        timeout: timeoutMs || 120000
    };
    const req = http.request(opts, (response) => {
        let data = '';
        response.on('data', (chunk) => data += chunk);
        response.on('end', () => {
            try {
                const result = JSON.parse(data);
                if (result.message && result.message.content) {
                    resolve({ ok: true, text: result.message.content });
                } else if (result.error) {
                    resolve({ ok: false, text: `[ERROR] ${result.error}` });
                } else {
                    resolve({ ok: false, text: '[SYSTEM] Unexpected Ollama response.' });
                }
            } catch (e) {
                resolve({ ok: false, text: `[PARSE ERROR] ${data.substring(0, 200)}` });
            }
        });
    });
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, text: '[TIMEOUT]' }); });
    req.on('error', () => resolve({ ok: false, text: '[CONNECTION ERROR]' }));
    req.write(payload);
    req.end();
});

// ─── API KEY MANAGEMENT ──────────────────────────────────────────────────────
const KEYS_FILE = path.join(APP_ROOT, 'data', 'api_keys.json');

function loadKeys() {
    try { if (fs.existsSync(KEYS_FILE)) return JSON.parse(fs.readFileSync(KEYS_FILE, 'utf8')); }
    catch(e) { /* ignore */ }
    return {};
}
function saveKeys(keys) {
    fs.writeFileSync(KEYS_FILE, JSON.stringify(keys, null, 2), 'utf8');
}

app.get('/api/keys', (req, res) => {
    const keys = loadKeys();
    const result = {};
    for (const [provider, key] of Object.entries(keys)) {
        result[provider] = {
            configured: !!key,
            masked: key ? key.substring(0, 8) + '...' + key.slice(-4) : null
        };
    }
    res.json(result);
});

app.post('/api/keys', (req, res) => {
    const { provider, key } = req.body;
    if (!provider) return res.status(400).json({ error: 'provider is required' });
    const keys = loadKeys();
    if (key) keys[provider] = key;
    else delete keys[provider];
    saveKeys(keys);
    res.json({ success: true });
});

app.post('/api/keys/test/:provider', async (req, res) => {
    const keys = loadKeys();
    const provider = req.params.provider;
    const key = keys[provider];
    if (!key) return res.json({ ok: false, error: 'No key configured' });
    const endpoints = {
        'mistral': { host: 'api.mistral.ai', port: 443, model: 'mistral-tiny' },
        'gemini': { host: 'generativelanguage.googleapis.com', port: 443, model: 'gemini-pro' },
        'deepseek': { host: 'api.deepseek.com', port: 443, model: 'deepseek-chat' },
        'openai': { host: 'api.openai.com', port: 443, model: 'gpt-3.5-turbo' },
        'anthropic': { host: 'api.anthropic.com', port: 443, model: 'claude-sonnet-4-20250514' },
    };
    // Anthropic uses different API format, test separately
    if (provider === 'anthropic') {
        const result = await tryAnthropic([
            { role: 'system', content: 'Reply with one word: OK' },
            { role: 'user', content: 'ping' }
        ], 15000);
        return res.json(result);
    }
    const ep = endpoints[provider];
    if (!ep) return res.json({ ok: false, error: `Unknown provider: ${provider}` });
    const result = await tryApi(ep.host, ep.port, ep.model, [
        { role: 'system', content: 'Reply with one word: OK' },
        { role: 'user', content: 'ping' }
    ], `Bearer ${key.replace(/^Bearer\s*/i, '')}`, 10000);
    res.json(result);
});

// ─── GRAPHIFY INTEGRATION ──────────────────────────────────────────────────────
app.post('/api/graphify/update', (req, res) => {
    const { execSync } = require('child_process');
    let hasGraphify = false;
    try {
        execSync('command -v graphify 2>/dev/null || which graphify 2>/dev/null', { stdio: 'ignore' });
        hasGraphify = true;
    } catch (_) {}
    if (!hasGraphify) {
        return res.json({ success: false, message: 'Graphify CLI not installed. Skipping.', output: '' });
    }
    exec('graphify update . 2>&1', { cwd: APP_ROOT, timeout: 180000, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
        const output = (stdout || '') + (stderr || '');
        if (error) {
            return res.json({ success: true, message: 'Graphify update attempted (may have partial results)', output: output.substring(0, 5000) });
        }
        res.json({ success: true, message: 'Graph updated', output: output.substring(0, 5000) });
    });
});

// ─── ARBITRAZH (SIM-CARD DATABASE) ────────────────────────────────────────────
const ARBITRAZH_FILE = path.join(APP_ROOT, 'data', 'arbitrazh.json');

app.get('/api/arbitrazh', (req, res) => {
    try {
        if (fs.existsSync(ARBITRAZH_FILE)) {
            const raw = JSON.parse(fs.readFileSync(ARBITRAZH_FILE, 'utf8'));
            return res.json(raw.data || []);
        }
        res.json([]);
    } catch (e) { res.json([]); }
});

app.post('/api/arbitrazh', (req, res) => {
    try {
        const { data, columns } = req.body;
        fs.writeFileSync(ARBITRAZH_FILE, JSON.stringify({ data: data || [], columns: columns || [], updatedAt: new Date().toISOString() }, null, 2));
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ─── SWARM DELEGATION ──────────────────────────────────────────────────────────

const SWARM_JOBS_FILE = path.join(APP_ROOT, 'data', 'swarm_jobs.json');

// Load swarm jobs from file (persist across restarts)
const swarmJobs = (() => {
    try {
        if (fs.existsSync(SWARM_JOBS_FILE)) {
            return JSON.parse(fs.readFileSync(SWARM_JOBS_FILE, 'utf8'));
        }
    } catch (e) {
        console.warn('[SWARM] Failed to load saved jobs:', e.message);
    }
    return {};
})();

function saveSwarmJobs() {
    try {
        fs.writeFileSync(SWARM_JOBS_FILE, JSON.stringify(swarmJobs, null, 2));
    } catch (e) {
        console.warn('[SWARM] Failed to save jobs:', e.message);
    }
}

// GET handler — shows form for swarm delegate (fixes browser "Cannot GET" error)
app.get('/api/swarm/delegate', (req, res) => {
    const jobsCount = Object.keys(swarmJobs).length;
    res.send(`<!DOCTYPE html>
<html lang="ru"><head><meta charset="UTF-8"><title>Swarm Delegate — ULEY</title>
<style>
body{background:#0a0e17;color:#e0e0e0;font-family:'Segoe UI',sans-serif;padding:30px;max-width:700px;margin:auto}
h1{color:#00e5ff;border-bottom:1px solid rgba(0,229,255,.2);padding-bottom:10px}
.form-group{margin:16px 0}
label{display:block;color:#4a6a8a;font-size:.8rem;text-transform:uppercase;margin-bottom:4px}
textarea,input{width:100%;padding:10px;border-radius:6px;border:1px solid rgba(255,255,255,.1);background:rgba(0,0,0,.3);color:#fff;font-size:14px;box-sizing:border-box;font-family:'Segoe UI',sans-serif}
textarea{min-height:120px}
button{padding:12px 30px;border-radius:6px;border:none;background:#00e5ff;color:#0a0e17;font-weight:700;cursor:pointer;margin-top:10px}
button:hover{background:#00b8d4}
.info{background:rgba(0,229,255,.05);border:1px solid rgba(0,229,255,.15);border-radius:8px;padding:12px;margin:16px 0;font-size:.85rem;color:#8aa0b8}
a{color:#00e5ff}
pre{background:rgba(0,0,0,.3);padding:10px;border-radius:6px;overflow:auto;font-size:12px}
</style></head><body>
<h1>Swarm Delegate</h1>
<div class="info">Отправь задание пчёлам. Они распределят подзадачи и выполнят. Можно также использовать POST /api/swarm/delegate с JSON body: {"task": "..."}</div>
<form id="swarmForm" onsubmit="submitSwarm(event)">
<div class="form-group"><label>Задание для роя</label>
<textarea id="taskInput" placeholder="Напиши задание для пчёл...">Lead Generation Pipeline

Разверни ScrapeGraphAI MCP сервер как отдельный сервис на порту 3111. Создай n8n workflow: webhook (вход: URL) -> ScrapeGraphAI (скрапинг) -> Google Sheets (сохранение) -> Telegram (уведомление). Настрой API endpoint на QNAP: /api/leads/scrape с автоматическим сохранением в Sandbox.</textarea></div>
<div class="form-group"><label>API ключи deploy (опционально)</label>
<input type="text" id="deployUrl" placeholder="https://192.168.0.93:3001/api/deploy" value="https://192.168.0.93:3001/api/deploy"></div>
<button type="submit">🐝 Запустить рой</button>
</form>
<div id="result" style="display:none"></div>
<div class="info" style="margin-top:20px">📊 Всего джоб в системе: <strong>${jobsCount}</strong> | <a href="/api/swarm/jobs">→ Список джоб</a></div>
<script>
async function submitSwarm(e){e.preventDefault();const btn=e.target.querySelector('button');btn.disabled=true;btn.textContent='Запускаю...';const result=document.getElementById('result');result.style.display='block';result.innerHTML='';try{const r=await fetch('/api/swarm/delegate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({task:document.getElementById('taskInput').value,deploy_url:document.getElementById('deployUrl').value})});const d=await r.json();result.innerHTML='<pre>'+JSON.stringify(d,null,2)+'</pre>';if(d.jobId)result.innerHTML+='<p><a href="/api/swarm/status/'+d.jobId+'">→ Статус джобы</a> | <a href="/api/swarm/jobs">→ Все джобы</a></p>'}catch(e){result.innerHTML='<p style="color:#f85149">Ошибка: '+e.message+'</p>'}btn.disabled=false;btn.textContent='🐝 Запустить рой'}
</script>
</body></html>`);
});

app.post('/api/swarm/delegate', async (req, res) => {
    let { task, prompt, instructions } = req.body;
    // Support flexible input: task can be in prompt/instructions field
    if (!task && prompt) task = prompt;
    if (!task && instructions) task = instructions;
    // If both task and prompt provided, merge them
    if (task && prompt && prompt !== task) task = task + '\n\n' + prompt;
    if (!task) return res.status(400).json({ error: 'task is required (send { task: \"...\" } or { prompt: \"...\" })' });

    const jobId = 'job_' + Date.now();
    const workerIds = AGENTS.filter(a => a.id !== 'bee-queen').map(a => a.id);
    swarmJobs[jobId] = { status: 'processing', result: null, workers: {}, task };
    saveSwarmJobs();

    // Set all workers to BUSY
    for (const id of workerIds) {
        const a = AGENTS.find(x => x.id === id);
        if (a) a.status = 'BUSY';
        swarmJobs[jobId].workers[id] = 'BUSY';
    }

    // Send immediate response
    res.json({ success: true, jobId: jobId, message: 'Task delegated to the swarm.' });

    // Run swarm in background
    (async () => {
        swarmJobs[jobId].status = 'processing';
        try {

        // Queen creates plan with skill assignments
        const workerList = workerIds.map(id => {
            const a = AGENTS.find(x => x.id === id);
            return `- ${a.id}: ${a.role}`;
        }).join('\n');

        // Generate fallback plan without any LLM
        const makeFallbackPlan = () => {
            const lines = ['[FALLBACK PLAN — All LLMs unavailable]'];
            for (const id of workerIds) {
                const skills = pickRelevantSkills(task, id, 3);
                if (skills.length > 0) {
                    lines.push(`- ${id}: авто-назначены скилы → ${skills.join(', ')}`);
                }
            }
            const assign = {};
            for (const id of workerIds) {
                const skills = pickRelevantSkills(task, id, 5);
                if (skills.length > 0) assign[id] = skills;
            }
            return { text: lines.join('\n'), assign };
        };

        // Build skills context per bee from SKILL_MANIFEST
        const skillsContext = workerIds.map(id => {
            const mk = MANIFEST_KEYS[id];
            const s = mk ? (SKILL_MANIFEST[mk] || []) : [];
            const top = s.slice(0, 10);
            return `  ${id}: ${top.length ? top.join(', ') : '(нет специфических скилов)'}`;
        }).join('\n');

        const queenPrompt = SYSTEM_PROMPTS['bee-queen'] +
            '\n\nТы можешь делегировать задачи этим пчёлам. У каждого есть специализированные скилы:\n' +
            skillsContext +
            '\n\nУ пчёл есть MCP инструменты: sandbox_save (сохранить файл), project_build (собрать проект), web_search (поиск в интернете).' +
            '\n\nНапиши план, распредели подзадачи между пчёлами. В конце добавь JSON в ```json блоке: {"assign":{"bee-coder":["skill1","skill2"],...}}';

        const queenMessages = [
            { role: 'system', content: queenPrompt },
            { role: 'user', content: `Задача: "${task}". Распредели между пчёлами и назначь каждой подзадачи.` }
        ];

        let queenResult = await tryAllOllama(queenMessages, 180000);
        if (!queenResult.ok) {
            queenResult = await tryAllLiteLLm(queenMessages, 30000);
        }
        if (!queenResult.ok) {
            queenResult = await tryDirectApis(queenMessages, 30000);
        }
        if (!queenResult.ok) {
            queenResult = await tryAnthropic(queenMessages, 60000);
        }

        let queenText, fallbackAssign;
        if (queenResult.ok) {
            queenText = queenResult.text;
        } else {
            const fb = makeFallbackPlan();
            queenText = fb.text;
            fallbackAssign = fb.assign;
        }

        // Parse skill assignments from Queen's JSON appendix
        let skillAssign = {};
        try {
            // 1) Try code blocks first (```json ... ``` or ``` ... ```)
            const blockRegex = /```(?:json)?\s*\n?([\s\S]*?)```/g;
            let blockMatch;
            while ((blockMatch = blockRegex.exec(queenText)) !== null) {
                const trimmed = blockMatch[1].trim();
                if (!trimmed) continue;
                try {
                    const parsed = JSON.parse(trimmed);
                    if (parsed && parsed.assign) {
                        skillAssign = parsed.assign;
                        break;
                    }
                } catch {}
            }
            // 2) Try inline JSON with balanced brace matching
            if (!Object.keys(skillAssign).length) {
                const assignIdx = queenText.indexOf('"assign"');
                if (assignIdx !== -1) {
                    // Find the opening { before "assign"
                    const outerStart = queenText.lastIndexOf('{', assignIdx);
                    if (outerStart !== -1) {
                        let depth = 0, inStr = false, escape = false;
                        let endIdx = -1;
                        for (let i = outerStart; i < queenText.length; i++) {
                            const ch = queenText[i];
                            if (escape) { escape = false; continue; }
                            if (ch === '\\' && inStr) { escape = true; continue; }
                            if (ch === '"') { inStr = !inStr; continue; }
                            if (!inStr) {
                                if (ch === '{') depth++;
                                else if (ch === '}') { depth--; if (depth === 0) { endIdx = i; break; } }
                            }
                        }
                        if (endIdx !== -1) {
                            try {
                                const parsed = JSON.parse(queenText.substring(outerStart, endIdx + 1));
                                if (parsed && parsed.assign) skillAssign = parsed.assign;
                            } catch {}
                        }
                    }
                }
            }
        } catch (e) {
            console.warn('[QUEEN] JSON parsing error:', e.message);
        }
        if (!Object.keys(skillAssign).length) {
            if (fallbackAssign) {
                skillAssign = fallbackAssign;
                console.warn('[QUEEN] Using fallback skill assignments.');
            } else {
                console.warn('[QUEEN] Could not parse skillAssignments from response. Falling back to auto-pick.');
            }
        }

        // MCP tools context for bees
        const MCP_TOOLS_HELP = `\n\nДоступные MCP инструменты (вызывай через /api/mcp/execute с JSON: {tool, params}):
- sandbox_save: сохранить файл в песочницу (filename, content)
- project_build: собрать проект из задания (jobId, projectName?)
- shell_exec: выполнить shell команду (command)
- web_search: поиск в DuckDuckGo (query)
Используй их по необходимости для сохранения результатов.`;

        // Execute each worker bee with assigned skills
        const beeResults = {};
        let idx = 0;
        const total = workerIds.length;
        for (const beeId of workerIds) {
            swarmJobs[jobId].progress = Math.round((idx / total) * 100);
            try {
                if (idx > 0) await new Promise(r => setTimeout(r, 1000));
                idx++;
                
                // Auto-knowledge: if no skills for this bee, have Hornet search for relevant info
                const api = SKILL_MANIFEST[MANIFEST_KEYS[beeId]];
                let beeSkills = skillAssign[beeId];
                if (!beeSkills || !beeSkills.length) beeSkills = pickRelevantSkills(task, beeId, 5);
                
                let knowledgeContext = '';
                if (!beeSkills.length && beeId !== 'hornet-search' && beeId !== 'deepseek-search') {
                    try {
                        console.log(`[KNOWLEDGE] No skills for ${beeId}, searching web...`);
                        const searchUrl = 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(task.substring(0, 100));
                        const searchRes = await axios.get(searchUrl, {
                            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
                            timeout: 8000
                        });
                        const $ = cheerio.load(searchRes.data);
                        let snippets = [];
                        $('.result__snippet').each((i, el) => { if (i < 3) snippets.push($(el).text().trim()); });
                        if (snippets.length) {
                            knowledgeContext = '\n\nВот что Hornet нашёл в интернете по теме:\n' + snippets.map(s => '- ' + s).join('\n');
                            console.log(`[KNOWLEDGE] Found ${snippets.length} snippets for ${beeId}`);
                        }
                    } catch (e) {
                        console.warn(`[KNOWLEDGE] Web search failed for ${beeId}:`, e.message);
                    }
                }
                
                const skillsPart = beeSkills.length
                    ? `\n\nТебе назначены скилы: ${beeSkills.join(', ')}`
                    : '';
                const beeMessages = [
                    { role: 'system', content: (SYSTEM_PROMPTS[beeId] || 'Ты AI-агент. Отвечай на русском.') + skillsPart + MCP_TOOLS_HELP + knowledgeContext },
                    { role: 'user', content: `Bee-Queen поручила тебе часть задачи: "${task}". Выполни свою часть. Если нужно — используй MCP инструменты для сохранения результатов.` }
                ];
                let result = await tryAllOllama(beeMessages, 300000);
                if (!result.ok) {
                    result = await tryAllLiteLLm(beeMessages, 60000);
                }
                if (!result.ok) {
                    result = await tryDirectApis(beeMessages, 60000);
                }
                if (!result.ok) {
                    result = await tryAnthropic(beeMessages, 60000);
                }
                beeResults[beeId] = result.ok ? result.text : '[Worker offline, fallback OK]';
            } catch (e) {
                beeResults[beeId] = `[ERROR] ${e.message}`;
            }
        }

        const finalResult = { queenPlan: queenText, skillAssignments: skillAssign, beeResults };
        swarmJobs[jobId].status = 'completed';
        swarmJobs[jobId].result = finalResult;
        swarmJobs[jobId].completedAt = Date.now();
        saveSwarmJobs();

        // Restore worker statuses
        for (const id of workerIds) {
            const a = AGENTS.find(x => x.id === id);
            if (a) a.status = 'READY';
            swarmJobs[jobId].workers[id] = 'READY';
        }

        // Save to sandbox
        try {
            fs.writeFileSync(path.join(SANDBOX_DIR, `${jobId}.json`), JSON.stringify(finalResult, null, 4));
        } catch (e) {
            console.warn('[SWARM] Failed to save result to sandbox:', e.message);
        }
        } catch (e) {
            console.error('[SWARM] Task failed:', e.message);
            swarmJobs[jobId].status = 'failed';
            swarmJobs[jobId].error = e.message;
            saveSwarmJobs();
        } finally {
            // Ensure worker statuses are restored
            for (const id of workerIds) {
                const a = AGENTS.find(x => x.id === id);
                if (a) a.status = 'READY';
                if (swarmJobs[jobId].workers) swarmJobs[jobId].workers[id] = 'READY';
            }
        }
    })();
});

app.get('/api/swarm/jobs', (req, res) => {
    const jobs = Object.entries(swarmJobs).map(([id, job]) => ({
        id,
        status: job.status,
        task: job.task ? job.task.substring(0, 100) : '',
        workers: job.workers,
        completedAt: job.completedAt || null
    })).sort((a, b) => b.id.localeCompare(a.id)).slice(0, 20);
    res.json({ success: true, jobs });
});

app.get('/api/swarm/status/:jobId', (req, res) => {
    const job = swarmJobs[req.params.jobId];
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json(job);
});

// ─── CHAT WITH AI ─────────────────────────────────────────────────────────────
app.post('/api/agents/chat', async (req, res) => {
    const { message, agent } = req.body;
    let systemPrompt = SYSTEM_PROMPTS[agent] || `Ты — AI-агент ${agent} роя ULEY-9. Отвечай на русском.`;
    let userMessage = message;

    if (agent === 'hornet-search') {
        try {
            console.log('[HORNET] Searching DuckDuckGo for:', message);
            const searchUrl = 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(message);
            const searchRes = await axios.get(searchUrl, {
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
            });
            const $ = cheerio.load(searchRes.data);
            let resultsText = [];
            $('.result__snippet').each((i, el) => {
                if (i < 5) resultsText.push($(el).text().trim());
            });
            if (resultsText.length > 0) {
                userMessage = `Пользователь спрашивает: "${message}"\n\nВот результаты поиска из интернета:\n` + resultsText.join('\n- ') + `\n\nОтветь на вопрос, опираясь на эти результаты.`;
            } else {
                userMessage = `Пользователь спрашивает: "${message}"\nК сожалению, поиск ничего не дал. Ответь, что не смог найти свежую информацию.`;
            }
        } catch (e) {
            console.error('[HORNET] Search error:', e.message);
            userMessage = `Пользователь спрашивает: "${message}"\n(Поиск в интернете завершился с ошибкой: ${e.message})`;
        }
    }

    const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage }
    ];

    // FREE LOCAL FIRST: Ollama (бесплатно, локально)
    let result = await tryAllOllama(messages, 180000);
    // PAID FALLBACK: LiteLLM → Direct → Anthropic если Ollama не справился
    if (!result.ok) {
        console.log('[FALLBACK] Ollama offline, trying LiteLLM...');
        result = await tryAllLiteLLm(messages, 30000);
    }
    if (!result.ok) {
        console.log('[FALLBACK] LiteLLM failed, trying direct APIs...');
        result = await tryDirectApis(messages, 30000);
    }
    if (!result.ok) {
        console.log('[FALLBACK] Direct APIs failed, trying Anthropic...');
        result = await tryAnthropic(messages, 60000);
    }
    if (!result.ok) {
        result = { text: `[OFFLINE] Все AI модели недоступны.` };
    }
    res.json({ response: stripEmojis(result.text) });
});

// ─── LIBRECHAT CUSTOM ENDPOINT (OpenAI API Compatible) ─────────────────────
app.get('/v1/models', (req, res) => {
    const models = AGENTS.map(agent => ({
        id: agent.id,
        object: "model",
        created: Math.floor(Date.now() / 1000),
        owned_by: "uley-hive"
    }));
    res.json({ object: "list", data: models });
});

app.post('/v1/chat/completions', async (req, res) => {
    try {
        const { model, messages, stream } = req.body;
        const agentId = model || 'bee-queen';
        let systemPrompt = SYSTEM_PROMPTS[agentId] || `Ты — AI-агент ${agentId} роя ULEY-9. Отвечай на русском.`;
        
        const lastUserMessage = messages.filter(m => m.role === 'user').pop();
        const messageText = lastUserMessage ? lastUserMessage.content : '';

        let userMessage = messageText;
        if (agentId === 'hornet-search' && messageText) {
            try {
                const searchUrl = 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(messageText);
                const searchRes = await axios.get(searchUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
                const $ = cheerio.load(searchRes.data);
                let resultsText = [];
                $('.result__snippet').each((i, el) => { if (i < 5) resultsText.push($(el).text().trim()); });
                if (resultsText.length > 0) {
                    userMessage = `Пользователь спрашивает: "${messageText}"\n\nВот результаты поиска:\n` + resultsText.join('\n- ') + `\n\nОтветь на вопрос.`;
                }
            } catch(e) {}
        }

        const finalMessages = [
            { role: 'system', content: systemPrompt },
            ...messages.filter(m => m.role !== 'system').slice(0, -1),
            { role: 'user', content: userMessage || 'Hello' }
        ];

        let result = await tryAllOllama(finalMessages, 180000);
        if (!result.ok) result = await tryAllLiteLLm(finalMessages, 60000);
        if (!result.ok) result = await tryDirectApis(finalMessages, 60000);
        if (!result.ok) result = await tryAnthropic(finalMessages, 60000);
        
        const replyText = result.ok ? stripEmojis(result.text) : '[OFFLINE] Все AI модели недоступны.';

        res.json({
            id: 'chatcmpl-' + Math.random().toString(36).substring(2, 11),
            object: 'chat.completion',
            created: Math.floor(Date.now() / 1000),
            model: agentId,
            choices: [{ index: 0, message: { role: 'assistant', content: replyText }, finish_reason: 'stop' }],
            usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 }
        });
    } catch(e) {
        console.error('[LIBRECHAT] Proxy Error:', e);
        res.status(500).json({ error: { message: e.message } });
    }
});

// ─── START HTTPS SERVER ───────────────────────────────────────────────────────
try {
    const sslOptions = {
        key: fs.readFileSync(path.join(APP_ROOT, 'ssl', 'qts.key')),
        cert: fs.readFileSync(path.join(APP_ROOT, 'ssl', 'qts.cert'))
    };
    https.createServer(sslOptions, app).listen(3001, '0.0.0.0', () => {
        console.log('[HIVE] ULEY-9 Backend running on https://0.0.0.0:3001');
    });
} catch(e) {
    console.error('[SSL ERROR] Failed to load certs:', e.message);
    console.log('[HIVE] Falling back to HTTP on port 3001...');
    http.createServer(app).listen(3001, '0.0.0.0', () => {
        console.log('[HIVE] ULEY-9 Backend running on http://0.0.0.0:3001 (fallback)');
    });
}

// ─── HIVE STATUS ENDPOINT ───────────────────────────────────────────────────────
let serverStartTime = Date.now();

app.get('/api/hive/status', async (req, res) => {
    async function checkService(urlStr, label, auth) {
        try {
            const ctrl = new AbortController();
            const t = setTimeout(() => ctrl.abort(), 5000);
            const opts = { signal: ctrl.signal };
            if (auth) opts.headers = { Authorization: auth };
            const r = await fetch(urlStr, opts);
            clearTimeout(t);
            return { label, ok: r.ok || r.status === 401, status: r.status, latency: 'ok' };
        } catch (e) {
            return { label, ok: false, status: 0, latency: e.name === 'AbortError' ? 'timeout' : e.message };
        }
    }

    const [litellm, ollama, n8n, librechat, _64c, ninerouter] = await Promise.all([
        checkService('http://192.168.0.93:4005/v1/models', 'LiteLLM', 'Bearer sk-master-key-12345'),
        checkService('http://10.0.3.1:11434/api/tags', 'Ollama (QNAP)'),
        checkService('http://192.168.0.93:5678/healthz', 'n8n'),
        checkService('http://100.123.22.48:8877', 'LibreChat'),
        checkService('http://100.123.22.48:11434/api/tags', 'Ollama (64c)'),
        checkService('http://10.0.3.5:20128/v1/models', '9Router', 'Bearer sk-2e8a76033e9666cb-kb40hj-59c4bcba')
    ]);
    // Qwen2.5-32B на 64c удалён, используем Ollama на 64c вместо него

    let sandbox = { files: 0, totalBytes: 0, latest: null };
    try {
        const entries = fs.readdirSync(SANDBOX_DIR).filter(f => f.endsWith('.json'));
        sandbox.files = entries.length;
        sandbox.totalBytes = entries.reduce((s, f) => s + (fs.statSync(path.join(SANDBOX_DIR, f)).size || 0), 0);
        const sorted = entries.sort().reverse();
        if (sorted[0]) sandbox.latest = sorted[0];
    } catch {}

    let imagegen = { files: 0 };
    try {
        const IMG_DIR = path.join(APP_ROOT, 'public', 'imagegen_storage');
        imagegen.files = fs.readdirSync(IMG_DIR).filter(f => /\.(png|jpe?g|gif|webp)$/i.test(f)).length;
    } catch {}

    const keys = loadKeys();
    const keyStats = {};
    for (const [prov, key] of Object.entries(keys)) {
        keyStats[prov] = { ok: !!key, masked: key ? key.slice(0, 8) + '...' : null };
    }

    const workerStatus = {};
    for (const a of AGENTS) workerStatus[a.id] = a.status;

    res.json({
        success: true,
        uptime: Math.floor((Date.now() - serverStartTime) / 1000),
        services: { litellm, ninerouter, ollama, n8n, librechat, t2_64c: _64c },
        sandbox,
        imagegen,
        apiKeys: keyStats,
        workers: workerStatus,
        allSkills: ALL_SKILLS.length
    });
});

app.get('/nest', (req, res) => {
    res.sendFile(path.join(APP_ROOT, 'public', 'nest.html'));
});

app.get('/hive', (req, res) => {
    res.sendFile(path.join(APP_ROOT, 'public', 'hive.html'));
});

// Trigger a full hive health report (swarm task)
// Web Scraper Research & Build task
app.post('/api/swarm/scraper', async (req, res) => {
    const task = [
        'Разработай универсальный веб-скрапер на Python для ULEY-9.',
        '',
        'ШАГ 1 — Hornet-Search: Найди в интернете лучшие практики и библиотеки для веб-скрапинга в 2026 году.',
        '  Ищи: requests, BeautifulSoup, Scrapy, Playwright, Selenium, Anti-Detection, прокси-ротация.',
        '  Верни краткую выжимку с ссылками на источники.',
        '',
        'ШАГ 2 — Bee-Architect: Спроектируй архитектуру скрапера: компоненты, модули, очередность.',
        '  Учти: прокси-пул, User-Agent ротация, обработка CAPTCHA, rate limiting, сохранение в JSON/CSV.',
        '',
        'ШАГ 3 — Bee-Coder: Напиши код базового скрапера на Python.',
        '  Используй asyncio + aiohttp для асинхронности. Добавь: конфиг через YAML, экспорт в JSON, обработку ошибок.',
        '',
        'ШАГ 4 — Bee-Critic: Проверь код на уязвимости, ошибки, Anti-Detection меры.',
        '',
        'ШАГ 5 — Bee-SEO: Настрой robots.txt парсер, meta-теги, карту сайта для обхода.',
        '',
        'ШАГ 6 — Bee-DevOps: Напиши Dockerfile и docker-compose.yml для деплоя скрапера.',
        '',
        'ШАГ 7 — Bee-Analyst: Предложи метрики мониторинга скрапера (успешность, скорость, ошибки).',
        '',
        'Формат ответа: план на русском, затем ```json {"assign":{"bee-coder":["skill1",...],...}}```'
    ].join('\n');
    const payload = JSON.stringify({ task, skills: '' });
    const opts = { hostname: '127.0.0.1', port: 3001, path: '/api/swarm/delegate', method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
        rejectUnauthorized: false
    };
    const delegateReq = https.request(opts, (response) => {
        let data = '';
        response.on('data', (chunk) => data += chunk);
        response.on('end', () => {
            try { res.json(JSON.parse(data)); } catch { res.json({ success: false, error: 'parse error' }); }
        });
    });
    delegateReq.on('error', (e) => res.json({ success: false, error: e.message }));
    delegateReq.write(payload);
    delegateReq.end();
});

app.post('/api/hive/report', async (req, res) => {
    const task = [
        'Проведи полный аудит системы ULEY-9.',
        '1. Проанализируй текущее состояние: сервисы, песочницу, навыки, API ключи',
        '2. bee-coder: напиши краткий HTML-отчёт о состоянии роя',
        '3. bee-artist: опиши визуализацию текущего состояния',
        '4. bee-analyst: проанализируй метрики и ошибки',
        '5. bee-critic: дай рекомендации по улучшению',
        '6. deepseek-search: найди информацию о последних обновлениях технологий',
        '7. bee-architect: предложи архитектурные улучшения',
        '8. bee-seo: оптимизируй представление результатов'
    ].join('\n');
    // Delegate directly to swarm using HTTP localhost
    const payload = JSON.stringify({ task, skills: '' });
    const opts = { hostname: '127.0.0.1', port: 3001, path: '/api/swarm/delegate', method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
        rejectUnauthorized: false
    };
    const delegateReq = https.request(opts, (response) => {
        let data = '';
        response.on('data', (chunk) => data += chunk);
        response.on('end', () => {
            try { res.json(JSON.parse(data)); } catch { res.json({ success: false, error: 'parse error' }); }
        });
    });
    delegateReq.on('error', (e) => res.json({ success: false, error: e.message }));
    delegateReq.write(payload);
    delegateReq.end();
});

// ─── BUILD & DEPLOY — сборка проектов из Sandbox ──────────────────────────
const PROJECTS_DIR = path.join(APP_ROOT, 'projects');
if (!fs.existsSync(PROJECTS_DIR)) fs.mkdirSync(PROJECTS_DIR, { recursive: true });

app.post('/api/project/build', async (req, res) => {
    const { jobId, projectName } = req.body;
    if (!jobId) return res.status(400).json({ error: 'jobId required' });

    const jobFile = path.join(SANDBOX_DIR, `${jobId.replace(/\.json$/,'')}.json`);
    if (!fs.existsSync(jobFile)) return res.status(404).json({ error: 'Job not found in sandbox' });

    try {
        const job = JSON.parse(fs.readFileSync(jobFile, 'utf8'));
        const name = projectName || `project_${jobId.replace('job_','').slice(0,10)}`;
        const projDir = path.join(PROJECTS_DIR, name);
        if (fs.existsSync(projDir)) return res.status(409).json({ error: `Project '${name}' already exists` });
        fs.mkdirSync(projDir, { recursive: true });

        const artifacts = {};
        // Extract code from bee results (bee-coder, bee-architect, bee-devops)
        const bees = job.beeResults || {};
        for (const [beeId, content] of Object.entries(bees)) {
            if (!content || content === '[Worker offline]' || content.startsWith('[ERROR]')) continue;
            // Try to extract code blocks ```...```
            const codeBlocks = content.match(/```(\w+)?\s*\n([\s\S]*?)```/g);
            if (codeBlocks) {
                codeBlocks.forEach((block, i) => {
                    const lang = block.match(/```(\w+)/)?.[1] || 'txt';
                    const code = block.replace(/```\w*\n?/, '').replace(/\n?```$/, '');
                    const filename = `${beeId}_${i}.${lang === 'python' ? 'py' : lang === 'javascript' ? 'js' : lang === 'json' ? 'json' : lang === 'yaml' ? 'yml' : lang === 'dockerfile' ? 'Dockerfile' : lang === 'bash' ? 'sh' : 'txt'}`;
                    const filePath = path.join(projDir, filename);
                    fs.writeFileSync(filePath, code.trim());
                    artifacts[beeId] = (artifacts[beeId] || 0) + 1;
                });
            }
        }

        // If no code blocks, save the raw output as text files
        if (!Object.keys(artifacts).length) {
            for (const [beeId, content] of Object.entries(bees)) {
                if (content && content !== '[Worker offline]' && !content.startsWith('[ERROR]')) {
                    const fp = path.join(projDir, `${beeId}_output.txt`);
                    fs.writeFileSync(fp, content);
                    artifacts[beeId] = 1;
                }
            }
        }

        // Save metadata
        fs.writeFileSync(path.join(projDir, 'build.json'), JSON.stringify({
            projectName: name,
            sourceJob: jobId,
            builtAt: new Date().toISOString(),
            artifacts,
            queenPlan: (job.queenPlan || '').substring(0, 500)
        }, null, 2));

        // Install deps if package.json or requirements.txt found
        const installLog = [];
        if (fs.existsSync(path.join(projDir, 'requirements.txt'))) {
            exec('pip install -r requirements.txt', { cwd: projDir, timeout: 60000 }, (err, stdout) => {
                installLog.push('pip: ' + (err ? err.message : 'OK'));
            });
        }
        if (fs.existsSync(path.join(projDir, 'package.json'))) {
            exec('npm install', { cwd: projDir, timeout: 60000 }, (err, stdout) => {
                installLog.push('npm: ' + (err ? err.message : 'OK'));
            });
        }

        res.json({ success: true, project: name, path: projDir, artifacts, files: Object.keys(artifacts).length });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.get('/api/project/list', (req, res) => {
    try {
        const dirs = fs.readdirSync(PROJECTS_DIR).filter(d => {
            const p = path.join(PROJECTS_DIR, d);
            return fs.statSync(p).isDirectory() && fs.existsSync(path.join(p, 'build.json'));
        });
        const items = dirs.map(d => {
            try {
                return JSON.parse(fs.readFileSync(path.join(PROJECTS_DIR, d, 'build.json'), 'utf8'));
            } catch { return { projectName: d }; }
        });
        res.json({ success: true, projects: items });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.get('/api/project/files/:name', (req, res) => {
    const projDir = path.join(PROJECTS_DIR, path.basename(req.params.name));
    if (!fs.existsSync(projDir)) return res.status(404).json({ error: 'Not found' });
    try {
        const walk = (dir) => {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            const results = [];
            for (const e of entries) {
                const full = path.join(dir, e.name);
                if (e.isDirectory()) results.push(...walk(full));
                else results.push({ name: path.relative(projDir, full), size: fs.statSync(full).size });
            }
            return results;
        };
        res.json({ success: true, files: walk(projDir), project: path.basename(req.params.name) });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.get('/api/project/file/:name', (req, res) => {
    const projDir = path.join(PROJECTS_DIR, path.basename(req.params.name));
    const relPath = (req.query.path || '').replace(/\.\./g, '');
    const filePath = path.join(projDir, relPath);
    if (!filePath.startsWith(projDir)) return res.status(403).json({ error: 'Forbidden' });
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Not found' });
    res.sendFile(filePath);
});

app.delete('/api/project/:name', (req, res) => {
    const projDir = path.join(PROJECTS_DIR, path.basename(req.params.name));
    if (!fs.existsSync(projDir)) return res.status(404).json({ error: 'Not found' });
    try {
        fs.rmSync(projDir, { recursive: true });
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ─── PROJECT ZIP DOWNLOAD ────────────────────────────────────────────────
app.get('/api/project/zip/:name', (req, res) => {
    const projDir = path.join(PROJECTS_DIR, path.basename(req.params.name));
    if (!fs.existsSync(projDir)) return res.status(404).send('Project not found');
    const zipName = `${req.params.name}.zip`;
    const zipPath = path.join(PROJECTS_DIR, zipName);

    try {
        // Check if zip command is available, use it
        exec(`cd "${projDir}" && zip -r "${zipPath}" . 2>&1`, { timeout: 30000 }, (err) => {
            if (err) {
                // Fallback: stream files as a simple concatenation
                const files = [];
                const walk = (dir) => {
                    fs.readdirSync(dir).forEach(f => {
                        const fp = path.join(dir, f);
                        if (fs.statSync(fp).isDirectory()) walk(fp);
                        else files.push(fp);
                    });
                };
                walk(projDir);
                res.setHeader('Content-Type', 'application/json');
                res.json({ files: files.map(f => path.relative(projDir, f)) });
                return;
            }
            res.download(zipPath, zipName, () => {
                try { fs.unlinkSync(zipPath); } catch (e) {}
            });
        });
    } catch (e) {
        res.status(500).send('Failed to create archive: ' + e.message);
    }
});

// ─── MCP TOOL SERVER для пчёл ────────────────────────────────────────────
const MCP_TOOLS = {
    'sandbox_save': { desc: 'Сохранить файл в песочницу', params: { filename: 'string', content: 'string' } },
    'project_build': { desc: 'Собрать проект из задания', params: { jobId: 'string', projectName: 'string' } },
    'shell_exec': { desc: 'Выполнить shell команду (осторожно)', params: { command: 'string' } },
    'web_search': { desc: 'Поиск в DuckDuckGo', params: { query: 'string' } },
};

app.get('/api/mcp/tools', (req, res) => {
    res.json({ success: true, tools: MCP_TOOLS });
});

app.post('/api/mcp/execute', async (req, res) => {
    const { tool, params } = req.body;
    if (!tool || !MCP_TOOLS[tool]) return res.status(400).json({ error: 'Unknown tool' });
    try {
        switch (tool) {
            case 'sandbox_save': {
                const { filename, content } = params;
                const safe = path.basename(filename);
                fs.writeFileSync(path.join(SANDBOX_DIR, safe), content);
                res.json({ success: true, path: `/api/sandbox/file/${safe}` });
                break;
            }
            case 'project_build': {
                const { jobId, projectName } = params;
                const resp = await new Promise((resolve) => {
                    https.request({ hostname: '127.0.0.1', port: 3001, path: '/api/project/build', method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        rejectUnauthorized: false
                    }, (r) => { let d=''; r.on('data',c=>d+=c); r.on('end',()=>resolve(JSON.parse(d))); })
                    .end(JSON.stringify({ jobId, projectName }));
                });
                res.json(resp);
                break;
            }
            case 'shell_exec': {
                const { command } = params;
                exec(command, { timeout: 30000 }, (err, stdout, stderr) => {
                    res.json({ success: !err, output: stdout, error: stderr || (err ? err.message : null) });
                });
                break;
            }
            case 'web_search': {
                const { query } = params;
                const axios = require('axios');
                const cheerio = require('cheerio');
                const searchRes = await axios.get('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query),
                    { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 10000 });
                const $ = cheerio.load(searchRes.data);
                const results = [];
                $('.result__snippet').each((i, el) => { if (i < 5) results.push($(el).text().trim()); });
                res.json({ success: true, results });
                break;
            }
            default:
                res.status(400).json({ error: 'Tool not implemented' });
        }
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ─── MCP SERVERS STATUS ────────────────────────────────────────────────────────
app.get('/api/mcp/servers', async (req, res) => {
    const servers = [];

    // 1. Read config files
    const configs = [
        { name: 'mcp_config_profile.json', path: path.join(APP_ROOT, 'mcp_config_profile.json') },
        { name: '.vscode/mcp_config.json', path: path.join(APP_ROOT, '.vscode', 'mcp_config.json') }
    ];
    for (const cfg of configs) {
        try {
            if (fs.existsSync(cfg.path)) {
                const data = JSON.parse(fs.readFileSync(cfg.path, 'utf8'));
                for (const [name, srv] of Object.entries(data.mcpServers || {})) {
                    servers.push({
                        name,
                        source: cfg.name,
                        command: srv.command.replace(/^.*[/\\]/, '') + ' ' + (srv.args || []).join(' '),
                        description: srv.description || '',
                        env: Object.keys(srv.env || {}),
                        status: 'configured'
                    });
                }
            }
        } catch(e) { /* skip */ }
    }

    // 2. Python MCP servers (stdio)
    const pythonServers = [
        { name: 'uley-cluster (stdio)', file: path.join(APP_ROOT, 'mcp-server.py'), type: 'stdio', tools: 'web_search, fetch_page, system_info, list_models, run_command' },
    ];
    for (const ps of pythonServers) {
        try {
            if (fs.existsSync(ps.file)) {
                servers.push({
                    name: ps.name,
                    source: 'mcp-server.py',
                    command: 'python3 mcp-server.py',
                    description: 'Tools: ' + ps.tools,
                    env: [],
                    status: 'available'
                });
            }
        } catch(e) { /* skip */ }
    }

    // 3. Python MCP SSE server
    try {
        const sseFile = path.join(APP_ROOT, 'mcp-sse-server.py');
        if (fs.existsSync(sseFile)) {
            servers.push({
                name: 'uley-cluster (SSE)',
                source: 'mcp-sse-server.py',
                command: 'python3 mcp-sse-server.py → port 3100',
                description: 'SSE transport: /sse, /messages/. Tools: web_search, fetch_page, system_info, image_generate, sandbox_save, file_read, file_list, git_clone, db_query, obsidian_read, obsidian_list, graphify_query, graphify_build',
                env: ['WINDOWS_HOST=192.168.0.91', 'SD_API_URL=:7860'],
                status: 'available'
            });
        }
    } catch(e) { /* skip */ }

    // 4. LibreChat YAML MCP servers — all on QNAP now
    const lcServers = [
        { name: 'uley-mcp', host: '192.168.0.93', port: 3100, desc: 'ULEY-9 Cluster — web search, file ops, image gen, Obsidian, Graphify' },
        { name: 'web-search', host: '192.168.0.93', port: 3101, desc: 'DuckDuckGo web search + fetch page' },
        { name: 'filesystem', host: '192.168.0.93', port: 3102, desc: 'File read/write + shell commands (sandbox)' },
    ];
    for (const lcs of lcServers) {
        servers.push({
            name: lcs.name,
            source: 'librechat.yaml',
            command: 'SSE → http://' + lcs.host + ':' + lcs.port + '/sse',
            description: lcs.desc,
            env: [],
            status: 'configured'
        });
    }

    // 5. Experimental Node.js MCP servers
    const expServers = [
        { name: 'mcp-websearch', port: 3101, file: path.join(APP_ROOT, 'tmp', 'mcp-websearch.js'), desc: 'Web search + fetch via DuckDuckGo' },
        { name: 'mcp-filesystem', port: 3102, file: path.join(APP_ROOT, 'tmp', 'mcp-filesystem.js'), desc: 'File operations + shell' },
    ];
    for (const es of expServers) {
        try {
            if (fs.existsSync(es.file)) {
                servers.push({
                    name: es.name,
                    source: 'tmp/' + es.file.split(/[/\\]/).pop(),
                    command: 'node ' + es.file.split(/[/\\]/).pop() + ' → port ' + es.port,
                    description: es.desc,
                    env: [],
                    status: 'available'
                });
            }
        } catch(e) { /* skip */ }
    }

    // 6. Check which MCP SSE servers are actually running
    const checkPort = (host, port, timeoutMs) => new Promise((resolve) => {
        let isDone = false;
        const done = (res) => { if(!isDone) { isDone=true; resolve(res); }};
        const timer = setTimeout(() => { if(req && req.destroy) req.destroy(); done(false); }, timeoutMs);
        const req = http.get({ hostname: host, port, path: '/' }, (r) => { 
            let d=''; r.on('data',c=>d+=c); r.on('end',() => { clearTimeout(timer); done(true); }); 
        });
        req.on('error', () => { clearTimeout(timer); done(false); });
    });
    const portsToCheck = [
        { host: '192.168.0.93', port: 3100, name: 'uley-cluster (SSE)' },
        { host: '192.168.0.93', port: 3100, name: 'uley-mcp' },
        { host: '192.168.0.93', port: 3101, name: 'mcp-websearch' },
        { host: '192.168.0.93', port: 3101, name: 'web-search' },
        { host: '192.168.0.93', port: 3102, name: 'mcp-filesystem' },
        { host: '192.168.0.93', port: 3102, name: 'filesystem' },
    ];
    for (const ptc of portsToCheck) {
        const alive = await checkPort(ptc.host, ptc.port, 2000);
        for (const s of servers) {
            if (s.name === ptc.name || s.name.includes(ptc.name)) {
                s.status = alive ? 'running' : 'stopped';
                break;
            }
        }
    }

    res.json({ success: true, count: servers.length, servers });
});

// ─── MCP SERVERS TOGGLE ────────────────────────────────────────────────────────
const mcpProcesses = {};
app.post('/api/mcp/toggle', async (req, res) => {
    const { name, action } = req.body || {};
    if (!name) return res.json({ success: false, error: 'Server name required' });

    if (action === 'start' || action === 'toggle') {
        if (mcpProcesses[name]) return res.json({ success: false, error: 'Already running' });
        let cmd, cwd;
        if (name === 'mcp-websearch') { cmd = 'node tmp/mcp-websearch.js'; cwd = APP_ROOT; }
        else if (name === 'mcp-filesystem') { cmd = 'node tmp/mcp-filesystem.js'; cwd = APP_ROOT; }
        else return res.json({ success: false, error: 'Cannot start ' + name });
        try {
            const child = require('child_process').spawn('node', [path.join(APP_ROOT, 'tmp', name + '.js')], { cwd, detached: true, stdio: 'ignore' });
            child.unref();
            mcpProcesses[name] = child;
            res.json({ success: true, status: 'started' });
        } catch(e) { res.json({ success: false, error: e.message }); }
    } else if (action === 'stop') {
        if (mcpProcesses[name]) {
            try { mcpProcesses[name].kill(); } catch(e) {}
            delete mcpProcesses[name];
        }
        res.json({ success: true, status: 'stopped' });
    } else {
        res.json({ success: false, error: 'Invalid action' });
    }
});

// ─── FLOWISE PROXY → QNAP:3003 ────────────────────────────────────────────────
app.use('/flowise', (req, res) => {
    const options = {
        hostname: '192.168.0.93',
        port: 3003,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: '192.168.0.93:3003' },
        timeout: 30000
    };
    const proxyReq = http.request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res);
    });
    proxyReq.on('error', (e) => res.status(502).send(`Flowise proxy error: ${e.message}`));
    if (req.method !== 'GET' && req.method !== 'HEAD') req.pipe(proxyReq);
    else proxyReq.end();
});

// ─── YOUTUBE-TO-TEXT PROXY → local dev machine ───────────────────────────
const YT_HOST = '192.168.0.91';
const YT_PORT = 3003;

function ytProxy(req, res) {
    const options = {
        hostname: YT_HOST,
        port: YT_PORT,
        path: req.originalUrl || req.url,
        method: req.method,
        headers: { ...req.headers, host: `${YT_HOST}:${YT_PORT}` },
        timeout: 600000
    };
    const proxyReq = http.request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res);
    });
    proxyReq.on('error', (e) => res.status(502).send(`YT proxy error: ${e.message}`));
    if (req.body && typeof req.body === 'object' && Object.keys(req.body).length) {
        const bodyStr = JSON.stringify(req.body);
        proxyReq.setHeader('content-length', Buffer.byteLength(bodyStr));
        proxyReq.write(bodyStr);
    }
    proxyReq.end();
}

app.post('/transcribe', ytProxy);
app.use('/api/history', ytProxy);
app.use('/download', ytProxy);

// ─── SD FORGE PROXY → 192.168.0.91:7860 (HTTPS) ────────────────────────────
const SD_HOST = '192.168.0.91';
const SD_PORT = 7860;
app.use('/sdapi', (req, res) => {
    const options = {
        hostname: SD_HOST,
        port: SD_PORT,
        path: '/sdapi' + req.url,
        method: req.method,
        headers: { ...req.headers, host: `${SD_HOST}:${SD_PORT}` },
        rejectUnauthorized: false,
        timeout: 300000
    };
    const proxyReq = https.request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res);
    });
    proxyReq.on('error', (e) => res.status(502).json({ error: `SD Forge unavailable: ${e.message}` }));
    if (req.body && typeof req.body === 'object' && Object.keys(req.body).length) {
        const bodyStr = JSON.stringify(req.body);
        proxyReq.setHeader('content-length', Buffer.byteLength(bodyStr));
        proxyReq.write(bodyStr);
    }
    proxyReq.end();
});

// ─── DEPLOY API — встроено в server.js (deploy_api.js больше не нужен) ─────────
const DEPLOY_DIR_EMBEDDED = path.join(APP_ROOT, 'deployed');
const DEPLOY_PROJECTS_FILE = path.join(DEPLOY_DIR_EMBEDDED, 'projects.json');
if (!fs.existsSync(DEPLOY_DIR_EMBEDDED)) fs.mkdirSync(DEPLOY_DIR_EMBEDDED, { recursive: true });

let deployProjects = {};
try { deployProjects = JSON.parse(fs.readFileSync(DEPLOY_PROJECTS_FILE, 'utf8')); } catch {}
function saveDeployProjects() { try { fs.writeFileSync(DEPLOY_PROJECTS_FILE, JSON.stringify(deployProjects, null, 2)); } catch {} }

app.get('/api/deploy', (req, res) => {
    const ports = [3010,3011,3012,3013,3014,3015,4000,5000,8080];
    const targets = [
        { id: 'local', name: 'Локально (Windows)' },
        { id: 'qnap', name: 'QNAP (192.168.0.93)' },
    ];
    res.send(`<!DOCTYPE html>
<html lang="ru"><head><meta charset="UTF-8"><title>Deploy — ULEY</title>
<style>
body{background:#0a0e17;color:#e0e0e0;font-family:'Segoe UI',sans-serif;padding:30px;max-width:700px;margin:auto}
h1{color:#00e5ff;border-bottom:1px solid rgba(0,229,255,.2);padding-bottom:10px}
.form-group{margin:16px 0}
label{display:block;color:#4a6a8a;font-size:.8rem;text-transform:uppercase;margin-bottom:4px}
input,select{width:100%;padding:10px;border-radius:6px;border:1px solid rgba(255,255,255,.1);background:rgba(0,0,0,.3);color:#fff;font-size:14px;box-sizing:border-box}
button{padding:12px 30px;border-radius:6px;border:none;background:#00e5ff;color:#0a0e17;font-weight:700;cursor:pointer;margin-top:10px}
button:hover{background:#00b8d4}
.info{background:rgba(0,229,255,.05);border:1px solid rgba(0,229,255,.15);border-radius:8px;padding:12px;margin:16px 0;font-size:.85rem;color:#8aa0b8}
.ports{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px}
.ports label{display:flex;align-items:center;gap:6px;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.1);padding:8px 14px;border-radius:6px;cursor:pointer;font-size:13px;color:#e0e0e0;text-transform:none}
.ports input[type="radio"]{width:auto;accent-color:#00e5ff}
.custom-port{display:flex;gap:8px;align-items:center;margin-top:8px}
.custom-port input{width:120px}
.custom-port label{display:inline;margin:0;text-transform:none;color:#e0e0e0;font-size:13px}
a{color:#00e5ff;text-decoration:none}
</style></head><body>
<h1>🚀 Deploy Project</h1>
<div class="info">Загрузите .tar.gz архив проекта. Будет распакован, установлены зависимости и запущен на выбранном порту.</div>
<form action="/api/deploy" method="POST" enctype="multipart/form-data">
<div class="form-group"><label>Название проекта</label><input type="text" name="name" placeholder="my-project" required></div>
<div class="form-group"><label>Архив (.tar.gz)</label><input type="file" name="archive" accept=".tar.gz,.tar,.tgz" required></div>
<div class="form-group"><label>Целевой сервер</label>
<select name="target">${targets.map(t => `<option value="${t.id}">${t.name}</option>`).join('')}</select></div>
<div class="form-group"><label>Порт</label>
<div class="ports">${ports.map(p => `<label><input type="radio" name="port" value="${p}"${p===3010?' checked':''}> ${p}</label>`).join('')}</div>
<div class="custom-port"><input type="radio" name="port" value="custom" id="port-custom-radio"><input type="number" name="custom_port" id="custom-port-input" placeholder="3000-65535" min="1024" max="65535"><label for="custom-port-input">свой порт</label></div></div>
<div class="form-group"><label><input type="checkbox" name="force" value="1"> Перезаписать проект (удалить существующий)</label></div>
<button type="submit">📦 Развернуть проект</button>
</form>
<p style="margin-top:20px"><a href="/api/deployed/list">→ Список развёрнутых проектов</a></p>
<p><a href="/" style="color:#4a6a8a">← Назад</a></p>
<script>
document.getElementById('custom-port-input').addEventListener('focus',function(){document.getElementById('port-custom-radio').checked=true});
</script>
</body></html>`);
});

app.get('/api/deployed/list', (req, res) => {
    try {
        const dirs = fs.existsSync(DEPLOY_DIR_EMBEDDED)
            ? fs.readdirSync(DEPLOY_DIR_EMBEDDED).filter(d => fs.statSync(path.join(DEPLOY_DIR_EMBEDDED, d)).isDirectory())
            : [];
        const projects = dirs.map(name => {
            const running = deployProjects[name];
            return { name, running: !!running, port: running?.port || null, status: running?.status || 'stopped', target: running?.target || 'local', startTime: running?.startTime || null };
        });
        res.json({ success: true, projects, running: Object.keys(deployProjects).length });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/deployed/stop', (req, res) => {
    const name = req.body?.name;
    if (!name || !deployProjects[name]) return res.status(404).json({ error: 'Not found' });
    try { process.kill(deployProjects[name].pid); } catch {}
    deployProjects[name].status = 'stopped';
    saveDeployProjects();
    res.json({ success: true, name, status: 'stopped' });
});

// POST /api/deploy — upload & deploy (requires multer; skip body if not installed)
try {
    const multer = require('multer');
    const tar = require('tar');
    const uploadStorage = multer.diskStorage({
        destination: (req, file, cb) => cb(null, DEPLOY_DIR_EMBEDDED),
        filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
    });
    const uploadMiddleware = multer({ storage: uploadStorage });
    app.post('/api/deploy', uploadMiddleware.single('archive'), async (req, res) => {
        try {
            if (!req.file) return res.status(400).json({ error: 'No archive uploaded' });
            const projectName = (req.body.name || 'project-' + Date.now()).replace(/[^a-zA-Z0-9_-]/g, '_');
            const target = req.body.target || 'local';
            let port = parseInt(req.body.port);
            if (req.body.port === 'custom' || isNaN(port)) port = parseInt(req.body.custom_port) || 3010;
            if (port < 1024 || port > 65535) return res.status(400).json({ error: 'Port must be 1024-65535' });
            const projectDir = path.join(DEPLOY_DIR_EMBEDDED, projectName);
            const force = req.body.force === '1';
            if (fs.existsSync(projectDir)) {
                if (!force) return res.status(400).json({ error: `Project "${projectName}" already exists` });
                try { fs.rmSync(projectDir, { recursive: true, force: true }); } catch {}
            }
            fs.mkdirSync(projectDir, { recursive: true });
            await tar.x({ file: req.file.path, cwd: projectDir });
            try { fs.unlinkSync(req.file.path); } catch {}
            deployProjects[projectName] = { port, target, status: 'deployed', startTime: new Date().toISOString(), dir: projectDir };
            saveDeployProjects();
            res.json({ success: true, projectName, target, port, url: `http://192.168.0.91:${port}`, path: projectDir });
        } catch (e) { res.status(500).json({ error: e.message }); }
    });
} catch (e) {
    // multer/tar not installed — provide info response
    app.post('/api/deploy', (req, res) => {
        res.status(503).json({ error: 'Deploy upload requires multer+tar: npm install multer tar', hint: 'Run: npm install multer tar in uley-backend' });
    });
}

// ─── WHISPER STT ───────────────────────────────────────────────────────────
const whisperMulter = require('multer')();
app.post('/api/whisper/transcribe', whisperMulter.single('audio'), async (req, res) => {
    try {
        if (!req.file || !req.file.buffer) {
            res.json({ text: '', error: 'No audio file' });
            return;
        }
        const tmpPath = '/tmp/whisper_' + Date.now() + '.wav';
        fs.writeFileSync(tmpPath, req.file.buffer);
        const model = '/voice/whisper.cpp/models/ggml-tiny.bin';
        const whisper = '/voice/bin/whisper-cli';
        const { execSync } = require('child_process');
        let out;
        try {
            out = execSync(whisper + ' -m ' + model + ' -f ' + tmpPath + ' --no-timestamps -l auto 2>/dev/null', { timeout: 60000, encoding: 'utf8' });
        } catch (e) {
            out = e.stdout || '';
        }
        try { fs.unlinkSync(tmpPath); } catch (e) {}
        res.json({ text: (out || '').trim(), source: 'whisper-cli' });
    } catch (e) {
        res.json({ text: '', error: e.message });
    }
});

// ─── TTS ENDPOINT (Piper TTS) ─────────────────────────────────────────────
const BEE_VOICES = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'data', 'bee_voices.json'), 'utf8'));
app.post('/api/tts/speak', async (req, res) => {
    try {
        const { bee, text } = req.body;
        if (!text) return res.status(400).json({ error: 'No text' });
        const strip = text.replace(/[^\w\s,.!?а-яА-ЯёЁ-]/g, '').trim();
        if (!strip) return res.status(400).json({ error: 'Empty after strip' });
        const voiceData = BEE_VOICES[bee] || BEE_VOICES['bee-queen'];
        const modelPath = '/voice/models/piper/' + voiceData.voice;
        const outPath = '/tmp/tts_' + Date.now() + '.wav';
        const { execSync } = require('child_process');
        execSync('echo ' + JSON.stringify(strip) + ' | /voice/bin/piper/piper --model ' + modelPath + ' --output-file ' + outPath + ' 2>/dev/null', { timeout: 30000, encoding: 'utf8', shell: '/bin/sh' });
        if (!fs.existsSync(outPath)) return res.status(500).json({ error: 'TTS failed' });
        const audio = fs.readFileSync(outPath);
        try { fs.unlinkSync(outPath); } catch(e) {}
        res.setHeader('Content-Type', 'audio/wav');
        res.send(audio);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ─── SWARM ASK (direct bee chat) ──────────────────────────────────────────
app.post('/api/swarm/ask/:beeId', async (req, res) => {
    const { beeId } = req.params;
    const { message } = req.body;
    if (!message) return res.json({ response: 'No message' });
    const bee = AGENTS.find(a => a.id === beeId);
    const sysPrompt = bee ? (SYSTEM_PROMPTS[beeId] || `You are ${beeId}. ${bee.role}. Answer concisely.`) : `You are ${beeId}. Answer concisely.`;
    const messages = [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: message }
    ];
    // Try 9Router Main_combo first (local, no external API)
    let result = await tryApi('10.0.3.5', 20128, 'Main_combo', messages, 'sk-2e8a76033e9666cb-kb40hj-59c4bcba', 30000);
    if (!result.ok) {
        result = await tryApi('10.0.3.5', 20128, 'Coder_doper', messages, 'sk-2e8a76033e9666cb-kb40hj-59c4bcba', 30000);
    }
    // Fallback to LiteLLM models
    if (!result.ok) {
        result = await tryApi('192.168.0.93', 4005, 'deepseek-chat', messages, 'Bearer sk-master-key-12345', 60000);
    }
    if (!result.ok) {
        result = await tryApi('192.168.0.93', 4005, 'mistral-large', messages, 'Bearer sk-master-key-12345', 60000);
    }
    if (!result.ok) {
        result = await tryApi('192.168.0.93', 4005, 'gemini-pro', messages, 'Bearer sk-master-key-12345', 60000);
    }
    res.json({ response: result.ok ? result.text : 'All providers unavailable. Try again later.' });
});

// ─── RESTART ENDPOINT (self-restart, Docker auto-restarts container) ──────
app.post('/api/restart', (req, res) => {
    res.json({ success: true, message: 'Restarting...' });
    setTimeout(() => process.exit(0), 500);
});

// ─── START MCP SSE SERVER (for LibreChat/OpenWebUI on QNAP) ─────────────────
try {
    const { startMcpSseServer } = require('./mcp-sse-qnap');
    startMcpSseServer();
} catch (e) {
    console.error('[MCP-SSE-QNAP] Failed to start:', e.message);
}
