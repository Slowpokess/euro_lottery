import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { renderHook, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ThemeProvider, useTheme } from './ThemeContext';
import themes from '../styles/theme';

// Мокаем themes
jest.mock('../styles/theme', () => ({
  light: {
    colors: {
      primary: '#3f51b5',
      background: '#ffffff',
      text: '#000000',
      card: '#f5f5f5'
    },
    typography: {
      fontFamily: 'Poppins, sans-serif',
      fontFamilyAlt: 'Montserrat, sans-serif'
    },
    borderRadius: {
      sm: '4px',
      md: '8px',
      lg: '12px'
    },
    spacing: {
      xs: '4px',
      sm: '8px',
      md: '16px'
    },
    shadows: {
      sm: '0 2px 4px rgba(0,0,0,0.1)',
      md: '0 4px 8px rgba(0,0,0,0.1)'
    }
  },
  dark: {
    colors: {
      primary: '#3f51b5',
      background: '#121212',
      text: '#ffffff',
      card: '#1e1e1e'
    },
    typography: {
      fontFamily: 'Poppins, sans-serif',
      fontFamilyAlt: 'Montserrat, sans-serif'
    },
    borderRadius: {
      sm: '4px',
      md: '8px',
      lg: '12px'
    },
    spacing: {
      xs: '4px',
      sm: '8px',
      md: '16px'
    },
    shadows: {
      sm: '0 2px 4px rgba(255,255,255,0.1)',
      md: '0 4px 8px rgba(255,255,255,0.1)'
    }
  }
}));

