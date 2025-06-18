/**
 * Профессиональная система логирования для Euro Lottery
 * Поддерживает уровни логирования, форматирование и отключение в production
 */

class Logger {
  constructor() {
    this.isDevelopment = process.env.NODE_ENV === 'development';
    this.isDebugEnabled = this.isDevelopment || process.env.REACT_APP_DEBUG === 'true';
    this.logLevel = process.env.REACT_APP_LOG_LEVEL || 'info';
    
    // Уровни логирования (чем больше число, тем важнее)
    this.levels = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3
    };
    
    this.currentLevel = this.levels[this.logLevel] || this.levels.info;
  }

  /**
   * Форматирует сообщение с timestamp и контекстом
   */
  formatMessage(level, context, message, data = null) {
    const timestamp = new Date().toISOString();
    const emoji = this.getEmoji(level);
    const formattedMessage = `${emoji} [${timestamp}] [${context}] ${message}`;
    
    return { formattedMessage, data };
  }

  /**
   * Получает эмодзи для уровня логирования
   */
  getEmoji(level) {
    const emojis = {
      debug: '🔍',
      info: 'ℹ️',
      warn: '⚠️',
      error: '❌'
    };
    return emojis[level] || 'ℹ️';
  }

  /**
   * Проверяет, должно ли сообщение быть залогировано
   */
  shouldLog(level) {
    return this.levels[level] >= this.currentLevel;
  }

  /**
   * Основная функция логирования
   */
  log(level, context, message, data = null) {
    // В production логируем только warn и error
    if (!this.isDevelopment && this.levels[level] < this.levels.warn) {
      return;
    }

    if (!this.shouldLog(level)) {
      return;
    }

    const { formattedMessage, data: logData } = this.formatMessage(level, context, message, data);

    // ИСПРАВЛЕНИЕ: Используем оригинальные console методы для предотвращения рекурсии
    const originalConsole = window.originalConsole || console;
    const consoleMethod = {
      debug: 'debug',
      info: 'log',
      warn: 'warn',
      error: 'error'
    }[level] || 'log';

    // Логируем с данными если есть
    if (logData) {
      originalConsole[consoleMethod](formattedMessage, logData);
    } else {
      originalConsole[consoleMethod](formattedMessage);
    }

    // В production отправляем критические ошибки в систему мониторинга
    if (!this.isDevelopment && level === 'error') {
      this.sendToMonitoring(context, message, data);
    }
  }

  /**
   * Отправка критических ошибок в систему мониторинга (заглушка)
   */
  sendToMonitoring(context, message, data) {
    // Здесь можно интегрировать Sentry, LogRocket или другую систему
    // Используем оригинальный console чтобы избежать рекурсии
    const originalConsole = window.originalConsole || console;
    originalConsole.warn('🚨 Critical error detected and should be sent to monitoring system', {context, message, data});
  }

  // Удобные методы для разных уровней
  debug(context, message, data) {
    this.log('debug', context, message, data);
  }

  info(context, message, data) {
    this.log('info', context, message, data);
  }

  warn(context, message, data) {
    this.log('warn', context, message, data);
  }

  error(context, message, data) {
    this.log('error', context, message, data);
  }

  // Специальные методы для Dashboard
  dashboardInfo(message, data) {
    this.info('Dashboard', message, data);
  }

  dashboardWarn(message, data) {
    this.warn('Dashboard', message, data);
  }

  dashboardError(message, data) {
    this.error('Dashboard', message, data);
  }

  // Методы для WebSocket
  websocketInfo(message, data) {
    this.info('WebSocket', message, data);
  }

  websocketError(message, data) {
    this.error('WebSocket', message, data);
  }

  // Методы для API
  apiInfo(message, data) {
    this.info('API', message, data);
  }

  apiError(message, data) {
    this.error('API', message, data);
  }
}

// Создаем singleton instance
const logger = new Logger();

export default logger;