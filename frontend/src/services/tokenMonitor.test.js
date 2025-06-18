import tokenMonitor from './tokenMonitor';
import store from '../store';
import { refreshToken, logoutUser } from '../store/slices/authSlice';
import { checkTokenExpiration } from './authInit';

// Mock dependencies
jest.mock('../store');
jest.mock('../store/slices/authSlice');
jest.mock('./authInit');

describe('TokenMonitor', () => {
  let mockStore;
  let originalLocalStorage;
  let originalConsoleLog;
  let originalConsoleError;

  beforeEach(() => {
    // Mock console methods
    originalConsoleLog = console.log;
    originalConsoleError = console.error;
    console.log = jest.fn();
    console.error = jest.fn();

    // Mock store
    mockStore = {
      dispatch: jest.fn(),
      getState: jest.fn()
    };
    store.dispatch = mockStore.dispatch;
    store.getState = mockStore.getState;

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
    logoutUser.mockReturnValue({ type: 'auth/logoutUser' });

    // Mock checkTokenExpiration
    checkTokenExpiration.mockReturnValue(false);

    // Mock store state
    mockStore.getState.mockReturnValue({
      auth: { isAuthenticated: true }
    });

    // Use fake timers
    jest.useFakeTimers();
  });

  afterEach(() => {
    // Clean up
    tokenMonitor.stopMonitoring();
    jest.useRealTimers();
    jest.clearAllMocks();
    
    // Restore console methods
    console.log = originalConsoleLog;
    console.error = originalConsoleError;
    global.localStorage = originalLocalStorage;
  });

  describe('startMonitoring', () => {
    test('starts monitoring and returns instance', () => {
      const result = tokenMonitor.startMonitoring();

      expect(result).toBe(tokenMonitor);
      expect(console.log).toHaveBeenCalledWith('Token monitoring started');
      expect(tokenMonitor.monitorInterval).not.toBeNull();
    });

    test('stops existing monitoring before starting new one', () => {
      tokenMonitor.startMonitoring();
      const firstInterval = tokenMonitor.monitorInterval;

      tokenMonitor.startMonitoring();
      const secondInterval = tokenMonitor.monitorInterval;

      expect(firstInterval).not.toBe(secondInterval);
      expect(console.log).toHaveBeenCalledTimes(2);
    });

    test('calls checkTokens immediately after starting', () => {
      const checkTokensSpy = jest.spyOn(tokenMonitor, 'checkTokens');
      
      tokenMonitor.startMonitoring();

      expect(checkTokensSpy).toHaveBeenCalledTimes(1);
      checkTokensSpy.mockRestore();
    });

    test('schedules periodic checks', () => {
      const checkTokensSpy = jest.spyOn(tokenMonitor, 'checkTokens');
      
      tokenMonitor.startMonitoring();
      
      // Advance time by check frequency
      jest.advanceTimersByTime(tokenMonitor.checkFrequency);
      
      expect(checkTokensSpy).toHaveBeenCalledTimes(2); // Initial + scheduled
      checkTokensSpy.mockRestore();
    });
  });

  describe('stopMonitoring', () => {
    test('stops monitoring and clears interval', () => {
      tokenMonitor.startMonitoring();
      expect(tokenMonitor.monitorInterval).not.toBeNull();

      const result = tokenMonitor.stopMonitoring();

      expect(result).toBe(tokenMonitor);
      expect(tokenMonitor.monitorInterval).toBeNull();
      expect(console.log).toHaveBeenCalledWith('Token monitoring stopped');
    });

    test('handles stopping when not monitoring', () => {
      expect(tokenMonitor.monitorInterval).toBeNull();

      tokenMonitor.stopMonitoring();

      expect(console.log).not.toHaveBeenCalledWith('Token monitoring stopped');
    });
  });

  describe('checkTokens', () => {
    test('returns false when no access token', async () => {
      global.localStorage.getItem.mockReturnValue(null);

      const result = await tokenMonitor.checkTokens();

      expect(result).toBe(false);
      expect(tokenMonitor.monitorInterval).toBeNull();
    });

    test('returns false when no refresh token', async () => {
      global.localStorage.getItem
        .mockReturnValueOnce('access-token')
        .mockReturnValueOnce(null);

      const result = await tokenMonitor.checkTokens();

      expect(result).toBe(false);
      expect(tokenMonitor.monitorInterval).toBeNull();
    });

    test('logs out when refresh token is expired', async () => {
      global.localStorage.getItem
        .mockReturnValueOnce('access-token')
        .mockReturnValueOnce('refresh-token');
      
      checkTokenExpiration.mockReturnValue(true); // Refresh token expired

      const result = await tokenMonitor.checkTokens();

      expect(result).toBe(false);
      expect(mockStore.dispatch).toHaveBeenCalledWith(logoutUser());
      expect(tokenMonitor.monitorInterval).toBeNull();
      expect(console.log).toHaveBeenCalledWith('Refresh token expired, logging out...');
    });

    test('refreshes access token when it expires soon', async () => {
      const currentTime = Date.now();
      const expiry = Math.floor((currentTime + 4 * 60 * 1000) / 1000); // Expires in 4 minutes
      
      const tokenPayload = {
        exp: expiry,
        sub: 'user123'
      };
      
      const accessToken = `header.${btoa(JSON.stringify(tokenPayload))}.signature`;
      
      global.localStorage.getItem
        .mockReturnValueOnce(accessToken)
        .mockReturnValueOnce('refresh-token');
      
      checkTokenExpiration.mockReturnValue(false); // Refresh token not expired

      const result = await tokenMonitor.checkTokens();

      expect(result).toBe(true);
      expect(mockStore.dispatch).toHaveBeenCalledWith(refreshToken());
      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Access token expires in'));
    });

    test('does not refresh access token when it has plenty of time left', async () => {
      const currentTime = Date.now();
      const expiry = Math.floor((currentTime + 10 * 60 * 1000) / 1000); // Expires in 10 minutes
      
      const tokenPayload = {
        exp: expiry,
        sub: 'user123'
      };
      
      const accessToken = `header.${btoa(JSON.stringify(tokenPayload))}.signature`;
      
      global.localStorage.getItem
        .mockReturnValueOnce(accessToken)
        .mockReturnValueOnce('refresh-token');
      
      checkTokenExpiration.mockReturnValue(false); // Refresh token not expired

      const result = await tokenMonitor.checkTokens();

      expect(result).toBe(true);
      expect(mockStore.dispatch).not.toHaveBeenCalledWith(refreshToken());
    });

    test('handles malformed access token by attempting refresh', async () => {
      global.localStorage.getItem
        .mockReturnValueOnce('malformed.token')
        .mockReturnValueOnce('refresh-token');
      
      checkTokenExpiration.mockReturnValue(false); // Refresh token not expired

      const result = await tokenMonitor.checkTokens();

      expect(result).toBe(true);
      expect(console.error).toHaveBeenCalledWith('Error checking access token expiry:', expect.any(Error));
      expect(mockStore.dispatch).toHaveBeenCalledWith(refreshToken());
    });

    test('handles unexpected errors gracefully', async () => {
      global.localStorage.getItem.mockImplementation(() => {
        throw new Error('localStorage error');
      });

      const result = await tokenMonitor.checkTokens();

      expect(result).toBe(false);
      expect(console.error).toHaveBeenCalledWith('Token check error:', expect.any(Error));
    });

    test('calculates time until expiry correctly', async () => {
      const currentTime = Date.now();
      const expiry = Math.floor((currentTime + 3 * 60 * 1000) / 1000); // Expires in 3 minutes
      
      const tokenPayload = {
        exp: expiry,
        sub: 'user123'
      };
      
      const accessToken = `header.${btoa(JSON.stringify(tokenPayload))}.signature`;
      
      global.localStorage.getItem
        .mockReturnValueOnce(accessToken)
        .mockReturnValueOnce('refresh-token');
      
      checkTokenExpiration.mockReturnValue(false);

      await tokenMonitor.checkTokens();

      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining('Access token expires in 3 minutes')
      );
    });
  });

  describe('isAuthenticated', () => {
    test('returns true when user is authenticated', () => {
      mockStore.getState.mockReturnValue({
        auth: { isAuthenticated: true }
      });

      const result = tokenMonitor.isAuthenticated();

      expect(result).toBe(true);
    });

    test('returns false when user is not authenticated', () => {
      mockStore.getState.mockReturnValue({
        auth: { isAuthenticated: false }
      });

      const result = tokenMonitor.isAuthenticated();

      expect(result).toBe(false);
    });
  });

  describe('Configuration', () => {
    test('has correct default check frequency', () => {
      expect(tokenMonitor.checkFrequency).toBe(60000); // 1 minute
    });

    test('has correct token refresh buffer', () => {
      expect(tokenMonitor.tokenRefreshBuffer).toBe(5 * 60 * 1000); // 5 minutes
    });
  });

  describe('Integration with other components', () => {
    test('multiple start/stop cycles work correctly', () => {
      // Start monitoring
      tokenMonitor.startMonitoring();
      expect(tokenMonitor.monitorInterval).not.toBeNull();

      // Stop monitoring
      tokenMonitor.stopMonitoring();
      expect(tokenMonitor.monitorInterval).toBeNull();

      // Start again
      tokenMonitor.startMonitoring();
      expect(tokenMonitor.monitorInterval).not.toBeNull();

      // Stop again
      tokenMonitor.stopMonitoring();
      expect(tokenMonitor.monitorInterval).toBeNull();
    });

    test('handles edge case when tokens are removed during monitoring', async () => {
      tokenMonitor.startMonitoring();
      
      // First call has tokens
      global.localStorage.getItem
        .mockReturnValueOnce('access-token')
        .mockReturnValueOnce('refresh-token');
      
      // Simulate periodic check
      jest.advanceTimersByTime(tokenMonitor.checkFrequency);
      
      // Next call has no tokens (user logged out externally)
      global.localStorage.getItem.mockReturnValue(null);
      
      jest.advanceTimersByTime(tokenMonitor.checkFrequency);
      
      // Monitoring should stop automatically
      expect(tokenMonitor.monitorInterval).toBeNull();
    });
  });
});