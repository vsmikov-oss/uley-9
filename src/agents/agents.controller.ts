import { Controller, Get, Post, Body } from '@nestjs/common';
import { AiService } from './ai.service';

@Controller('api/agents')
export class AgentsController {
  constructor(private readonly aiService: AiService) {}

  @Get()
  getAgentsStatus() {
    return [
      { id: 1, name: '@Архитектор', role: 'Стратег', status: 'online', avatar: '/screen.png' },
      { id: 2, name: '@Кодер', role: 'Исполнитель', status: 'busy', avatar: '/screen.png' },
      { id: 3, name: '@Пират', role: 'Душа Роя', status: 'online', avatar: '/screen.png' },
      { id: 4, name: '@Тестировщик', role: 'Глаз Роя', status: 'online', avatar: '/screen.png' },
      { id: 5, name: '@Интегратор', role: 'Связист', status: 'online', avatar: '/screen.png' },
      { id: 6, name: '@Секретарь', role: 'Память Роя', status: 'online', avatar: '/screen.png' },
      { id: 7, name: '@Оптимизатор', role: 'Вес Роя', status: 'online', avatar: '/screen.png' },
      { id: 8, name: '@СБ', role: 'Щит Роя', status: 'online', avatar: '/screen.png' },
      { id: 9, name: '@ML-инженер', role: 'Нейро-Тренер', status: 'online', avatar: '/screen.png' }
    ];
  }

  @Post('chat')
  async chatWithAgent(@Body() body: { agent: string, message: string }) {
    const answer = await this.aiService.askAgent(body.agent, body.message);
    return { answer };
  }
}