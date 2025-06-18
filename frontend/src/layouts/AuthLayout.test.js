import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import AuthLayout from './AuthLayout';

// Мокаем useTheme
jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    colors: {
      background: '#f5f5f5',
      card: 'white',
      primary: '#3f51b5',
      textLight: '#757575'
    },
    borderRadius: '8px',
    shadows: {
      md: '0 4px 6px rgba(0,0,0,0.1)'
    }
  })
}));

// Мокаем Outlet для тестирования содержимого
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  Outlet: () => <div data-testid="auth-outlet">Auth Form Content</div>
}));

// Создаем мок стора
const mockStore = configureMockStore([thunk]);

const renderWithProviders = (component, initialState = {}) => {
  const store = mockStore({
    auth: {
      isAuthenticated: false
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

const renderWithMemoryRouter = (component, initialState = {}, initialEntries = ['/login']) => {
  const store = mockStore({
    auth: {
      isAuthenticated: false
    },
    ...initialState
  });
  
  return {
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={initialEntries}>
          {component}
        </MemoryRouter>
      </Provider>
    ),
    store
  };
};

describe('AuthLayout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('рендерит auth layout для неаутентифицированного пользователя', () => {
    renderWithProviders(<AuthLayout />);
    
    expect(screen.getByText('Euro Lottery')).toBeInTheDocument();
    expect(screen.getByText('Your gateway to European lotteries')).toBeInTheDocument();
    expect(screen.getByTestId('auth-outlet')).toBeInTheDocument();
  });

  test('перенаправляет на главную страницу для аутентифицированного пользователя', () => {
    renderWithMemoryRouter(<AuthLayout />, {
      auth: {
        isAuthenticated: true
      }
    });
    
    // Компонент должен перенаправить, поэтому auth content не должен отображаться
    expect(screen.queryByTestId('auth-outlet')).not.toBeInTheDocument();
  });

  test('отображает логотип с правильными стилями', () => {
    renderWithProviders(<AuthLayout />);
    
    const logo = screen.getByText('Euro Lottery');
    expect(logo).toBeInTheDocument();
    expect(logo).toHaveStyle({
      color: '#3f51b5',
      fontSize: '28px'
    });
  });

  test('отображает описание под логотипом', () => {
    renderWithProviders(<AuthLayout />);
    
    const description = screen.getByText('Your gateway to European lotteries');
    expect(description).toBeInTheDocument();
    expect(description).toHaveStyle({
      color: '#757575'
    });
  });

  test('применяет стили темы к layout', () => {
    renderWithProviders(<AuthLayout />);
    
    const authLayout = document.querySelector('.auth-layout');
    expect(authLayout).toHaveStyle({
      backgroundColor: '#f5f5f5',
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px'
    });
  });

  test('применяет стили темы к auth card', () => {
    renderWithProviders(<AuthLayout />);
    
    const authCard = document.querySelector('.auth-card');
    expect(authCard).toHaveStyle({
      backgroundColor: 'white',
      borderRadius: '8px',
      boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
      padding: '30px',
      maxWidth: '450px',
      margin: '0 auto'
    });
  });

  test('корректно обрабатывает отсутствие auth state', () => {
    const store = mockStore({});
    
    render(
      <Provider store={store}>
        <BrowserRouter>
          <AuthLayout />
        </BrowserRouter>
      </Provider>
    );
    
    // Должен отображаться как неаутентифицированный пользователь
    expect(screen.getByText('Euro Lottery')).toBeInTheDocument();
    expect(screen.getByTestId('auth-outlet')).toBeInTheDocument();
  });

  test('корректно обрабатывает undefined isAuthenticated', () => {
    renderWithProviders(<AuthLayout />, {
      auth: {
        isAuthenticated: undefined
      }
    });
    
    // При undefined должен показывать auth layout
    expect(screen.getByText('Euro Lottery')).toBeInTheDocument();
    expect(screen.getByTestId('auth-outlet')).toBeInTheDocument();
  });

  test('корректно обрабатывает null auth state', () => {
    renderWithProviders(<AuthLayout />, {
      auth: null
    });
    
    // При null auth state должен показывать auth layout
    expect(screen.getByText('Euro Lottery')).toBeInTheDocument();
    expect(screen.getByTestId('auth-outlet')).toBeInTheDocument();
  });

  test('рендерит иконку билета в логотипе', () => {
    renderWithProviders(<AuthLayout />);
    
    // Проверяем наличие иконки (FaTicketAlt)
    const logoContainer = screen.getByText('Euro Lottery').closest('div');
    expect(logoContainer.querySelector('svg')).toBeInTheDocument();
  });

  test('логотип является ссылкой на главную страницу', () => {
    renderWithProviders(<AuthLayout />);
    
    const logoLink = screen.getByText('Euro Lottery').closest('a');
    expect(logoLink).toHaveAttribute('href', '/');
    expect(logoLink).toHaveClass('text-decoration-none');
  });

  test('применяет правильную структуру CSS классов', () => {
    renderWithProviders(<AuthLayout />);
    
    expect(document.querySelector('.auth-layout')).toBeInTheDocument();
    expect(document.querySelector('.auth-container')).toBeInTheDocument();
    expect(document.querySelector('.auth-card')).toBeInTheDocument();
    expect(document.querySelector('.auth-logo')).toBeInTheDocument();
  });

  test('использует дефолтные стили когда theme отсутствует', () => {
    // Мокаем useTheme чтобы вернуть null
    const useTheme = require('../context/ThemeContext').useTheme;
    useTheme.mockReturnValue(null);
    
    renderWithProviders(<AuthLayout />);
    
    const authLayout = document.querySelector('.auth-layout');
    expect(authLayout).toHaveStyle({
      backgroundColor: '#f5f5f5'
    });
    
    const authCard = document.querySelector('.auth-card');
    expect(authCard).toHaveStyle({
      backgroundColor: 'white',
      borderRadius: '8px'
    });
  });

  test('корректно центрирует содержимое', () => {
    renderWithProviders(<AuthLayout />);
    
    const authLayout = document.querySelector('.auth-layout');
    expect(authLayout).toHaveStyle({
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    });
  });

  test('имеет правильные размеры и отступы', () => {
    renderWithProviders(<AuthLayout />);
    
    const authLayout = document.querySelector('.auth-layout');
    expect(authLayout).toHaveStyle({
      minHeight: '100vh',
      padding: '20px'
    });
    
    const authCard = document.querySelector('.auth-card');
    expect(authCard).toHaveStyle({
      maxWidth: '450px',
      padding: '30px',
      margin: '0 auto'
    });
  });

  test('логотип имеет правильные стили выравнивания', () => {
    renderWithProviders(<AuthLayout />);
    
    const logoDiv = screen.getByText('Euro Lottery').closest('div').parentElement;
    expect(logoDiv).toHaveStyle({
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    });
  });

  test('текст описания имеет правильные классы Bootstrap', () => {
    renderWithProviders(<AuthLayout />);
    
    const description = screen.getByText('Your gateway to European lotteries');
    expect(description).toHaveClass('mt-2', 'text-muted');
  });

  test('auth logo контейнер имеет правильные классы Bootstrap', () => {
    renderWithProviders(<AuthLayout />);
    
    const logoContainer = document.querySelector('.auth-logo');
    expect(logoContainer).toHaveClass('text-center', 'mb-4');
  });

  test('auth container использует Bootstrap Container компонент', () => {
    renderWithProviders(<AuthLayout />);
    
    expect(document.querySelector('.auth-container')).toBeInTheDocument();
  });

  test('правильно обрабатывает разные состояния аутентификации', () => {
    const testCases = [
      { isAuthenticated: false, shouldShowAuthForm: true },
      { isAuthenticated: true, shouldShowAuthForm: false },
      { isAuthenticated: null, shouldShowAuthForm: true },
      { isAuthenticated: undefined, shouldShowAuthForm: true }
    ];
    
    testCases.forEach(({ isAuthenticated, shouldShowAuthForm }) => {
      const { unmount } = renderWithProviders(<AuthLayout />, {
        auth: { isAuthenticated }
      });
      
      if (shouldShowAuthForm) {
        expect(screen.queryByTestId('auth-outlet')).toBeInTheDocument();
      } else {
        expect(screen.queryByTestId('auth-outlet')).not.toBeInTheDocument();
      }
      
      unmount();
    });
  });
});