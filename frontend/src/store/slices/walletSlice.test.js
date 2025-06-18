import { configureStore } from '@reduxjs/toolkit';
import axios from 'axios';
import walletReducer, {
  fetchTransactions,
  fetchTransactionDetails,
  fetchPaymentMethods,
  addPaymentMethod,
  deletePaymentMethod,
  setDefaultPaymentMethod,
  initiateDeposit,
  confirmDeposit,
  cancelDeposit,
  requestWithdrawal,
  fetchWithdrawalStatus,
  cancelWithdrawal,
  clearWalletError,
  clearWalletMessage,
  resetWalletState
} from './walletSlice';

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
      wallet: walletReducer
    },
    preloadedState: {
      wallet: {
        transactions: [],
        currentTransaction: null,
        paymentMethods: [],
        depositData: null,
        withdrawalData: null,
        status: 'idle',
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

describe('walletSlice', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('initial state', () => {
    test('should have correct initial state', () => {
      const store = createTestStore();
      const state = store.getState().wallet;
      
      expect(state).toEqual({
        transactions: [],
        currentTransaction: null,
        paymentMethods: [],
        depositData: null,
        withdrawalData: null,
        status: 'idle',
        error: null,
        message: null
      });
    });
  });

  describe('synchronous actions', () => {
    test('should clear wallet error', () => {
      const store = createTestStore({ error: 'Test error' });
      
      store.dispatch(clearWalletError());
      
      const state = store.getState().wallet;
      expect(state.error).toBeNull();
    });

    test('should clear wallet message', () => {
      const store = createTestStore({ message: 'Test message' });
      
      store.dispatch(clearWalletMessage());
      
      const state = store.getState().wallet;
      expect(state.message).toBeNull();
    });

    test('should reset wallet state', () => {
      const store = createTestStore({
        transactions: [{ id: 1 }],
        paymentMethods: [{ id: 1 }],
        status: 'succeeded',
        error: 'Some error',
        message: 'Some message'
      });
      
      store.dispatch(resetWalletState());
      
      const state = store.getState().wallet;
      expect(state).toEqual({
        transactions: [],
        currentTransaction: null,
        paymentMethods: [],
        depositData: null,
        withdrawalData: null,
        status: 'idle',
        error: null,
        message: null
      });
    });
  });

  describe('fetchTransactions async thunk', () => {
    test('should handle successful fetch without params', async () => {
      const mockTransactions = [
        { id: 1, amount: 100, type: 'deposit', status: 'completed' },
        { id: 2, amount: 50, type: 'withdrawal', status: 'pending' }
      ];
      
      mockAxios.get.mockResolvedValue({ data: mockTransactions });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchTransactions());
      
      expect(action.type).toBe('wallet/fetchTransactions/fulfilled');
      expect(action.payload).toEqual(mockTransactions);
      
      const state = store.getState().wallet;
      expect(state.status).toBe('succeeded');
      expect(state.transactions).toEqual(mockTransactions);
    });

    test('should handle fetch with params', async () => {
      const mockTransactions = [{ id: 1, amount: 100, type: 'deposit' }];
      const params = {
        type: 'deposit',
        status: 'completed',
        start_date: '2025-01-01',
        end_date: '2025-01-31'
      };
      
      mockAxios.get.mockResolvedValue({ data: mockTransactions });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchTransactions(params));
      
      expect(action.type).toBe('wallet/fetchTransactions/fulfilled');
      expect(action.payload).toEqual(mockTransactions);
    });

    test('should handle fetch failure', async () => {
      const errorResponse = { message: 'Unauthorized' };
      mockAxios.get.mockRejectedValue({ response: { status: 401, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchTransactions());
      
      expect(action.type).toBe('wallet/fetchTransactions/rejected');
      expect(action.payload).toEqual(errorResponse);
      
      const state = store.getState().wallet;
      expect(state.status).toBe('failed');
      expect(state.error).toEqual(errorResponse);
    });
  });

  describe('fetchTransactionDetails async thunk', () => {
    test('should handle successful fetch', async () => {
      const mockTransaction = {
        id: 1,
        transaction_id: 'TXN-001',
        amount: 100,
        type: 'deposit',
        status: 'completed',
        payment_method: 'card',
        created_at: '2025-01-01T10:00:00Z'
      };
      
      mockAxios.get.mockResolvedValue({ data: mockTransaction });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchTransactionDetails(1));
      
      expect(action.type).toBe('wallet/fetchTransactionDetails/fulfilled');
      expect(action.payload).toEqual(mockTransaction);
      
      const state = store.getState().wallet;
      expect(state.status).toBe('succeeded');
      expect(state.currentTransaction).toEqual(mockTransaction);
    });

    test('should handle fetch failure', async () => {
      const errorResponse = { detail: 'Transaction not found' };
      mockAxios.get.mockRejectedValue({ response: { status: 404, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchTransactionDetails(999));
      
      expect(action.type).toBe('wallet/fetchTransactionDetails/rejected');
      expect(action.payload).toEqual(errorResponse);
    });
  });

  describe('fetchPaymentMethods async thunk', () => {
    test('should handle successful fetch', async () => {
      const mockMethods = [
        { id: 1, type: 'card', last_four: '1234', is_default: true },
        { id: 2, type: 'paypal', email: 'test@test.com', is_default: false }
      ];
      
      mockAxios.get.mockResolvedValue({ data: mockMethods });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchPaymentMethods());
      
      expect(action.type).toBe('wallet/fetchPaymentMethods/fulfilled');
      expect(action.payload).toEqual(mockMethods);
      
      const state = store.getState().wallet;
      expect(state.status).toBe('succeeded');
      expect(state.paymentMethods).toEqual(mockMethods);
    });

    test('should handle fetch failure', async () => {
      const errorResponse = { message: 'Service unavailable' };
      mockAxios.get.mockRejectedValue({ response: { status: 503, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(fetchPaymentMethods());
      
      expect(action.type).toBe('wallet/fetchPaymentMethods/rejected');
      expect(action.payload).toEqual(errorResponse);
    });
  });

  describe('addPaymentMethod async thunk', () => {
    test('should handle successful addition', async () => {
      const newMethod = { id: 3, type: 'card', last_four: '5678', is_default: false };
      const methodData = { type: 'card', card_number: '1234567890125678' };
      
      mockAxios.post.mockResolvedValue({ data: newMethod });
      
      const store = createTestStore({
        paymentMethods: [{ id: 1, type: 'card', last_four: '1234' }]
      });
      
      const action = await store.dispatch(addPaymentMethod(methodData));
      
      expect(action.type).toBe('wallet/addPaymentMethod/fulfilled');
      expect(action.payload).toEqual(newMethod);
      
      const state = store.getState().wallet;
      expect(state.status).toBe('succeeded');
      expect(state.paymentMethods).toHaveLength(2);
      expect(state.paymentMethods[1]).toEqual(newMethod);
      expect(state.message).toBe('Payment method added successfully');
    });

    test('should handle addition failure', async () => {
      const errorResponse = { card_number: ['Invalid card number'] };
      mockAxios.post.mockRejectedValue({ response: { status: 400, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(addPaymentMethod({ card_number: 'invalid' }));
      
      expect(action.type).toBe('wallet/addPaymentMethod/rejected');
      expect(action.payload).toEqual(errorResponse);
    });
  });

  describe('deletePaymentMethod async thunk', () => {
    test('should handle successful deletion', async () => {
      mockAxios.delete.mockResolvedValue({ data: {} });
      
      const store = createTestStore({
        paymentMethods: [
          { id: 1, type: 'card', last_four: '1234' },
          { id: 2, type: 'paypal', email: 'test@test.com' }
        ]
      });
      
      const action = await store.dispatch(deletePaymentMethod(2));
      
      expect(action.type).toBe('wallet/deletePaymentMethod/fulfilled');
      expect(action.payload).toBe(2);
      
      const state = store.getState().wallet;
      expect(state.status).toBe('succeeded');
      expect(state.paymentMethods).toHaveLength(1);
      expect(state.paymentMethods[0].id).toBe(1);
      expect(state.message).toBe('Payment method deleted successfully');
    });

    test('should handle deletion failure', async () => {
      const errorResponse = { detail: 'Cannot delete default payment method' };
      mockAxios.delete.mockRejectedValue({ response: { status: 400, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(deletePaymentMethod(1));
      
      expect(action.type).toBe('wallet/deletePaymentMethod/rejected');
      expect(action.payload).toEqual(errorResponse);
    });
  });

  describe('setDefaultPaymentMethod async thunk', () => {
    test('should handle successful default setting', async () => {
      const responseData = { success: true };
      mockAxios.post.mockResolvedValue({ data: responseData });
      
      const store = createTestStore({
        paymentMethods: [
          { id: 1, type: 'card', last_four: '1234', is_default: true },
          { id: 2, type: 'paypal', email: 'test@test.com', is_default: false }
        ]
      });
      
      const action = await store.dispatch(setDefaultPaymentMethod(2));
      
      expect(action.type).toBe('wallet/setDefaultPaymentMethod/fulfilled');
      expect(action.payload).toEqual({ id: 2, response: responseData });
      
      const state = store.getState().wallet;
      expect(state.status).toBe('succeeded');
      expect(state.paymentMethods[0].is_default).toBe(false);
      expect(state.paymentMethods[1].is_default).toBe(true);
      expect(state.message).toBe('Default payment method updated successfully');
    });

    test('should handle setting default failure', async () => {
      const errorResponse = { detail: 'Payment method not found' };
      mockAxios.post.mockRejectedValue({ response: { status: 404, data: errorResponse } });
      
      const store = createTestStore();
      const action = await store.dispatch(setDefaultPaymentMethod(999));
      
      expect(action.type).toBe('wallet/setDefaultPaymentMethod/rejected');
      expect(action.payload).toEqual(errorResponse);
    });
  });

  describe('deposit operations', () => {
    describe('initiateDeposit', () => {
      test('should handle successful initiation', async () => {
        const depositData = { amount: 100, payment_method_id: 1 };
        const responseData = { 
          deposit_id: 'DEP-001', 
          amount: 100, 
          payment_url: 'https://payment.com/pay' 
        };
        
        mockAxios.post.mockResolvedValue({ data: responseData });
        
        const store = createTestStore();
        const action = await store.dispatch(initiateDeposit(depositData));
        
        expect(action.type).toBe('wallet/initiateDeposit/fulfilled');
        expect(action.payload).toEqual(responseData);
        
        const state = store.getState().wallet;
        expect(state.status).toBe('succeeded');
        expect(state.depositData).toEqual(responseData);
        expect(state.message).toBe('Deposit initiated successfully');
      });

      test('should handle initiation failure', async () => {
        const errorResponse = { amount: ['Amount must be at least 10'] };
        mockAxios.post.mockRejectedValue({ response: { status: 400, data: errorResponse } });
        
        const store = createTestStore();
        const action = await store.dispatch(initiateDeposit({ amount: 5 }));
        
        expect(action.type).toBe('wallet/initiateDeposit/rejected');
        expect(action.payload).toEqual(errorResponse);
      });
    });

    describe('confirmDeposit', () => {
      test('should handle successful confirmation', async () => {
        const confirmData = { deposit_id: 'DEP-001', payment_id: 'PAY-001' };
        const responseData = { 
          transaction_id: 'TXN-001', 
          amount: 100, 
          status: 'completed' 
        };
        
        mockAxios.post.mockResolvedValue({ data: responseData });
        
        const store = createTestStore({
          depositData: { deposit_id: 'DEP-001' },
          transactions: []
        });
        
        const action = await store.dispatch(confirmDeposit(confirmData));
        
        expect(action.type).toBe('wallet/confirmDeposit/fulfilled');
        expect(action.payload).toEqual(responseData);
        
        const state = store.getState().wallet;
        expect(state.status).toBe('succeeded');
        expect(state.depositData).toBeNull();
        expect(state.message).toBe('Deposit completed successfully');
      });

      test('should add transaction to list after confirmation', async () => {
        const responseData = { 
          transaction_id: 'TXN-001', 
          amount: 100, 
          status: 'completed' 
        };
        
        mockAxios.post.mockResolvedValue({ data: responseData });
        
        const store = createTestStore({
          transactions: [{ transaction_id: 'TXN-000', amount: 50 }]
        });
        
        await store.dispatch(confirmDeposit({ deposit_id: 'DEP-001' }));
        
        const state = store.getState().wallet;
        expect(state.transactions).toHaveLength(2);
        expect(state.transactions[0].transaction_id).toBe('TXN-001');
        expect(state.transactions[0].transaction_type).toBe('deposit');
      });
    });

    describe('cancelDeposit', () => {
      test('should handle successful cancellation', async () => {
        const cancelData = { deposit_id: 'DEP-001' };
        const responseData = { success: true };
        
        mockAxios.post.mockResolvedValue({ data: responseData });
        
        const store = createTestStore({
          depositData: { deposit_id: 'DEP-001' }
        });
        
        const action = await store.dispatch(cancelDeposit(cancelData));
        
        expect(action.type).toBe('wallet/cancelDeposit/fulfilled');
        expect(action.payload).toEqual(responseData);
        
        const state = store.getState().wallet;
        expect(state.status).toBe('succeeded');
        expect(state.depositData).toBeNull();
        expect(state.message).toBe('Deposit cancelled successfully');
      });
    });
  });

  describe('withdrawal operations', () => {
    describe('requestWithdrawal', () => {
      test('should handle successful request', async () => {
        const withdrawalData = { amount: 50, payment_method_id: 1 };
        const responseData = { 
          transaction_id: 'TXN-002', 
          amount: 50, 
          status: 'pending' 
        };
        
        mockAxios.post.mockResolvedValue({ data: responseData });
        
        const store = createTestStore({
          transactions: [{ transaction_id: 'TXN-001', amount: 100 }]
        });
        
        const action = await store.dispatch(requestWithdrawal(withdrawalData));
        
        expect(action.type).toBe('wallet/requestWithdrawal/fulfilled');
        expect(action.payload).toEqual(responseData);
        
        const state = store.getState().wallet;
        expect(state.status).toBe('succeeded');
        expect(state.withdrawalData).toEqual(responseData);
        expect(state.message).toBe('Withdrawal request submitted successfully');
        expect(state.transactions).toHaveLength(2);
        expect(state.transactions[0].transaction_type).toBe('withdrawal');
      });

      test('should handle request failure', async () => {
        const errorResponse = { amount: ['Insufficient balance'] };
        mockAxios.post.mockRejectedValue({ response: { status: 400, data: errorResponse } });
        
        const store = createTestStore();
        const action = await store.dispatch(requestWithdrawal({ amount: 1000 }));
        
        expect(action.type).toBe('wallet/requestWithdrawal/rejected');
        expect(action.payload).toEqual(errorResponse);
      });
    });

    describe('fetchWithdrawalStatus', () => {
      test('should handle successful status fetch', async () => {
        const statusData = { 
          id: 1, 
          status: 'processing', 
          estimated_completion: '2025-01-02T10:00:00Z' 
        };
        
        mockAxios.get.mockResolvedValue({ data: statusData });
        
        const store = createTestStore();
        const action = await store.dispatch(fetchWithdrawalStatus(1));
        
        expect(action.type).toBe('wallet/fetchWithdrawalStatus/fulfilled');
        expect(action.payload).toEqual(statusData);
        
        const state = store.getState().wallet;
        expect(state.status).toBe('succeeded');
        expect(state.withdrawalData).toEqual(statusData);
      });
    });

    describe('cancelWithdrawal', () => {
      test('should handle successful cancellation', async () => {
        const responseData = { 
          transaction_id: 'TXN-002', 
          status: 'cancelled' 
        };
        
        mockAxios.post.mockResolvedValue({ data: responseData });
        
        const store = createTestStore({
          withdrawalData: { id: 1 },
          transactions: [
            { transaction_id: 'TXN-002', status: 'pending', transaction_type: 'withdrawal' }
          ]
        });
        
        const action = await store.dispatch(cancelWithdrawal(1));
        
        expect(action.type).toBe('wallet/cancelWithdrawal/fulfilled');
        expect(action.payload).toEqual(responseData);
        
        const state = store.getState().wallet;
        expect(state.status).toBe('succeeded');
        expect(state.withdrawalData).toBeNull();
        expect(state.message).toBe('Withdrawal cancelled successfully');
        expect(state.transactions[0].status).toBe('cancelled');
      });
    });
  });

  describe('pending states', () => {
    test('should set loading status for all async actions', () => {
      const store = createTestStore();
      
      const actions = [
        'wallet/fetchTransactions/pending',
        'wallet/fetchTransactionDetails/pending',
        'wallet/fetchPaymentMethods/pending',
        'wallet/addPaymentMethod/pending',
        'wallet/deletePaymentMethod/pending',
        'wallet/setDefaultPaymentMethod/pending',
        'wallet/initiateDeposit/pending',
        'wallet/confirmDeposit/pending',
        'wallet/cancelDeposit/pending',
        'wallet/requestWithdrawal/pending',
        'wallet/fetchWithdrawalStatus/pending',
        'wallet/cancelWithdrawal/pending'
      ];
      
      actions.forEach(actionType => {
        store.dispatch({ type: actionType });
        const state = store.getState().wallet;
        expect(state.status).toBe('loading');
      });
    });
  });

  describe('error handling consistency', () => {
    test('should handle network errors consistently', async () => {
      mockAxios.get.mockRejectedValue(new Error('Network Error'));
      mockAxios.post.mockRejectedValue(new Error('Network Error'));
      mockAxios.delete.mockRejectedValue(new Error('Network Error'));
      
      const store = createTestStore();
      
      const thunkTests = [
        { thunk: fetchTransactions(), expectedMessage: 'Failed to fetch transactions' },
        { thunk: fetchTransactionDetails(1), expectedMessage: 'Failed to fetch transaction details' },
        { thunk: fetchPaymentMethods(), expectedMessage: 'Failed to fetch payment methods' },
        { thunk: addPaymentMethod({}), expectedMessage: 'Failed to add payment method' },
        { thunk: deletePaymentMethod(1), expectedMessage: 'Failed to delete payment method' },
        { thunk: setDefaultPaymentMethod(1), expectedMessage: 'Failed to set default payment method' },
        { thunk: initiateDeposit({}), expectedMessage: 'Failed to initiate deposit' },
        { thunk: confirmDeposit({}), expectedMessage: 'Failed to confirm deposit' },
        { thunk: cancelDeposit({}), expectedMessage: 'Failed to cancel deposit' },
        { thunk: requestWithdrawal({}), expectedMessage: 'Failed to request withdrawal' },
        { thunk: fetchWithdrawalStatus(1), expectedMessage: 'Failed to fetch withdrawal status' },
        { thunk: cancelWithdrawal(1), expectedMessage: 'Failed to cancel withdrawal' }
      ];
      
      for (const { thunk, expectedMessage } of thunkTests) {
        const action = await store.dispatch(thunk);
        expect(action.meta.rejectedWithValue).toBe(true);
        expect(action.payload).toEqual({ message: expectedMessage });
        
        const state = store.getState().wallet;
        expect(state.status).toBe('failed');
        expect(state.error).toEqual({ message: expectedMessage });
        
        // Reset error state for next test
        store.dispatch(clearWalletError());
      }
    });
  });
});