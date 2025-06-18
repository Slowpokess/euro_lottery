import axios from 'axios';

// Mock все зависимости ДО импорта основных модулей
const mockDispatch = jest.fn();
jest.mock('../store', () => ({
  default: {
    dispatch: jest.fn()
  }
}));

jest.mock('../store/slices/authSlice', () => ({
  refreshToken: jest.fn(() => ({ type: 'auth/refreshToken' })),
  setLoggedIn: jest.fn(() => ({ type: 'auth/setLoggedIn' })),
  logoutUser: jest.fn(() => ({ type: 'auth/logoutUser' }))
}));

jest.mock('axios');

// Импортируем после всех моков
import { initAuth, checkTokenExpiration, scheduleTokenRefresh } from './authInit';
import { refreshToken, setLoggedIn, logoutUser } from '../store/slices/authSlice';

describe('AuthInit Service', () => {
  let mockAxios;
  let store;
  let originalLocalStorage;
  let originalConsoleLog;
  let originalConsoleError;
  let originalSetTimeout;

  beforeEach(() => {
    // Mock global atob
    global.atob = jest.fn((str) => {
      try {
        return Buffer.from(str, 'base64').toString('utf-8');
      } catch (error) {
        throw new Error('Invalid base64 string');
      }
    });

    // Mock console methods
    originalConsoleLog = console.log;
    originalConsoleError = console.error;
    console.log = jest.fn();
    console.error = jest.fn();

    // Mock setTimeout
    originalSetTimeout = global.setTimeout;
    global.setTimeout = jest.fn((fn, delay) => originalSetTimeout(fn, 0));

    // Mock store dispatch
    store = require('../store').default;
    store.dispatch.mockClear();

    // Mock axios
    mockAxios = axios;
    mockAxios.get = jest.fn();
    mockAxios.defaults = {
      headers: {
        common: {}
      }
    };

    // Mock localStorage
    originalLocalStorage = global.localStorage;
    global.localStorage = {
      getItem: jest.fn(),
      setItem: jest.fn(),
      removeItem: jest.fn(),
      clear: jest.fn()
    };

    // Mock action creators
    refreshToken.mockReturnValue({ type: 'auth/refreshToken' });
    setLoggedIn.mockReturnValue({ type: 'auth/setLoggedIn' });
    logoutUser.mockReturnValue({ type: 'auth/logoutUser' });

    // Mock environment variable
    process.env.REACT_APP_API_URL = 'http://localhost:8000/api';
  });

  afterEach(() => {
    jest.clearAllMocks();
    console.log = originalConsoleLog;
    console.error = originalConsoleError;
    global.localStorage = originalLocalStorage;
    global.setTimeout = originalSetTimeout;
  });

  describe('initAuth', () => {
    test('returns false when no tokens exist', async () => {
      global.localStorage.getItem.mockReturnValue(null);

      const result = await initAuth();

      expect(result).toBe(false);
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    test('returns false when only access token exists', async () => {
      global.localStorage.getItem
        .mockReturnValueOnce('access-token')
        .mockReturnValueOnce(null); // No refresh token

      const result = await initAuth();

      expect(result).toBe(false);
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    test('logs out when refresh token is expired', async () => {
      const expiredRefreshToken = createToken(Date.now() / 1000 - 3600); // Expired 1 hour ago
      
      global.localStorage.getItem
        .mockReturnValueOnce('access-token')
        .mockReturnValueOnce(expiredRefreshToken);

      store.dispatch.mockResolvedValue({ type: 'auth/logoutUser' });

      const result = await initAuth();

      expect(result).toBe(false);
      expect(store.dispatch).toHaveBeenCalledWith(logoutUser());
    });

    test('refreshes tokens when access token is expired but refresh token is valid', async () => {
      const expiredAccessToken = createToken(Date.now() / 1000 - 1800); // Expired 30 minutes ago
      const validRefreshToken = createToken(Date.now() / 1000 + 86400); // Valid for 1 day
      const userData = { id: 1, name: 'Test User', email: 'test@test.com' };

      global.localStorage.getItem
        .mockReturnValueOnce(expiredAccessToken)
        .mockReturnValueOnce(validRefreshToken)
        .mockReturnValueOnce('new-access-token') // After refresh
        .mockReturnValueOnce(validRefreshToken);

      store.dispatch.mockResolvedValue({ type: 'auth/refreshToken' }); // Success
      mockAxios.get.mockResolvedValue({ data: userData });

      const result = await initAuth();

      expect(result).toBe(true);
      expect(store.dispatch).toHaveBeenCalledWith(refreshToken());
      expect(store.dispatch).toHaveBeenCalledWith(setLoggedIn({
        user: userData,
        access: 'new-access-token',
        refresh: validRefreshToken
      }));
      expect(mockAxios.defaults.headers.common['Authorization']).toBe('Bearer new-access-token');
    });

    test('logs out when token refresh fails', async () => {
      const expiredAccessToken = createToken(Date.now() / 1000 - 1800);
      const validRefreshToken = createToken(Date.now() / 1000 + 86400);

      global.localStorage.getItem
        .mockReturnValueOnce(expiredAccessToken)
        .mockReturnValueOnce(validRefreshToken);

      store.dispatch.mockResolvedValue({ error: 'Refresh failed' });

      const result = await initAuth();

      expect(result).toBe(false);
      expect(console.error).toHaveBeenCalledWith('Failed to refresh token during initialization:', expect.any(Error));
      expect(store.dispatch).toHaveBeenCalledWith(logoutUser());
    });

    test('uses valid access token and fetches user profile', async () => {
      const validAccessToken = createToken(Date.now() / 1000 + 3600); // Valid for 1 hour
      const validRefreshToken = createToken(Date.now() / 1000 + 86400); // Valid for 1 day
      const userData = { id: 1, name: 'Test User', email: 'test@test.com' };

      global.localStorage.getItem
        .mockReturnValueOnce(validAccessToken)
        .mockReturnValueOnce(validRefreshToken);

      mockAxios.get.mockResolvedValue({ data: userData });

      const result = await initAuth();

      expect(result).toBe(true);
      expect(mockAxios.defaults.headers.common['Authorization']).toBe(`Bearer ${validAccessToken}`);
      expect(mockAxios.get).toHaveBeenCalledWith('http://localhost:8000/api/users/profile/');
      expect(store.dispatch).toHaveBeenCalledWith(setLoggedIn({
        user: userData,
        access: validAccessToken,
        refresh: validRefreshToken
      }));
    });

    test('schedules token refresh for valid access token', async () => {
      const validAccessToken = createToken(Date.now() / 1000 + 3600);
      const validRefreshToken = createToken(Date.now() / 1000 + 86400);
      const userData = { id: 1, name: 'Test User' };

      global.localStorage.getItem
        .mockReturnValueOnce(validAccessToken)
        .mockReturnValueOnce(validRefreshToken);

      mockAxios.get.mockResolvedValue({ data: userData });

      await initAuth();

      expect(global.setTimeout).toHaveBeenCalled();
      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Token refresh scheduled'));
    });

    test('attempts token refresh when profile fetch fails', async () => {
      const validAccessToken = createToken(Date.now() / 1000 + 3600);
      const validRefreshToken = createToken(Date.now() / 1000 + 86400);

      global.localStorage.getItem
        .mockReturnValueOnce(validAccessToken)
        .mockReturnValueOnce(validRefreshToken);

      mockAxios.get.mockRejectedValue(new Error('Profile fetch failed'));
      store.dispatch.mockResolvedValue({ type: 'auth/refreshToken' });

      const result = await initAuth();

      expect(result).toBe(true);
      expect(console.error).toHaveBeenCalledWith('Failed to fetch user profile during initialization:', expect.any(Error));
      expect(store.dispatch).toHaveBeenCalledWith(refreshToken());
    });

    test('logs out when both profile fetch and token refresh fail', async () => {
      const validAccessToken = createToken(Date.now() / 1000 + 3600);
      const validRefreshToken = createToken(Date.now() / 1000 + 86400);

      global.localStorage.getItem
        .mockReturnValueOnce(validAccessToken)
        .mockReturnValueOnce(validRefreshToken);

      mockAxios.get.mockRejectedValue(new Error('Profile fetch failed'));
      store.dispatch.mockRejectedValue(new Error('Refresh failed'));

      const result = await initAuth();

      expect(result).toBe(false);
      expect(console.error).toHaveBeenCalledWith('Failed to refresh token after profile fetch failure:', expect.any(Error));
      expect(store.dispatch).toHaveBeenCalledWith(logoutUser());
    });

    test('handles unexpected errors gracefully', async () => {
      global.localStorage.getItem.mockImplementation(() => {
        throw new Error('localStorage error');
      });

      const result = await initAuth();

      expect(result).toBe(false);
      expect(console.error).toHaveBeenCalledWith('Auth initialization error:', expect.any(Error));
      expect(store.dispatch).toHaveBeenCalledWith(logoutUser());
    });
  });

  describe('checkTokenExpiration', () => {
    test('returns false for valid token', () => {
      const validToken = createToken(Date.now() / 1000 + 3600); // Valid for 1 hour

      const result = checkTokenExpiration(validToken);

      expect(result).toBe(false);
    });

    test('returns true for expired token', () => {
      const expiredToken = createToken(Date.now() / 1000 - 3600); // Expired 1 hour ago

      const result = checkTokenExpiration(expiredToken);

      expect(result).toBe(true);
    });

    test('returns true for malformed token', () => {
      const malformedToken = 'not.a.valid.jwt.token';

      const result = checkTokenExpiration(malformedToken);

      expect(result).toBe(true);
      expect(console.error).toHaveBeenCalledWith('Token validation error:', expect.any(Error));
    });

    test('returns true for token without exp claim', () => {
      const tokenWithoutExp = createTokenWithoutExp();

      const result = checkTokenExpiration(tokenWithoutExp);

      expect(result).toBe(true);
    });

    test('handles edge case of token expiring exactly now', () => {
      const nowToken = createToken(Math.floor(Date.now() / 1000));

      const result = checkTokenExpiration(nowToken);

      expect(result).toBe(true); // Should be expired since currentTime might be slightly ahead
    });
  });

  describe('scheduleTokenRefresh', () => {
    test('schedules refresh for token with sufficient time remaining', () => {
      const futureTime = Math.floor(Date.now() / 1000) + 600; // 10 minutes from now
      const token = createToken(futureTime);

      scheduleTokenRefresh(token);

      expect(global.setTimeout).toHaveBeenCalled();
      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Token refresh scheduled in'));
      
      // Verify the setTimeout was called with the correct delay
      const callArgs = global.setTimeout.mock.calls[0];
      const delay = callArgs[1];
      expect(delay).toBeGreaterThan(0);
    });

    test('immediately refreshes token that expires soon', () => {
      const soonToExpire = Math.floor(Date.now() / 1000) + 30; // 30 seconds from now
      const token = createToken(soonToExpire);

      scheduleTokenRefresh(token);

      expect(store.dispatch).toHaveBeenCalledWith(refreshToken());
    });

    test('immediately refreshes already expired token', () => {
      const expired = Math.floor(Date.now() / 1000) - 600; // 10 minutes ago
      const token = createToken(expired);

      scheduleTokenRefresh(token);

      expect(store.dispatch).toHaveBeenCalledWith(refreshToken());
    });

    test('handles malformed token gracefully', () => {
      const malformedToken = 'invalid.token';

      scheduleTokenRefresh(malformedToken);

      expect(console.error).toHaveBeenCalledWith('Error scheduling token refresh:', expect.any(Error));
      expect(global.setTimeout).not.toHaveBeenCalled();
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    test('calculates refresh time correctly', () => {
      const expirationTime = Math.floor(Date.now() / 1000) + 300; // 5 minutes from now
      const token = createToken(expirationTime);

      scheduleTokenRefresh(token);

      const callArgs = global.setTimeout.mock.calls[0];
      const delay = callArgs[1];
      
      // Should schedule refresh 1 minute before expiration, so roughly 4 minutes from now
      expect(delay).toBeGreaterThan(3 * 60 * 1000); // More than 3 minutes
      expect(delay).toBeLessThan(5 * 60 * 1000); // Less than 5 minutes
    });
  });

  describe('Integration scenarios', () => {
    test('complete initialization flow with valid tokens', async () => {
      const validAccessToken = createToken(Date.now() / 1000 + 3600);
      const validRefreshToken = createToken(Date.now() / 1000 + 86400);
      const userData = { id: 1, name: 'Test User', email: 'test@test.com' };

      global.localStorage.getItem
        .mockReturnValueOnce(validAccessToken)
        .mockReturnValueOnce(validRefreshToken);

      mockAxios.get.mockResolvedValue({ data: userData });

      const result = await initAuth();

      expect(result).toBe(true);
      expect(mockAxios.defaults.headers.common['Authorization']).toBe(`Bearer ${validAccessToken}`);
      expect(store.dispatch).toHaveBeenCalledWith(setLoggedIn({
        user: userData,
        access: validAccessToken,
        refresh: validRefreshToken
      }));
      expect(global.setTimeout).toHaveBeenCalled(); // Token refresh scheduled
    });

    test('complete refresh flow when access token expired', async () => {
      const expiredAccessToken = createToken(Date.now() / 1000 - 1800);
      const validRefreshToken = createToken(Date.now() / 1000 + 86400);
      const newAccessToken = createToken(Date.now() / 1000 + 3600);
      const userData = { id: 1, name: 'Test User' };

      global.localStorage.getItem
        .mockReturnValueOnce(expiredAccessToken)
        .mockReturnValueOnce(validRefreshToken)
        .mockReturnValueOnce(newAccessToken)
        .mockReturnValueOnce(validRefreshToken);

      store.dispatch.mockResolvedValue({ type: 'auth/refreshToken' });
      mockAxios.get.mockResolvedValue({ data: userData });

      const result = await initAuth();

      expect(result).toBe(true);
      expect(store.dispatch).toHaveBeenCalledWith(refreshToken());
      expect(mockAxios.defaults.headers.common['Authorization']).toBe(`Bearer ${newAccessToken}`);
      expect(store.dispatch).toHaveBeenCalledWith(setLoggedIn({
        user: userData,
        access: newAccessToken,
        refresh: validRefreshToken
      }));
    });
  });
});

// Helper functions
function createToken(expirationTimestamp) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    exp: expirationTimestamp,
    sub: 'user123',
    iat: Math.floor(Date.now() / 1000)
  };
  
  const encodedHeader = btoa(JSON.stringify(header));
  const encodedPayload = btoa(JSON.stringify(payload));
  
  return `${encodedHeader}.${encodedPayload}.signature`;
}

function createTokenWithoutExp() {
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    sub: 'user123',
    iat: Math.floor(Date.now() / 1000)
    // No exp claim
  };
  
  const encodedHeader = btoa(JSON.stringify(header));
  const encodedPayload = btoa(JSON.stringify(payload));
  
  return `${encodedHeader}.${encodedPayload}.signature`;
}