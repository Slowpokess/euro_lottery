import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import MainLayout from './MainLayout';
import { logoutUser } from '../store/slices/authSlice';
import { fetchUserNotifications } from '../store/slices/notificationSlice';

// Мокаем зависимости
jest.mock('../store/slices/authSlice', () => ({
  logoutUser: jest.fn(() => ({ type: 'auth/logoutUser' }))
}));

jest.mock('../store/slices/notificationSlice', () => ({
  fetchUserNotifications: jest.fn(() => ({ type: 'notifications/fetchUserNotifications' }))
}));

// Мокаем useTheme
jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    colors: {
      background: '#f5f5f5',
      text: '#333333',
      primary: '#3f51b5',
      card: 'white'
    },
    shadows: {
      sm: '0 2px 4px rgba(0,0,0,0.1)'
    },
    name: 'light',
    toggleTheme: jest.fn()
  })
}));

// Мокаем NotificationCenter
jest.mock('../components/notifications/NotificationCenter', () => {
  return function MockNotificationCenter() {
    return <div data-testid="notification-center">Notification Center</div>;
  };
});

// Мокаем react-router-dom
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
  Outlet: () => <div data-testid="outlet">Page Content</div>
}));

// Создаем мок стора
const mockStore = configureMockStore([thunk]);

const renderWithProviders = (component, initialState = {}) => {
  const store = mockStore({
    auth: {
      user: { username: 'testuser' },
      isAuthenticated: true
    },
    user: {
      profile: { balance: 150.75 }
    },
    ...initialState
  });
  
  return {
    ...render(
      <Provider store={store}>
        <BrowserRouter>
          {component}
        </BrowserRouter>
      </Provider>
    ),
    store
  };
};

