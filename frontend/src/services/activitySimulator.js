/**
 * СИСТЕМА ИМИТАЦИИ АКТИВНОСТИ ПОЛЬЗОВАТЕЛЕЙ
 * Создает иллюзию большого количества активных пользователей на сайте
 * для повышения доверия и создания атмосферы популярности
 */

import logger from './logger';

class ActivitySimulator {
  constructor() {
    this.isActive = false;
    this.intervals = {};
    this.eventHandlers = {};
    this.userPool = this.generateUserPool();
    this.activityTypes = this.getActivityTypes();
    this.recentActivities = [];
    this.maxRecentActivities = 50;
  }

  /**
   * Генерирует пул виртуальных пользователей
   */
  generateUserPool() {
    const firstNames = [
      'Александр', 'Дмитрий', 'Максим', 'Сергей', 'Андрей', 'Алексей', 'Артём', 'Илья', 'Кирилл', 'Михаил',
      'Владимир', 'Роман', 'Ярослав', 'Евгений', 'Марк', 'Лев', 'Никита', 'Фёдор', 'Богдан', 'Давид',
      'Maria', 'Anna', 'Elena', 'Olga', 'Irina', 'Tatiana', 'Natalia', 'Svetlana', 'Ekaterina', 'Yulia',
      'John', 'Michael', 'David', 'James', 'Robert', 'William', 'Richard', 'Joseph', 'Thomas', 'Christopher',
      'Pierre', 'Jean', 'Michel', 'Alain', 'Patrick', 'Philippe', 'Jacques', 'François', 'André', 'Nicolas',
      'Giuseppe', 'Antonio', 'Mario', 'Francesco', 'Giovanni', 'Salvatore', 'Vincenzo', 'Luigi', 'Angelo', 'Roberto'
    ];

    const lastNames = [
      'Иванов', 'Смирнов', 'Кузнецов', 'Попов', 'Васильев', 'Петров', 'Соколов', 'Михайлов', 'Новиков', 'Фёдоров',
      'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez',
      'Schmidt', 'Müller', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann',
      'Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Simon',
      'Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco'
    ];

    const countries = [
      'Russia', 'Germany', 'France', 'Italy', 'Spain', 'Poland', 'UK', 'Netherlands', 'Belgium', 'Austria',
      'Sweden', 'Norway', 'Denmark', 'Finland', 'Czech Republic', 'Portugal', 'Greece', 'Ireland', 'Switzerland'
    ];

    const users = [];
    for (let i = 0; i < 500; i++) {
      const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
      const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
      const country = countries[Math.floor(Math.random() * countries.length)];
      
      users.push({
        id: `sim_user_${i}`,
        name: `${firstName} ${lastName[0]}.`,
        fullName: `${firstName} ${lastName}`,
        country: country,
        joinDate: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000),
        isVip: Math.random() < 0.15, // 15% VIP пользователей
        totalWinnings: Math.floor(Math.random() * 50000),
        ticketsBought: Math.floor(Math.random() * 200) + 1
      });
    }

