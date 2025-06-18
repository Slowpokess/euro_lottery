import { configureStore } from '@reduxjs/toolkit';
import axios from 'axios';
import ticketReducer, {
  fetchUserTickets,
  fetchTicketDetails,
  purchaseTicket,
  checkTicket,
  fetchUserWinnings,
  fetchWinningDetails,
  fetchSavedCombinations,
  createSavedCombination,
  updateSavedCombination,
  deleteSavedCombination,
  clearTicketError,
  clearTicketMessage,
  resetPurchaseSuccess,
  resetTicketState
} from './ticketSlice';

// Mock axios
jest.mock('axios', () => ({
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  patch: jest.fn(),
  delete: jest.fn(),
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
      tickets: ticketReducer
    },
    preloadedState: {
      tickets: {
        userTickets: [],
        currentTicket: null,
        userWinnings: [],
        currentWinning: null,
        savedCombinations: [],
        status: 'idle',
        error: null,
        message: null,
        purchaseSuccess: false,
        ...preloadedState
      }
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: false
      })
  });
};

describe('ticketSlice', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('initial state', () => {
    test('should have correct initial state', () => {
      const store = createTestStore();
      const state = store.getState().tickets;
      
      expect(state).toEqual({
        userTickets: [],
        currentTicket: null,
        userWinnings: [],
        currentWinning: null,
        savedCombinations: [],
        status: 'idle',
        error: null,
        message: null,
        purchaseSuccess: false
      });
    });
  });

  describe('synchronous actions', () => {
    test('should clear ticket error', () => {
      const store = createTestStore({ error: 'Test error' });
      
      store.dispatch(clearTicketError());
      
      const state = store.getState().tickets;
      expect(state.error).toBeNull();
    });

    test('should clear ticket message', () => {
      const store = createTestStore({ message: 'Test message' });
      
      store.dispatch(clearTicketMessage());
      
      const state = store.getState().tickets;
      expect(state.message).toBeNull();
    });

    test('should reset purchase success', () => {
      const store = createTestStore({ purchaseSuccess: true });
      
      store.dispatch(resetPurchaseSuccess());
      
      const state = store.getState().tickets;
      expect(state.purchaseSuccess).toBe(false);
    });

    test('should reset ticket state', () => {
      const store = createTestStore({
        userTickets: [{ id: 1 }],
        currentTicket: { id: 1 },
        status: 'succeeded',
        error: 'Some error',
        message: 'Some message',
        purchaseSuccess: true
      });
      
      store.dispatch(resetTicketState());
      
      const state = store.getState().tickets;
      expect(state).toEqual({
        userTickets: [],
        currentTicket: null,
        userWinnings: [],
        currentWinning: null,
        savedCombinations: [],
        status: 'idle',
        error: null,
        message: null,
        purchaseSuccess: false
      });
    });
  });

  describe('fetchUserTickets async thunk', () => {
    test('should handle successful fetch without params', async () => {
      const mockTickets = [
        { id: 1, numbers: [1, 2, 3, 4, 5], draw_id: 1, status: 'active' },
        { id: 2, numbers: [6, 7, 8, 9, 10], draw_id: 2, status: 'checked' }
      ];
      
      mockAxios.get.mockResolvedValue({ data: mockTickets });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchUserTickets());
      
      expect(action.type).toBe('tickets/fetchUserTickets/fulfilled');
      expect(action.payload).toEqual(mockTickets);
      
      const state = store.getState().tickets;
      expect(state.status).toBe('succeeded');
      expect(state.userTickets).toEqual(mockTickets);
    });

    test('should handle fetch with params', async () => {
      const mockTickets = [{ id: 1, numbers: [1, 2, 3, 4, 5], result_status: 'winning' }];
      const params = { draw_id: 1, result_status: 'winning' };
      
      mockAxios.get.mockResolvedValue({ data: mockTickets });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchUserTickets(params));
      
      expect(action.type).toBe('tickets/fetchUserTickets/fulfilled');
      expect(action.payload).toEqual(mockTickets);
    });

    test('should handle fetch failure', async () => {
      const errorResponse = { message: 'Access denied' };
      mockAxios.get.mockRejectedValue({ response: { status: 403, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchUserTickets());
      
      expect(action.type).toBe('tickets/fetchUserTickets/rejected');
      expect(action.payload).toEqual(errorResponse);
      
      const state = store.getState().tickets;
      expect(state.status).toBe('failed');
      expect(state.error).toEqual(errorResponse);
    });
  });

  describe('fetchTicketDetails async thunk', () => {
    test('should handle successful fetch', async () => {
      const mockTicket = {
        id: 1,
        ticket_id: 'TKT-001',
        numbers: [1, 2, 3, 4, 5],
        bonus_numbers: [6, 7],
        draw_id: 1,
        purchase_date: '2025-01-01T10:00:00Z',
        status: 'active',
        result_status: 'pending'
      };
      
      mockAxios.get.mockResolvedValue({ data: mockTicket });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchTicketDetails(1));
      
      expect(action.type).toBe('tickets/fetchTicketDetails/fulfilled');
      expect(action.payload).toEqual(mockTicket);
      
      const state = store.getState().tickets;
      expect(state.status).toBe('succeeded');
      expect(state.currentTicket).toEqual(mockTicket);
    });

    test('should handle fetch failure', async () => {
      const errorResponse = { detail: 'Ticket not found' };
      mockAxios.get.mockRejectedValue({ response: { status: 404, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchTicketDetails(999));
      
      expect(action.type).toBe('tickets/fetchTicketDetails/rejected');
      expect(action.payload).toEqual(errorResponse);
    });
  });

  describe('purchaseTicket async thunk', () => {
    test('should handle successful purchase', async () => {
      const ticketData = {
        draw_id: 1,
        numbers: [[1, 2, 3, 4, 5]],
        bonus_numbers: [[6, 7]],
        ticket_count: 1
      };
      
      const responseData = {
        success: true,
        transaction_id: 'TXN-001',
        tickets: [
          { id: 1, ticket_id: 'TKT-001', numbers: [1, 2, 3, 4, 5] }
        ]
      };
      
      mockAxios.post.mockResolvedValue({ data: responseData });
      
      const store = createTestStore({
        userTickets: []
      });
      
      const action = await store.dispatch(purchaseTicket(ticketData));
      
      expect(action.type).toBe('tickets/purchaseTicket/fulfilled');
      expect(action.payload).toEqual(responseData);
      
      const state = store.getState().tickets;
      expect(state.status).toBe('succeeded');
      expect(state.message).toBe('Ticket purchased successfully');
      expect(state.purchaseSuccess).toBe(true);
      expect(state.userTickets).toHaveLength(1);
      expect(state.userTickets[0]).toEqual(responseData.tickets[0]);
    });

    test('should handle purchase failure', async () => {
      const errorResponse = { numbers: ['Invalid number selection'] };
      mockAxios.post.mockRejectedValue({ response: { status: 400, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(purchaseTicket({ numbers: [] }));
      
      expect(action.type).toBe('tickets/purchaseTicket/rejected');
      expect(action.payload).toEqual(errorResponse);
      
      const state = store.getState().tickets;
      expect(state.status).toBe('failed');
      expect(state.error).toEqual(errorResponse);
      expect(state.purchaseSuccess).toBe(false);
    });

    test('should reset purchase success on pending', () => {
      const store = createTestStore({ purchaseSuccess: true });
      
      store.dispatch({ type: 'tickets/purchaseTicket/pending' });
      
      const state = store.getState().tickets;
      expect(state.purchaseSuccess).toBe(false);
    });
  });

  describe('checkTicket async thunk', () => {
    test('should handle successful ticket check', async () => {
      const responseData = {
        ticket: {
          id: 1,
          ticket_id: 'TKT-001',
          result_status: 'winning',
          winning_amount: 100,
          matched_numbers: [1, 2, 3],
          prize_tier: 3
        },
        message: 'Congratulations! You won!'
      };
      
      mockAxios.get.mockResolvedValue({ data: responseData });
      
      const store = createTestStore();
      const action = await store.dispatch(checkTicket(1));
      
      expect(action.type).toBe('tickets/checkTicket/fulfilled');
      expect(action.payload).toEqual(responseData);
      
      const state = store.getState().tickets;
      expect(state.status).toBe('succeeded');
      expect(state.currentTicket).toEqual(responseData.ticket);
      expect(state.message).toBe(responseData.message);
    });

    test('should handle check failure', async () => {
      const errorResponse = { detail: 'Draw not completed yet' };
      mockAxios.get.mockRejectedValue({ response: { status: 400, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(checkTicket(1));
      
      expect(action.type).toBe('tickets/checkTicket/rejected');
      expect(action.payload).toEqual(errorResponse);
    });

    test('should handle check response without message', async () => {
      const responseData = {
        ticket: {
          id: 1,
          result_status: 'losing'
        }
      };
      
      mockAxios.get.mockResolvedValue({ data: responseData });
      
      const store = createTestStore();
      await store.dispatch(checkTicket(1));
      
      const state = store.getState().tickets;
      expect(state.currentTicket).toEqual(responseData.ticket);
      expect(state.message).toBeNull();
    });
  });

  describe('fetchUserWinnings async thunk', () => {
    test('should handle successful fetch', async () => {
      const mockWinnings = [
        { id: 1, ticket_id: 1, amount: 100, date: '2025-01-01' },
        { id: 2, ticket_id: 2, amount: 50, date: '2025-01-02' }
      ];
      
      mockAxios.get.mockResolvedValue({ data: mockWinnings });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchUserWinnings());
      
      expect(action.type).toBe('tickets/fetchUserWinnings/fulfilled');
      expect(action.payload).toEqual(mockWinnings);
      
      const state = store.getState().tickets;
      expect(state.status).toBe('succeeded');
      expect(state.userWinnings).toEqual(mockWinnings);
    });

    test('should handle fetch failure', async () => {
      const errorResponse = { message: 'Server error' };
      mockAxios.get.mockRejectedValue({ response: { status: 500, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchUserWinnings());
      
      expect(action.type).toBe('tickets/fetchUserWinnings/rejected');
      expect(action.payload).toEqual(errorResponse);
    });
  });

  describe('fetchWinningDetails async thunk', () => {
    test('should handle successful fetch', async () => {
      const mockWinning = {
        id: 1,
        ticket_id: 1,
        amount: 100,
        prize_tier: 3,
        matched_numbers: [1, 2, 3],
        claim_status: 'pending',
        claim_deadline: '2025-12-31'
      };
      
      mockAxios.get.mockResolvedValue({ data: mockWinning });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchWinningDetails(1));
      
      expect(action.type).toBe('tickets/fetchWinningDetails/fulfilled');
      expect(action.payload).toEqual(mockWinning);
      
      const state = store.getState().tickets;
      expect(state.status).toBe('succeeded');
      expect(state.currentWinning).toEqual(mockWinning);
    });

    test('should handle fetch failure', async () => {
      const errorResponse = { detail: 'Winning not found' };
      mockAxios.get.mockRejectedValue({ response: { status: 404, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchWinningDetails(999));
      
      expect(action.type).toBe('tickets/fetchWinningDetails/rejected');
      expect(action.payload).toEqual(errorResponse);
    });
  });

  describe('saved combinations operations', () => {
    describe('fetchSavedCombinations', () => {
      test('should handle successful fetch without lottery ID', async () => {
        const mockCombinations = [
          { id: 1, name: 'Lucky Numbers', numbers: [1, 2, 3, 4, 5], lottery_id: 1 },
          { id: 2, name: 'Birthday', numbers: [7, 14, 21, 28, 35], lottery_id: 1 }
        ];
        
        mockAxios.get.mockResolvedValue({ data: mockCombinations });
        
        const store = createTestStore();
        const action = await store.dispatch(fetchSavedCombinations());
        
        expect(action.type).toBe('tickets/fetchSavedCombinations/fulfilled');
        expect(action.payload).toEqual(mockCombinations);
        
        const state = store.getState().tickets;
        expect(state.status).toBe('succeeded');
        expect(state.savedCombinations).toEqual(mockCombinations);
      });

      test('should handle fetch with lottery ID', async () => {
        const mockCombinations = [{ id: 1, name: 'Lucky Numbers', lottery_id: 1 }];
        
        mockAxios.get.mockResolvedValue({ data: mockCombinations });
        
        const store = createTestStore();
        const action = await store.dispatch(fetchSavedCombinations(1));
        
        expect(action.type).toBe('tickets/fetchSavedCombinations/fulfilled');
        expect(action.payload).toEqual(mockCombinations);
      });

      test('should handle fetch failure', async () => {
        const errorResponse = { message: 'Unauthorized' };
        mockAxios.get.mockRejectedValue({ response: { status: 401, data: errorResponse } });
        
        const store = createTestStore();
        const action = await store.dispatch(fetchSavedCombinations());
        
        expect(action.type).toBe('tickets/fetchSavedCombinations/rejected');
        expect(action.payload).toEqual(errorResponse);
      });
    });

    describe('createSavedCombination', () => {
      test('should handle successful creation', async () => {
        const combinationData = {
          name: 'My Lucky Numbers',
          numbers: [1, 2, 3, 4, 5],
          bonus_numbers: [6, 7],
          lottery_id: 1
        };
        
        const responseData = { id: 3, ...combinationData };
        
        mockAxios.post.mockResolvedValue({ data: responseData });
        
        const store = createTestStore({
          savedCombinations: [{ id: 1, name: 'Existing' }]
        });
        
        const action = await store.dispatch(createSavedCombination(combinationData));
        
        expect(action.type).toBe('tickets/createSavedCombination/fulfilled');
        expect(action.payload).toEqual(responseData);
        
        const state = store.getState().tickets;
        expect(state.status).toBe('succeeded');
        expect(state.savedCombinations).toHaveLength(2);
        expect(state.savedCombinations[1]).toEqual(responseData);
        expect(state.message).toBe('Combination saved successfully');
      });

      test('should handle creation failure', async () => {
        const errorResponse = { name: ['This field is required'] };
        mockAxios.post.mockRejectedValue({ response: { status: 400, data: errorResponse } });
        
        const store = createTestStore();
        const action = await store.dispatch(createSavedCombination({ numbers: [1, 2, 3] }));
        
        expect(action.type).toBe('tickets/createSavedCombination/rejected');
        expect(action.payload).toEqual(errorResponse);
      });
    });

    describe('updateSavedCombination', () => {
      test('should handle successful update', async () => {
        const updateData = { name: 'Updated Lucky Numbers', numbers: [1, 2, 3, 4, 6] };
        const responseData = { id: 1, ...updateData, lottery_id: 1 };
        
        mockAxios.put.mockResolvedValue({ data: responseData });
        
        const store = createTestStore({
          savedCombinations: [
            { id: 1, name: 'Lucky Numbers', numbers: [1, 2, 3, 4, 5] },
            { id: 2, name: 'Another', numbers: [6, 7, 8, 9, 10] }
          ]
        });
        
        const action = await store.dispatch(updateSavedCombination({ id: 1, data: updateData }));
        
        expect(action.type).toBe('tickets/updateSavedCombination/fulfilled');
        expect(action.payload).toEqual(responseData);
        
        const state = store.getState().tickets;
        expect(state.status).toBe('succeeded');
        expect(state.savedCombinations[0]).toEqual(responseData);
        expect(state.savedCombinations[1].name).toBe('Another'); // Other combinations unchanged
        expect(state.message).toBe('Combination updated successfully');
      });

      test('should handle update failure', async () => {
        const errorResponse = { numbers: ['Invalid number selection'] };
        mockAxios.put.mockRejectedValue({ response: { status: 400, data: errorResponse } });
        
        const store = createTestStore();
        const action = await store.dispatch(updateSavedCombination({ id: 1, data: {} }));
        
        expect(action.type).toBe('tickets/updateSavedCombination/rejected');
        expect(action.payload).toEqual(errorResponse);
      });
    });

    describe('deleteSavedCombination', () => {
      test('should handle successful deletion', async () => {
        mockAxios.delete.mockResolvedValue({ data: {} });
        
        const store = createTestStore({
          savedCombinations: [
            { id: 1, name: 'Keep This' },
            { id: 2, name: 'Delete This' },
            { id: 3, name: 'Keep This Too' }
          ]
        });
        
        const action = await store.dispatch(deleteSavedCombination(2));
        
        expect(action.type).toBe('tickets/deleteSavedCombination/fulfilled');
        expect(action.payload).toBe(2);
        
        const state = store.getState().tickets;
        expect(state.status).toBe('succeeded');
        expect(state.savedCombinations).toHaveLength(2);
        expect(state.savedCombinations.find(c => c.id === 2)).toBeUndefined();
        expect(state.message).toBe('Combination deleted successfully');
      });

      test('should handle deletion failure', async () => {
        const errorResponse = { detail: 'Combination not found' };
        mockAxios.delete.mockRejectedValue({ response: { status: 404, data: errorResponse } });
        
        const store = createTestStore();
        const action = await store.dispatch(deleteSavedCombination(999));
        
        expect(action.type).toBe('tickets/deleteSavedCombination/rejected');
        expect(action.payload).toEqual(errorResponse);
      });
    });
  });

  describe('pending states', () => {
    test('should set loading status for all async actions', () => {
      const store = createTestStore();
      
      const actions = [
        'tickets/fetchUserTickets/pending',
        'tickets/fetchTicketDetails/pending',
        'tickets/purchaseTicket/pending',
        'tickets/checkTicket/pending',
        'tickets/fetchUserWinnings/pending',
        'tickets/fetchWinningDetails/pending',
        'tickets/fetchSavedCombinations/pending',
        'tickets/createSavedCombination/pending',
        'tickets/updateSavedCombination/pending',
        'tickets/deleteSavedCombination/pending'
      ];
      
      actions.forEach(actionType => {
        store.dispatch({ type: actionType });
        const state = store.getState().tickets;
        expect(state.status).toBe('loading');
      });
    });
  });

  describe('error handling consistency', () => {
    test('should handle network errors consistently', async () => {
      mockAxios.get.mockRejectedValue(new Error('Network Error'));
      mockAxios.post.mockRejectedValue(new Error('Network Error'));
      mockAxios.put.mockRejectedValue(new Error('Network Error'));
      mockAxios.delete.mockRejectedValue(new Error('Network Error'));
      
      const store = createTestStore();
      
      const thunkTests = [
        { thunk: fetchUserTickets(), expectedMessage: 'Failed to fetch user tickets' },
        { thunk: fetchTicketDetails(1), expectedMessage: 'Failed to fetch ticket details' },
        { thunk: purchaseTicket({}), expectedMessage: 'Failed to purchase ticket' },
        { thunk: checkTicket(1), expectedMessage: 'Failed to check ticket' },
        { thunk: fetchUserWinnings(), expectedMessage: 'Failed to fetch user winnings' },
        { thunk: fetchWinningDetails(1), expectedMessage: 'Failed to fetch winning details' },
        { thunk: fetchSavedCombinations(), expectedMessage: 'Failed to fetch saved combinations' },
        { thunk: createSavedCombination({}), expectedMessage: 'Failed to save combination' },
        { thunk: updateSavedCombination({ id: 1, data: {} }), expectedMessage: 'Failed to update saved combination' },
        { thunk: deleteSavedCombination(1), expectedMessage: 'Failed to delete saved combination' }
      ];
      
      for (const { thunk, expectedMessage } of thunkTests) {
        const action = await store.dispatch(thunk);
        expect(action.meta.rejectedWithValue).toBe(true);
        expect(action.payload).toEqual({ message: expectedMessage });
        
        const state = store.getState().tickets;
        expect(state.status).toBe('failed');
        expect(state.error).toEqual({ message: expectedMessage });
        
        // Reset error state for next test
        store.dispatch(clearTicketError());
      }
    });
  });
});