describe('MainLayout', () => {
  let originalInnerWidth;

  beforeEach(() => {
    jest.clearAllMocks();
    mockNavigate.mockClear();
    
    // Мокаем window.innerWidth
    originalInnerWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1024
    });
    
    // Мокаем addEventListener и removeEventListener
    window.addEventListener = jest.fn();
    window.removeEventListener = jest.fn();
    
    // Мокаем console.error
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    window.innerWidth = originalInnerWidth;
    console.error.mockRestore();
  });

  test('рендерит основную структуру layout', () => {
    renderWithProviders(<MainLayout />);
    
    expect(screen.getByText('Euro Lottery')).toBeInTheDocument();
    expect(screen.getByTestId('notification-center')).toBeInTheDocument();
    expect(screen.getByText('Balance: €150.75')).toBeInTheDocument();
    expect(screen.getByText('Deposit')).toBeInTheDocument();
    expect(screen.getByText('testuser')).toBeInTheDocument();
    expect(screen.getByTestId('outlet')).toBeInTheDocument();
  });

  test('отображает правильный баланс пользователя', () => {
    renderWithProviders(<MainLayout />, {
      user: {
        profile: { balance: 250.50 }
      }
    });
    
    expect(screen.getByText('Balance: €250.50')).toBeInTheDocument();
  });

  test('отображает баланс по умолчанию когда нет данных', () => {
    renderWithProviders(<MainLayout />, {
      user: {
        profile: null
      }
    });
    
    expect(screen.getByText('Balance: €0.00')).toBeInTheDocument();
  });

  test('инициализирует уведомления при аутентификации', () => {
    const { store } = renderWithProviders(<MainLayout />);
    
    expect(store.getActions()).toContainEqual(
      expect.objectContaining({ type: 'notifications/fetchUserNotifications' })
    );
  });

  test('не инициализирует уведомления для неаутентифицированного пользователя', () => {
    const { store } = renderWithProviders(<MainLayout />, {
      auth: {
        isAuthenticated: false,
        user: null
      }
    });
    
    expect(store.getActions()).not.toContainEqual(
      expect.objectContaining({ type: 'notifications/fetchUserNotifications' })
    );
  });

  test('обрабатывает клик на логотип', () => {
    renderWithProviders(<MainLayout />);
    
    const logo = screen.getByText('Euro Lottery');
    fireEvent.click(logo);
    
    expect(mockNavigate).toHaveBeenCalledWith('/');
  });

  test('обрабатывает клик на кнопку Deposit', () => {
    renderWithProviders(<MainLayout />);
    
    const depositButton = screen.getByText('Deposit');
    fireEvent.click(depositButton);
    
    expect(mockNavigate).toHaveBeenCalledWith('/wallet');
  });

  test('обрабатывает выход из системы', async () => {
    const mockLogoutUser = logoutUser;
    mockLogoutUser.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({ success: true })
    });
    
    renderWithProviders(<MainLayout />);
    
    // Открываем dropdown пользователя
    const userDropdown = screen.getByText('testuser');
    fireEvent.click(userDropdown);
    
    // Кликаем Logout
    const logoutButton = screen.getByText('Logout');
    fireEvent.click(logoutButton);
    
    await waitFor(() => {
      expect(mockLogoutUser).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/login');
    });
  });

  test('обрабатывает ошибку при выходе из системы', async () => {
    const mockLogoutUser = logoutUser;
    mockLogoutUser.mockReturnValue({
      unwrap: jest.fn().mockRejectedValue(new Error('Logout failed'))
    });
    
    renderWithProviders(<MainLayout />);
    
    const userDropdown = screen.getByText('testuser');
    fireEvent.click(userDropdown);
    
    const logoutButton = screen.getByText('Logout');
    fireEvent.click(logoutButton);
    
    await waitFor(() => {
      expect(console.error).toHaveBeenCalledWith('Logout failed:', expect.any(Error));
      expect(mockNavigate).toHaveBeenCalledWith('/login');
    });
  });

  test('рендерит элементы sidebar', () => {
    renderWithProviders(<MainLayout />);
    
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Lotteries')).toBeInTheDocument();
    expect(screen.getByText('Results')).toBeInTheDocument();
    expect(screen.getByText('My Tickets')).toBeInTheDocument();
    expect(screen.getByText('Wallet')).toBeInTheDocument();
    expect(screen.getByText('History')).toBeInTheDocument();
    expect(screen.getByText('Statistics')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  test('обрабатывает навигацию по sidebar элементам', () => {
    renderWithProviders(<MainLayout />);
    
    const sidebarItems = [
      { text: 'Dashboard', path: '/' },
      { text: 'Lotteries', path: '/lotteries' },
      { text: 'Results', path: '/draws' },
      { text: 'My Tickets', path: '/my-tickets' },
      { text: 'Wallet', path: '/wallet' },
      { text: 'History', path: '/transaction-history' },
      { text: 'Statistics', path: '/lottery-statistics' },
      { text: 'Settings', path: '/notifications' }
    ];
    
    sidebarItems.forEach(item => {
      const element = screen.getByText(item.text);
      fireEvent.click(element);
      expect(mockNavigate).toHaveBeenCalledWith(item.path);
    });
  });

  test('обрабатывает навигацию по dropdown меню', () => {
    renderWithProviders(<MainLayout />);
    
    const userDropdown = screen.getByText('testuser');
    fireEvent.click(userDropdown);
    
    const menuItems = [
      { text: 'My Statistics', path: '/lottery-statistics' },
      { text: 'My Wallet', path: '/wallet' },
      { text: 'Notification Settings', path: '/notifications' }
    ];
    
    menuItems.forEach(item => {
      const element = screen.getByText(item.text);
      fireEvent.click(element);
      expect(mockNavigate).toHaveBeenCalledWith(item.path);
    });
  });

  test('обрабатывает изменение размера окна для мобильного вида', () => {
    const { rerender } = renderWithProviders(<MainLayout />);
    
    // Эмулируем мобильный размер экрана
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 767
    });
    
    // Эмулируем событие resize
    const resizeEvent = new Event('resize');
    window.dispatchEvent(resizeEvent);
    
    rerender(
      <Provider store={mockStore({
        auth: { user: { username: 'testuser' }, isAuthenticated: true },
        user: { profile: { balance: 150.75 } }
      })}>
        <BrowserRouter>
          <MainLayout />
        </BrowserRouter>
      </Provider>
    );
    
    expect(window.addEventListener).toHaveBeenCalledWith('resize', expect.any(Function));
  });

  test('отображает username по умолчанию когда user отсутствует', () => {
    renderWithProviders(<MainLayout />, {
      auth: {
        isAuthenticated: true,
        user: null
      }
    });
    
    expect(screen.getByText('Account')).toBeInTheDocument();
  });

  test('применяет стили темы', () => {
    renderWithProviders(<MainLayout />);
    
    const mainLayout = document.querySelector('.main-layout');
    expect(mainLayout).toHaveStyle({
      backgroundColor: '#f5f5f5',
      color: '#333333'
    });
  });

  test('рендерит кнопку переключения темы', () => {
    renderWithProviders(<MainLayout />);
    
    const themeToggle = screen.getByLabelText('Toggle theme');
    expect(themeToggle).toBeInTheDocument();
  });

  test('обрабатывает клик по кнопке переключения темы', () => {
    const mockToggleTheme = jest.fn();
    
    // Переопределяем мок useTheme
    const useTheme = require('../context/ThemeContext').useTheme;
    useTheme.mockReturnValue({
      colors: {
        background: '#f5f5f5',
        text: '#333333',
        primary: '#3f51b5',
        card: 'white'
      },
      shadows: {
        sm: '0 2px 4px rgba(0,0,0,0.1)'
      },
      name: 'light',
      toggleTheme: mockToggleTheme
    });
    
    renderWithProviders(<MainLayout />);
    
    const themeToggle = screen.getByLabelText('Toggle theme');
    fireEvent.click(themeToggle);
    
    expect(mockToggleTheme).toHaveBeenCalled();
  });

  test('отчищает слушатель событий при размонтировании', () => {
    const { unmount } = renderWithProviders(<MainLayout />);
    
    unmount();
    
    expect(window.removeEventListener).toHaveBeenCalledWith('resize', expect.any(Function));
  });

  test('корректно обрабатывает отсутствие theme контекста', () => {
    // Мокаем useTheme чтобы вернуть null
    const useTheme = require('../context/ThemeContext').useTheme;
    useTheme.mockReturnValue(null);
    
    renderWithProviders(<MainLayout />);
    
    // Компонент должен рендериться без ошибок с дефолтными стилями
    expect(screen.getByText('Euro Lottery')).toBeInTheDocument();
  });

  test('отображает правильные иконки для светлой темы', () => {
    renderWithProviders(<MainLayout />);
    
    // В светлой теме должна отображаться иконка луны
    const themeToggle = screen.getByLabelText('Toggle theme');
    expect(themeToggle.querySelector('svg')).toBeInTheDocument();
  });

  test('обрабатывает темную тему', () => {
    const useTheme = require('../context/ThemeContext').useTheme;
    useTheme.mockReturnValue({
      colors: {
        background: '#121212',
        text: '#ffffff',
        primary: '#3f51b5',
        card: '#1e1e1e'
      },
      shadows: {
        sm: '0 2px 4px rgba(255,255,255,0.1)'
      },
      name: 'dark',
      toggleTheme: jest.fn()
    });
    
    renderWithProviders(<MainLayout />);
    
    const mainLayout = document.querySelector('.main-layout');
    expect(mainLayout).toHaveStyle({
      backgroundColor: '#121212',
      color: '#ffffff'
    });
  });

  test('корректно обрабатывает collapsed состояние sidebar', () => {
    renderWithProviders(<MainLayout />);
    
    // В desktop режиме sidebar должен быть развернут по умолчанию
    const sidebar = document.querySelector('.sidebar');
    expect(sidebar).toBeInTheDocument();
  });

  test('адаптируется к мобильному размеру экрана', () => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 500
    });
    
    renderWithProviders(<MainLayout />);
    
    // В мобильном режиме некоторые элементы должны скрываться
    expect(window.addEventListener).toHaveBeenCalledWith('resize', expect.any(Function));
  });
});