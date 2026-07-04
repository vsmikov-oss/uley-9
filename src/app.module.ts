import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { AgentsController } from './agents/agents.controller'; // Твой контроллер
import { AiService } from './agents/ai.service'; // НОВЫЙ ИМПОРТ

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public'),
    }),
  ],
  controllers: [AgentsController], // Контроллер тут уже должен быть
  providers: [AiService], // ВОТ СЮДА ДОБАВЛЯЕМ СЕРВИС!
})
export class AppModule {}