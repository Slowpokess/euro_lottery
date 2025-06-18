// Простой тест для проверки authSlice
import authReducer, { clearError } from './authSlice';

describe('authSlice - Simple Test', () => {
  test('should return initial state', () => {
    const initialState = authReducer(undefined, { type: 'unknown' });
    
    expect(initialState).toBeDefined();
    expect(initialState.user).toBeNull();
    expect(initialState.isAuthenticated).toBe(false);
    expect(initialState.status).toBe('idle');
  });

  test('should handle clearError', () => {
    const initialState = {
      error: 'Some error',
      user: null,
      isAuthenticated: false,
      status: 'idle'
    };
    
    const nextState = authReducer(initialState, clearError());
    
    expect(nextState.error).toBeNull();
  });
});