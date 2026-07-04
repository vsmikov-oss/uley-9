const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { CallToolRequestSchema, ListToolsRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
const https = require('https');

const server = new Server(
  { name: "stitch-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

const TOOLS = [
    { name: "ask_gemini", description: "Задать вопрос Gemini Cluster." },
    { name: "ask_deepseek", description: "Задать вопрос DeepSeek Coder." },
    { name: "ask_deepseek_r1", description: "Задать вопрос DeepSeek R1 (локально)." },
    { name: "ask_openai", description: "Задать вопрос ChatGPT (OpenAI)." },
    { name: "ask_claude", description: "Задать вопрос Claude (Anthropic)." },
    { name: "ask_mistral", description: "Задать вопрос Mistral." },
    { name: "ask_grok", description: "Задать вопрос Grok (xAI)." },
    { name: "ask_kimi", description: "Задать вопрос Kimi." }
];

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS.map(t => ({
      name: t.name,
      description: t.description,
      inputSchema: {
          type: "object",
          properties: { prompt: { type: "string" } },
          required: ["prompt"]
      }
  }))
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  
  const mapping = {
      "ask_gemini": "Gemini",
      "ask_deepseek": "Deepseek",
      "ask_deepseek_r1": "DeepSeek R1",
      "ask_openai": "ChatGPT (OpenAI)",
      "ask_claude": "Claude",
      "ask_mistral": "Mistral",
      "ask_grok": "Grok",
      "ask_kimi": "Kimi"
  };

  return new Promise((resolve) => {
    const payload = JSON.stringify({ agent: mapping[name], message: args.prompt });
    const req = https.request("https://192.168.0.93:3001/api/agents/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      rejectUnauthorized: false
    }, (res) => {
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => {
        try {
          const json = JSON.parse(data);
          const text = json.response || json.answer || json.error || "No response";
          resolve({ content: [{ type: "text", text: text }] });
        } catch (e) {
          resolve({ content: [{ type: "text", text: "Parse Error: " + data }] });
        }
      });
    });
    
    req.on("error", (e) => {
        resolve({ content: [{ type: "text", text: "Backend Offline (192.168.0.93:3001): " + e.message }] });
    });
    
    req.write(payload);
    req.end();
  });
});

const transport = new StdioServerTransport();
server.connect(transport).catch(console.error);
