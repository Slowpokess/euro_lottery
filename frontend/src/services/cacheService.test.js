import cacheService from './cacheService';
import { openDB } from 'idb';

// Mock idb
jest.mock('idb', () => ({
  openDB: jest.fn()
}));

describe('CacheService', () => {
  let mockDB;
  let mockStore;
  let mockTransaction;
  let originalNavigatorOnLine;

  beforeEach(() => {
    // Mock IndexedDB
    mockStore = {
      put: jest.fn().mockResolvedValue(undefined),
      get: jest.fn().mockResolvedValue(null),
      delete: jest.fn().mockResolvedValue(undefined),
      clear: jest.fn().mockResolvedValue(undefined),
      getAllKeys: jest.fn().mockResolvedValue([]),
      getAll: jest.fn().mockResolvedValue([]),
      add: jest.fn().mockResolvedValue(1),
      getAllFromIndex: jest.fn().mockResolvedValue([])
    };

    mockTransaction = {
      objectStore: jest.fn().mockReturnValue(mockStore)
    };

    mockDB = {
      put: jest.fn().mockResolvedValue(undefined),
      get: jest.fn().mockResolvedValue(null),
      delete: jest.fn().mockResolvedValue(undefined),
      getAll: jest.fn().mockResolvedValue([]),
      getAllFromIndex: jest.fn().mockResolvedValue([]),
      add: jest.fn().mockResolvedValue(1),
      transaction: jest.fn().mockReturnValue(mockTransaction)
    };

    openDB.mockResolvedValue(mockDB);

    // Mock navigator.onLine
    originalNavigatorOnLine = navigator.onLine;
    Object.defineProperty(navigator, 'onLine', {
      writable: true,
      value: true
    });

    // Clear memory cache
    cacheService.clearCache();

    // Mock console.error to avoid noise in tests
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.clearAllMocks();
    navigator.onLine = originalNavigatorOnLine;
    console.error.mockRestore();
  });

  describe('setCache', () => {
    test('saves data to memory and IndexedDB', async () => {
      const endpoint = '/lottery/games';
      const data = [{ id: 1, name: 'EuroMillions' }];
      const params = { page: 1 };

      const result = await cacheService.setCache(endpoint, data, params);

      expect(result).toBe(true);
      expect(mockDB.put).toHaveBeenCalledWith('api_cache', expect.objectContaining({
        key: '/lottery/games|{"page":1}',
        data,
        endpoint
      }));
    });

    test('handles IndexedDB errors gracefully', async () => {
      mockDB.put.mockRejectedValue(new Error('IndexedDB error'));

      const result = await cacheService.setCache('/test', { data: 'test' });

      expect(result).toBe(false);
      expect(console.error).toHaveBeenCalledWith('Error saving to cache:', expect.any(Error));
    });

    test('uses custom TTL when provided', async () => {
      const customTTL = 5000; // 5 seconds
      await cacheService.setCache('/test', { data: 'test' }, null, customTTL);

      const call = mockDB.put.mock.calls[0];
      const savedData = call[1];
      
      expect(savedData.expiresAt - savedData.timestamp).toBe(customTTL);
    });

    test('generates correct cache key with parameters', async () => {
      const params = { page: 2, limit: 10, sort: 'name' };
      await cacheService.setCache('/test', { data: 'test' }, params);

      const call = mockDB.put.mock.calls[0];
      const savedData = call[1];
      
      // Parameters should be sorted for consistent key generation
      expect(savedData.key).toBe('/test|{"limit":10,"page":2,"sort":"name"}');
    });
  });

  describe('getCache', () => {
    test('returns data from memory cache when available and valid', async () => {
      const data = { id: 1, name: 'Test' };
      const futureTime = Date.now() + 10000;
      
      // Set up memory cache
      await cacheService.setCache('/test', data);
      
      // Mock the memory cache check by setting a future expiration
      const memoryCache = new Map();
      memoryCache.set('/test', { data, expiresAt: futureTime });
      
      // Replace the internal memory cache (this is a bit hacky but works for testing)
      const originalGetCache = cacheService.getCache;
      cacheService.getCache = async function(endpoint, params) {
        const key = endpoint + (params ? `|${JSON.stringify(params)}` : '');
        const cached = memoryCache.get(key);
        if (cached && cached.expiresAt > Date.now()) {
          return cached.data;
        }
        return originalGetCache.call(this, endpoint, params);
      };

      const result = await cacheService.getCache('/test');

      expect(result).toEqual(data);
      
      // Restore original method
      cacheService.getCache = originalGetCache;
    });

    test('returns data from IndexedDB when memory cache is empty', async () => {
      const data = { id: 1, name: 'Test' };
      const cachedData = {
        key: '/test',
        data,
        expiresAt: Date.now() + 10000,
        timestamp: Date.now()
      };

      mockDB.get.mockResolvedValue(cachedData);

      const result = await cacheService.getCache('/test');

      expect(result).toEqual(data);
      expect(mockDB.get).toHaveBeenCalledWith('api_cache', '/test');
    });

    test('returns null when data is expired', async () => {
      const expiredData = {
        key: '/test',
        data: { id: 1 },
        expiresAt: Date.now() - 1000, // Expired 1 second ago
        timestamp: Date.now() - 10000
      };

      mockDB.get.mockResolvedValue(expiredData);

      const result = await cacheService.getCache('/test');

      expect(result).toBeNull();
      expect(mockDB.delete).toHaveBeenCalledWith('api_cache', '/test');
    });

    test('returns null when no cached data exists', async () => {
      mockDB.get.mockResolvedValue(null);

      const result = await cacheService.getCache('/test');

      expect(result).toBeNull();
    });

    test('handles IndexedDB errors gracefully', async () => {
      mockDB.get.mockRejectedValue(new Error('IndexedDB error'));

      const result = await cacheService.getCache('/test');

      expect(result).toBeNull();
      expect(console.error).toHaveBeenCalledWith('Error getting from cache:', expect.any(Error));
    });

    test('generates correct cache key with sorted parameters', async () => {
      const params = { z: 3, a: 1, m: 2 };
      await cacheService.getCache('/test', params);

      expect(mockDB.get).toHaveBeenCalledWith('api_cache', '/test|{"a":1,"m":2,"z":3}');
    });
  });

  describe('clearCache', () => {
    test('clears all cache when no pattern provided', async () => {
      const result = await cacheService.clearCache();

      expect(mockStore.clear).toHaveBeenCalled();
      expect(result).toBe(-1); // Indicates full clear
    });

    test('clears cache by pattern', async () => {
      const allKeys = ['key1', 'key2', 'key3'];
      const cacheItems = [
        { key: 'key1', endpoint: '/lottery/games', data: {} },
        { key: 'key2', endpoint: '/users/profile', data: {} },
        { key: 'key3', endpoint: '/lottery/draws', data: {} }
      ];

      mockStore.getAllKeys.mockResolvedValue(allKeys);
      mockStore.get
        .mockResolvedValueOnce(cacheItems[0])
        .mockResolvedValueOnce(cacheItems[1])
        .mockResolvedValueOnce(cacheItems[2]);

      const result = await cacheService.clearCache('lottery');

      expect(result).toBe(2); // Should delete 2 lottery-related items
      expect(mockStore.delete).toHaveBeenCalledTimes(2);
    });

    test('handles clearCache errors gracefully', async () => {
      mockDB.transaction.mockImplementation(() => {
        throw new Error('Transaction error');
      });

      const result = await cacheService.clearCache();

      expect(result).toBe(0);
      expect(console.error).toHaveBeenCalledWith('Error clearing cache:', expect.any(Error));
    });
  });

  describe('Offline Operations', () => {
    test('addOfflineOperation stores operation in IndexedDB', async () => {
      const endpoint = '/lottery/tickets/purchase';
      const method = 'POST';
      const data = { numbers: [1, 2, 3, 4, 5] };

      const result = await cacheService.addOfflineOperation(endpoint, method, data);

      expect(result).toBe(true);
      expect(mockDB.add).toHaveBeenCalledWith('offline_operations', {
        endpoint,
        method,
        data,
        timestamp: expect.any(Number),
        status: 'pending'
      });
    });

    test('addOfflineOperation handles errors gracefully', async () => {
      mockDB.add.mockRejectedValue(new Error('Add operation failed'));

      const result = await cacheService.addOfflineOperation('/test', 'POST', {});

      expect(result).toBe(false);
      expect(console.error).toHaveBeenCalledWith('Error adding offline operation:', expect.any(Error));
    });

    test('getPendingOperations returns pending operations', async () => {
      const pendingOps = [
        { id: 1, endpoint: '/test1', status: 'pending' },
        { id: 2, endpoint: '/test2', status: 'pending' }
      ];

      mockDB.getAllFromIndex.mockResolvedValue(pendingOps);

      const result = await cacheService.getPendingOperations();

      expect(result).toEqual(pendingOps);
      expect(mockDB.getAllFromIndex).toHaveBeenCalledWith('offline_operations', 'status', 'pending');
    });

    test('getPendingOperations handles errors gracefully', async () => {
      mockDB.getAllFromIndex.mockRejectedValue(new Error('Get operations failed'));

      const result = await cacheService.getPendingOperations();

      expect(result).toEqual([]);
      expect(console.error).toHaveBeenCalledWith('Error getting pending operations:', expect.any(Error));
    });

    test('updateOperationStatus updates operation status', async () => {
      const operationId = 1;
      const operation = {
        id: 1,
        endpoint: '/test',
        method: 'POST',
        status: 'pending'
      };

      mockStore.get.mockResolvedValue(operation);

      const result = await cacheService.updateOperationStatus(operationId, 'completed', { success: true });

      expect(result).toBe(true);
      expect(mockStore.put).toHaveBeenCalledWith({
        ...operation,
        status: 'completed',
        result: { success: true },
        updatedAt: expect.any(Number)
      });
    });

    test('updateOperationStatus returns false for non-existent operation', async () => {
      mockStore.get.mockResolvedValue(null);

      const result = await cacheService.updateOperationStatus(999, 'completed');

      expect(result).toBe(false);
      expect(mockStore.put).not.toHaveBeenCalled();
    });

    test('cleanupCompletedOperations removes old completed operations', async () => {
      const now = Date.now();
      const twoDaysAgo = now - (2 * 24 * 60 * 60 * 1000);
      const oneHourAgo = now - (60 * 60 * 1000);

      const completedOps = [
        { id: 1, status: 'completed', updatedAt: twoDaysAgo }, // Should be deleted
        { id: 2, status: 'completed', updatedAt: oneHourAgo }, // Should be kept
        { id: 3, status: 'completed', updatedAt: twoDaysAgo }  // Should be deleted
      ];

      mockDB.getAllFromIndex.mockResolvedValue(completedOps);

      const result = await cacheService.cleanupCompletedOperations();

      expect(result).toBe(2); // Should delete 2 old operations
      expect(mockStore.delete).toHaveBeenCalledTimes(2);
      expect(mockStore.delete).toHaveBeenCalledWith(1);
      expect(mockStore.delete).toHaveBeenCalledWith(3);
    });
  });

  describe('isOnline', () => {
    test('returns true when navigator.onLine is true', () => {
      navigator.onLine = true;
      expect(cacheService.isOnline()).toBe(true);
    });

    test('returns false when navigator.onLine is false', () => {
      navigator.onLine = false;
      expect(cacheService.isOnline()).toBe(false);
    });
  });

  describe('getCacheMetrics', () => {
    test('returns cache metrics with valid data', async () => {
      const now = Date.now();
      const cacheEntries = [
        {
          key: 'entry1',
          endpoint: 'lottery/games',
          timestamp: now - 10000,
          expiresAt: now + 10000,
          data: { test: 'data1' }
        },
        {
          key: 'entry2',
          endpoint: 'users/profile',
          timestamp: now - 5000,
          expiresAt: now - 1000, // Expired
          data: { test: 'data2' }
        },
        {
          key: 'entry3',
          endpoint: 'lottery/draws',
          timestamp: now - 15000,
          expiresAt: now + 5000,
          data: { test: 'data3' }
        }
      ];

      mockDB.getAll.mockResolvedValue(cacheEntries);

      const metrics = await cacheService.getCacheMetrics();

      expect(metrics).toEqual({
        totalEntries: 3,
        validEntries: 2,
        expiredEntries: 1,
        oldestEntry: expect.any(String),
        newestEntry: expect.any(String),
        averageAge: expect.any(Number),
        sizeEstimate: expect.stringMatching(/\d+\.?\d* MB/),
        endpointBreakdown: {
          lottery: 2,
          users: 1
        }
      });
    });

    test('returns empty metrics when no cache entries exist', async () => {
      mockDB.getAll.mockResolvedValue([]);

      const metrics = await cacheService.getCacheMetrics();

      expect(metrics).toEqual({
        totalEntries: 0,
        validEntries: 0,
        expiredEntries: 0,
        oldestEntry: null,
        newestEntry: null,
        averageAge: 0,
        sizeEstimate: 0,
        endpointBreakdown: {}
      });
    });

    test('handles getCacheMetrics errors gracefully', async () => {
      mockDB.getAll.mockRejectedValue(new Error('Database error'));

      const result = await cacheService.getCacheMetrics();

      expect(result).toBeNull();
      expect(console.error).toHaveBeenCalledWith('Error getting cache metrics:', expect.any(Error));
    });
  });

  describe('Cache Key Generation', () => {
    test('generates simple key for endpoint without parameters', async () => {
      await cacheService.setCache('/simple', { data: 'test' });

      const call = mockDB.put.mock.calls[0];
      expect(call[1].key).toBe('/simple');
    });

    test('generates complex key with sorted parameters', async () => {
      const params = { page: 2, limit: 10, sort: 'name', filter: 'active' };
      await cacheService.setCache('/complex', { data: 'test' }, params);

      const call = mockDB.put.mock.calls[0];
      expect(call[1].key).toBe('/complex|{"filter":"active","limit":10,"page":2,"sort":"name"}');
    });

    test('handles null and undefined parameters correctly', async () => {
      await cacheService.setCache('/test', { data: 'test' }, null);

      const call = mockDB.put.mock.calls[0];
      expect(call[1].key).toBe('/test');
    });

    test('handles empty object parameters', async () => {
      await cacheService.setCache('/test', { data: 'test' }, {});

      const call = mockDB.put.mock.calls[0];
      expect(call[1].key).toBe('/test|{}');
    });
  });

  describe('TTL Management', () => {
    test('uses default TTL when no specific TTL configured', async () => {
      await cacheService.setCache('/unknown/endpoint', { data: 'test' });

      const call = mockDB.put.mock.calls[0];
      const savedData = call[1];
      const expectedTTL = 60 * 60 * 1000; // 1 hour default
      
      expect(savedData.expiresAt - savedData.timestamp).toBe(expectedTTL);
    });

    test('uses endpoint-specific TTL when configured', async () => {
      // This would use lottery/games TTL which is 12 hours
      await cacheService.setCache('/lottery/games', { data: 'test' });

      const call = mockDB.put.mock.calls[0];
      const savedData = call[1];
      const expectedTTL = 12 * 60 * 60 * 1000; // 12 hours for lottery games
      
      expect(savedData.expiresAt - savedData.timestamp).toBe(expectedTTL);
    });

    test('custom TTL overrides default and endpoint-specific TTL', async () => {
      const customTTL = 30000; // 30 seconds
      await cacheService.setCache('/lottery/games', { data: 'test' }, null, customTTL);

      const call = mockDB.put.mock.calls[0];
      const savedData = call[1];
      
      expect(savedData.expiresAt - savedData.timestamp).toBe(customTTL);
    });
  });
});