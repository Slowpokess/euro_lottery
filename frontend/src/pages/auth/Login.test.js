import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import Login from './Login';
import { loginUser } from '../../store/slices/authSlice';

// Mock redux actions
jest.mock('../../store/slices/authSlice', () => ({
  loginUser: jest.fn()
}));

// Mock react-router-dom
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate
}));

// Create mock store
const mockStore = configureMockStore([thunk]);

const renderWithProviders = (component, initialState = {}) => {
  const store = mockStore({
    auth: {
      status: 'idle',
      error: null,
      ...initialState
    }
  });
  
  return {
    ...render(
      <Provider store={store}>
        <BrowserRouter>
          {component}
        </BrowserRouter>
      </Provider>
    ),
    store
  };
};

describe('Login Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNavigate.mockClear();
  });

  test('renders login form correctly', () => {
    renderWithProviders(<Login />);
    
    expect(screen.getByText('Login to Your Account')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your email')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /login/i })).toBeInTheDocument();
    expect(screen.getByText(/forgot password/i)).toBeInTheDocument();
    expect(screen.getByText(/register/i)).toBeInTheDocument();
  });

  test('displays validation errors for empty fields', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Login />);
    
    const submitButton = screen.getByRole('button', { name: /login/i });
    
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Email is required')).toBeInTheDocument();
      expect(screen.getByText('Password is required')).toBeInTheDocument();
    });
  });

  test('displays validation error for invalid email', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Login />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: /login/i });
    
    await user.type(emailInput, 'invalid-email');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Invalid email address')).toBeInTheDocument();
    });
  });

  test('displays validation error for short password', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Login />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    const submitButton = screen.getByRole('button', { name: /login/i });
    
    await user.type(emailInput, 'test@test.com');
    await user.type(passwordInput, '123');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    });
  });

  test('submits form with valid data', async () => {
    const user = userEvent.setup();
    const mockLoginUser = loginUser;
    mockLoginUser.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({ user: { id: 1 }, access: 'token' })
    });
    
    renderWithProviders(<Login />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    const submitButton = screen.getByRole('button', { name: /login/i });
    
    await user.type(emailInput, 'test@test.com');
    await user.type(passwordInput, 'password123');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(mockLoginUser).toHaveBeenCalledWith({
        email: 'test@test.com',
        password: 'password123'
      });
      expect(mockNavigate).toHaveBeenCalledWith('/');
    });
  });

  test('handles login failure', async () => {
    const user = userEvent.setup();
    const mockLoginUser = loginUser;
    mockLoginUser.mockReturnValue({
      unwrap: jest.fn().mockRejectedValue({
        message: 'Invalid credentials'
      })
    });
    
    renderWithProviders(<Login />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    const submitButton = screen.getByRole('button', { name: /login/i });
    
    await user.type(emailInput, 'test@test.com');
    await user.type(passwordInput, 'wrongpassword');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
    });
    
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test('handles login failure with detail error', async () => {
    const user = userEvent.setup();
    const mockLoginUser = loginUser;
    mockLoginUser.mockReturnValue({
      unwrap: jest.fn().mockRejectedValue({
        detail: 'Account is locked'
      })
    });
    
    renderWithProviders(<Login />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    const submitButton = screen.getByRole('button', { name: /login/i });
    
    await user.type(emailInput, 'test@test.com');
    await user.type(passwordInput, 'password123');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Account is locked')).toBeInTheDocument();
    });
  });

  test('handles login failure with generic error', async () => {
    const user = userEvent.setup();
    const mockLoginUser = loginUser;
    mockLoginUser.mockReturnValue({
      unwrap: jest.fn().mockRejectedValue({})
    });
    
    renderWithProviders(<Login />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    const submitButton = screen.getByRole('button', { name: /login/i });
    
    await user.type(emailInput, 'test@test.com');
    await user.type(passwordInput, 'password123');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Login failed. Please check your credentials and try again.')).toBeInTheDocument();
    });
  });

  test('displays loading state during submission', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Login />, { status: 'loading' });
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    const submitButton = screen.getByRole('button', { name: /logging in/i });
    
    expect(submitButton).toBeDisabled();
    
    await user.type(emailInput, 'test@test.com');
    await user.type(passwordInput, 'password123');
    
    // Should still be disabled
    expect(submitButton).toBeDisabled();
  });

  test('displays error from Redux state', () => {
    renderWithProviders(<Login />, { 
      error: { message: 'Network error' } 
    });
    
    expect(screen.getByText('Network error')).toBeInTheDocument();
  });

  test('can dismiss local error', async () => {
    const user = userEvent.setup();
    const mockLoginUser = loginUser;
    mockLoginUser.mockReturnValue({
      unwrap: jest.fn().mockRejectedValue({
        message: 'Login failed'
      })
    });
    
    renderWithProviders(<Login />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    const submitButton = screen.getByRole('button', { name: /login/i });
    
    await user.type(emailInput, 'test@test.com');
    await user.type(passwordInput, 'wrongpassword');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Login failed')).toBeInTheDocument();
    });
    
    // Dismiss the error
    const dismissButton = screen.getByLabelText('Close alert');
    await user.click(dismissButton);
    
    expect(screen.queryByText('Login failed')).not.toBeInTheDocument();
  });

  test('prevents submission when already submitting', async () => {
    const user = userEvent.setup();
    const mockLoginUser = loginUser;
    
    // Mock a slow login request
    mockLoginUser.mockReturnValue({
      unwrap: jest.fn().mockImplementation(() => new Promise(resolve => setTimeout(resolve, 1000)))
    });
    
    renderWithProviders(<Login />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    const submitButton = screen.getByRole('button', { name: /login/i });
    
    await user.type(emailInput, 'test@test.com');
    await user.type(passwordInput, 'password123');
    
    // First click
    await user.click(submitButton);
    
    // Button should be disabled after first click
    expect(submitButton).toBeDisabled();
    
    // Try to click again - should not trigger another call
    await user.click(submitButton);
    
    expect(mockLoginUser).toHaveBeenCalledTimes(1);
  });

  test('renders forgot password link', () => {
    renderWithProviders(<Login />);
    
    const forgotPasswordLink = screen.getByText(/forgot password/i);
    expect(forgotPasswordLink).toBeInTheDocument();
    expect(forgotPasswordLink.closest('a')).toHaveAttribute('href', '/forgot-password');
  });

  test('renders register link', () => {
    renderWithProviders(<Login />);
    
    const registerLink = screen.getByText('Register');
    expect(registerLink).toBeInTheDocument();
    expect(registerLink.closest('a')).toHaveAttribute('href', '/register');
  });

  test('form fields have correct types', () => {
    renderWithProviders(<Login />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    
    expect(emailInput).toHaveAttribute('type', 'email');
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  test('form fields show validation state correctly', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Login />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    const submitButton = screen.getByRole('button', { name: /login/i });
    
    // Type invalid email and submit
    await user.type(emailInput, 'invalid-email');
    await user.type(passwordInput, '123');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(emailInput).toHaveClass('is-invalid');
      expect(passwordInput).toHaveClass('is-invalid');
    });
  });

  test('handles keyboard navigation', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Login />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    
    // Tab through fields
    await user.tab();
    expect(emailInput).toHaveFocus();
    
    await user.tab();
    expect(passwordInput).toHaveFocus();
    
    await user.tab();
    expect(screen.getByRole('button', { name: /login/i })).toHaveFocus();
  });
});