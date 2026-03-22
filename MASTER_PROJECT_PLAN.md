# 🎰 EURO LOTTERY - MASTER PROJECT PLAN
## Мульти-игровая платформа с системой управления доступом

**Версия**: 1.0
**Дата создания**: 2025-03-21
**Статус проекта**: ~35-40% готовности
**Целевая дата запуска**: 3-4 месяца при команде 2-3 разработчика

---

## 📑 СОДЕРЖАНИЕ

1. [Архитектура системы](#1-архитектура-системы)
2. [Система прав доступа](#2-система-прав-доступа)
3. [Полный TODO список](#3-полный-todo-список)
4. [Контрольные точки](#4-контрольные-точки-milestones)
5. [Файлы к удалению](#5-файлы-к-удалению)
6. [Риски и решения](#6-риски-и-решения)

---

## 1. АРХИТЕКТУРА СИСТЕМЫ

### 1.1 Общая схема

```
┌─────────────────────────────────────────────────────────────────┐
│                     EURO LOTTERY PLATFORM                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │   LOTTERY    │  │   SLOTS      │  │   FUTURE     │         │
│  │   MODULE     │  │   MODULE     │  │   GAMES      │         │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘         │
│         │                 │                 │                   │
│         └─────────────────┼─────────────────┘                   │
│                           ▼                                     │
│              ┌──────────────────────────┐                       │
│              │      GAME ENGINE CORE    │                       │
│              │  - BaseGame Abstract     │                       │
│              │  - GameRegistry          │                       │
│              │  - UnifiedGameController │                       │
│              │  - GameSession Manager   │                       │
│              └───────────┬──────────────┘                       │
│                          ▼                                      │
│              ┌──────────────────────────┐                       │
│              │    PAYMENT GATEWAY       │                       │
│              │  - UnifiedWallet         │                       │
│              │  - TransactionManager    │                       │
│              │  - Deposit/Withdrawal    │                       │
│              └───────────┬──────────────┘                       │
│                          ▼                                      │
│              ┌──────────────────────────┐                       │
│              │      USER SYSTEM         │                       │
│              │  - Authentication        │                       │
│              │  - Authorization         │                       │
│              │  - Profile Management    │                       │
│              └───────────┬──────────────┘                       │
│                          ▼                                      │
│              ┌──────────────────────────┐                       │
│              │    ACCESS CONTROL        │                       │
│              │  - SuperAdmin (все права)│                       │
│              │  - Admin (назначаемые)   │                       │
│              │  - Support (чат только)  │                       │
│              └──────────────────────────┘                       │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 1.2 Технологический стек

**Backend:**
- Django 4.2.9
- Django REST Framework 3.14.0
- PostgreSQL 15 (production)
- Redis 7 (cache + Celery)
- Celery 5.3.6 (async tasks)
- Stripe 7.13.0 (payments)
- PayPal SDK

**Frontend:**
- React 18.2.0
- Redux Toolkit 1.9.5
- React Router 6.15.0
- Bootstrap 5.3.2
- Axios 1.6.2
- Formik 2.4.5

**Infrastructure:**
- Docker + Docker Compose
- Nginx (reverse proxy)
- Let's Encrypt (SSL)
- Prometheus + Grafana (monitoring)

---

## 2. СИСТЕМА ПРАВ ДОСТУПА

### 2.1 Иерархия прав доступа

```
                    ┌──────────────────┐
                    │   SUPER ADMIN    │
                    │   (Управляющий)   │
                    └─────────┬─────────┘
                              │
                ┌─────────────┴─────────────┐
                │                           │
                ▼                           ▼
        ┌──────────────┐          ┌──────────────┐
        │     ADMIN    │          │   SUPPORT    │
        │ (Назначаемый)│          │  (Чат только) │
        └──────────────┘          └──────────────┘
```

### 2.2 Модель прав доступа

```python
# backend/users/models.py

class UserRole(models.Model):
    """Роли пользователей в системе"""

    ROLE_CHOICES = [
        ('super_admin', 'Super Admin - Управляющий'),
        ('admin', 'Admin - Администратор'),
        ('support', 'Support - Служба поддержки'),
        ('player', 'Player - Игрок'),
    ]

    role_type = models.CharField(max_length=20, choices=ROLE_CHOICES, unique=True)
    description = models.TextField()
    is_system_role = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "User Role"
        verbose_name_plural = "User Roles"


class Permission(models.Model):
    """Дискретные разрешения"""

    RESOURCE_CHOICES = [
        ('lottery', 'Лотереи'),
        ('slots', 'Слоты'),
        ('poker', 'Покер'),
        ('users', 'Пользователи'),
        ('payments', 'Платежи'),
        ('withdrawals', 'Выводы средств'),
        ('games_config', 'Конфигурация игр'),
        ('analytics', 'Аналитика'),
        ('support_chat', 'Чат поддержки'),
        ('admin_management', 'Управление админами'),
        ('content', 'Контент'),
    ]

    ACTION_CHOICES = [
        ('view', 'Просмотр'),
        ('create', 'Создание'),
        ('edit', 'Редактирование'),
        ('delete', 'Удаление'),
        ('approve', 'Одобрение'),
        ('reject', 'Отклонение'),
    ]

    resource = models.CharField(max_length=50, choices=RESOURCE_CHOICES)
    action = models.CharField(max_length=20, choices=ACTION_CHOICES)
    description = models.CharField(max_length=255)

    class Meta:
        verbose_name = "Permission"
        verbose_name_plural = "Permissions"
        unique_together = ('resource', 'action')


class RolePermission(models.Model):
    """Связь ролей с разрешениями"""

    role = models.ForeignKey(UserRole, on_delete=models.CASCADE)
    permission = models.ForeignKey(Permission, on_delete=models.CASCADE)
    granted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='granted_permissions'
    )
    granted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Role Permission"
        verbose_name_plural = "Role Permissions"
        unique_together = ('role', 'permission')


class AdminProfile(models.Model):
    """Профиль администратора"""

    STATUS_CHOICES = [
        ('active', 'Активен'),
        ('suspended', 'Приостановлен'),
        ('terminated', 'Уволен'),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='admin_profile'
    )
    role = models.ForeignKey(UserRole, on_delete=models.PROTECT)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    department = models.CharField(max_length=100, blank=True)
    hire_date = models.DateField()
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='assigned_admins'
    )
    notes = models.TextField(blank=True)
    last_login_ip = models.GenericIPAddressField(null=True, blank=True)
    require_2fa = models.BooleanField(default=True)

    class Meta:
        verbose_name = "Admin Profile"
        verbose_name_plural = "Admin Profiles"
        permissions = [
            ('manage_admins', 'Can manage admin accounts'),
        ]


class SupportAgent(models.Model):
    """Профиль агента поддержки"""

    STATUS_CHOICES = [
        ('online', 'В сети'),
        ('away', 'Отошел'),
        ('busy', 'Занят'),
        ('offline', 'Не в сети'),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='support_profile'
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='offline')
    max_concurrent_chats = models.IntegerField(default=5)
    current_chats = models.IntegerField(default=0)
    languages = models.JSONField(default=list)  # ['en', 'ru', 'es']
    specialization = models.CharField(max_length=100, blank=True)
    average_rating = models.DecimalField(max_digits=3, decimal_places=2, default=0.00)
    total_chats_handled = models.IntegerField(default=0)

    class Meta:
        verbose_name = "Support Agent"
        verbose_name_plural = "Support Agents"
```

### 2.3 Права по ролям

**SUPER ADMIN (Управляющий) - ВСЕ ПРАВА:**
```python
SUPER_ADMIN_PERMISSIONS = [
    # Управление
    ('admin_management', 'create'),   # Создавать админов
    ('admin_management', 'edit'),      # Редактировать админов
    ('admin_management', 'delete'),    # Удалять админов
    ('admin_management', 'view'),      # Просмотр админов

    # Пользователи
    ('users', 'view'),
    ('users', 'edit'),
    ('users', 'delete'),
    ('users', 'create'),

    # Финансы
    ('payments', 'view'),
    ('payments', 'edit'),
    ('withdrawals', 'approve'),
    ('withdrawals', 'reject'),

    # Игры
    ('lottery', 'view'),
    ('lottery', 'edit'),
    ('lottery', 'create'),
    ('slots', 'view'),
    ('slots', 'edit'),
    ('slots', 'create'),
    ('games_config', 'edit'),

    # Аналитика
    ('analytics', 'view'),

    # Контент
    ('content', 'view'),
    ('content', 'edit'),
    ('content', 'create'),
    ('content', 'delete'),
]
```

**ADMIN (Назначаемый супер-админом):**
```python
# Базовый набор (может быть расширен супер-админом)
DEFAULT_ADMIN_PERMISSIONS = [
    ('users', 'view'),
    ('users', 'edit'),
    ('withdrawals', 'approve'),
    ('withdrawals', 'reject'),
    ('lottery', 'view'),
    ('slots', 'view'),
    ('analytics', 'view'),
]
```

**SUPPORT (Только чат):**
```python
SUPPORT_PERMISSIONS = [
    ('support_chat', 'view'),    # Просмотр чатов
    ('users', 'view'),           # Просмотр профилей игроков
]
```

### 2.4 Middleware для проверки прав

```python
# backend/users/middleware.py

class RoleBasedAccessMiddleware:
    """Middleware для проверки прав на основе ролей"""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # Добавляем информацию о ролях в request
        if request.user.is_authenticated:
            request.user_role = self._get_user_role(request.user)
            request.user_permissions = self._get_user_permissions(request.user)
        return self.get_response(request)

    def _get_user_role(self, user):
        """Получить роль пользователя"""
        if hasattr(user, 'admin_profile'):
            return user.admin_profile.role.role_type
        elif hasattr(user, 'support_profile'):
            return 'support'
        return 'player'

    def _get_user_permissions(self, user):
        """Получить разрешения пользователя"""
        if user.role_type == 'super_admin':
            return Permission.objects.all()  # Все права
        elif hasattr(user, 'admin_profile'):
            role_permissions = RolePermission.objects.filter(
                role=user.admin_profile.role
            ).values_list('permission', flat=True)
            return Permission.objects.filter(id__in=role_permissions)
        return Permission.objects.none()


class PermissionRequiredMixin:
    """Mixin для проверки разрешений в views"""

    required_permission = None

    def dispatch(self, request, *args, **kwargs):
        if not request.user.is_authenticated:
            return HttpResponseForbidden("Authentication required")

        if request.user.role_type == 'super_admin':
            return super().dispatch(request, *args, **kwargs)

        if self.required_permission:
            resource, action = self.required_permission.split('.')
            has_permission = request.user_permissions.filter(
                resource=resource,
                action=action
            ).exists()

            if not has_permission:
                return HttpResponseForbidden("Insufficient permissions")

        return super().dispatch(request, *args, **kwargs)
```

---

## 3. ПОЛНЫЙ TODO СПИСОК

### 🎯 ЭТАП 0: ФУНДАМЕНТ ПЛАТФОРМЫ (КРИТИЧНО!)

**Время**: 3-4 недели
**Приоритет**: ⭐⭐⭐ МАКСИМАЛЬНЫЙ
**Зависимости**: Нет

#### 0.1 Система прав доступа

- [ ] **0.1.1** Создать модели прав доступа
  - [ ] Модель `UserRole`
  - [ ] Модель `Permission`
  - [ ] Модель `RolePermission`
  - [ ] Модель `AdminProfile`
  - [ ] Модель `SupportAgent`
  - [ ] Миграции БД
  - Файлы: `backend/users/models.py`

- [ ] **0.1.2** Реализовать RBAC Middleware
  - [ ] `RoleBasedAccessMiddleware`
  - [ ] `PermissionRequiredMixin`
  - [ ] Декораторы для views
  - Файлы: `backend/users/middleware.py`

- [ ] **0.1.3** Создать начальные права и роли
  - [ ] Super Admin роль (все права)
  - [ ] Admin роль (базовый набор)
  - [ ] Support роль (чат)
  - [ ] Management команда для инициализации
  - Файлы: `backend/users/management/commands/init_roles.py`

- [ ] **0.1.4** API для управления правами (только для Super Admin)
  - [ ] `POST /api/admin/roles/` - создать роль
  - [ ] `PUT /api/admin/roles/{id}/permissions/` - назначить права
  - [ ] `POST /api/admin/admins/` - создать админа
  - [ ] `PUT /api/admin/admins/{id}/` - редактировать админа
  - [ ] `DELETE /api/admin/admins/{id}/` - удалить админа
  - [ ] `GET /api/admin/admins/` - список админов
  - Файлы: `backend/users/admin_views.py`, `backend/users/urls.py`

#### 0.2 Game Engine Core

- [ ] **0.2.1** Абстрактный BaseGame класс
  - [ ] Определить интерфейс
  - [ ] Методы: `start_session`, `process_action`, `end_session`, `calculate_payout`
  - [ ] Валидация ставок
  - Файлы: `backend/games/engine/base_game.py`

- [ ] **0.2.2** Game Registry
  - [ ] Класс `GameRegistry`
  - [ ] Методы: register, get_game, list_games
  - [ ] Auto-discovery игр
  - Файлы: `backend/games/registry.py`

- [ ] **0.2.3** Унифицированные модели игр
  - [ ] Модель `GameType`
  - [ ] Модель `GameSession` (единая для всех игр)
  - [ ] Индексы для производительности
  - Файлы: `backend/games/models.py`

- [ ] **0.2.4** UnifiedGameController
  - [ ] Универсальный API endpoint
  - [ ] Динамическая маршрутизация
  - [ ] Обработка ошибок
  - Файлы: `backend/games/views.py`

#### 0.3 Frontend Game Framework

- [ ] **0.3.1** BaseGameComponent
  - [ ] Абстрактный React компонент
  - [ ] Общие методы: startGame, sendAction, updateBalance
  - [ ] Обработка ошибок
  - Файлы: `frontend/src/games/BaseGameComponent.js`

- [ ] **0.3.2** Game Loader
  - [ ] Динамическая загрузка игр
  - [ ] Lazy loading
  - [ ] Error boundaries
  - Файлы: `frontend/src/games/GameLoader.js`

- [ ] **0.3.3** Unified Game UI
  - [ ] Общие компоненты: GameHeader, BalanceDisplay, BetControls
  - [ ] Модальные окна: WinModal, LoseModal
  - Файлы: `frontend/src/games/components/`

**ПРОВЕРКА ЭТАПА 0:**
- [ ] Super Admin может создавать админов
- [ ] Admin имеет только назначенные права
- [ ] Support имеет доступ только к чату
- [ ] Game Registry работает
- [ ] BaseGame имплементируется
- [ ] Frontend рендерит базовый UI игры

---

### 🎲 ЭТАП 1: ИГРОВОЙ ДВИЖОК + ЛОТЕРЕЯ (КРИТИЧНО!)

**Время**: 4-5 недель
**Приоритет**: ⭐⭐⭐ МАКСИМАЛЬНЫЙ
**Зависимости**: Этап 0

#### 1.1 Random Number Generator (RNG)

- [ ] **1.1.1** Базовый RNG модуль
  - [ ] `lottery/utils/rng.py`
  - [ ] Использование `secrets` модуля Python
  - [ ] Криптографически стойкий генератор
  - [ ] Unit тесты на случайность
  - Файлы: `backend/lottery/utils/rng.py`

- [ ] **1.1.2** Внешний RNG провайдер (опционально)
  - [ ] Интеграция с random.org
  - [ ] Fallback на внутренний RNG
  - Файлы: `backend/lottery/utils/external_rng.py`

- [ ] **1.1.3** Тесты RNG
  - [ ] Статистические тесты (chi-square)
  - [ ] Тесты на равномерность распределения
  - [ ] Тесты на независимость
  - Файлы: `backend/lottery/tests/test_rng.py`

#### 1.2 Модуль верификации розыгрышей

- [ ] **1.2.1** DrawVerification класс
  - [ ] Хеширование результатов (SHA-256)
  - [ ] Цифровые подписи
  - [ ] Публичная верификация
  - Файлы: `backend/lottery/utils/verification.py`

- [ ] **1.2.2** API верификации
  - [ ] `GET /api/lottery/draws/{id}/verify`
  - [ ] Публичный endpoint
  - Файлы: `backend/lottery/views.py`

#### 1.3 Lottery Game как модуль

- [ ] **1.3.1** Рефакторинг LotteryGame
  - [ ] Наследование от BaseGame
  - [ ] Реализация методов интерфейса
  - [ ] Сохранение существующей логики
  - Файлы: `backend/lottery/game.py`

- [ ] **1.3.2** Проведение розыгрышей
  - [ ] Celery задача для автоматического запуска
  - [ ] Обработка всех билетов
  - [ ] Определение победителей
  - [ ] Рассылка уведомлений
  - Файлы: `backend/lottery/tasks.py`

- [ ] **1.3.3** Регистрация Lottery
  - [ ] Регистрация в GameRegistry
  - [ ] Создание GameType записи
  - Файлы: `backend/lottery/apps.py`

#### 1.4 Frontend для Lottery

- [ ] **1.4.1** Компонент покупки билетов
  - [ ] Выбор чисел вручную
  - [ ] Quick Pick (авто выбор)
  - [ ] Сохранение комбинаций
  - Файлы: `frontend/src/games/lottery/BuyTicketPage.js`

- [ ] **1.4.2** Компонент розыгрыша
  - [ ] Анимация розыгрыша
  - [ ] Отображение результатов
  - Файлы: `frontend/src/games/lottery/DrawAnimation.js`

- [ ] **1.4.3** История розыгрышей
  - [ ] Список прошедших розыгрышей
  - [ ] Результаты с верификацией
  - Файлы: `frontend/src/games/lottery/DrawHistory.js`

**ПРОВЕРКА ЭТАП 1:**
- [ ] RNG прошел все тесты
- [ ] Розыгрыш проводится автоматически
- [ ] Верификация работает публично
- [ ] Пользователи могут покупать билеты
- [ ] Победители определяются корректно

---

### 💳 ЭТАП 2: ПЛАТЕЖНАЯ СИСТЕМА (КРИТИЧНО!)

**Время**: 3-4 недели
**Приоритет**: ⭐⭐⭐ МАКСИМАЛЬНЫЙ
**Зависимости**: Этап 0

#### 2.1 Unified Wallet

- [ ] **2.1.1** Модель UnifiedWallet
  - [ ] Единый баланс для всех игр
  - [ ] Бонусный баланс
  - [ ] Резервирование средств
  - [ ] История операций
  - Файлы: `backend/wallet/models.py`

- [ ] **2.1.2** API кошелька
  - [ ] `GET /api/wallet/balance`
  - [ ] `GET /api/wallet/transactions`
  - [ ] `POST /api/wallet/transfer` (между играми)
  - Файлы: `backend/wallet/views.py`

- [ ] **2.1.3** Интеграция с играми
  - [ ] Автоматическое списание при старте игры
  - [ ] Автоматическое зачисление выигрышей
  - [ ] Транзакции в GameSession
  - Файлы: `backend/games/services.py`

#### 2.2 Stripe Integration

- [ ] **2.2.1** Stripe процессор
  - [ ] Реализовать `payments/integrations/stripe.py`
  - [ ] Payment Intents
  - [ ] Webhook обработка
  - [ ] Ошибки и ретраи
  - Файлы: `backend/payments/integrations/stripe.py`

- [ ] **2.2.2** Stripe Webhooks
  - [ ] `payment_intent.succeeded`
  - [ ] `payment_intent.payment_failed`
  - [ ] `charge.refunded`
  - [ ] Верификация подписи
  - Файлы: `backend/payments/webhooks.py`

#### 2.3 PayPal Integration

- [ ] **2.3.1** PayPal процессор
  - [ ] Реализовать `payments/integrations/paypal.py`
  - [ ] OAuth 2.0
  - [ ] Orders API
  - [ ] Webhook обработка
  - Файлы: `backend/payments/integrations/paypal.py`

#### 2.4 Депозиты и выводы

- [ ] **2.4.1** Депозиты
  - [ ] `POST /api/payments/deposit/initiate`
  - [ ] `POST /api/payments/deposit/confirm`
  - [ ] `POST /api/payments/deposit/cancel`
  - Файлы: `backend/payments/views.py` (уже есть, доработать)

- [ ] **2.4.2** Выводы
  - [ ] `POST /api/payments/withdrawal/request`
  - [ ] Валидация методов вывода
  - [ ] Лимиты
  - [ ] Статусы: pending, processing, completed, rejected
  - Файлы: `backend/payments/views.py` (уже есть, доработать)

- [ ] **2.4.3** Админ панель для выводов
  - [ ] Список заявок на вывод
  - [ ] Одобрение/отклонение (только Admin с правами)
  - [ ] Обработка через Stripe/PayPal
  - Файлы: `backend/payments/admin.py`, `frontend/src/admin/Withdrawals.js`

#### 2.5 Frontend для платежей

- [ ] **2.5.1** Компонент депозита
  - [ ] Выбор суммы
  - [ ] Выбор метода оплаты
  - [ ] Stripe Elements
  - Файлы: `frontend/src/components/payments/DepositModal.js`

- [ ] **2.5.2** Компонент вывода
  - [ ] Выбор суммы
  - [ ] Выбор метода вывода
  - [ ] Валидация
  - Файлы: `frontend/src/components/payments/WithdrawModal.js`

- [ ] **2.5.3** История транзакций
  - [ ] Список всех транзакций
  - [ ] Фильтры по типу и статусу
  - Файлы: `frontend/src/components/payments/TransactionHistory.js`

**ПРОВЕРКА ЭТАП 2:**
- [ ] Депозит через Stripe работает
- [ ] Депозит через PayPal работает
- [ ] Вывод средств работает
- [ ] Баланс обновляется корректно
- [ ] Webhooks обрабатываются
- [ ] Админ может одобрять выводы

---

### 💬 ЭТАП 3: СИСТЕМА ПОДДЕРЖКИ (ВАЖНО)

**Время**: 2-3 недели
**Приоритет**: ⭐⭐ ВЫСОКИЙ
**Зависимости**: Этап 0 (система прав)

#### 3.1 Система чата поддержки

- [ ] **3.1.1** Модели для чата
  - [ ] `SupportTicket` - обращение
  - [ ] `SupportMessage` - сообщения
  - [ ] `ChatSession` - сессия чата
  - Файлы: `backend/support/models.py`

- [ ] **3.1.2** WebSocket для real-time чата
  - [ ] Django Channels
  - [ ] Redis для pub/sub
  - [ ] Аутентификация в WebSocket
  - Файлы: `backend/support/routing.py`, `backend/support/consumers.py`

- [ ] **3.1.3** API для чата
  - [ ] `POST /api/support/tickets/` - создать тикет
  - [ ] `GET /api/support/tickets/` - список тикетов
  - [ ] `POST /api/support/tickets/{id}/messages/` - отправить сообщение
  - [ ] `GET /api/support/agents/status/` - статус агентов
  - Файлы: `backend/support/views.py`

#### 3.2 Админ панель для поддержки

- [ ] **3.2.1** Dashboard для агентов
  - [ ] Список активных чатов
  - [ ] Очередь unanswered
  - [ ] Рейтинг агента
  - Файлы: `frontend/src/support/AgentDashboard.js`

- [ ] **3.2.2** Чат интерфейс
  - [ ] Real-time сообщения
  - [ ] История переписки
  - [ ] Информация о игроке
  - [ ] Макросы ответов
  - Файлы: `frontend/src/support/ChatInterface.js`

- [ ] **3.2.3** Управление агентами (только Super Admin)
  - [ ] Назначение агентов
  - [ ] Установка специализации
  - [ ] Отчеты по эффективности
  - Файлы: `frontend/src/admin/SupportAgents.js`

#### 3.3 Ограничения для Support

- [ ] **3.3.1** Проверка прав
  - [ ] Support может только читать профили игроков
  - [ ] Support не может менять баланс
  - [ ] Support не может видеть платежные данные
  - Файлы: `backend/users/permissions.py`

**ПРОВЕРКА ЭТАП 3:**
- [ ] Игроки могут создавать тикеты
- [ ] Агенты видят список тикетов
- [ ] Чат работает в real-time
- [ ] Support имеет доступ только к чату
- [ ] Макросы работают

---

### 🎰 ЭТАП 4: ВТОРАЯ ИГРА (SLOTS) ДЛЯ ТЕСТИРОВАНИЯ АРХИТЕКТУРЫ

**Время**: 3-4 недели
**Приоритет**: ⭐⭐ ВЫСОКИЙ
**Зависимости**: Этапы 0, 1, 2

#### 4.1 Backend для Slots

- [ ] **4.1.1** SlotsGame класс
  - [ ] Наследование от BaseGame
  - [ ] Логика spinning reels
  - [ ] Расчет выигрышей (paylines)
  - [ ] RTP настройка
  - Файлы: `backend/slots/game.py`

- [ ] **4.1.2** Модели Slots
  - [ ] `SlotMachine` - конфигурация автомата
  - [ ] `SlotSymbol` - символы и их множители
  - [ ] `Payline` - выигрышные линии
  - Файлы: `backend/slots/models.py`

- [ ] **4.1.3** Slots RNG
  - [ ] Генерация результатов спина
  - [ ] Weighted random (для Rare символов)
  - [ ] Тесты на RTP
  - Файлы: `backend/slots/rng.py`

#### 4.2 Frontend для Slots

- [ ] **4.2.1** Slots компонент
  - [ ] Анимация барабанов
  - [ ] Отображение символов
  - [ ] Анимация выигрыша
  - Файлы: `frontend/src/games/slots/SlotMachine.js`

- [ ] **4.2.2** Управление ставкой
  - [ ] Выбор размера ставки
  - [ ] Количество линий
  - [ ] Auto-spin
  - Файлы: `frontend/src/games/slots/BetControls.js`

**ПРОВЕРКА ЭТАП 4:**
- [ ] Slots игра работает через Game Engine
- [ ] RTP соответствует настройке
- [ ] Выигрыши зачисляются на кошелек
- [ ] Архитектура proved для масштабирования

---

### 🔐 ЭТАП 5: БЕЗОПАСНОСТЬ (КРИТИЧНО!)

**Время**: 2-3 недели
**Приоритет**: ⭐⭐⭐ МАКСИМАЛЬНЫЙ
**Зависимости**: Все предыдущие

#### 5.1 Аутентификация и авторизация

- [ ] **5.1.1** 2FA для админов
  - [ ] django-two-factor-auth
  - [ ] Обязательное 2FA для Super Admin и Admin
  - [ ] TOTP (Google Authenticator)
  - Файлы: `backend/users/two_factor.py`

- [ ] **5.1.2** Усиление паролей
  - [ ] Минимум 10 символов
  - [ ] Обязательные спецсимволы
  - [ ] Блокировка после 5 неудачных попыток
  - [ ] django-axes
  - Файлы: `backend/lottery_core/settings.py`

#### 5.2 Rate Limiting

- [ ] **5.2.1** Django REST Framework throttling
  - [ ] Настроить для всех endpoints
  - [ ] Различные лимиты для разных типов запросов
  - [ ] IP-based throttling
  - Файлы: `backend/lottery_core/settings.py`, `backend/api/throttling.py`

- [ ] **5.2.2** Rate limits по ролям
  - [ ] Игроки: строже
  - [ ] Админы: мягче
  - [ ] Support: средне
  - Файлы: `backend/api/throttling.py`

#### 5.3 Шифрование данных

- [ ] **5.3.1** Шифрование PII
  - [ ] django-encrypted-fields
  - [ ] Шифровать email, телефон
  - [ ] Шифровать платежные данные
  - Файлы: `backend/users/models.py`

- [ ] **5.3.2** Логирование безопасности
  - [ ] Все действия админов
  - [ ] Все финансовые операции
  - [ ] Попытки нарушения доступа
  - Файлы: `backend/lottery_core/settings.py`, `backend/security/logging.py`

#### 5.4 Защита API

- [ ] **5.4.1** JWT Tokens
  - [ ] Короткий lifetime (5-10 мин)
  - [ ] Refresh tokens
  - [ ] Blacklist для отзыва
  - Файлы: `backend/lottery_core/settings.py`

- [ ] **5.4.2** Webhook signatures
  - [ ] Проверка подписей Stripe
  - [ ] Проверка подписей PayPal
  - Файлы: `backend/payments/webhooks.py`

**ПРОВЕРКА ЭТАП 5:**
- [ ] 2FA работает для админов
- [ ] Rate limiting активен
- [ ] PII данные зашифрованы
- [ ] JWT настроены правильно
- [ ] Webhooks верифицируются

---

### 📊 ЭТАП 6: АНАЛИТИКА И МОНИТОРИНГ (ВАЖНО)

**Время**: 2 недели
**Приоритет**: ⭐⭐ ВЫСОКИЙ
**Зависимости**: Этапы 1-4

#### 6.1 Аналитика платформы

- [ ] **6.1.1** Game Analytics
  - [ ] Количество сессий по играм
  - [ ] GGR (Gross Gaming Revenue)
  - [ ] RTP по играм
  - [ ] Популярность игр
  - Файлы: `backend/analytics/game_analytics.py`

- [ ] **6.1.2** User Analytics
  - [ ] DAU/MAU
  - [ ] Retention
  - [ ] LTV
  - [ ] Segmentation
  - Файлы: `backend/analytics/user_analytics.py`

- [ ] **6.1.3** Financial Analytics
  - [ ] Депозиты/выводы
  - [ ] Арбитраж
  - [ ] Конверсии
  - Файлы: `backend/analytics/financial_analytics.py`

#### 6.2 Dashboard для админа

- [ ] **6.2.1** Главная страница
  - [ ] Ключевые метрики
  - [ ] Графики
  - [ ] Алерты
  - Файлы: `frontend/src/admin/Dashboard.js`

- [ ] **6.2.2** Страница игр
  - [ ] Статистика по играм
  - [ ] Управление конфигурацией
  - Файлы: `frontend/src/admin/Games.js`

- [ ] **6.2.3** Страница пользователей
  - [ ] Список игроков
  - [ ] Детали игрока
  - [ ] История активности
  - Файлы: `frontend/src/admin/Users.js`

#### 6.3 Мониторинг

- [ ] **6.3.1** Prometheus + Grafana
  - [ ] Метрики приложения
  - [ ] Метрики БД
  - [ ] Метрики Celery
  - Файлы: `monitoring/prometheus.yml`, `monitoring/grafana/dashboards/`

- [ ] **6.3.2** Алерты
  - [ ] High response time
  - [ ] High error rate
  - [ ] Low balance
  - [ ] Failed payments
  - Файлы: `monitoring/alertmanager/config.yml`

**ПРОВЕРКА ЭТАП 6:**
- [ ] Админ видит всю аналитику
- [ ] Графики обновляются
- [ ] Алерты работают
- [ ] Dashboards информативны

---

### 🧪 ЭТАП 7: ТЕСТИРОВАНИЕ (ВАЖНО)

**Время**: 2-3 недели
**Приоритет**: ⭐⭐ ВЫСОКИЙ
**Зависимости**: Все предыдущие

#### 7.1 Unit тесты

- [ ] **7.1.1** Backend unit tests
  - [ ] Тесты RNG (>90% coverage)
  - [ ] Тесты игр (Lottery, Slots)
  - [ ] Тесты платежей
  - [ ] Тесты прав доступа
  - Файлы: `backend/**/tests.py`

- [ ] **7.1.2** Frontend unit tests
  - [ ] Тесты компонентов (>70% coverage)
  - [ ] Тесты Redux slices
  - [ ] Тесты утилит
  - Файлы: `frontend/src/**/*.test.js`

#### 7.2 Интеграционные тесты

- [ ] **7.2.1** API integration tests
  - [ ] Полный flow: регистрация → депозит → игра → выигрыш → вывод
  - [ ] Тесты webhooks
  - [ ] Тесты прав доступа
  - Файлы: `backend/api_tests/integration_tests.py`

#### 7.3 Нагрузочное тестирование

- [ ] **7.3.1** Locust scenarios
  - [ ] 1000+ игроков одновременно
  - [ ] Покупка билетов
  - [ ] Депозиты
  - Файлы: `backend/load_tests/locustfile.py`

- [ ] **7.3.2] Стресс тесты
  - [ ] Пиковые нагрузки
  - [ ] Долгие нагрузки
  - Файлы: `backend/load_tests/stress_test.py`

#### 7.4 Security тесты

- [ ] **7.4.1** OWASP ZAP scan
  - [ ] SQL Injection
  - [ ] XSS
  - [ ] CSRF
  - Команда: `zap-baseline.py`

- [ ] **7.4.2] Пентест
  - [ ] Внешний аудит (если бюджет позволяет)
  - [ ] Исправление найденных уязвимостей

**ПРОВЕРКА ЭТАП 7:**
- [ ] Unit tests >90% coverage (backend)
- [ ] Unit tests >70% coverage (frontend)
- [ ] Интеграционные тесты проходят
- [ ] Нагрузка 1000+ пользователей выдерживается
- [ ] Критические уязвимости отсутствуют

---

### 🚀 ЭТАП 8: DEPLOYMENT В PRODUCTION (КРИТИЧНО!)

**Время**: 1-2 недели
**Приоритет**: ⭐⭐⭐ МАКСИМАЛЬНЫЙ
**Зависимости**: Все предыдущие

#### 8.1 Подготовка окружения

- [ ] **8.1.1** Production .env
  - [ ] Создать `.env.production`
  - [ ] Все секреты в environment variables
  - [ ] Убрать defaults
  - Файлы: `.env.production`

- [ ] **8.1.2** Database setup
  - [ ] PostgreSQL вместо SQLite
  - [ ] Connection pooling
  - [ ] Backups настроены
  - Файлы: `docker-compose.prod.yml`

- [ ] **8.1.3** Redis setup
  - [ ] Persistence настроен
  - [ ] Cache настроен
  - [ ] Celery broker
  - Файлы: `docker-compose.prod.yml`

#### 8.2 SSL и HTTPS

- [ ] **8.2.1** Let's Encrypt
  - [ ] Certbot настроен
  - [ ] Автообновление
  - Файлы: `nginx/ssl/init-letsencrypt.sh`

- [ ] **8.2.2] Security headers
  - [ ] HSTS
  - [ ] CSP
  - [ ] X-Frame-Options
  - Файлы: `nginx/conf.d/app.conf`

#### 8.3 CI/CD

- [ ] **8.3.1** GitHub Actions / GitLab CI
  - [ ] Auto-run тестов
  - [ ] Auto-build Docker images
  - [ ] Auto-deploy на staging
  - Файлы: `.github/workflows/ci.yml`, `.gitlab-ci.yml`

- [ ] **8.3.2] Staging environment
  - [ ] Автоматический деплой на staging
  - [ ] Ручной approval для production
  - Файлы: `.gitlab-ci.yml`

#### 8.4 Backup и Recovery

- [ ] **8.4.1** Database backups
  - [ ] Ежедневные бэкапы
  - [ ] Хранение на S3
  - [ ] Тест восстановления
  - Файлы: `scripts/backup.sh`

- [ ] **8.4.2** Disaster recovery plan
  - [ ] Документация
  - [ ] Тестирование DR
  - Файлы: `docs/DISASTER_RECOVERY.md`

#### 8.5 Monitoring в production

- [ ] **8.5.1** Application monitoring
  - [ ] Sentry для ошибок
  - [ ] Prometheus + Grafana
  - Файлы: `backend/lottery_core/settings.py`

- [ ] **8.5.2] Uptime monitoring
  - [ ] UptimeRobot / Pingdom
  - [ ] Алерты при downtime
  - External service

**ПРОВЕРКА ЭТАП 8:**
- [ ] SSL сертификат установлен
- [ ] HTTPS работает
- [ ] Бэкапы создаются автоматически
- [ ] CI/CD pipeline работает
- [ ] Monitoring активен
- [ ] Recovery тест успешен

---

### 📚 ЭТАП 9: ДОКУМЕНТАЦИЯ (ВАЖНО)

**Время**: 1 неделя
**Приоритет**: ⭐⭐ ВЫСОКИЙ
**Зависимости**: Все предыдущие

#### 9.1 Техническая документация

- [ ] **9.1.1** API Documentation
  - [ ] Swagger/OpenAPI актуален
  - [ ] Примеры запросов/ответов
  - Файлы: `docs/API.md`

- [ ] **9.1.2** Architecture documentation
  - [ ] Описание архитектуры
  - [ ] Диаграммы
  - Файлы: `docs/ARCHITECTURE.md`

- [ ] **9.1.3** Database schema
  - [ ] ER диаграммы
  - [ ] Описание моделей
  - Файлы: `docs/DATABASE.md`

#### 9.2 Пользовательская документация

- [ ] **9.2.1** User guide
  - [ ] Регистрация
  - [ ] Депозит
  - [ ] Игра
  - [ ] Вывод
  - Файлы: `docs/USER_GUIDE.md`

- [ ] **9.2.2] Admin guide
  - [ ] Управление админами
  - [ ] Управление играми
  - [ ] Поддержка
  - Файлы: `docs/ADMIN_GUIDE.md`

#### 9.3 Deployment documentation

- [ ] **9.3.1** Deployment guide
  - [ ] Пошаговая инструкция
  - [ ] Troubleshooting
  - Файлы: `docs/DEPLOYMENT.md`

**ПРОВЕРКА ЭТАП 9:**
- [ ] Документация полная
- [ ] Swagger обновлен
- [ ] Гайды понятны
- [ ] Diagrams созданы

---

## 4. КОНТРОЛЬНЫЕ ТОЧКИ (MILESTONES)

### 🎯 MILESTONE 1: FOUNDATION (Конец Этапа 0)
**Дата**: Неделя 3-4
**Критерии успеха:**
- [ ] Game Engine Core работает
- [ ] Система прав доступа реализована
- [ ] Super Admin может создавать Admin
- [ ] Support имеет доступ только к чату
- [ ] Frontend framework готов

**Демонстрация:**
- Создать тестового админа
- Показать список прав
- Загрузить тестовую игру

---

### 🎯 MILESTONE 2: FIRST GAME (Конец Этапа 1)
**Дата**: Неделя 7-9
**Критерии успеха:**
- [ ] Lottery работает как модуль игры
- [ ] RNG прошел тесты
- [ ] Розыгрыши проводятся автоматически
- [ ] Верификация работает
- [ ] Пользователи могут покупать билеты

**Демонстрация:**
- Купить билет
- Дождаться розыгрыша
- Проверить верификацию

---

### 🎯 MILESTONE 3: PAYMENTS LIVE (Конец Этапа 2)
**Дата**: Неделя 10-13
**Критерии успеха:**
- [ ] Stripe интеграция работает
- [ ] PayPal интеграция работает
- [ ] UnifiedWallet функционирует
- [ ] Депозиты и выводы работают
- [ ] Webhooks обрабатываются

**Демонстрация:**
- Депозит через Stripe
- Игра в Lottery
- Вывод средств

---

### 🎯 MILESTONE 4: MULTI-GAME PLATFORM (Конец Этапа 4)
**Дата**: Неделя 13-17
**Критерии успеха:**
- [ ] Slots игра работает
- [ ] Обе игры используют общий кошелек
- [ ] Аналитика собирается по обеим играм
- [ ] Админ может управлять обеими играми

**Демонстрация:**
- Сыграть в Lottery
- Сыграть в Slots
- Показать общий баланс
- Показать аналитику

---

### 🎯 MILESTONE 5: SECURE PLATFORM (Конец Этапа 5)
**Дата**: Неделя 15-20
**Критерии успеха:**
- [ ] 2FA для админов
- [ ] Rate limiting активен
- [ ] PII зашифрованы
- [ ] Security audit пройден

**Демонстрация:**
- Войти с 2FA
- Попытаться brute-force (должно быть заблокировано)
- Показать зашифрованные данные в БД

---

### 🎯 MILESTONE 6: PRODUCTION READY (Конец Этапа 8)
**Дата**: Неделя 17-22
**Критерии успеха:**
- [ ] Все тесты проходят
- [ ] Load test успешен
- [ ] Monitoring активен
- [ ] Backups настроены
- [ ] CI/CD работает

**Демонстрация:**
- Деплой на production
- Создать реального пользователя
- Провести реальную транзакцию
- Показать monitoring

---

## 5. ФАЙЛЫ К УДАЛЕНИЮ

### Системные файлы (немедленное удаление)
```bash
# Удалить все .DS_Store
find . -name ".DS_Store" -type f -delete

# Удалить логи
rm -f build.log

# Удалить пустые директории
rm -rf tmp_euro_lottery/
```

### Дублирующиеся .env файлы
```bash
# Оставить только .env и .env.example
rm -f .env.local
rm -f backend/.env
rm -f frontend/.env
```

### Подозрительные файлы
```bash
# Activity simulator (создает фейковую активность)
rm -f frontend/src/services/activitySimulator.js

# Простые тесты (если есть полные версии)
find . -name "*.test.simple.js" -type f -delete
```

### Файлы с низким приоритетом (можно удалить позже)
```bash
# GradientHeading (используется только 1 раз - можно inline)
rm -f frontend/src/components/GradientHeading.js

# NetworkStatusBar (можно объединить с другим UI)
# - сначала проверить использование
# - если только в App.js, можно inline
```

**Итого к удалению**: ~25-30 файлов, ~2-3MB

---

## 6. РИСКИ И РЕШЕНИЯ

### 6.1 Технические риски

| Риск | Вероятность | Влияние | Решение |
|------|-------------|---------|---------|
| Over-engineering на раннем этапе | Высокая | Высокое | Начать с минимальной функциональности, расширять позже |
| Проблемы с производительностью RNG | Средняя | Критическое | Comprehensive тесты, load testing |
| Сложности с Stripe/PayPal | Средняя | Высокое | Использовать тестовые режимы, fallback |
| WebSocket проблемы (чат) | Средняя | Среднее | Polling как fallback |
| Docker осложнения | Низкая | Среднее | Использовать docker-compose, хорошо документировать |

### 6.2 Бизнес риски

| Риск | Вероятность | Влияние | Решение |
|------|-------------|---------|---------|
| Изменение требований | Высокая | Среднее | Модульная архитектура, гибкость |
| Недостаточный бюджет | Средняя | Высокое | Приоритизация, MVP сначала |
| Проблемы с лицензированием лотереи | Высокая | Критическое | Юридическая консультация на раннем этапе |
| Конкуренция | Высокая | Среднее | Уникальные фичи, хороший UX |

### 6.3 Риски безопасности

| Риск | Вероятность | Влияние | Решение |
|------|-------------|---------|---------|
| Взлом админского аккаунта | Средняя | Критическое | 2FA, IP whitelisting, мониторинг |
| RNG манипуляции | Низкая | Критическое | Внешний аудит, верификация |
| Money laundering | Средняя | Высокое | KYC, AML процедуры, лимиты |
| DDoS атаки | Средняя | Высокое | Rate limiting, Cloudflare |

---

## 📊 МЕТРИКИ УСПЕХА

### Код
- [ ] Backend coverage > 90%
- [ ] Frontend coverage > 70%
- [ ] 0 критических уязвимостей
- [ ] < 5% техдолга

### Производительность
- [ ] Response time < 200ms (p95)
- [ ] Uptime > 99.9%
- [ ] 1000+ concurrent пользователей

### Бизнес
- [ ] Time to first deposit < 5 минут
- [ ] Payment success rate > 95%
- [ ] Support response time < 5 минут

---

## 📞 КОНТАКТЫ И ПОДДЕРЖКА

**Вопросы по плану**: Обратиться к ведущему разработчику
**Изменения в плане**: Обновить этот файл, уведомить команду
**Блокеры**: Сообщить немедленно

---

## 📝 ИСТОРИЯ ИЗМЕНЕНИЙ

| Дата | Версия | Изменения | Автор |
|------|--------|-----------|-------|
| 2025-03-21 | 1.0 | Изначальная версия | Claude |

---

**ПРИМЕЧАНИЕ**: Этот документ является live документом и должен обновляться по мере прогресса проекта.

**END OF MASTER PROJECT PLAN**
