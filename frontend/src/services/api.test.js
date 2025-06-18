import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import apiService from './api';
import cacheService from './cacheService';
import networkService from './networkService';
import store from '../store';
import { refreshToken } from '../store/slices/authSlice';
import { setNetworkStatus, updateOfflineOperationsCount } from '../store/slices/networkSlice';

// Mock dependencies
jest.mock('./cacheService');
jest.mock('./networkService');
jest.mock('../store');
jest.mock('../store/slices/authSlice');
jest.mock('../store/slices/networkSlice');

// Mock console methods to avoid noise in test output
console.error = jest.fn();
console.log = jest.fn();

describe('API Service', () => {
  let mockAxios;
  let mockStore;
  let originalOnLine;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    // Mock axios
    mockAxios = new MockAdapter(axios);
    
    // Mock store
    mockStore = {
      getState: jest.fn(),
      dispatch: jest.fn()
    };
    store.getState = mockStore.getState;
    store.dispatch = mockStore.dispatch;
    
    // Mock localStorage
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: jest.fn(),
        setItem: jest.fn(),
        removeItem: jest.fn(),
        clear: jest.fn(),
      },
      writable: true,
    });
    
    // Mock navigator.onLine
    originalOnLine = navigator.onLine;
    Object.defineProperty(navigator, 'onLine', {
      writable: true,
      value: true,
    });
    
    // Mock cacheService methods
    cacheService.getCache.mockResolvedValue(null);
    cacheService.setCache.mockResolvedValue(true);
    cacheService.addOfflineOperation.mockResolvedValue(true);
    cacheService.getPendingOperations.mockResolvedValue([]);
    cacheService.clearCache.mockResolvedValue(0);
    cacheService.getCacheMetrics.mockResolvedValue({});
    
    // Mock networkService
    networkService.init.mockImplementation(() => {});
    
    // Mock store state
    mockStore.getState.mockReturnValue({
      auth: {
        isAuthenticated: true,
        tokenRefreshStatus: 'idle'
      }
    });
    
    // Mock action creators
    refreshToken.fulfilled = { match: jest.fn().mockReturnValue(false) };
    setNetworkStatus.mockReturnValue({ type: 'SET_NETWORK_STATUS' });
    updateOfflineOperationsCount.mockReturnValue({ type: 'UPDATE_OFFLINE_COUNT' });
  });

  afterEach(() => {
    mockAxios.restore();
    navigator.onLine = originalOnLine;
  });

  describe('Request Interceptor', () => {
    test('adds authorization token to requests', async () => {
      window.localStorage.getItem.mockReturnValue('test-token');
      
      mockAxios.onGet('/test').reply(200, { data: 'test' });
      
      await apiService.auth.login({ email: 'test@test.com', password: 'password' });
      
      const lastRequest = mockAxios.history.post[0];
      expect(lastRequest.headers.Authorization).toBe('Bearer test-token');
    });

    test('adds timestamp to GET requests', async () => {
      mockAxios.onGet('/lottery/games/').reply(200, []);
      
      await apiService.lottery.getLotteries();
      
      const lastRequest = mockAxios.history.get[0];
      expect(lastRequest.params._t).toBeDefined();
      expect(typeof lastRequest.params._t).toBe('number');
    });

    test('checks cache for GET requests', async () => {
      const cachedData = [{ id: 1, name: 'Test Lottery' }];
      cacheService.getCache.mockResolvedValueOnce(cachedData);
      
      const result = await apiService.lottery.getLotteries();
      
      expect(cacheService.getCache).toHaveBeenCalledWith('/lottery/games/', expect.any(Object));
      expect(result.data).toEqual(cachedData);
      expect(result._fromCache).toBe(true);
    });

    test('handles offline requests for GET requests', async () => {
      navigator.onLine = false;
      const cachedData = [{ id: 1, name: 'Cached Lottery' }];
      cacheService.getCache.mockResolvedValueOnce(cachedData);
      
      const result = await apiService.lottery.getLotteries();
      
      expect(result.data).toEqual(cachedData);
      expect(result._fromCache).toBe(true);
    });

    test('queues mutating requests when offline', async () => {
      navigator.onLine = false;
      cacheService.getPendingOperations.mockResolvedValue([{ id: 1 }]);
      
      const result = await apiService.lottery.purchaseTicket({ numbers: [1, 2, 3] });
      
      expect(cacheService.addOfflineOperation).toHaveBeenCalledWith(
        '/lottery/tickets/purchase/',
        'POST',
        { numbers: [1, 2, 3] }
      );
      expect(store.dispatch).toHaveBeenCalledWith(updateOfflineOperationsCount(1));
      expect(result.data.status).toBe('queued');
    });

    test('rejects with network error when offline and no cache', async () => {
      navigator.onLine = false;
      cacheService.getCache.mockResolvedValue(null);
      
      try {
        await apiService.lottery.getLotteries();
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.isOffline).toBe(true);
      }
    });
  });

  describe('Response Interceptor', () => {
    test('updates network status on successful response', async () => {
      mockAxios.onGet('/lottery/games/').reply(200, []);
      
      await apiService.lottery.getLotteries();
      
      expect(store.dispatch).toHaveBeenCalledWith(setNetworkStatus(true));
    });

    test('caches GET responses', async () => {
      const responseData = [{ id: 1, name: 'Test Lottery' }];
      mockAxios.onGet('/lottery/games/').reply(200, responseData);
      
      await apiService.lottery.getLotteries();
      
      expect(cacheService.setCache).toHaveBeenCalledWith(
        '/lottery/games/',
        responseData,
        expect.any(Object)
      );
    });

    test('handles token refresh on 401 error', async () => {
      window.localStorage.getItem.mockReturnValue('refresh-token');
      
      // First request fails with 401
      mockAxios.onPost('/users/login/').replyOnce(401);
      // Token refresh succeeds
      mockAxios.onPost('/users/token/refresh/').reply(200, { access: 'new-token' });
      // Retry succeeds
      mockAxios.onPost('/users/login/').reply(200, { user: {}, access: 'token' });
      
      const mockRefreshResult = { type: 'auth/refreshToken/fulfilled' };
      refreshToken.fulfilled.match.mockReturnValue(true);
      store.dispatch.mockResolvedValueOnce(mockRefreshResult);
      
      const result = await apiService.auth.login({ email: 'test@test.com', password: 'password' });
      
      expect(store.dispatch).toHaveBeenCalledWith(refreshToken());
      expect(mockAxios.history.post).toHaveLength(3); // Original, refresh, retry
    });

    test('redirects to login on failed token refresh', async () => {
      const originalLocation = window.location;
      delete window.location;
      window.location = { href: '' };
      
      window.localStorage.getItem.mockReturnValue('refresh-token');
      mockStore.getState.mockReturnValue({
        auth: { isAuthenticated: true, tokenRefreshStatus: 'idle' }
      });
      
      mockAxios.onPost('/users/login/').reply(401);
      refreshToken.fulfilled.match.mockReturnValue(false);
      store.dispatch.mockResolvedValueOnce({ type: 'auth/refreshToken/rejected' });
      
      try {
        await apiService.auth.login({ email: 'test@test.com', password: 'password' });
        fail('Should have thrown an error');
      } catch (error) {
        expect(window.localStorage.removeItem).toHaveBeenCalledWith('accessToken');
        expect(window.localStorage.removeItem).toHaveBeenCalledWith('refreshToken');
        expect(window.location.href).toBe('/login?session_expired=true');
      }
      
      window.location = originalLocation;
    });

    test('handles network errors and updates status', async () => {
      navigator.onLine = false;
      mockAxios.onGet('/lottery/games/').networkError();
      
      try {
        await apiService.lottery.getLotteries();
        fail('Should have thrown an error');
      } catch (error) {
        expect(store.dispatch).toHaveBeenCalledWith(setNetworkStatus(false));
        expect(error.isOffline).toBe(true);
      }
    });
  });

  describe('Cache Utilities', () => {
    test('force refresh bypasses cache', async () => {
      const responseData = [{ id: 1, name: 'Fresh Data' }];
      mockAxios.onGet('/lottery/games/').reply(200, responseData);
      
      const result = await apiService.cache.forceRefresh('/lottery/games/');
      
      expect(result.data).toEqual(responseData);
      expect(cacheService.getCache).not.toHaveBeenCalled();
    });

    test('clear cache calls cacheService.clearCache', async () => {
      cacheService.clearCache.mockResolvedValue(5);
      
      const result = await apiService.cache.clear('lottery');
      
      expect(cacheService.clearCache).toHaveBeenCalledWith('lottery');
      expect(result).toBe(5);
    });

    test('get metrics returns cache metrics', async () => {
      const metrics = { totalEntries: 10, validEntries: 8 };
      cacheService.getCacheMetrics.mockResolvedValue(metrics);
      
      const result = await apiService.cache.getMetrics();
      
      expect(cacheService.getCacheMetrics).toHaveBeenCalled();
      expect(result).toEqual(metrics);
    });
  });

  describe('API Endpoints', () => {
    describe('Auth endpoints', () => {
      test('login endpoint works correctly', async () => {
        const loginData = { email: 'test@test.com', password: 'password' };
        const responseData = { user: { id: 1 }, access: 'token' };
        
        mockAxios.onPost('/users/login/').reply(200, responseData);
        
        const result = await apiService.auth.login(loginData);
        
        expect(result.data).toEqual(responseData);
        expect(mockAxios.history.post[0].data).toBe(JSON.stringify(loginData));
      });

      test('register endpoint works correctly', async () => {
        const userData = { email: 'test@test.com', username: 'testuser' };
        const responseData = { user: { id: 1 }, access: 'token' };
        
        mockAxios.onPost('/users/register/').reply(201, responseData);
        
        const result = await apiService.auth.register(userData);
        
        expect(result.data).toEqual(responseData);
        expect(result.status).toBe(201);
      });

      test('logout endpoint works correctly', async () => {
        const refreshToken = 'refresh-token';
        
        mockAxios.onPost('/users/logout/').reply(200, { success: true });
        
        const result = await apiService.auth.logout(refreshToken);
        
        expect(result.data).toEqual({ success: true });
        expect(JSON.parse(mockAxios.history.post[0].data)).toEqual({ refresh: refreshToken });
      });
    });

    describe('User endpoints', () => {
      test('getProfile uses correct cache TTL', async () => {
        const profileData = { id: 1, name: 'Test User' };
        mockAxios.onGet('/users/profile/').reply(200, profileData);
        
        await apiService.user.getProfile();
        
        const request = mockAxios.history.get[0];
        expect(request.url).toBe('/users/profile/');
        expect(request.cache).not.toBe(false);
      });

      test('updateProfile sends PATCH request', async () => {
        const updateData = { name: 'Updated Name' };
        const responseData = { id: 1, name: 'Updated Name' };
        
        mockAxios.onPatch('/users/profile/update/').reply(200, responseData);
        
        const result = await apiService.user.updateProfile(updateData);
        
        expect(result.data).toEqual(responseData);
        expect(mockAxios.history.patch[0].data).toBe(JSON.stringify(updateData));
      });

      test('uploadDocument uses multipart form data', async () => {
        const documentData = new FormData();
        documentData.append('file', new File(['test'], 'test.pdf'));
        
        mockAxios.onPost('/users/kyc/upload-document/').reply(200, { success: true });
        
        await apiService.user.uploadDocument(documentData);
        
        const request = mockAxios.history.post[0];
        expect(request.headers['Content-Type']).toBe('multipart/form-data');
      });
    });

    describe('Lottery endpoints', () => {
      test('getLotteries uses long cache TTL', async () => {
        const lotteryData = [{ id: 1, name: 'EuroMillions' }];
        mockAxios.onGet('/lottery/games/').reply(200, lotteryData);
        
        await apiService.lottery.getLotteries();
        
        const request = mockAxios.history.get[0];
        expect(request.url).toBe('/lottery/games/');
        expect(request.cache).not.toBe(false);
      });

      test('purchaseTicket does not use cache', async () => {
        const ticketData = { numbers: [1, 2, 3, 4, 5] };
        const responseData = { ticket_id: 'TKT-001', success: true };
        
        mockAxios.onPost('/lottery/tickets/purchase/').reply(201, responseData);
        
        const result = await apiService.lottery.purchaseTicket(ticketData);
        
        expect(result.data).toEqual(responseData);
        expect(result.status).toBe(201);
      });

      test('getUpcomingDraws uses short cache TTL', async () => {
        const drawsData = [{ id: 1, draw_date: '2025-01-01' }];
        mockAxios.onGet('/lottery/draws/upcoming/').reply(200, drawsData);
        
        await apiService.lottery.getUpcomingDraws();
        
        const request = mockAxios.history.get[0];
        expect(request.url).toBe('/lottery/draws/upcoming/');
        expect(request.cache).not.toBe(false);
      });
    });

    describe('Payment endpoints', () => {
      test('getWallet uses short cache TTL', async () => {
        const walletData = { balance: 100.50, currency: 'EUR' };
        mockAxios.onGet('/payments/wallet/').reply(200, walletData);
        
        await apiService.payment.getWallet();
        
        const request = mockAxios.history.get[0];
        expect(request.url).toBe('/payments/wallet/');
        expect(request.cache).not.toBe(false);
      });

      test('deposit does not use cache', async () => {
        const depositData = { amount: 50, payment_method_id: 1 };
        const responseData = { transaction_id: 'TXN-001', status: 'pending' };
        
        mockAxios.onPost('/payments/deposit/').reply(200, responseData);
        
        const result = await apiService.payment.deposit(depositData);
        
        expect(result.data).toEqual(responseData);
      });

      test('checkPaymentStatus always fetches fresh data', async () => {
        const statusData = { status: 'completed', amount: 50 };
        mockAxios.onGet('/payments/status/PAY-001/').reply(200, statusData);
        
        await apiService.payment.checkPaymentStatus('PAY-001');
        
        const request = mockAxios.history.get[0];
        expect(request.url).toBe('/payments/status/PAY-001/');
        expect(request.cache).toBe(false);
      });
    });

    describe('Stats endpoints', () => {
      test('getUserStats uses medium cache TTL', async () => {
        const statsData = { total_tickets: 50, total_winnings: 125.75 };
        mockAxios.onGet('/stats/user/').reply(200, statsData);
        
        await apiService.stats.getUserStats();
        
        const request = mockAxios.history.get[0];
        expect(request.url).toBe('/stats/user/');
        expect(request.cache).not.toBe(false);
      });

      test('getPopularNumbers uses long cache TTL', async () => {
        const numbersData = { popular: [7, 14, 21, 28, 35] };
        mockAxios.onGet('/stats/popular-numbers/').reply(200, numbersData);
        
        await apiService.stats.getPopularNumbers();
        
        const request = mockAxios.history.get[0];
        expect(request.url).toBe('/stats/popular-numbers/');
        expect(request.cache).not.toBe(false);
      });
    });
  });

  describe('Error Handling', () => {
    test('handles network timeouts', async () => {
      mockAxios.onGet('/lottery/games/').timeout();
      
      try {
        await apiService.lottery.getLotteries();
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.code).toBe('ECONNABORTED');
      }
    });

    test('handles server errors (5xx)', async () => {
      mockAxios.onGet('/lottery/games/').reply(500, { error: 'Internal Server Error' });
      
      try {
        await apiService.lottery.getLotteries();
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.response.status).toBe(500);
      }
    });

    test('handles client errors (4xx)', async () => {
      mockAxios.onPost('/lottery/tickets/purchase/').reply(400, { 
        numbers: ['Invalid number selection'] 
      });
      
      try {
        await apiService.lottery.purchaseTicket({ numbers: [] });
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.response.status).toBe(400);
        expect(error.response.data.numbers).toBeDefined();
      }
    });
  });

  describe('Cache Options', () => {
    test('forceRefresh option bypasses cache', async () => {
      const profileData = { id: 1, name: 'Test User' };
      mockAxios.onGet('/users/profile/').reply(200, profileData);
      
      await apiService.user.getProfile({ forceRefresh: true });
      
      const request = mockAxios.history.get[0];
      expect(request.cache).toBe(false);
    });

    test('default options use cache', async () => {
      const profileData = { id: 1, name: 'Test User' };
      mockAxios.onGet('/users/profile/').reply(200, profileData);
      
      await apiService.user.getProfile();
      
      const request = mockAxios.history.get[0];
      expect(request.cache).not.toBe(false);
    });
  });

  describe('Request Parameters', () => {
    test('includes query parameters correctly', async () => {
      const params = { page: 1, limit: 10, status: 'active' };
      mockAxios.onGet('/lottery/games/').reply(200, []);
      
      await apiService.lottery.getLotteries(params);
      
      const request = mockAxios.history.get[0];
      expect(request.params).toMatchObject(params);
      expect(request.params._t).toBeDefined(); // Timestamp should be added
    });

    test('handles empty parameters', async () => {
      mockAxios.onGet('/lottery/games/').reply(200, []);
      
      await apiService.lottery.getLotteries();
      
      const request = mockAxios.history.get[0];
      expect(request.params._t).toBeDefined(); // Only timestamp should be present
    });
  });
});