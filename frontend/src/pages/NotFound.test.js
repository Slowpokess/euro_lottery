import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import NotFound from './NotFound';

// Create mock store
const mockStore = configureMockStore([thunk]);

const renderWithProviders = (component, initialState = {}) => {
  const store = mockStore({
    auth: {
      isAuthenticated: false,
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

describe('NotFound Component', () => {
  test('renders 404 page correctly', () => {
    renderWithProviders(<NotFound />);
    
    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByText('Page Not Found')).toBeInTheDocument();
    expect(screen.getByText("The page you are looking for doesn't exist or has been moved.")).toBeInTheDocument();
  });

  test('shows login button when user is not authenticated', () => {
    renderWithProviders(<NotFound />, { isAuthenticated: false });
    
    const loginButton = screen.getByRole('button', { name: /go to login/i });
    expect(loginButton).toBeInTheDocument();
    expect(loginButton.closest('a')).toHaveAttribute('href', '/login');
  });

  test('shows dashboard button when user is authenticated', () => {
    renderWithProviders(<NotFound />, { isAuthenticated: true });
    
    const dashboardButton = screen.getByRole('button', { name: /return to dashboard/i });
    expect(dashboardButton).toBeInTheDocument();
    expect(dashboardButton.closest('a')).toHaveAttribute('href', '/');
  });

  test('has correct CSS classes for styling', () => {
    renderWithProviders(<NotFound />);
    
    const container = screen.getByText('404').closest('.container');
    expect(container).toHaveClass('not-found-page', 'py-5', 'text-center');
    
    const heading = screen.getByText('404');
    expect(heading).toHaveClass('display-1', 'text-primary');
    
    const description = screen.getByText("The page you are looking for doesn't exist or has been moved.");
    expect(description).toHaveClass('lead', 'mb-5');
  });

  test('button has correct size class', () => {
    renderWithProviders(<NotFound />, { isAuthenticated: false });
    
    const button = screen.getByRole('button', { name: /go to login/i });
    expect(button).toHaveClass('btn-lg');
  });

  test('handles undefined authentication state gracefully', () => {
    renderWithProviders(<NotFound />, { isAuthenticated: undefined });
    
    // Should default to showing login button when auth state is undefined
    expect(screen.getByRole('button', { name: /go to login/i })).toBeInTheDocument();
  });

  test('renders responsive layout classes', () => {
    renderWithProviders(<NotFound />);
    
    // Bootstrap Col компонент рендерится с классами col-md-8 col-lg-6
    const col = screen.getByText('404').closest('[class*="col"]');
    expect(col).toHaveClass('col-md-8', 'col-lg-6');
    
    // Bootstrap Row компонент рендерится с классом justify-content-center
    const row = col.closest('[class*="row"]');
    expect(row).toHaveClass('justify-content-center');
  });
});