describe('ThemeContext', () => {
  let originalLocalStorage;
  let originalMatchMedia;
  let originalDocumentElement;
  let originalDocumentBody;
  let originalDocumentHead;

  beforeEach(() => {
    // Мокаем localStorage
    originalLocalStorage = global.localStorage;
    global.localStorage = {
      getItem: jest.fn(),
      setItem: jest.fn(),
      removeItem: jest.fn(),
      clear: jest.fn()
    };

    // Мокаем matchMedia
    originalMatchMedia = window.matchMedia;
    window.matchMedia = jest.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));

    // Сохраняем оригинальные DOM объекты 
    originalDocumentElement = document.documentElement;
    originalDocumentBody = document.body;
    originalDocumentHead = document.head;

    // Мокаем только методы, которые использует ThemeContext, не заменяя сами объекты
    jest.spyOn(document.documentElement.style, 'setProperty').mockImplementation(() => {});
    jest.spyOn(document.body.classList, 'add').mockImplementation(() => {});
    jest.spyOn(document.body.classList, 'remove').mockImplementation(() => {});
    jest.spyOn(document.head, 'appendChild').mockImplementation(() => {});
    jest.spyOn(document, 'querySelector').mockReturnValue(null);
    // Сохраняем оригинальный createElement
    const originalCreateElement = document.createElement.bind(document);
    jest.spyOn(document, 'createElement').mockImplementation((tagName) => {
      // Возвращаем реальный элемент, но appendChild будет замокан
      return originalCreateElement(tagName);
    });

    // Мокаем body.style только для нужных свойств
    Object.defineProperty(document.body.style, 'backgroundColor', {
      value: '',
      writable: true
    });
    Object.defineProperty(document.body.style, 'color', {
      value: '',
      writable: true
    });
  });

  afterEach(() => {
    global.localStorage = originalLocalStorage;
    window.matchMedia = originalMatchMedia;
    jest.restoreAllMocks();
  });

  describe('ThemeProvider', () => {
    test('рендерит children корректно', () => {
      render(
        <ThemeProvider>
          <div data-testid="child">Test Content</div>
        </ThemeProvider>
      );

      expect(screen.getByTestId('child')).toBeInTheDocument();
      expect(screen.getByText('Test Content')).toBeInTheDocument();
    });

    test('использует светлую тему по умолчанию', () => {
      global.localStorage.getItem.mockReturnValue(null);
      window.matchMedia.mockImplementation(() => ({ matches: false }));

      const TestComponent = () => {
        const theme = useTheme();
        return <div data-testid="theme-name">{theme.themeName}</div>;
      };

      render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-name')).toHaveTextContent('light');
    });

    test('использует сохраненную тему из localStorage', () => {
      global.localStorage.getItem.mockReturnValue('dark');

      const TestComponent = () => {
        const theme = useTheme();
        return <div data-testid="theme-name">{theme.themeName}</div>;
      };

      render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-name')).toHaveTextContent('dark');
    });

    test('использует системную тему когда нет сохраненной', () => {
      global.localStorage.getItem.mockReturnValue(null);
      window.matchMedia.mockImplementation(query => ({
        matches: query === '(prefers-color-scheme: dark)'
      }));

      const TestComponent = () => {
        const theme = useTheme();
        return <div data-testid="theme-name">{theme.themeName}</div>;
      };

      render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-name')).toHaveTextContent('dark');
    });

    test('переключает тему при вызове toggleTheme', () => {
      global.localStorage.getItem.mockReturnValue(null);

      const TestComponent = () => {
        const theme = useTheme();
        return (
          <div>
            <div data-testid="theme-name">{theme.themeName}</div>
            <button onClick={theme.toggleTheme} data-testid="toggle-btn">
              Toggle
            </button>
          </div>
        );
      };

      render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-name')).toHaveTextContent('light');

      fireEvent.click(screen.getByTestId('toggle-btn'));

      expect(screen.getByTestId('theme-name')).toHaveTextContent('dark');
      expect(global.localStorage.setItem).toHaveBeenCalledWith('theme', 'dark');
    });

    test('сохраняет выбранную тему в localStorage', () => {
      const TestComponent = () => {
        const theme = useTheme();
        return (
          <button onClick={theme.toggleTheme} data-testid="toggle-btn">
            Toggle
          </button>
        );
      };

      render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      fireEvent.click(screen.getByTestId('toggle-btn'));

      expect(global.localStorage.setItem).toHaveBeenCalledWith('theme', 'dark');
    });

    test('применяет CSS переменные для цветов', () => {
      render(
        <ThemeProvider>
          <div>Test</div>
        </ThemeProvider>
      );

      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--color-primary', '#3f51b5');
      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--color-background', '#ffffff');
      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--color-text', '#000000');
    });

    test('применяет CSS переменные для typography', () => {
      render(
        <ThemeProvider>
          <div>Test</div>
        </ThemeProvider>
      );

      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--font-family', 'Poppins, sans-serif');
      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--font-family-alt', 'Montserrat, sans-serif');
    });

    test('применяет CSS переменные для border radius', () => {
      render(
        <ThemeProvider>
          <div>Test</div>
        </ThemeProvider>
      );

      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--radius-sm', '4px');
      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--radius-md', '8px');
      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--radius-lg', '12px');
    });

    test('применяет CSS переменные для spacing', () => {
      render(
        <ThemeProvider>
          <div>Test</div>
        </ThemeProvider>
      );

      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--spacing-xs', '4px');
      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--spacing-sm', '8px');
      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--spacing-md', '16px');
    });

    test('применяет CSS переменные для shadows', () => {
      render(
        <ThemeProvider>
          <div>Test</div>
        </ThemeProvider>
      );

      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--shadow-sm', '0 2px 4px rgba(0,0,0,0.1)');
      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--shadow-md', '0 4px 8px rgba(0,0,0,0.1)');
    });

    test('устанавливает стили body для светлой темы', () => {
      render(
        <ThemeProvider>
          <div>Test</div>
        </ThemeProvider>
      );

      expect(document.body.style.backgroundColor).toBe('#ffffff');
      expect(document.body.style.color).toBe('#000000');
      expect(document.body.classList.remove).toHaveBeenCalledWith('dark-theme');
    });

    test('устанавливает стили body для темной темы', () => {
      global.localStorage.getItem.mockReturnValue('dark');

      render(
        <ThemeProvider>
          <div>Test</div>
        </ThemeProvider>
      );

      expect(document.body.style.backgroundColor).toBe('#121212');
      expect(document.body.style.color).toBe('#ffffff');
      expect(document.body.classList.add).toHaveBeenCalledWith('dark-theme');
    });

    test('загружает Google Fonts только один раз', () => {
      // Первый рендер
      render(
        <ThemeProvider>
          <div>Test 1</div>
        </ThemeProvider>
      );

      expect(document.createElement).toHaveBeenCalledWith('link');
      expect(document.head.appendChild).toHaveBeenCalledTimes(1);

      // Мокаем наличие link для Google Fonts
      document.querySelector.mockReturnValue({ href: 'fonts.googleapis.com' });

      // Второй рендер
      render(
        <ThemeProvider>
          <div>Test 2</div>
        </ThemeProvider>
      );

      // Не должно добавлять еще один link
      expect(document.head.appendChild).toHaveBeenCalledTimes(1);
    });

    test('обновляет CSS переменные при изменении темы', () => {
      const TestComponent = () => {
        const theme = useTheme();
        return (
          <button onClick={theme.toggleTheme} data-testid="toggle-btn">
            Toggle
          </button>
        );
      };

      const { rerender } = render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      // Переключаем тему
      fireEvent.click(screen.getByTestId('toggle-btn'));

      rerender(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      // Проверяем, что CSS переменные обновились для темной темы
      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--color-background', '#121212');
      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--color-text', '#ffffff');
    });

    test('обрабатывает некорректную сохраненную тему', () => {
      global.localStorage.getItem.mockReturnValue('invalid-theme');

      const TestComponent = () => {
        const theme = useTheme();
        return <div data-testid="theme-name">{theme.themeName}</div>;
      };

      render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      // Должен вернуться к светлой теме по умолчанию
      expect(screen.getByTestId('theme-name')).toHaveTextContent('light');
    });
  });

  describe('useTheme hook', () => {
    test('возвращает объект темы с правильными свойствами', () => {
      const TestComponent = () => {
        const theme = useTheme();
        return (
          <div>
            <div data-testid="primary-color">{theme.colors.primary}</div>
            <div data-testid="theme-name">{theme.themeName}</div>
            <div data-testid="has-toggle">{typeof theme.toggleTheme === 'function' ? 'yes' : 'no'}</div>
          </div>
        );
      };

      render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('primary-color')).toHaveTextContent('#3f51b5');
      expect(screen.getByTestId('theme-name')).toHaveTextContent('light');
      expect(screen.getByTestId('has-toggle')).toHaveTextContent('yes');
    });

    test('возвращает undefined при использовании вне ThemeProvider', () => {
      const TestComponent = () => {
        const theme = useTheme();
        return <div data-testid="theme-result">{theme?.themeName || 'no theme'}</div>;
      };

      render(<TestComponent />);
      
      expect(screen.getByTestId('theme-result')).toHaveTextContent('no theme');
    });

    test('позволяет вызывать toggleTheme из любого компонента', () => {
      const ChildComponent = () => {
        const theme = useTheme();
        return (
          <div>
            <div data-testid="child-theme">{theme.themeName}</div>
            <button onClick={theme.toggleTheme} data-testid="child-toggle">
              Child Toggle
            </button>
          </div>
        );
      };

      const ParentComponent = () => {
        const theme = useTheme();
        return (
          <div>
            <div data-testid="parent-theme">{theme.themeName}</div>
            <ChildComponent />
          </div>
        );
      };

      render(
        <ThemeProvider>
          <ParentComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('parent-theme')).toHaveTextContent('light');
      expect(screen.getByTestId('child-theme')).toHaveTextContent('light');

      fireEvent.click(screen.getByTestId('child-toggle'));

      expect(screen.getByTestId('parent-theme')).toHaveTextContent('dark');
      expect(screen.getByTestId('child-theme')).toHaveTextContent('dark');
    });
  });

  describe('renderHook тесты', () => {
    test('useTheme hook работает в renderHook', () => {
      const wrapper = ({ children }) => (
        <ThemeProvider>{children}</ThemeProvider>
      );

      const { result } = renderHook(() => useTheme(), { wrapper });

      expect(result.current.themeName).toBe('light');
      expect(result.current.colors.primary).toBe('#3f51b5');
      expect(typeof result.current.toggleTheme).toBe('function');
    });

    test('toggleTheme работает в renderHook', () => {
      const wrapper = ({ children }) => (
        <ThemeProvider>{children}</ThemeProvider>
      );

      const { result } = renderHook(() => useTheme(), { wrapper });

      expect(result.current.themeName).toBe('light');

      act(() => {
        result.current.toggleTheme();
      });

      expect(result.current.themeName).toBe('dark');
      expect(global.localStorage.setItem).toHaveBeenCalledWith('theme', 'dark');
    });

    test('повторный toggleTheme возвращает к исходной теме', () => {
      const wrapper = ({ children }) => (
        <ThemeProvider>{children}</ThemeProvider>
      );

      const { result } = renderHook(() => useTheme(), { wrapper });

      expect(result.current.themeName).toBe('light');

      act(() => {
        result.current.toggleTheme();
      });

      expect(result.current.themeName).toBe('dark');

      act(() => {
        result.current.toggleTheme();
      });

      expect(result.current.themeName).toBe('light');
    });
  });

  describe('Интеграционные тесты', () => {
    test('полный цикл переключения темы обновляет все свойства', () => {
      const TestComponent = () => {
        const theme = useTheme();
        return (
          <div>
            <div data-testid="bg-color">{theme.colors.background}</div>
            <div data-testid="text-color">{theme.colors.text}</div>
            <button onClick={theme.toggleTheme} data-testid="toggle">
              Toggle
            </button>
          </div>
        );
      };

      render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      // Начальные значения (светлая тема)
      expect(screen.getByTestId('bg-color')).toHaveTextContent('#ffffff');
      expect(screen.getByTestId('text-color')).toHaveTextContent('#000000');

      // Переключаем на темную тему
      fireEvent.click(screen.getByTestId('toggle'));

      expect(screen.getByTestId('bg-color')).toHaveTextContent('#121212');
      expect(screen.getByTestId('text-color')).toHaveTextContent('#ffffff');
    });

    test('несколько компонентов синхронизируются при изменении темы', () => {
      const Component1 = () => {
        const theme = useTheme();
        return <div data-testid="comp1-theme">{theme.themeName}</div>;
      };

      const Component2 = () => {
        const theme = useTheme();
        return (
          <div>
            <div data-testid="comp2-theme">{theme.themeName}</div>
            <button onClick={theme.toggleTheme} data-testid="comp2-toggle">
              Toggle
            </button>
          </div>
        );
      };

      render(
        <ThemeProvider>
          <Component1 />
          <Component2 />
        </ThemeProvider>
      );

      expect(screen.getByTestId('comp1-theme')).toHaveTextContent('light');
      expect(screen.getByTestId('comp2-theme')).toHaveTextContent('light');

      fireEvent.click(screen.getByTestId('comp2-toggle'));

      expect(screen.getByTestId('comp1-theme')).toHaveTextContent('dark');
      expect(screen.getByTestId('comp2-theme')).toHaveTextContent('dark');
    });
  });
});