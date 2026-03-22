/* eslint-disable no-console */
/**
 * Глобальный перехватчик console для автоматического перенаправления
 * всех console.log в профессиональную систему логирования
 * 
 * Это решение позволяет не переписывать весь существующий код,
 * а автоматически улучшить логирование во всем приложении
 */

import logger from '../services/logger';

class ConsoleInterceptor {
  constructor() {
    this.originalConsole = {
      log: console.log,
      warn: console.warn,
      error: console.error,
      info: console.info,
      debug: console.debug
    };
    
    this.isIntercepted = false;
  }

  /**
   * Извлекает контекст из stack trace для определения источника лога
   */
  getContext() {
    try {
      const stack = new Error().stack;
      const stackLines = stack.split('\n');
      
      // Ищем первую строку стека, которая не относится к этому файлу
      for (let i = 3; i < stackLines.length; i++) {
        const line = stackLines[i];
        if (line && !line.includes('consoleInterceptor.js') && !line.includes('logger.js')) {
          // Извлекаем имя файла
          const match = line.match(/\/([^/]+\.js)/);
          if (match) {
            return match[1].replace('.js', '');
          }
        }
      }
      
      return 'Unknown';
    } catch (error) {
      return 'Console';
    }
  }

  /**
   * Активирует перехват console методов
   */
  intercept() {
    if (this.isIntercepted) return;

    // КРИТИЧЕСКОЕ ИСПРАВЛЕНИЕ: Сохраняем оригинальные методы глобально
    window.originalConsole = this.originalConsole;

    // Перехватываем console.log
    console.log = (...args) => {
      const context = this.getContext();
      if (args.length === 1 && typeof args[0] === 'string') {
        logger.info(context, args[0]);
      } else {
        logger.info(context, args[0], args.slice(1));
      }
    };

    // Перехватываем console.warn
    console.warn = (...args) => {
      const context = this.getContext();
      if (args.length === 1 && typeof args[0] === 'string') {
        logger.warn(context, args[0]);
      } else {
        logger.warn(context, args[0], args.slice(1));
      }
    };

    // Перехватываем console.error
    console.error = (...args) => {
      const context = this.getContext();
      if (args.length === 1 && typeof args[0] === 'string') {
        logger.error(context, args[0]);
      } else {
        logger.error(context, args[0], args.slice(1));
      }
    };

    // Перехватываем console.info
    console.info = (...args) => {
      const context = this.getContext();
      if (args.length === 1 && typeof args[0] === 'string') {
        logger.info(context, args[0]);
      } else {
        logger.info(context, args[0], args.slice(1));
      }
    };

    // Перехватываем console.debug
    console.debug = (...args) => {
      const context = this.getContext();
      if (args.length === 1 && typeof args[0] === 'string') {
        logger.debug(context, args[0]);
      } else {
        logger.debug(context, args[0], args.slice(1));
      }
    };

    this.isIntercepted = true;
    // Используем оригинальный console чтобы избежать рекурсии при логировании инициализации
    this.originalConsole.log('✅ [ConsoleInterceptor] Console methods intercepted and redirected to logger');
  }

  /**
   * Восстанавливает оригинальные console методы
   */
  restore() {
    if (!this.isIntercepted) return;

    console.log = this.originalConsole.log;
    console.warn = this.originalConsole.warn;
    console.error = this.originalConsole.error;
    console.info = this.originalConsole.info;
    console.debug = this.originalConsole.debug;

    this.isIntercepted = false;
    this.originalConsole.log('✅ [ConsoleInterceptor] Original console methods restored');
  }

  /**
   * Активирует перехват только в production или при включенном DEBUG
   */
  conditionalIntercept() {
    const shouldIntercept = 
      process.env.NODE_ENV === 'production' || 
      process.env.REACT_APP_INTERCEPT_CONSOLE === 'true';

    if (shouldIntercept) {
      this.intercept();
    }
  }
}

// Создаем singleton instance
const consoleInterceptor = new ConsoleInterceptor();

export default consoleInterceptor;