    return users;
  }

  /**
   * Типы активности с настройками частоты
   */
  getActivityTypes() {
    return {
      ticket_purchase: {
        weight: 40,
        message: (user, data) => `${user.name} купил ${data.count} билет${data.count > 1 ? 'а' : ''} на ${data.lottery}`,
        icon: '🎫',
        priority: 'normal'
      },
      big_win: {
        weight: 5,
        message: (user, data) => `🎉 ${user.name} выиграл €${data.amount.toLocaleString()}!`,
        icon: '💰',
        priority: 'high'
      },
      jackpot_win: {
        weight: 1,
        message: (user, data) => `🔥 ДЖЕКПОТ! ${user.name} выиграл €${data.amount.toLocaleString()}!`,
        icon: '🏆',
        priority: 'urgent'
      },
      registration: {
        weight: 20,
        message: (user) => `${user.name} присоединился к Euro Lottery`,
        icon: '👋',
        priority: 'low'
      },
      vip_bonus: {
        weight: 8,
        message: (user, data) => `⭐ VIP ${user.name} получил бонус €${data.amount}`,
        icon: '⭐',
        priority: 'normal'
      },
      draw_participation: {
        weight: 25,
        message: (user, data) => `${user.name} участвует в розыгрыше ${data.lottery}`,
        icon: '🎲',
        priority: 'low'
      },
      milestone: {
        weight: 3,
        message: (user, data) => `🎯 ${user.name} достиг ${data.milestone} купленных билетов!`,
        icon: '🎯',
        priority: 'normal'
      }
    };
  }

  /**
   * Запускает симуляцию активности
   */
  start() {
    if (this.isActive) return;
    
    this.isActive = true;
    logger.info('ActivitySimulator', 'Запуск симуляции активности пользователей');

    // Частые активности (каждые 3-8 секунд)
    this.intervals.frequent = setInterval(() => {
      this.generateActivity(['ticket_purchase', 'registration', 'draw_participation']);
    }, 3000 + Math.random() * 5000);

    // Средние активности (каждые 10-30 секунд)
    this.intervals.medium = setInterval(() => {
      this.generateActivity(['vip_bonus', 'milestone']);
    }, 10000 + Math.random() * 20000);

    // Редкие активности (каждые 30-120 секунд)
    this.intervals.rare = setInterval(() => {
      this.generateActivity(['big_win']);
    }, 30000 + Math.random() * 90000);

    // Очень редкие активности (каждые 5-15 минут)
    this.intervals.superRare = setInterval(() => {
      this.generateActivity(['jackpot_win']);
    }, 300000 + Math.random() * 600000);

    // Очистка старых активностей
    this.intervals.cleanup = setInterval(() => {
      this.cleanupOldActivities();
    }, 60000); // каждую минуту

    // Генерируем начальные активности
    this.generateInitialActivities();
  }

  /**
   * Останавливает симуляцию
   */
  stop() {
    if (!this.isActive) return;
    
    this.isActive = false;
    logger.info('ActivitySimulator', 'Остановка симуляции активности пользователей');

    Object.keys(this.intervals).forEach(key => {
      if (this.intervals[key]) {
        clearInterval(this.intervals[key]);
        delete this.intervals[key];
      }
    });
  }

  /**
   * Генерирует случайную активность
   */
  generateActivity(allowedTypes = null) {
    const types = allowedTypes || Object.keys(this.activityTypes);
    const availableTypes = types.filter(type => this.activityTypes[type]);
    
    if (availableTypes.length === 0) return;

    // Выбираем тип активности с учетом весов
    const totalWeight = availableTypes.reduce((sum, type) => sum + this.activityTypes[type].weight, 0);
    let randomWeight = Math.random() * totalWeight;
    
    let selectedType = availableTypes[0];
    for (const type of availableTypes) {
      randomWeight -= this.activityTypes[type].weight;
      if (randomWeight <= 0) {
        selectedType = type;
        break;
      }
    }

    // Выбираем случайного пользователя
    const user = this.userPool[Math.floor(Math.random() * this.userPool.length)];
    
    // Генерируем данные для активности
    const activityData = this.generateActivityData(selectedType, user);
    
    // Создаем событие активности
    const activity = {
      id: `activity_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: selectedType,
      user: user,
      data: activityData,
      message: this.activityTypes[selectedType].message(user, activityData),
      icon: this.activityTypes[selectedType].icon,
      priority: this.activityTypes[selectedType].priority,
      timestamp: new Date(),
      isSimulated: true
    };

    // Добавляем в список последних активностей
    this.recentActivities.unshift(activity);
    
    // Ограничиваем размер списка
    if (this.recentActivities.length > this.maxRecentActivities) {
      this.recentActivities = this.recentActivities.slice(0, this.maxRecentActivities);
    }

    // Уведомляем подписчиков
    this.notifySubscribers('activity', activity);
    
    logger.debug('ActivitySimulator', `Сгенерирована активность: ${activity.message}`);
    
    return activity;
  }

  /**
   * Генерирует данные для конкретного типа активности
   */
  generateActivityData(type) {
    const lotteries = ['EuroMillions', 'EuroJackpot', 'PowerBall', 'MegaMillions', 'SuperEnalotto'];
    
    switch (type) {
      case 'ticket_purchase':
        return {
          count: Math.floor(Math.random() * 5) + 1,
          lottery: lotteries[Math.floor(Math.random() * lotteries.length)],
          amount: (Math.floor(Math.random() * 5) + 1) * 2.50
        };
        
      case 'big_win':
        return {
          amount: Math.floor(Math.random() * 9000) + 1000,
          lottery: lotteries[Math.floor(Math.random() * lotteries.length)]
        };
        
      case 'jackpot_win':
        return {
          amount: Math.floor(Math.random() * 50000000) + 10000000,
          lottery: lotteries[Math.floor(Math.random() * lotteries.length)]
        };
        
      case 'vip_bonus':
        return {
          amount: Math.floor(Math.random() * 100) + 25
        };
        
      case 'draw_participation':
        return {
          lottery: lotteries[Math.floor(Math.random() * lotteries.length)]
        };
        
      case 'milestone':
        {
          const milestones = [50, 100, 200, 500, 1000];
          return {
            milestone: milestones[Math.floor(Math.random() * milestones.length)]
          };
        }
        
      default:
        return {};
    }
  }

  /**
   * Генерирует начальные активности для заполнения ленты
   */
  generateInitialActivities() {
    const count = 15 + Math.floor(Math.random() * 10);
    
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        this.generateActivity();
      }, i * 200); // Распределяем по времени
    }
  }

  /**
   * Очищает старые активности
   */
  cleanupOldActivities() {
    const maxAge = 30 * 60 * 1000; // 30 минут
    const now = Date.now();
    
    this.recentActivities = this.recentActivities.filter(activity => {
      return (now - activity.timestamp.getTime()) < maxAge;
    });
  }

  /**
   * Получает список последних активностей
   */
  getRecentActivities(limit = 10) {
    return this.recentActivities.slice(0, limit);
  }

  /**
   * Получает статистику активности
   */
  getActivityStats() {
    const now = Date.now();
    const last5Min = this.recentActivities.filter(a => (now - a.timestamp.getTime()) < 5 * 60 * 1000);
    const last15Min = this.recentActivities.filter(a => (now - a.timestamp.getTime()) < 15 * 60 * 1000);
    const last30Min = this.recentActivities.filter(a => (now - a.timestamp.getTime()) < 30 * 60 * 1000);

    return {
      total: this.recentActivities.length,
      last5Minutes: last5Min.length,
      last15Minutes: last15Min.length,
      last30Minutes: last30Min.length,
      activeUsers: new Set(this.recentActivities.map(a => a.user.id)).size,
      isActive: this.isActive
    };
  }

  /**
   * Подписка на события активности
   */
  subscribe(event, callback) {
    if (!this.eventHandlers[event]) {
      this.eventHandlers[event] = [];
    }
    
    this.eventHandlers[event].push(callback);
    
    // Возвращаем функцию отписки
    return () => {
      this.eventHandlers[event] = this.eventHandlers[event].filter(cb => cb !== callback);
    };
  }

  /**
   * Уведомляет подписчиков о событии
   */
  notifySubscribers(event, data) {
    if (this.eventHandlers[event]) {
      this.eventHandlers[event].forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          logger.error('ActivitySimulator', 'Ошибка в обработчике события', { event, error });
        }
      });
    }
  }

  /**
   * Принудительно генерирует активность определенного типа
   */
  forceActivity(type, userData = null) {
    const user = userData || this.userPool[Math.floor(Math.random() * this.userPool.length)];
    const activityData = this.generateActivityData(type, user);
    
    const activity = {
      id: `forced_activity_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: type,
      user: user,
      data: activityData,
      message: this.activityTypes[type].message(user, activityData),
      icon: this.activityTypes[type].icon,
      priority: this.activityTypes[type].priority,
      timestamp: new Date(),
      isSimulated: true,
      isForced: true
    };

    this.recentActivities.unshift(activity);
    this.notifySubscribers('activity', activity);
    
    return activity;
  }
}

// Создаем singleton
const activitySimulator = new ActivitySimulator();

export default activitySimulator;
