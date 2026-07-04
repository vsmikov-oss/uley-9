import { Injectable } from '@nestjs/common';

@Injectable()
export class AiService {
  private apiUrl = 'http://192.168.0.93:4005/v1/chat/completions';
  private apiKey = 'sk-master-key-12345'; 

  async askAgent(agentName: string, userPrompt: string) {
    const modelId = agentName.replace('@', '');
    console.log(`[ULEY-9] 📡 Запрос к агенту: ${modelId}`);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 300000); 

    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: 'user', content: userPrompt }],
          stream: false
        })
      });

      clearTimeout(timeout);
      const data = await response.json();
      
      if (!response.ok) {
        console.error(`[ULEY-9] ❌ Ошибка:`, data);
        return `Ошибка: ${response.status}`;
      }

      console.log(`[ULEY-9] ✅ Ответ от ${modelId} получен!`);
      return data.choices[0].message.content;

    } catch (e: any) {
      clearTimeout(timeout);
      return `Сбой: ${e.message}`;
    }
  }
}