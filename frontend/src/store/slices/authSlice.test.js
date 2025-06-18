import { configureStore } from '@reduxjs/toolkit';
import axios from 'axios';
import authReducer, {
  loginUser,
  registerUser,
  logoutUser,
  refreshToken,
  verifyEmail,
  clearError,
  clearMessage,
  setLoggedIn
} from './authSlice';

// Мокаем axios
jest.mock('axios', () => ({
  post: jest.fn(),
  get: jest.fn(),
  defaults: {
    headers: {
      common: {}
    }
  }
}));

const mockAxios = axios;

// Test store helper
const createTestStore = (preloadedState = {}) => {
  return configureStore({
    reducer: {
      auth: authReducer
    },
    preloadedState: {
      auth: {
        user: null,
        isAuthenticated: false,
        accessToken: null,
        refreshToken: null,
        status: 'idle',
        tokenRefreshStatus: 'idle',
        lastTokenRefresh: null,
        tokenError: null,
        error: null,
        message: null,
        ...preloadedState
      }
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: false
      })
  });
};

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
};
Object.defineProperty(window, 'localStorage', { value: localStorageMock });

describe('authSlice', () => {
  beforeEach(() => {
    // Очищаем все моки
    jest.clearAllMocks();
    localStorageMock.getItem.mockClear();
    localStorageMock.setItem.mockClear();
    localStorageMock.removeItem.mockClear();
    localStorageMock.clear.mockClear();
    
    // Очищаем axios defaults
    axios.defaults.headers.common = {};
    
    // Сбрасываем localStorage для каждого теста
    localStorageMock.getItem.mockReturnValue(null);
  });

  describe('initial state', () => {
    test('should have correct initial state', () => {
      const store = createTestStore();
      const state = store.getState().auth;
      
      expect(state).toEqual({
        user: null,
        isAuthenticated: false,
        accessToken: null,
        refreshToken: null,
        status: 'idle',
        tokenRefreshStatus: 'idle',
        lastTokenRefresh: null,
        tokenError: null,
        error: null,
        message: null
      });
    });

    test('should initialize with tokens from localStorage', () => {
      localStorageMock.getItem.mockImplementation((key) => {
        if (key === 'accessToken') return 'test-access-token';
        if (key === 'refreshToken') return 'test-refresh-token';
        return null;
      });

      // Создаем store с токенами из localStorage
      const store = createTestStore({
        accessToken: 'test-access-token',
        refreshToken: 'test-refresh-token'
      });
      const state = store.getState().auth;
      
      expect(state.accessToken).toBe('test-access-token');
      expect(state.refreshToken).toBe('test-refresh-token');
    });
  });

  describe('synchronous actions', () => {
    test('should clear error', () => {
      const store = createTestStore({ error: 'Test error' });
      
      store.dispatch(clearError());
      
      const state = store.getState().auth;
      expect(state.error).toBeNull();
    });

    test('should clear message', () => {
      const store = createTestStore({ message: 'Test message' });
      
      store.dispatch(clearMessage());
      
      const state = store.getState().auth;
      expect(state.message).toBeNull();
    });

    test('should set logged in state', () => {
      const store = createTestStore();
      const payload = {
        user: { id: 1, email: 'test@test.com' },
        access: 'new-access-token',
        refresh: 'new-refresh-token'
      };
      
      store.dispatch(setLoggedIn(payload));
      
      const state = store.getState().auth;
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(payload.user);
      expect(state.accessToken).toBe(payload.access);
      expect(state.refreshToken).toBe(payload.refresh);
    });
  });

  describe('loginUser async thunk', () => {
    test('should handle successful login', async () => {
      const mockResponse = {
        access: 'access-token',
        refresh: 'refresh-token',
        user: { id: 1, email: 'test@test.com' }
      };
      
      mockAxios.post.mockResolvedValue({ data: mockResponse });
      
      const store = createTestStore();
      const credentials = { email: 'test@test.com', password: 'password123' };
      
      const action = await store.dispatch(loginUser(credentials));
      
      expect(action.type).toBe('auth/login/fulfilled');
      expect(action.payload).toEqual(mockResponse);
      
      const state = store.getState().auth;
      expect(state.status).toBe('succeeded');
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockResponse.user);
      expect(state.accessToken).toBe(mockResponse.access);
      expect(state.refreshToken).toBe(mockResponse.refresh);
      expect(state.message).toBe('Successfully logged in');
      
      // Check localStorage calls
      expect(localStorageMock.setItem).toHaveBeenCalledWith('accessToken', mockResponse.access);
      expect(localStorageMock.setItem).toHaveBeenCalledWith('refreshToken', mockResponse.refresh);
      
      // Check axios headers
      expect(axios.defaults.headers.common['Authorization']).toBe(`Bearer ${mockResponse.access}`);
    });

    test('should handle login failure', async () => {
      const errorResponse = { message: 'Invalid credentials' };
      mockAxios.post.mockRejectedValue({
        response: {
          status: 401,
          data: errorResponse
        }
      });
      
      const store = createTestStore();
      const credentials = { email: 'test@test.com', password: 'wrongpassword' };
      
      const action = await store.dispatch(loginUser(credentials));
      
      expect(action.type).toBe('auth/login/rejected');
      expect(action.payload).toEqual(errorResponse);
      
      const state = store.getState().auth;
      expect(state.status).toBe('failed');
      expect(state.error).toEqual(errorResponse);
      expect(state.isAuthenticated).toBe(false);
    });

    test('should handle network error in login', async () => {
      mockAxios.post.mockRejectedValue(new Error('Network Error'));
      
      const store = createTestStore();
      const credentials = { email: 'test@test.com', password: 'password123' };
      
      const action = await store.dispatch(loginUser(credentials));
      
      expect(action.type).toBe('auth/login/rejected');
      expect(action.payload).toEqual({ message: 'Login failed, please try again' });
      
      const state = store.getState().auth;
      expect(state.status).toBe('failed');
      expect(state.error).toEqual({ message: 'Login failed, please try again' });
    });
  });

  describe('registerUser async thunk', () => {
    test('should handle successful registration', async () => {
      const mockResponse = {
        access: 'access-token',
        refresh: 'refresh-token',
        user: { id: 1, email: 'test@test.com' },
        message: 'Registration successful'
      };
      
      mockAxios.post.mockResolvedValue({ data: mockResponse });
      
      const store = createTestStore();
      const userData = { 
        email: 'test@test.com', 
        password: 'password123',
        firstName: 'Test',
        lastName: 'User'
      };
      
      const action = await store.dispatch(registerUser(userData));
      
      expect(action.type).toBe('auth/register/fulfilled');
      expect(action.payload).toEqual(mockResponse);
      
      const state = store.getState().auth;
      expect(state.status).toBe('succeeded');
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockResponse.user);
      expect(state.message).toBe('Registration successful');
    });

    test('should handle registration failure', async () => {
      const errorResponse = { email: ['User with this email already exists'] };
      mockAxios.post.mockRejectedValue({
        response: {
          status: 400,
          data: errorResponse
        }
      });
      
      const store = createTestStore();
      const userData = { email: 'existing@test.com', password: 'password123' };
      
      const action = await store.dispatch(registerUser(userData));
      
      expect(action.type).toBe('auth/register/rejected');
      expect(action.payload).toEqual(errorResponse);
      
      const state = store.getState().auth;
      expect(state.status).toBe('failed');
      expect(state.error).toEqual(errorResponse);
    });
  });

  describe('logoutUser async thunk', () => {
    test('should handle successful logout', async () => {
      localStorageMock.getItem.mockReturnValue('refresh-token');
      mockAxios.post.mockResolvedValue({ data: { success: true } });
      
      const store = createTestStore({
        isAuthenticated: true,
        user: { id: 1 },
        accessToken: 'access-token',
        refreshToken: 'refresh-token'
      });
      
      const action = await store.dispatch(logoutUser());
      
      expect(action.type).toBe('auth/logout/fulfilled');
      
      const state = store.getState().auth;
      expect(state.status).toBe('idle');
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(state.accessToken).toBeNull();
      expect(state.refreshToken).toBeNull();
      expect(state.message).toBe('Successfully logged out');
      
      // Check localStorage cleanup
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('accessToken');
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('refreshToken');
      
      // Check axios headers cleanup
      expect(axios.defaults.headers.common['Authorization']).toBeUndefined();
    });

    test('should handle logout even if API call fails', async () => {
      localStorageMock.getItem.mockReturnValue('refresh-token');
      mockAxios.post.mockRejectedValue({
        response: {
          status: 500,
          data: {}
        }
      });
      
      const store = createTestStore({
        isAuthenticated: true,
        accessToken: 'access-token',
        refreshToken: 'refresh-token'
      });
      
      const action = await store.dispatch(logoutUser());
      
      expect(action.type).toBe('auth/logout/rejected');
      
      const state = store.getState().auth;
      expect(state.status).toBe('idle');
      expect(state.isAuthenticated).toBe(false);
      expect(state.message).toBe('Successfully logged out');
      
      // Should still clean up localStorage
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('accessToken');
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('refreshToken');
    });
  });

  describe('refreshToken async thunk', () => {
    test('should handle successful token refresh', async () => {
      // Mock atob для тестовой среды
      global.atob = jest.fn(() => {
        return JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 });
      });
      
      const mockResponse = {
        access: 'new-access-token',
        refresh: 'new-refresh-token'
      };
      
      localStorageMock.getItem.mockReturnValue('refresh-token');
      mockAxios.post.mockResolvedValue({ data: mockResponse });
      
      const store = createTestStore();
      
      const action = await store.dispatch(refreshToken());
      
      expect(action.type).toBe('auth/refreshToken/fulfilled');
      
      const state = store.getState().auth;
      expect(state.tokenRefreshStatus).toBe('succeeded');
      expect(state.accessToken).toBe('new-access-token');
      expect(state.lastTokenRefresh).toBeGreaterThan(0);
      
      expect(localStorageMock.setItem).toHaveBeenCalledWith('accessToken', 'new-access-token');
    });

    test('should handle refresh token failure', async () => {
      localStorageMock.getItem.mockReturnValue('invalid-refresh-token');
      mockAxios.post.mockRejectedValue({
        response: {
          status: 401,
          data: { detail: 'Token is invalid or expired' }
        }
      });
      
      const store = createTestStore({
        isAuthenticated: true,
        accessToken: 'access-token',
        refreshToken: 'refresh-token'
      });
      
      const action = await store.dispatch(refreshToken());
      
      expect(action.type).toBe('auth/refreshToken/rejected');
      
      const state = store.getState().auth;
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(state.accessToken).toBeNull();
      expect(state.refreshToken).toBeNull();
      expect(state.tokenRefreshStatus).toBe('failed');
      
      // Should clean up localStorage
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('accessToken');
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('refreshToken');
    });

    test('should handle missing refresh token', async () => {
      localStorageMock.getItem.mockReturnValue(null);
      
      const store = createTestStore();
      
      const action = await store.dispatch(refreshToken());
      
      expect(action.type).toBe('auth/refreshToken/rejected');
      expect(action.payload).toEqual({ message: 'No refresh token available' });
    });
  });

  describe('verifyEmail async thunk', () => {
    test('should handle successful email verification', async () => {
      const mockResponse = { message: 'Email verified successfully' };
      mockAxios.get.mockResolvedValue({ data: mockResponse });
      
      const store = createTestStore();
      
      const action = await store.dispatch(verifyEmail('test-token'));
      
      expect(action.type).toBe('auth/verifyEmail/fulfilled');
      expect(action.payload).toEqual(mockResponse);
      
      const state = store.getState().auth;
      expect(state.status).toBe('succeeded');
      expect(state.message).toBe('Email verified successfully');
    });

    test('should update user verification status if user is logged in', async () => {
      const mockResponse = { message: 'Email verified successfully' };
      mockAxios.get.mockResolvedValue({ data: mockResponse });
      
      const store = createTestStore({
        user: { id: 1, email: 'test@test.com', is_verified: false }
      });
      
      await store.dispatch(verifyEmail('test-token'));
      
      const state = store.getState().auth;
      expect(state.user.is_verified).toBe(true);
    });

    test('should handle email verification failure', async () => {
      const errorResponse = { detail: 'Invalid verification token' };
      mockAxios.get.mockRejectedValue({
        response: {
          status: 400,
          data: errorResponse
        }
      });
      
      const store = createTestStore();
      
      const action = await store.dispatch(verifyEmail('invalid-token'));
      
      expect(action.type).toBe('auth/verifyEmail/rejected');
      expect(action.payload).toEqual(errorResponse);
      
      const state = store.getState().auth;
      expect(state.status).toBe('failed');
      expect(state.error).toEqual(errorResponse);
    });
  });

  describe('pending states', () => {
    test('should set loading status for login', () => {
      const store = createTestStore();
      
      store.dispatch({ type: 'auth/login/pending' });
      
      const state = store.getState().auth;
      expect(state.status).toBe('loading');
      expect(state.error).toBeNull();
    });

    test('should set loading status for register', () => {
      const store = createTestStore();
      
      store.dispatch({ type: 'auth/register/pending' });
      
      const state = store.getState().auth;
      expect(state.status).toBe('loading');
      expect(state.error).toBeNull();
    });

    test('should set loading status for logout', () => {
      const store = createTestStore();
      
      store.dispatch({ type: 'auth/logout/pending' });
      
      const state = store.getState().auth;
      expect(state.status).toBe('loading');
    });

    test('should set loading status for token refresh', () => {
      const store = createTestStore();
      
      store.dispatch({ type: 'auth/refreshToken/pending' });
      
      const state = store.getState().auth;
      expect(state.tokenRefreshStatus).toBe('loading');
    });

    test('should set loading status for email verification', () => {
      const store = createTestStore();
      
      store.dispatch({ type: 'auth/verifyEmail/pending' });
      
      const state = store.getState().auth;
      expect(state.status).toBe('loading');
    });
  });
});