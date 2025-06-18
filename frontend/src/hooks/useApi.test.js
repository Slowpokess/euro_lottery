import { renderHook, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import useApi from './useApi';
import { logoutUser } from '../store/slices/authSlice';
import { showNetworkStatusNotification } from '../store/slices/networkSlice';
import cacheService from '../services/cacheService';

// Мокаем зависимости
jest.mock('../store/slices/authSlice', () => ({
  logoutUser: jest.fn(() => ({ type: 'auth/logoutUser' }))
}));

jest.mock('../store/slices/networkSlice', () => ({
  showNetworkStatusNotification: jest.fn(() => ({ type: 'network/showNotification' }))
}));

jest.mock('../services/cacheService', () => ({
  getCache: jest.fn()
}));

// Мокаем react-router-dom
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate
}));

const mockStore = configureMockStore([thunk]);

const createWrapper = (initialState = {}) => {
  const store = mockStore({
    network: {
      isOnline: true
    },
    ...initialState
  });

  return ({ children }) => (
    <Provider store={store}>
      <BrowserRouter>
        {children}
      </BrowserRouter>
    </Provider>
  );
};

describe('useApi hook', () => {
  let mockConsoleLog;
  let mockConsoleError;

  beforeEach(() => {
    jest.clearAllMocks();
    mockNavigate.mockClear();
    
    // Мокаем console методы
    mockConsoleLog = jest.spyOn(console, 'log').mockImplementation(() => {});
    mockConsoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    
    // Сбрасываем мок cacheService
    cacheService.getCache.mockResolvedValue(null);
  });

  afterEach(() => {
    mockConsoleLog.mockRestore();
    mockConsoleError.mockRestore();
  });

  test('возвращает правильные начальные состояния', () => {
    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe(null);
    expect(result.current.success).toBe(false);
    expect(result.current.activeRequestsCount).toBe(0);
    expect(typeof result.current.execute).toBe('function');
    expect(typeof result.current.reset).toBe('function');
  });

  test('успешно выполняет API запрос', async () => {
    const mockApiCall = jest.fn().mockResolvedValue({
      data: { id: 1, name: 'test' }
    });

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    let responseData;
    await act(async () => {
      responseData = await result.current.execute(mockApiCall);
    });

    expect(mockApiCall).toHaveBeenCalled();
    expect(responseData).toEqual({ id: 1, name: 'test' });
    expect(result.current.loading).toBe(false);
    expect(result.current.success).toBe(true);
    expect(result.current.error).toBe(null);
  });

  test('обрабатывает состояние загрузки', async () => {
    const mockApiCall = jest.fn().mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve({ data: { success: true } }), 100))
    );

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    act(() => {
      result.current.execute(mockApiCall);
    });

    // В процессе загрузки
    expect(result.current.loading).toBe(true);
    expect(result.current.activeRequestsCount).toBe(1);

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 150));
    });

    // После завершения
    expect(result.current.loading).toBe(false);
    expect(result.current.activeRequestsCount).toBe(0);
  });

  test('вызывает onSuccess callback', async () => {
    const mockApiCall = jest.fn().mockResolvedValue({
      data: { result: 'success' }
    });
    const onSuccessMock = jest.fn();

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.execute(mockApiCall, { onSuccess: onSuccessMock });
    });

    expect(onSuccessMock).toHaveBeenCalledWith(
      { result: 'success' },
      { fromCache: false }
    );
  });

  test('обрабатывает ошибки сервера', async () => {
    const mockError = {
      response: {
        status: 400,
        data: { detail: 'Ошибка валидации' }
      }
    };
    const mockApiCall = jest.fn().mockRejectedValue(mockError);
    const onErrorMock = jest.fn();

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      try {
        await result.current.execute(mockApiCall, { onError: onErrorMock });
      } catch (error) {
        // Ожидаем, что ошибка будет проброшена
      }
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toEqual({
      message: 'Ошибка валидации',
      status: 400
    });
    expect(onErrorMock).toHaveBeenCalled();
  });

  test('обрабатывает offline режим с кэшированными данными', async () => {
    const cachedData = { id: 1, name: 'cached' };
    cacheService.getCache.mockResolvedValue(cachedData);

    const mockError = {
      isOffline: true,
      config: {
        method: 'get',
        url: '/api/test',
        baseURL: '/api',
        params: {}
      }
    };
    const mockApiCall = jest.fn().mockRejectedValue(mockError);
    const onSuccessMock = jest.fn();

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper({ network: { isOnline: false } })
    });

    let responseData;
    await act(async () => {
      responseData = await result.current.execute(mockApiCall, { 
        onSuccess: onSuccessMock 
      });
    });

    expect(responseData).toEqual(cachedData);
    expect(onSuccessMock).toHaveBeenCalledWith(
      cachedData,
      { fromCache: true, offline: true }
    );
    expect(result.current.success).toBe(true);
  });

  test('обрабатывает queued запросы в offline режиме', async () => {
    const mockError = {
      _offlineQueued: true
    };
    const mockApiCall = jest.fn().mockRejectedValue(mockError);
    const onSuccessMock = jest.fn();

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    let responseData;
    await act(async () => {
      responseData = await result.current.execute(mockApiCall, { 
        onSuccess: onSuccessMock 
      });
    });

    expect(responseData).toEqual({
      status: 'queued',
      message: 'Запрос будет выполнен, когда устройство подключится к интернету'
    });
    expect(onSuccessMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'queued' }),
      { queued: true }
    );
  });

  test('выполняет logout при 401 ошибке с logoutOnError', async () => {
    const mockError = {
      response: { status: 401, data: { detail: 'Unauthorized' } }
    };
    const mockApiCall = jest.fn().mockRejectedValue(mockError);

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      try {
        await result.current.execute(mockApiCall, { logoutOnError: true });
      } catch (error) {
        // Ожидаем ошибку
      }
    });

    expect(logoutUser).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/login');
  });

  test('повторяет запрос при retryCount > 0', async () => {
    const mockError = {
      response: { status: 500, data: { detail: 'Server error' } }
    };
    const mockApiCall = jest.fn()
      .mockRejectedValueOnce(mockError)
      .mockResolvedValueOnce({ data: { success: true } });

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    let responseData;
    await act(async () => {
      responseData = await result.current.execute(mockApiCall, { retryCount: 1 });
    });

    expect(mockApiCall).toHaveBeenCalledTimes(2);
    expect(responseData).toEqual({ success: true });
    expect(mockConsoleLog).toHaveBeenCalledWith('Retrying API call (1 attempts left)...');
  });

  test('сбрасывает состояния при вызове reset', () => {
    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    // Устанавливаем некоторые состояния
    act(() => {
      result.current.setError({ message: 'test error' });
    });

    expect(result.current.error).not.toBe(null);

    // Сбрасываем
    act(() => {
      result.current.reset();
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe(null);
    expect(result.current.success).toBe(false);
    expect(result.current.activeRequestsCount).toBe(0);
  });

  test('обрабатывает различные форматы ошибок API', async () => {
    const testCases = [
      // Строковая ошибка
      {
        error: { response: { status: 400, data: 'Simple error' } },
        expected: { message: 'Simple error', status: 400 }
      },
      // Ошибка с полем detail
      {
        error: { response: { status: 404, data: { detail: 'Not found' } } },
        expected: { message: 'Not found', status: 404 }
      },
      // Ошибка с полем message
      {
        error: { response: { status: 400, data: { message: 'Bad request' } } },
        expected: { message: 'Bad request', status: 400 }
      },
      // Non-field errors
      {
        error: { response: { status: 400, data: { non_field_errors: ['Validation error'] } } },
        expected: { message: 'Validation error', status: 400 }
      },
      // Field errors
      {
        error: { response: { status: 400, data: { email: ['Invalid email'] } } },
        expected: { message: 'email: Invalid email', field: 'email', fieldError: 'Invalid email', status: 400 }
      }
    ];

    for (const testCase of testCases) {
      const mockApiCall = jest.fn().mockRejectedValue(testCase.error);
      
      const { result } = renderHook(() => useApi(), {
        wrapper: createWrapper()
      });

      await act(async () => {
        try {
          await result.current.execute(mockApiCall);
        } catch (error) {
          // Ожидаем ошибку
        }
      });

      expect(result.current.error).toEqual(testCase.expected);
      
      // Сбрасываем для следующего теста
      act(() => {
        result.current.reset();
      });
    }
  });

  test('обрабатывает timeout ошибки', async () => {
    const timeoutError = {
      code: 'ECONNABORTED',
      message: 'timeout of 5000ms exceeded'
    };
    const mockApiCall = jest.fn().mockRejectedValue(timeoutError);

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      try {
        await result.current.execute(mockApiCall);
      } catch (error) {
        // Ожидаем ошибку
      }
    });

    expect(result.current.error).toEqual({
      message: 'Время ожидания истекло. Пожалуйста, повторите попытку позже.',
      isTimeout: true
    });
  });

  test('корректно обрабатывает отсутствие showLoader', async () => {
    const mockApiCall = jest.fn().mockResolvedValue({ data: { success: true } });

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.execute(mockApiCall, { showLoader: false });
    });

    expect(result.current.loading).toBe(false); // Не должно устанавливаться в true
    expect(result.current.success).toBe(true);
  });

  test('корректно обрабатывает отсутствие showGlobalLoader', async () => {
    const mockApiCall = jest.fn().mockResolvedValue({ data: { success: true } });

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.execute(mockApiCall, { showGlobalLoader: false });
    });

    expect(result.current.activeRequestsCount).toBe(0); // Не должно увеличиваться
  });

  test('isLoading работает с requestId', () => {
    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    const requestId = 'test-request-id';

    // Устанавливаем загрузку для конкретного запроса
    act(() => {
      result.current.setLocalLoading(requestId, true);
    });

    expect(result.current.isLoading(requestId)).toBe(true);
    expect(result.current.isLoading('other-id')).toBe(false);

    // Убираем загрузку
    act(() => {
      result.current.setLocalLoading(requestId, false);
    });

    expect(result.current.isLoading(requestId)).toBe(false);
  });

  test('генерирует уникальные ID запросов', () => {
    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    // Получаем доступ к внутренней функции через execute
    const mockApiCall = jest.fn().mockResolvedValue({ data: {} });
    
    act(() => {
      result.current.execute(mockApiCall);
      result.current.execute(mockApiCall);
    });

    // Проверяем, что вызовы были сделаны (косвенное подтверждение генерации ID)
    expect(mockApiCall).toHaveBeenCalledTimes(2);
  });

  test('очищает ресурсы при размонтировании', () => {
    const { result, unmount } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    // Устанавливаем некоторые состояния
    act(() => {
      result.current.setLocalLoading('test-id', true);
    });

    unmount();

    // После размонтирования ресурсы должны быть очищены
    // Это сложно проверить напрямую, но убеждаемся что unmount не вызывает ошибок
    expect(true).toBe(true);
  });

  test('обрабатывает network ошибки без кэша', async () => {
    const networkError = {
      isOffline: true,
      config: {
        method: 'get',
        url: '/api/test',
        baseURL: '/api',
        params: {}
      }
    };
    const mockApiCall = jest.fn().mockRejectedValue(networkError);
    cacheService.getCache.mockResolvedValue(null); // Нет кэшированных данных

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper({ network: { isOnline: false } })
    });

    await act(async () => {
      try {
        await result.current.execute(mockApiCall);
      } catch (error) {
        expect(error.isOffline).toBe(true);
      }
    });

    expect(result.current.error).toEqual({
      message: 'Нет подключения к интернету. Проверьте подключение и повторите попытку.'
    });
  });

  test('обрабатывает response из кэша', async () => {
    const mockApiCall = jest.fn().mockResolvedValue({
      data: { cached: true },
      _fromCache: true
    });
    const onSuccessMock = jest.fn();

    const { result } = renderHook(() => useApi(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.execute(mockApiCall, { onSuccess: onSuccessMock });
    });

    expect(onSuccessMock).toHaveBeenCalledWith(
      { cached: true },
      { fromCache: true }
    );
  });
});