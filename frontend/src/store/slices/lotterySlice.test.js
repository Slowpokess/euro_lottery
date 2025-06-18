import { configureStore } from '@reduxjs/toolkit';
import axios from 'axios';
import lotteryReducer, {
  fetchLotteryGames,
  fetchLotteryDetails,
  fetchDraws,
  fetchUpcomingDraws,
  fetchDrawResults,
  fetchDrawDetails,
  fetchLotteryStatistics,
  fetchHotNumbers,
  clearLotteryError,
  resetLotteryState
} from './lotterySlice';

// Mock axios
jest.mock('axios', () => ({
  get: jest.fn(),
  post: jest.fn(),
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
      lottery: lotteryReducer
    },
    preloadedState: {
      lottery: {
        games: [],
        currentGame: null,
        draws: [],
        upcomingDraws: [],
        drawResults: [],
        currentDraw: null,
        statistics: null,
        hotNumbers: null,
        status: 'idle',
        error: null,
        ...preloadedState
      }
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: false
      })
  });
};

describe('lotterySlice', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('initial state', () => {
    test('should have correct initial state', () => {
      const store = createTestStore();
      const state = store.getState().lottery;
      
      expect(state).toEqual({
        games: [],
        currentGame: null,
        draws: [],
        upcomingDraws: [],
        drawResults: [],
        currentDraw: null,
        statistics: null,
        hotNumbers: null,
        status: 'idle',
        error: null
      });
    });
  });

  describe('synchronous actions', () => {
    test('should clear lottery error', () => {
      const store = createTestStore({ error: 'Test error' });
      
      store.dispatch(clearLotteryError());
      
      const state = store.getState().lottery;
      expect(state.error).toBeNull();
    });

    test('should reset lottery state', () => {
      const store = createTestStore({
        games: [{ id: 1, name: 'Test' }],
        currentGame: { id: 1 },
        status: 'succeeded',
        error: 'Some error'
      });
      
      store.dispatch(resetLotteryState());
      
      const state = store.getState().lottery;
      expect(state).toEqual({
        games: [],
        currentGame: null,
        draws: [],
        upcomingDraws: [],
        drawResults: [],
        currentDraw: null,
        statistics: null,
        hotNumbers: null,
        status: 'idle',
        error: null
      });
    });
  });

  describe('fetchLotteryGames async thunk', () => {
    test('should handle successful fetch', async () => {
      const mockGames = [
        { id: 1, name: 'EuroMillions', description: 'Test lottery' },
        { id: 2, name: 'PowerBall', description: 'Another test lottery' }
      ];
      
      mockAxios.get.mockResolvedValue({ data: mockGames });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchLotteryGames());
      
      expect(action.type).toBe('lottery/fetchGames/fulfilled');
      expect(action.payload).toEqual(mockGames);
      
      const state = store.getState().lottery;
      expect(state.status).toBe('succeeded');
      expect(state.games).toEqual(mockGames);
    });

    test('should handle fetch failure', async () => {
      const errorResponse = { message: 'Server error' };
      mockAxios.get.mockRejectedValue({ response: { status: 500, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchLotteryGames());
      
      expect(action.type).toBe('lottery/fetchGames/rejected');
      expect(action.payload).toEqual(errorResponse);
      
      const state = store.getState().lottery;
      expect(state.status).toBe('failed');
      expect(state.error).toEqual(errorResponse);
    });

    test('should handle network error', async () => {
      mockAxios.get.mockRejectedValue(new Error("Network Error"));
      
      const store = createTestStore();
      const action = await store.dispatch(fetchLotteryGames());
      
      expect(action.type).toBe('lottery/fetchGames/rejected');
      expect(action.payload).toEqual({ message: 'Failed to fetch lottery games' });
      
      const state = store.getState().lottery;
      expect(state.status).toBe('failed');
      expect(state.error).toEqual({ message: 'Failed to fetch lottery games' });
    });

    test('should set loading status during fetch', () => {
      const store = createTestStore();
      
      store.dispatch({ type: 'lottery/fetchGames/pending' });
      
      const state = store.getState().lottery;
      expect(state.status).toBe('loading');
    });
  });

  describe('fetchLotteryDetails async thunk', () => {
    test('should handle successful fetch', async () => {
      const mockGame = { 
        id: 1, 
        name: 'EuroMillions', 
        description: 'Detailed lottery info',
        rules: 'Select 5 numbers'
      };
      
      mockAxios.get.mockResolvedValue({ data: mockGame });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchLotteryDetails(1));
      
      expect(action.type).toBe('lottery/fetchDetails/fulfilled');
      expect(action.payload).toEqual(mockGame);
      
      const state = store.getState().lottery;
      expect(state.status).toBe('succeeded');
      expect(state.currentGame).toEqual(mockGame);
    });

    test('should handle fetch failure', async () => {
      const errorResponse = { detail: 'Lottery not found' };
      mockAxios.get.mockRejectedValue({ response: { status: 404, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchLotteryDetails(999));
      
      expect(action.type).toBe('lottery/fetchDetails/rejected');
      expect(action.payload).toEqual(errorResponse);
      
      const state = store.getState().lottery;
      expect(state.status).toBe('failed');
      expect(state.error).toEqual(errorResponse);
    });
  });

  describe('fetchDraws async thunk', () => {
    test('should handle successful fetch without params', async () => {
      const mockDraws = [
        { id: 1, lottery_id: 1, status: 'completed' },
        { id: 2, lottery_id: 1, status: 'upcoming' }
      ];
      
      mockAxios.get.mockResolvedValue({ data: mockDraws });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchDraws());
      
      expect(action.type).toBe('lottery/fetchDraws/fulfilled');
      expect(action.payload).toEqual(mockDraws);
      
      const state = store.getState().lottery;
      expect(state.status).toBe('succeeded');
      expect(state.draws).toEqual(mockDraws);
    });

    test('should handle fetch with params', async () => {
      const mockDraws = [{ id: 1, lottery_id: 1, status: 'completed' }];
      
      mockAxios.get.mockResolvedValue({ data: mockDraws });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchDraws({ lottery_id: 1, status: 'completed' }));
      
      expect(action.type).toBe('lottery/fetchDraws/fulfilled');
      expect(action.payload).toEqual(mockDraws);
    });

    test('should handle fetch failure', async () => {
      const errorResponse = { message: 'Access denied' };
      mockAxios.get.mockRejectedValue({ response: { status: 403, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchDraws());
      
      expect(action.type).toBe('lottery/fetchDraws/rejected');
      expect(action.payload).toEqual(errorResponse);
    });
  });

  describe('fetchUpcomingDraws async thunk', () => {
    test('should handle successful fetch without lottery ID', async () => {
      const mockDraws = [
        { id: 1, lottery_id: 1, draw_date: '2025-12-31T20:00:00Z' },
        { id: 2, lottery_id: 2, draw_date: '2025-12-30T20:00:00Z' }
      ];
      
      mockAxios.get.mockResolvedValue({ data: mockDraws });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchUpcomingDraws());
      
      expect(action.type).toBe('lottery/fetchUpcomingDraws/fulfilled');
      expect(action.payload).toEqual(mockDraws);
      
      const state = store.getState().lottery;
      expect(state.status).toBe('succeeded');
      expect(state.upcomingDraws).toEqual(mockDraws);
    });

    test('should handle fetch with lottery ID', async () => {
      const mockDraws = [{ id: 1, lottery_id: 1, draw_date: '2025-12-31T20:00:00Z' }];
      
      mockAxios.get.mockResolvedValue({ data: mockDraws });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchUpcomingDraws(1));
      
      expect(action.type).toBe('lottery/fetchUpcomingDraws/fulfilled');
      expect(action.payload).toEqual(mockDraws);
    });
  });

  describe('fetchDrawResults async thunk', () => {
    test('should handle successful fetch', async () => {
      const mockResults = [
        { id: 1, draw_id: 1, winning_numbers: [1, 2, 3, 4, 5] },
        { id: 2, draw_id: 2, winning_numbers: [6, 7, 8, 9, 10] }
      ];
      
      mockAxios.get.mockResolvedValue({ data: mockResults });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchDrawResults());
      
      expect(action.type).toBe('lottery/fetchDrawResults/fulfilled');
      expect(action.payload).toEqual(mockResults);
      
      const state = store.getState().lottery;
      expect(state.status).toBe('succeeded');
      expect(state.drawResults).toEqual(mockResults);
    });

    test('should handle fetch with lottery ID', async () => {
      const mockResults = [{ id: 1, draw_id: 1, winning_numbers: [1, 2, 3, 4, 5] }];
      
      mockAxios.get.mockResolvedValue({ data: mockResults });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchDrawResults(1));
      
      expect(action.type).toBe('lottery/fetchDrawResults/fulfilled');
      expect(action.payload).toEqual(mockResults);
    });
  });

  describe('fetchDrawDetails async thunk', () => {
    test('should handle successful fetch', async () => {
      const mockDraw = {
        id: 1,
        lottery_id: 1,
        draw_number: 1001,
        draw_date: '2025-12-31T20:00:00Z',
        status: 'completed',
        winning_numbers: [1, 2, 3, 4, 5],
        bonus_numbers: [6, 7]
      };
      
      mockAxios.get.mockResolvedValue({ data: mockDraw });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchDrawDetails(1));
      
      expect(action.type).toBe('lottery/fetchDrawDetails/fulfilled');
      expect(action.payload).toEqual(mockDraw);
      
      const state = store.getState().lottery;
      expect(state.status).toBe('succeeded');
      expect(state.currentDraw).toEqual(mockDraw);
    });

    test('should handle fetch failure', async () => {
      const errorResponse = { detail: 'Draw not found' };
      mockAxios.get.mockRejectedValue({ response: { status: 404, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchDrawDetails(999));
      
      expect(action.type).toBe('lottery/fetchDrawDetails/rejected');
      expect(action.payload).toEqual(errorResponse);
    });
  });

  describe('fetchLotteryStatistics async thunk', () => {
    test('should handle successful fetch without lottery ID', async () => {
      const mockStats = {
        total_games: 100,
        total_players: 50000,
        total_winnings: 1000000,
        popular_numbers: [7, 13, 23, 42, 49]
      };
      
      mockAxios.get.mockResolvedValue({ data: mockStats });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchLotteryStatistics());
      
      expect(action.type).toBe('lottery/fetchStatistics/fulfilled');
      expect(action.payload).toEqual(mockStats);
      
      const state = store.getState().lottery;
      expect(state.status).toBe('succeeded');
      expect(state.statistics).toEqual(mockStats);
    });

    test('should handle fetch with lottery ID', async () => {
      const mockStats = {
        lottery_id: 1,
        total_draws: 500,
        avg_jackpot: 50000000
      };
      
      mockAxios.get.mockResolvedValue({ data: mockStats });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchLotteryStatistics(1));
      
      expect(action.type).toBe('lottery/fetchStatistics/fulfilled');
      expect(action.payload).toEqual(mockStats);
    });
  });

  describe('fetchHotNumbers async thunk', () => {
    test('should handle successful fetch', async () => {
      const mockHotNumbers = {
        lottery_id: 1,
        hot_numbers: [7, 13, 23, 42, 49],
        cold_numbers: [2, 8, 15, 33, 44],
        frequency: {
          '7': 45,
          '13': 42,
          '23': 40,
          '42': 38,
          '49': 35
        }
      };
      
      mockAxios.get.mockResolvedValue({ data: mockHotNumbers });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchHotNumbers(1));
      
      expect(action.type).toBe('lottery/fetchHotNumbers/fulfilled');
      expect(action.payload).toEqual(mockHotNumbers);
      
      const state = store.getState().lottery;
      expect(state.status).toBe('succeeded');
      expect(state.hotNumbers).toEqual(mockHotNumbers);
    });

    test('should handle missing lottery ID', async () => {
      const store = createTestStore();
      const action = await store.dispatch(fetchHotNumbers());
      
      expect(action.type).toBe('lottery/fetchHotNumbers/rejected');
      expect(action.payload).toEqual({ message: 'Lottery ID is required' });
      
      const state = store.getState().lottery;
      expect(state.status).toBe('failed');
      expect(state.error).toEqual({ message: 'Lottery ID is required' });
    });

    test('should handle null lottery ID', async () => {
      const store = createTestStore();
      const action = await store.dispatch(fetchHotNumbers(null));
      
      expect(action.type).toBe('lottery/fetchHotNumbers/rejected');
      expect(action.payload).toEqual({ message: 'Lottery ID is required' });
    });

    test('should handle fetch failure', async () => {
      const errorResponse = { detail: 'Insufficient data for statistics' };
      mockAxios.get.mockRejectedValue({ response: { status: 400, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchHotNumbers(1));
      
      expect(action.type).toBe('lottery/fetchHotNumbers/rejected');
      expect(action.payload).toEqual(errorResponse);
    });
  });

  describe('pending states', () => {
    test('should set loading status for all async actions', () => {
      const store = createTestStore();
      
      const actions = [
        'lottery/fetchGames/pending',
        'lottery/fetchDetails/pending',
        'lottery/fetchDraws/pending',
        'lottery/fetchUpcomingDraws/pending',
        'lottery/fetchDrawResults/pending',
        'lottery/fetchDrawDetails/pending',
        'lottery/fetchStatistics/pending',
        'lottery/fetchHotNumbers/pending'
      ];
      
      actions.forEach(actionType => {
        store.dispatch({ type: actionType });
        const state = store.getState().lottery;
        expect(state.status).toBe('loading');
      });
    });
  });

  describe('error handling consistency', () => {
    test('should handle axios errors consistently across all thunks', async () => {
      const errorResponse = { message: 'Unauthorized access' };
      
      // Mock all endpoints to return error
      mockAxios.get.mockRejectedValue({ response: { status: 401, data: errorResponse } });
      mockAxios.get.mockRejectedValue({ response: { status: 401, data: errorResponse } });
      mockAxios.get.mockRejectedValue({ response: { status: 401, data: errorResponse } });
      mockAxios.get.mockRejectedValue({ response: { status: 401, data: errorResponse } });
      mockAxios.get.mockRejectedValue({ response: { status: 401, data: errorResponse } });
      mockAxios.get.mockRejectedValue({ response: { status: 401, data: errorResponse } });
      mockAxios.get.mockRejectedValue({ response: { status: 401, data: errorResponse } });
      mockAxios.get.mockRejectedValue({ response: { status: 401, data: errorResponse } });
      
      const store = createTestStore();
      
      // Test all thunks handle errors consistently
      const thunks = [
        fetchLotteryGames(),
        fetchLotteryDetails(1),
        fetchDraws(),
        fetchUpcomingDraws(),
        fetchDrawResults(),
        fetchDrawDetails(1),
        fetchLotteryStatistics(),
        fetchHotNumbers(1)
      ];
      
      for (const thunk of thunks) {
        const action = await store.dispatch(thunk);
        expect(action.meta.rejectedWithValue).toBe(true);
        expect(action.payload).toEqual(errorResponse);
        
        const state = store.getState().lottery;
        expect(state.status).toBe('failed');
        expect(state.error).toEqual(errorResponse);
        
        // Reset error state for next test
        store.dispatch(clearLotteryError());
      }
    });

    test('should handle network errors consistently', async () => {
      // Mock all endpoints to have network error
      mockAxios.get.mockRejectedValue(new Error("Network Error"));
      
      const store = createTestStore();
      
      const thunkTests = [
        { thunk: fetchLotteryGames(), expectedMessage: 'Failed to fetch lottery games' },
        { thunk: fetchLotteryDetails(1), expectedMessage: 'Failed to fetch lottery details' },
        { thunk: fetchDraws(), expectedMessage: 'Failed to fetch draws' },
        { thunk: fetchUpcomingDraws(), expectedMessage: 'Failed to fetch upcoming draws' },
        { thunk: fetchDrawResults(), expectedMessage: 'Failed to fetch draw results' },
        { thunk: fetchDrawDetails(1), expectedMessage: 'Failed to fetch draw details' },
        { thunk: fetchLotteryStatistics(), expectedMessage: 'Failed to fetch lottery statistics' },
        { thunk: fetchHotNumbers(1), expectedMessage: 'Failed to fetch hot numbers' }
      ];
      
      for (const { thunk, expectedMessage } of thunkTests) {
        const action = await store.dispatch(thunk);
        expect(action.meta.rejectedWithValue).toBe(true);
        expect(action.payload).toEqual({ message: expectedMessage });
        
        const state = store.getState().lottery;
        expect(state.status).toBe('failed');
        expect(state.error).toEqual({ message: expectedMessage });
        
        // Reset error state for next test
        store.dispatch(clearLotteryError());
      }
    });
  });
});