import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import BuyTickets from './BuyTickets';

// Mock react-router-dom hooks
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
  useParams: () => ({
    id: '1',
    drawId: '1'
  })
}));

const renderWithRouter = (component, initialEntries = ['/lotteries/1/buy-tickets/1']) => {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      {component}
    </MemoryRouter>
  );
};

describe('BuyTickets Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNavigate.mockClear();
    
    // Mock setTimeout for async operations
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  test('renders loading state initially', () => {
    renderWithRouter(<BuyTickets />);
    
    expect(screen.getByText('Loading ticket purchase page...')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument(); // Spinner
  });

  test('renders lottery data after loading', async () => {
    renderWithRouter(<BuyTickets />);
    
    // Fast forward past the loading timeout
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Buy Tickets - EuroMillions')).toBeInTheDocument();
      expect(screen.getByText(/Draw date:/)).toBeInTheDocument();
      expect(screen.getByText('Select Your Numbers')).toBeInTheDocument();
    });
  });

  test('displays correct number selection interface', async () => {
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Choose 5 numbers from 1-50 and 2 Lucky Stars from 1-12.')).toBeInTheDocument();
      expect(screen.getByText('Main Numbers')).toBeInTheDocument();
      expect(screen.getByText('Lucky Stars')).toBeInTheDocument();
    });
    
    // Check that number buttons are rendered (1-50 for main numbers)
    expect(screen.getByRole('button', { name: '1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '50' })).toBeInTheDocument();
  });

  test('allows selecting main numbers', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Main Numbers')).toBeInTheDocument();
    });
    
    // Select main numbers
    const number1Button = screen.getByRole('button', { name: '1' });
    const number2Button = screen.getByRole('button', { name: '2' });
    
    await user.click(number1Button);
    await user.click(number2Button);
    
    // Check selection is displayed
    expect(screen.getByText('1')).toHaveClass('badge');
    expect(screen.getByText('2')).toHaveClass('badge');
  });

  test('prevents selecting more than required main numbers', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Main Numbers')).toBeInTheDocument();
    });
    
    // Select 5 main numbers (the limit)
    for (let i = 1; i <= 5; i++) {
      const numberButton = screen.getByRole('button', { name: i.toString() });
      await user.click(numberButton);
    }
    
    // Try to select a 6th number - button should be disabled
    const sixthButton = screen.getByRole('button', { name: '6' });
    expect(sixthButton).toBeDisabled();
  });

  test('allows selecting lucky stars', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Lucky Stars')).toBeInTheDocument();
    });
    
    // Lucky stars section should have buttons 1-12
    const luckyStar1 = screen.getAllByRole('button', { name: '1' })[1]; // Second '1' button (lucky stars)
    const luckyStar2 = screen.getAllByRole('button', { name: '2' })[1]; // Second '2' button (lucky stars)
    
    await user.click(luckyStar1);
    await user.click(luckyStar2);
    
    // Check lucky stars are selected
    await waitFor(() => {
      const badges = screen.getAllByText('1').filter(el => el.classList.contains('badge'));
      expect(badges.length).toBeGreaterThan(0);
    });
  });

  test('quick pick generates random numbers', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Quick Pick')).toBeInTheDocument();
    });
    
    const quickPickButton = screen.getByText('Quick Pick');
    await user.click(quickPickButton);
    
    // Should have selected 5 main numbers and 2 lucky stars
    await waitFor(() => {
      expect(screen.queryByText('No numbers selected')).not.toBeInTheDocument();
      expect(screen.queryByText('No lucky stars selected')).not.toBeInTheDocument();
    });
  });

  test('clear button clears all selections', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Quick Pick')).toBeInTheDocument();
    });
    
    // First make selections
    const quickPickButton = screen.getByText('Quick Pick');
    await user.click(quickPickButton);
    
    await waitFor(() => {
      expect(screen.queryByText('No numbers selected')).not.toBeInTheDocument();
    });
    
    // Then clear them
    const clearButton = screen.getByText('Clear');
    await user.click(clearButton);
    
    await waitFor(() => {
      expect(screen.getByText('No numbers selected')).toBeInTheDocument();
      expect(screen.getByText('No lucky stars selected')).toBeInTheDocument();
    });
  });

  test('updates ticket count and total cost', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Total Cost: €2.50')).toBeInTheDocument();
    });
    
    // Change number of tickets
    const ticketInput = screen.getByLabelText('Number of Tickets');
    await user.clear(ticketInput);
    await user.type(ticketInput, '3');
    
    await waitFor(() => {
      expect(screen.getByText('Total Cost: €7.50')).toBeInTheDocument();
    });
  });

  test('disables purchase button when selection incomplete', async () => {
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      const purchaseButton = screen.getByRole('button', { name: /purchase tickets/i });
      expect(purchaseButton).toBeDisabled();
    });
  });

  test('disables purchase button when insufficient funds', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Quick Pick')).toBeInTheDocument();
    });
    
    // Make complete selection
    const quickPickButton = screen.getByText('Quick Pick');
    await user.click(quickPickButton);
    
    // Set tickets to more than balance allows (balance is €100, tickets are €2.50 each)
    const ticketInput = screen.getByLabelText('Number of Tickets');
    await user.clear(ticketInput);
    await user.type(ticketInput, '50'); // €125 total, more than €100 balance
    
    await waitFor(() => {
      const purchaseButton = screen.getByRole('button', { name: /purchase tickets/i });
      expect(purchaseButton).toBeDisabled();
      expect(screen.getByText('Add Funds')).toBeInTheDocument();
    });
  });

  test('handles successful ticket purchase', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Quick Pick')).toBeInTheDocument();
    });
    
    // Make complete selection
    const quickPickButton = screen.getByText('Quick Pick');
    await user.click(quickPickButton);
    
    await waitFor(() => {
      const purchaseButton = screen.getByRole('button', { name: /purchase tickets/i });
      expect(purchaseButton).not.toBeDisabled();
    });
    
    const purchaseButton = screen.getByRole('button', { name: /purchase tickets/i });
    await user.click(purchaseButton);
    
    // Should show processing state
    expect(screen.getByRole('button', { name: /processing/i })).toBeInTheDocument();
    
    // Fast forward past purchase timeout
    jest.advanceTimersByTime(1500);
    
    await waitFor(() => {
      expect(screen.getByText('Purchase Successful!')).toBeInTheDocument();
      expect(screen.getByText(/Successfully purchased/)).toBeInTheDocument();
    });
    
    // Should navigate to tickets page after another delay
    jest.advanceTimersByTime(3000);
    
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/my-tickets');
    });
  });

  test('handles insufficient funds error', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Quick Pick')).toBeInTheDocument();
    });
    
    // Make complete selection but set high ticket count
    const quickPickButton = screen.getByText('Quick Pick');
    await user.click(quickPickButton);
    
    const ticketInput = screen.getByLabelText('Number of Tickets');
    await user.clear(ticketInput);
    await user.type(ticketInput, '50'); // More than balance
    
    // Force purchase attempt
    const purchaseButton = screen.getByRole('button', { name: /purchase tickets/i });
    fireEvent.click(purchaseButton); // Use fireEvent to bypass disabled state
    
    await waitFor(() => {
      expect(screen.getByText('Insufficient funds. Please add money to your wallet.')).toBeInTheDocument();
    });
  });

  test('handles incomplete selection error', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Main Numbers')).toBeInTheDocument();
    });
    
    // Select only some numbers (incomplete)
    const number1Button = screen.getByRole('button', { name: '1' });
    await user.click(number1Button);
    
    // Force purchase attempt
    const purchaseButton = screen.getByRole('button', { name: /purchase tickets/i });
    fireEvent.click(purchaseButton); // Use fireEvent to bypass disabled state
    
    await waitFor(() => {
      expect(screen.getByText('Please complete your number selection before purchasing tickets.')).toBeInTheDocument();
    });
  });

  test('dismisses error messages', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    // Force an error
    const purchaseButton = screen.getByRole('button', { name: /purchase tickets/i });
    fireEvent.click(purchaseButton);
    
    await waitFor(() => {
      expect(screen.getByText('Please complete your number selection before purchasing tickets.')).toBeInTheDocument();
    });
    
    const dismissButton = screen.getByLabelText('Close alert');
    await user.click(dismissButton);
    
    expect(screen.queryByText('Please complete your number selection before purchasing tickets.')).not.toBeInTheDocument();
  });

  test('displays game details correctly', async () => {
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Game Details')).toBeInTheDocument();
      expect(screen.getByText('EuroMillions')).toBeInTheDocument();
      expect(screen.getByText('€130,000,000')).toBeInTheDocument();
      expect(screen.getByText('€2.50')).toBeInTheDocument();
    });
  });

  test('formats date correctly', async () => {
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      // Should display formatted date
      expect(screen.getByText(/Draw date:/)).toBeInTheDocument();
      // Date should be formatted nicely
      expect(screen.getByText(/Saturday, April 26, 2025/)).toBeInTheDocument();
    });
  });

  test('renders back to lottery details link', async () => {
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      const backLink = screen.getByText('« Back to Lottery Details');
      expect(backLink).toBeInTheDocument();
      expect(backLink.closest('a')).toHaveAttribute('href', '/lotteries/1');
    });
  });

  test('renders add funds link when insufficient balance', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Quick Pick')).toBeInTheDocument();
    });
    
    // Make selection that exceeds balance
    const quickPickButton = screen.getByText('Quick Pick');
    await user.click(quickPickButton);
    
    const ticketInput = screen.getByLabelText('Number of Tickets');
    await user.clear(ticketInput);
    await user.type(ticketInput, '50');
    
    await waitFor(() => {
      const addFundsLink = screen.getByText('Add Funds');
      expect(addFundsLink).toBeInTheDocument();
      expect(addFundsLink.closest('a')).toHaveAttribute('href', '/deposit');
    });
  });

  test('respects maximum ticket limit', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      const ticketInput = screen.getByLabelText('Number of Tickets');
      expect(ticketInput).toHaveAttribute('max', '10');
    });
  });

  test('shows current user balance', async () => {
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Your balance: €100.00')).toBeInTheDocument();
    });
  });

  test('can deselect numbers by clicking them again', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Main Numbers')).toBeInTheDocument();
    });
    
    const number1Button = screen.getByRole('button', { name: '1' });
    
    // Select number
    await user.click(number1Button);
    
    // Should be selected
    await waitFor(() => {
      expect(number1Button).toHaveClass('btn-primary');
    });
    
    // Deselect number
    await user.click(number1Button);
    
    // Should be deselected
    await waitFor(() => {
      expect(number1Button).toHaveClass('btn-outline-primary');
    });
  });

  test('prevents interaction when random selection is active', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithRouter(<BuyTickets />);
    
    jest.advanceTimersByTime(1000);
    
    await waitFor(() => {
      expect(screen.getByText('Quick Pick')).toBeInTheDocument();
    });
    
    // Use quick pick
    const quickPickButton = screen.getByText('Quick Pick');
    await user.click(quickPickButton);
    
    // Try to click a number - shouldn't change selection since random is active
    const number1Button = screen.getByRole('button', { name: '1' });
    await user.click(number1Button);
    
    // The random selection should persist
    await waitFor(() => {
      expect(screen.queryByText('No numbers selected')).not.toBeInTheDocument();
    });
  });
});