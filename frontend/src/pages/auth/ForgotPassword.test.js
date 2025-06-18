import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { BrowserRouter } from 'react-router-dom';
import ForgotPassword from './ForgotPassword';

const renderWithRouter = (component) => {
  return render(
    <BrowserRouter>
      {component}
    </BrowserRouter>
  );
};

describe('ForgotPassword Component', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  test('renders forgot password form correctly', () => {
    renderWithRouter(<ForgotPassword />);
    
    expect(screen.getByText('Reset Your Password')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your email')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reset password/i })).toBeInTheDocument();
    expect(screen.getByText('Back to Login')).toBeInTheDocument();
    expect(screen.getByText("Enter your email address and we'll send you instructions to reset your password.")).toBeInTheDocument();
  });

  test('displays validation error for empty email', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<ForgotPassword />);
    
    const submitButton = screen.getByRole('button', { name: /reset password/i });
    
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Email is required')).toBeInTheDocument();
    });
  });

  test('displays validation error for invalid email', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<ForgotPassword />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: /reset password/i });
    
    await user.type(emailInput, 'invalid-email');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText('Invalid email address')).toBeInTheDocument();
    });
  });

  test('submits form with valid email', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
    
    renderWithRouter(<ForgotPassword />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: /reset password/i });
    
    await user.type(emailInput, 'test@example.com');
    await user.click(submitButton);
    
    expect(consoleSpy).toHaveBeenCalledWith('Sending password reset to:', 'test@example.com');
    
    // Button should show loading state
    expect(screen.getByRole('button', { name: /sending/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sending/i })).toBeDisabled();
    
    consoleSpy.mockRestore();
  });

  test('shows success page after form submission', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<ForgotPassword />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: /reset password/i });
    
    await user.type(emailInput, 'test@example.com');
    await user.click(submitButton);
    
    // Fast forward past the setTimeout
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Password Reset Email Sent')).toBeInTheDocument();
      expect(screen.getByText("We've sent instructions to reset your password to your email address.")).toBeInTheDocument();
      expect(screen.getByText('Please check your inbox and follow the instructions in the email.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /return to login/i })).toBeInTheDocument();
    });
  });

  test('success page has correct return to login link', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<ForgotPassword />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: /reset password/i });
    
    await user.type(emailInput, 'test@example.com');
    await user.click(submitButton);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      const returnButton = screen.getByRole('button', { name: /return to login/i });
      expect(returnButton.closest('a')).toHaveAttribute('href', '/login');
    });
  });

  test('back to login link works correctly', () => {
    renderWithRouter(<ForgotPassword />);
    
    const backLink = screen.getByText('Back to Login');
    expect(backLink.closest('a')).toHaveAttribute('href', '/login');
  });

  test('email input has correct type and attributes', () => {
    renderWithRouter(<ForgotPassword />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    expect(emailInput).toHaveAttribute('type', 'email');
    expect(emailInput).toHaveAttribute('name', 'email');
  });

  test('form field shows validation state correctly', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<ForgotPassword />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: /reset password/i });
    
    // Type invalid email and submit
    await user.type(emailInput, 'invalid-email');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(emailInput).toHaveClass('is-invalid');
    });
  });

  test('prevents multiple submissions while loading', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
    
    renderWithRouter(<ForgotPassword />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    const submitButton = screen.getByRole('button', { name: /reset password/i });
    
    await user.type(emailInput, 'test@example.com');
    await user.click(submitButton);
    
    // Button should be disabled after first click
    expect(screen.getByRole('button', { name: /sending/i })).toBeDisabled();
    
    // Try to click again - should not trigger another call
    await user.click(screen.getByRole('button', { name: /sending/i }));
    
    expect(consoleSpy).toHaveBeenCalledTimes(1);
    
    consoleSpy.mockRestore();
  });

  test('handles form field focus and blur correctly', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<ForgotPassword />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    
    // Focus and blur to trigger validation
    await user.click(emailInput);
    await user.tab();
    
    await waitFor(() => {
      expect(screen.getByText('Email is required')).toBeInTheDocument();
    });
  });

  test('has correct CSS classes and structure', () => {
    renderWithRouter(<ForgotPassword />);
    
    const container = screen.getByText('Reset Your Password').closest('.forgot-password-page');
    expect(container).toBeInTheDocument();
    
    const title = screen.getByText('Reset Your Password');
    expect(title).toHaveClass('auth-title');
    
    const submitButton = screen.getByRole('button', { name: /reset password/i });
    expect(submitButton).toHaveClass('w-100', 'mb-3');
  });

  test('success alert has correct variant and structure', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<ForgotPassword />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    await user.type(emailInput, 'test@example.com');
    await user.click(screen.getByRole('button', { name: /reset password/i }));
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      const alert = screen.getByText('Password Reset Email Sent').closest('.alert');
      expect(alert).toHaveClass('alert-success');
    });
  });

  test('handles keyboard navigation correctly', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<ForgotPassword />);
    
    // Tab to email input
    await user.tab();
    expect(screen.getByPlaceholderText('Enter your email')).toHaveFocus();
    
    // Tab to submit button
    await user.tab();
    expect(screen.getByRole('button', { name: /reset password/i })).toHaveFocus();
    
    // Tab to back link
    await user.tab();
    expect(screen.getByText('Back to Login')).toHaveFocus();
  });

  test('form submission with enter key works', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
    
    renderWithRouter(<ForgotPassword />);
    
    const emailInput = screen.getByPlaceholderText('Enter your email');
    
    await user.type(emailInput, 'test@example.com');
    await user.keyboard('{Enter}');
    
    expect(consoleSpy).toHaveBeenCalledWith('Sending password reset to:', 'test@example.com');
    
    consoleSpy.mockRestore();
  });
});