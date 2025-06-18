import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import Register from './Register';
import { clearError, setLoggedIn } from '../../store/slices/authSlice';

// Mock redux actions
jest.mock('../../store/slices/authSlice', () => ({
  clearError: jest.fn(() => ({ type: 'auth/clearError' })),
  setLoggedIn: jest.fn()
}));

// Mock react-router-dom
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
  useLocation: () => ({
    search: '?ref=TEST123'
  })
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

describe('Register Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNavigate.mockClear();
    // Mock localStorage
    delete window.isLoggedIn;
    global.localStorage = {
      setItem: jest.fn(),
      getItem: jest.fn(),
      removeItem: jest.fn(),
      clear: jest.fn()
    };
  });

  test('renders register form correctly', () => {
    renderWithProviders(<Register />);
    
    expect(screen.getByText('Create Your Account')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your email')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Choose a username')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Create a password')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Confirm your password')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your first name')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your last name')).toBeInTheDocument();
    expect(screen.getByLabelText('Date of Birth')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your phone number')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter referral code if you have one')).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /register/i })).toBeInTheDocument();
  });

  test('displays referral code from URL params', () => {
    renderWithProviders(<Register />);
    
    const referralInput = screen.getByPlaceholderText('Enter referral code if you have one');
    expect(referralInput).toHaveValue('TEST123');
  });

  test('displays validation errors for empty required fields', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />);
    
    const submitButton = screen.getByRole('button', { name: /register/i });
    
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Email is required')).toBeInTheDocument();
      expect(screen.getByText('Username is required')).toBeInTheDocument();
      expect(screen.getByText('Password is required')).toBeInTheDocument();
      expect(screen.getByText('Please confirm your password')).toBeInTheDocument();
      expect(screen.getByText('First name is required')).toBeInTheDocument();
      expect(screen.getByText('Last name is required')).toBeInTheDocument();
      expect(screen.getByText('Date of birth is required')).toBeInTheDocument();
      expect(screen.getByText('Phone number is required')).toBeInTheDocument();
      expect(screen.getByText('You must accept the terms and conditions')).toBeInTheDocument();
    });
  });

  test('displays validation error for invalid email', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: /register/i });
    
    await user.type(emailInput, 'invalid-email');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Invalid email address')).toBeInTheDocument();
    });
  });

  test('displays validation error for short username', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />);
    
    const usernameInput = screen.getByPlaceholderText('Choose a username');
    const submitButton = screen.getByRole('button', { name: /register/i });
    
    await user.type(usernameInput, 'ab');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Username must be at least 3 characters')).toBeInTheDocument();
    });
  });

  test('displays validation error for long username', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />);
    
    const usernameInput = screen.getByPlaceholderText('Choose a username');
    const submitButton = screen.getByRole('button', { name: /register/i });
    
    await user.type(usernameInput, 'a'.repeat(31));
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Username must be less than 30 characters')).toBeInTheDocument();
    });
  });

  test('displays validation error for short password', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />);
    
    const passwordInput = screen.getByPlaceholderText('Create a password');
    const submitButton = screen.getByRole('button', { name: /register/i });
    
    await user.type(passwordInput, '1234567');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    });
  });

  test('displays validation error for mismatched passwords', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />);
    
    const passwordInput = screen.getByPlaceholderText('Create a password');
    const confirmPasswordInput = screen.getByPlaceholderText('Confirm your password');
    const submitButton = screen.getByRole('button', { name: /register/i });
    
    await user.type(passwordInput, 'password123');
    await user.type(confirmPasswordInput, 'password456');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Passwords must match')).toBeInTheDocument();
    });
  });

  test('displays validation error for underage user', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />);
    
    const dobInput = screen.getByLabelText('Date of Birth');
    const submitButton = screen.getByRole('button', { name: /register/i });
    
    // Set date to 17 years ago
    const seventeenYearsAgo = new Date();
    seventeenYearsAgo.setFullYear(seventeenYearsAgo.getFullYear() - 17);
    const dobValue = seventeenYearsAgo.toISOString().split('T')[0];
    
    await user.type(dobInput, dobValue);
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('You must be at least 18 years old')).toBeInTheDocument();
    });
  });

  test('successfully submits form with valid data', async () => {
    const user = userEvent.setup();
    const mockSetLoggedIn = setLoggedIn;
    
    renderWithProviders(<Register />);
    
    // Fill out all required fields
    await user.type(screen.getByPlaceholderText('Enter your email'), 'test@example.com');
    await user.type(screen.getByPlaceholderText('Choose a username'), 'testuser');
    await user.type(screen.getByPlaceholderText('Create a password'), 'password123');
    await user.type(screen.getByPlaceholderText('Confirm your password'), 'password123');
    await user.type(screen.getByPlaceholderText('Enter your first name'), 'John');
    await user.type(screen.getByPlaceholderText('Enter your last name'), 'Doe');
    
    // Set date of birth to 25 years ago
    const twentyFiveYearsAgo = new Date();
    twentyFiveYearsAgo.setFullYear(twentyFiveYearsAgo.getFullYear() - 25);
    const dobValue = twentyFiveYearsAgo.toISOString().split('T')[0];
    await user.type(screen.getByLabelText('Date of Birth'), dobValue);
    
    await user.type(screen.getByPlaceholderText('Enter your phone number'), '+1234567890');
    await user.click(screen.getByRole('checkbox'));
    
    const submitButton = screen.getByRole('button', { name: /register/i });
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(mockSetLoggedIn).toHaveBeenCalledWith({
        user: {
          id: 1,
          name: 'John Doe',
          email: 'test@example.com',
          username: 'testuser',
          balance: 0
        },
        access: 'demo-access-token',
        refresh: 'demo-refresh-token'
      });
    });
    
    expect(global.localStorage.setItem).toHaveBeenCalledWith('isLoggedIn', 'true');
    expect(window.isLoggedIn).toBe(true);
    
    // Navigation should happen after delay
    setTimeout(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/');
    }, 600);
  });

  test('handles registration error', async () => {
    const user = userEvent.setup();
    
    // Mock setLoggedIn to throw an error
    const mockSetLoggedIn = setLoggedIn;
    mockSetLoggedIn.mockImplementation(() => {
      throw new Error('Registration failed');
    });
    
    renderWithProviders(<Register />);
    
    // Fill out valid form data
    await user.type(screen.getByPlaceholderText('Enter your email'), 'test@example.com');
    await user.type(screen.getByPlaceholderText('Choose a username'), 'testuser');
    await user.type(screen.getByPlaceholderText('Create a password'), 'password123');
    await user.type(screen.getByPlaceholderText('Confirm your password'), 'password123');
    await user.type(screen.getByPlaceholderText('Enter your first name'), 'John');
    await user.type(screen.getByPlaceholderText('Enter your last name'), 'Doe');
    
    const twentyFiveYearsAgo = new Date();
    twentyFiveYearsAgo.setFullYear(twentyFiveYearsAgo.getFullYear() - 25);
    const dobValue = twentyFiveYearsAgo.toISOString().split('T')[0];
    await user.type(screen.getByLabelText('Date of Birth'), dobValue);
    
    await user.type(screen.getByPlaceholderText('Enter your phone number'), '+1234567890');
    await user.click(screen.getByRole('checkbox'));
    
    const submitButton = screen.getByRole('button', { name: /register/i });
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Registration failed. Please try again.')).toBeInTheDocument();
    });
  });

  test('displays loading state during registration', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />, { status: 'loading' });
    
    const submitButton = screen.getByRole('button', { name: /registering/i });
    expect(submitButton).toBeDisabled();
    
    // Form should still be fillable
    await user.type(screen.getByPlaceholderText('Enter your email'), 'test@example.com');
    expect(screen.getByPlaceholderText('Enter your email')).toHaveValue('test@example.com');
  });

  test('displays error from Redux state', () => {
    renderWithProviders(<Register />, { 
      error: { message: 'Server error' } 
    });
    
    expect(screen.getByText('Server error')).toBeInTheDocument();
  });

  test('can dismiss local error', async () => {
    const user = userEvent.setup();
    
    // Mock setLoggedIn to throw an error
    const mockSetLoggedIn = setLoggedIn;
    mockSetLoggedIn.mockImplementation(() => {
      throw new Error('Registration failed');
    });
    
    renderWithProviders(<Register />);
    
    // Fill valid form and submit to trigger error
    await user.type(screen.getByPlaceholderText('Enter your email'), 'test@example.com');
    await user.type(screen.getByPlaceholderText('Choose a username'), 'testuser');
    await user.type(screen.getByPlaceholderText('Create a password'), 'password123');
    await user.type(screen.getByPlaceholderText('Confirm your password'), 'password123');
    await user.type(screen.getByPlaceholderText('Enter your first name'), 'John');
    await user.type(screen.getByPlaceholderText('Enter your last name'), 'Doe');
    
    const twentyFiveYearsAgo = new Date();
    twentyFiveYearsAgo.setFullYear(twentyFiveYearsAgo.getFullYear() - 25);
    const dobValue = twentyFiveYearsAgo.toISOString().split('T')[0];
    await user.type(screen.getByLabelText('Date of Birth'), dobValue);
    
    await user.type(screen.getByPlaceholderText('Enter your phone number'), '+1234567890');
    await user.click(screen.getByRole('checkbox'));
    
    const submitButton = screen.getByRole('button', { name: /register/i });
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Registration failed. Please try again.')).toBeInTheDocument();
    });
    
    // Dismiss the error
    const dismissButton = screen.getByLabelText('Close alert');
    await user.click(dismissButton);
    
    expect(screen.queryByText('Registration failed. Please try again.')).not.toBeInTheDocument();
  });

  test('form fields have correct types and attributes', () => {
    renderWithProviders(<Register />);
    
    expect(screen.getByPlaceholderText('Enter your email')).toHaveAttribute('type', 'email');
    expect(screen.getByPlaceholderText('Create a password')).toHaveAttribute('type', 'password');
    expect(screen.getByPlaceholderText('Confirm your password')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Date of Birth')).toHaveAttribute('type', 'date');
    expect(screen.getByPlaceholderText('Enter your phone number')).toHaveAttribute('type', 'tel');
  });

  test('renders login link', () => {
    renderWithProviders(<Register />);
    
    const loginLink = screen.getByText('Login');
    expect(loginLink).toBeInTheDocument();
    expect(loginLink.closest('a')).toHaveAttribute('href', '/login');
  });

  test('handles form field validation state correctly', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: /register/i });
    
    // Type invalid email and submit
    await user.type(emailInput, 'invalid-email');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(emailInput).toHaveClass('is-invalid');
    });
  });

  test('clears errors on component mount and unmount', () => {
    const { store, unmount } = renderWithProviders(<Register />);
    
    expect(clearError).toHaveBeenCalledTimes(1);
    
    unmount();
    
    expect(clearError).toHaveBeenCalledTimes(2);
  });

  test('prevents submission when already submitting', async () => {
    const user = userEvent.setup();
    const mockSetLoggedIn = setLoggedIn;
    
    // Mock slow registration
    mockSetLoggedIn.mockImplementation(() => {
      return new Promise(resolve => setTimeout(resolve, 1000));
    });
    
    renderWithProviders(<Register />);
    
    // Fill valid form
    await user.type(screen.getByPlaceholderText('Enter your email'), 'test@example.com');
    await user.type(screen.getByPlaceholderText('Choose a username'), 'testuser');
    await user.type(screen.getByPlaceholderText('Create a password'), 'password123');
    await user.type(screen.getByPlaceholderText('Confirm your password'), 'password123');
    await user.type(screen.getByPlaceholderText('Enter your first name'), 'John');
    await user.type(screen.getByPlaceholderText('Enter your last name'), 'Doe');
    
    const twentyFiveYearsAgo = new Date();
    twentyFiveYearsAgo.setFullYear(twentyFiveYearsAgo.getFullYear() - 25);
    const dobValue = twentyFiveYearsAgo.toISOString().split('T')[0];
    await user.type(screen.getByLabelText('Date of Birth'), dobValue);
    
    await user.type(screen.getByPlaceholderText('Enter your phone number'), '+1234567890');
    await user.click(screen.getByRole('checkbox'));
    
    const submitButton = screen.getByRole('button', { name: /register/i });
    
    // First click
    await user.click(submitButton);
    
    // Button should be disabled after first click
    await waitFor(() => {
      expect(submitButton).toBeDisabled();
    });
  });

  test('handles keyboard navigation correctly', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />);
    
    // Tab through form fields
    await user.tab();
    expect(screen.getByPlaceholderText('Enter your email')).toHaveFocus();
    
    await user.tab();
    expect(screen.getByPlaceholderText('Choose a username')).toHaveFocus();
    
    await user.tab();
    expect(screen.getByPlaceholderText('Create a password')).toHaveFocus();
  });
});