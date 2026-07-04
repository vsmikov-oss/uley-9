const fs = require('fs');
const path = require('path');

const skillsFile = path.join(__dirname, '..', 'public', 'skills.txt');
const manifestFile = path.join(__dirname, '..', 'data', 'agents_manifest.json');

if (fs.existsSync(skillsFile)) {
    const skills = fs.readFileSync(skillsFile, 'utf8').split('\n').map(s => s.trim()).filter(s => s);
    
    const manifest = {
        "deepseek-search": [],
        "bee-queen": skills, // Queen gets all skills
        "bee-architect": [],
        "bee-coder": [],
        "bee-designer": [],
        "bee-stylist": [],
        "bee-seo": [],
        "bee-writer": [],
        "bee-analyst": [],
        "bee-secretary": [],
        "bee-guard": [],
        "bee-critic": []
    };

    const searchKeywords = ['search', 'find', 'web', 'scrap', 'crawl', 'info', 'get', 'api', 'browser', 'google', 'bing', 'yandex', 'scrape', 'fetch', 'extract', 'query'];
    const architectKeywords = ['architect', 'design', 'system', 'db', 'dbms', 'database', 'api', 'rest', 'graphql', 'structure', 'pattern', 'diagram', 'uml', 'schema', 'model', 'workflow', 'orchestrat'];
    const coderKeywords = ['code', 'dev', 'js', 'py', 'react', 'node', 'app', 'script', 'sql', 'bot', 'git', 'flutter', 'dart', 'rust', 'go', 'c++', 'c#', 'java', 'php', 'typescript', 'frontend', 'backend', 'program'];
    const designerKeywords = ['ui', 'ux', 'figma', 'layout', 'responsive', 'mobile', 'interface', 'component', 'tailwind', 'bootstrap', 'flexbox', 'grid', 'wireframe', 'prototype'];
    const stylistKeywords = ['style', 'css', 'sass', 'less', 'theme', 'color', 'palette', 'font', 'typography', 'animation', 'transition', 'darkmode', 'tokens', 'variables'];
    const seoKeywords = ['seo', 'keyword', 'rank', 'traffic', 'optimization', 'sem', 'sitemap', 'google console', 'yandex metrika'];
    const writerKeywords = ['write', 'copywrit', 'text', 'content', 'word', 'marketing', 'article', 'blog', 'readme', 'documentation', 'doc', 'tutorial'];
    const analystKeywords = ['data', 'analys', 'log', 'metric', 'report', 'audit', 'check', 'market', 'track', 'statistic', 'excel', 'pandas', 'numpy', 'math', 'finance', 'stock', 'chart', 'plot', 'bi'];
    const secretaryKeywords = ['secretary', 'schedule', 'meeting', 'calendar', 'email', 'organize', 'summary', 'notes', 'agenda', 'task', 'todo'];
    const guardKeywords = ['security', 'guard', 'auth', 'crypt', 'hash', 'token', 'jwt', 'ssl', 'ssh', 'firewall', 'permission', 'cors', 'owasp', 'xss', 'csrf', 'vuln', 'protect'];
    const criticKeywords = ['test', 'qa', 'jest', 'mocha', 'cypress', 'playwright', 'unit', 'e2e', 'critic', 'review', 'audit', 'eslint', 'lint', 'prettier', 'bug', 'fix', 'error', 'assert'];

    skills.forEach(s => {
        const lower = s.toLowerCase();
        
        let assigned = false;
        if (searchKeywords.some(k => lower.includes(k))) { manifest['deepseek-search'].push(s); assigned = true; }
        if (architectKeywords.some(k => lower.includes(k))) { manifest['bee-architect'].push(s); assigned = true; }
        if (coderKeywords.some(k => lower.includes(k))) { manifest['bee-coder'].push(s); assigned = true; }
        if (designerKeywords.some(k => lower.includes(k))) { manifest['bee-designer'].push(s); assigned = true; }
        if (stylistKeywords.some(k => lower.includes(k))) { manifest['bee-stylist'].push(s); assigned = true; }
        if (seoKeywords.some(k => lower.includes(k))) { manifest['bee-seo'].push(s); assigned = true; }
        if (writerKeywords.some(k => lower.includes(k))) { manifest['bee-writer'].push(s); assigned = true; }
        if (analystKeywords.some(k => lower.includes(k))) { manifest['bee-analyst'].push(s); assigned = true; }
        if (secretaryKeywords.some(k => lower.includes(k))) { manifest['bee-secretary'].push(s); assigned = true; }
        if (guardKeywords.some(k => lower.includes(k))) { manifest['bee-guard'].push(s); assigned = true; }
        if (criticKeywords.some(k => lower.includes(k))) { manifest['bee-critic'].push(s); assigned = true; }
        
        // If not matched, default to bee-coder so no skills are lost
        if (!assigned) {
            manifest['bee-coder'].push(s);
        }
    });

    // Make sure data folder exists
    const dataDir = path.dirname(manifestFile);
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }

    fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 4));
    console.log(`Successfully categorized ${skills.length} skills across all 12 agents.`);
    
    // Print stats
    Object.keys(manifest).forEach(agent => {
        console.log(` - ${agent}: ${manifest[agent].length} skills`);
    });
} else {
    console.error('Skills file not found at ' + skillsFile);
}
