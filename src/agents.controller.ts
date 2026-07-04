import { Controller, Get } from '@nestjs/common';

@Controller('api/agents')
export class AgentsController {
  @Get()
  getAgentsStatus() {
    return [
      { id: 1, name: '@Архитектор', role: 'Стратег', status: 'online', avatar: '/screen.png' },
      { id: 2, name: '@Кодер', role: 'Исполнитель', status: 'busy', avatar: '/screen.png' },
      { id: 3, name: '@Пират', role: 'Душа Роя', status: 'online', avatar: '/screen.png' }
    ];
  }
}