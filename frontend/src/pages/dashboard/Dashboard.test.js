
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import Dashboard from './Dashboard';

// Mock Redux actions
jest.mock('../../store/slices/lotterySlice', () => ({
  fetchUpcomingDraws: jest.fn(() => ({ type: 'lottery/fetchUpcomingDraws' })),
  fetchLotteryGames: jest.fn(() => ({ type: 'lottery/fetchLotteryGames' }))
}));

jest.mock('../../store/slices/ticketSlice', () => ({
  fetchUserTickets: jest.fn(() => ({ type: 'tickets/fetchUserTickets' }))
}));

// Mock components
jest.mock('../../components/DrawCountdown', () => {
  return function MockDrawCountdown({ drawDate, size, colorScheme }) {
    return (
      <div data-testid="draw-countdown">
        DrawCountdown: {drawDate} - {size} - {colorScheme}
      </div>
    );
  };
});

jest.mock('../../components/LotteryCard', () => {
  return function MockLotteryCard({ lottery, compact, actionText, highlighted, animationDelay }) {
    return (
      <div data-testid="lottery-card">
        <h4>{lottery.name}</h4>
        <p>Compact: {compact ? 'true' : 'false'}</p>
        <p>Action: {actionText}</p>
        <p>Highlighted: {highlighted ? 'true' : 'false'}</p>
        <p>Delay: {animationDelay}</p>
      </div>
    );
  };
});

jest.mock('../../components/GradientHeading', () => {
  return function MockGradientHeading({ children, level, gradient, animated }) {
    return (
      <div data-testid="gradient-heading">
        H{level}: {children} - {gradient} - {animated}
      </div>
    );
  };
});

jest.mock('../../components/PremiumButton', () => {
  return function MockPremiumButton({ children, variant, size, onClick, gradient }) {
    return (
      <button 
        data-testid="premium-button" 
        onClick={onClick}
        data-variant={variant}
        data-size={size}
        data-gradient={gradient}
      >
        {children}
      </button>
    );
  };
});

// Mock ThemeContext
jest.mock('../../context/ThemeContext', () => ({
  useTheme: () => ({
    colors: {
      primary: '#4A3AFF',
      secondary: '#FF4E50',
      success: '#00C853',
      warning: '#FF9800',
      jackpot: '#FFC107',
      text: '#1A1C29',
      textMedium: '#4F566B',
      card: '#FFFFFF',
      border: '#E5E7EB'
    },
    borderRadius: { lg: '12px', xl: '16px', md: '8px' },
    shadows: { sm: '0 2px 4px rgba(0,0,0,0.1)', md: '0 4px 8px rgba(0,0,0,0.1)' },
    typography: { fontFamilyAlt: 'Montserrat' }
  })
}));

// Mock react-router-dom
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate
}));

// Create mock store
const mockStore = configureMockStore([thunk]);

const defaultState = {
  lottery: {
    upcomingDraws: [],
    games: [],
    status: 'idle'
  },
  ticket: {
    userTickets: [],
    status: 'idle'
  },
  user: {
    profile: null
  }
};

const renderWithProviders = (component, initialState = defaultState) => {
  const store = mockStore(initialState);
  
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

describe('Dashboard Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNavigate.mockClear();
  });

  test('renders dashboard with welcome message', () => {
    renderWithProviders(<Dashboard />);
    
    expect(screen.getByTestId('gradient-heading')).toHaveTextContent('Welcome to Euro Lottery');
  });

  test('renders stat cards with default values', () => {
    renderWithProviders(<Dashboard />);
    
    expect(screen.getByText('Current Balance')).toBeInTheDocument();
    expect(screen.getByText('€0.00')).toBeInTheDocument();
    expect(screen.getByText('Active Tickets')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument(); // ticket count
    expect(screen.getByText('Next Draw')).toBeInTheDocument();
    expect(screen.getByText('Total Winnings')).toBeInTheDocument();
  });

  test('renders stat cards with user data', () => {
    const stateWithUserData = {
      ...defaultState,
      user: {
        profile: { balance: 150.75 }
      },
      ticket: {
        userTickets: [
          { id: 1, result_status: 'winning', winning_amount: '25.00' },
          { id: 2, result_status: 'losing' },
          { id: 3, result_status: 'pending' }
        ],
        status: 'idle'
      }
    };
    
    renderWithProviders(<Dashboard />, stateWithUserData);
    
    expect(screen.getByText('€150.75')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument(); // ticket count
    expect(screen.getByText('€25.00')).toBeInTheDocument(); // total winnings
  });

  test('handles navigation when stat cards are clicked', () => {
    renderWithProviders(<Dashboard />);
    
    // Get all the StatCard elements and click them
    const balanceCard = screen.getByText('Current Balance').closest('.stat-card');
    const ticketsCard = screen.getByText('Active Tickets').closest('.stat-card');
    const nextDrawCard = screen.getByText('Next Draw').closest('.stat-card');
    const winningsCard = screen.getByText('Total Winnings').closest('.stat-card');
    
    fireEvent.click(balanceCard);
    expect(mockNavigate).toHaveBeenCalledWith('/wallet');
    
    fireEvent.click(ticketsCard);
    expect(mockNavigate).toHaveBeenCalledWith('/my-tickets');
    
    fireEvent.click(nextDrawCard);
    expect(mockNavigate).toHaveBeenCalledWith('/lotteries');
    
    fireEvent.click(winningsCard);
    expect(mockNavigate).toHaveBeenCalledWith('/my-tickets', { state: { filter: 'winning' } });
  });

  test('renders next draw section with mock data when no real data', () => {
    renderWithProviders(<Dashboard />);
    
    expect(screen.getByText('Next Draw: EuroMillions')).toBeInTheDocument();
    expect(screen.getByText(/Draw #1042/)).toBeInTheDocument();
    expect(screen.getByText('Current Jackpot')).toBeInTheDocument();
    expect(screen.getByText(/€130,000,000/)).toBeInTheDocument();
    expect(screen.getByTestId('draw-countdown')).toBeInTheDocument();
  });

  test('renders next draw section with real data', () => {
    const stateWithRealData = {
      ...defaultState,
      lottery: {
        upcomingDraws: [{
          id: 1,
          draw_number: 2050,
          lottery_game: {
            id: 1,
            name: 'PowerBall',
            description: 'American lottery with big prizes'
          },
          draw_date: '2025-12-25T20:00:00Z',
          jackpot_amount: '75000000',
          status: 'scheduled'
        }],
        games: [],
        status: 'succeeded'
      }
    };
    
    renderWithProviders(<Dashboard />, stateWithRealData);
    
    expect(screen.getByText('Next Draw: PowerBall')).toBeInTheDocument();
    expect(screen.getByText(/Draw #2050/)).toBeInTheDocument();
    expect(screen.getByText(/€75,000,000/)).toBeInTheDocument();
  });

  test('renders available lotteries section', () => {
    renderWithProviders(<Dashboard />);
    
    expect(screen.getByTestId('gradient-heading')).toHaveTextContent('Available Lotteries');
    
    // Should have "View All" button
    const viewAllButton = screen.getByText('View All');
    expect(viewAllButton).toBeInTheDocument();
    
    fireEvent.click(viewAllButton);
    expect(mockNavigate).toHaveBeenCalledWith('/lotteries');
  });

  test('renders lottery cards with mock data when loading', () => {
    const stateWithLoading = {
      ...defaultState,
      lottery: {
        upcomingDraws: [],
        games: [],
        status: 'loading'
      }
    };
    
    renderWithProviders(<Dashboard />, stateWithLoading);
    
    expect(screen.getByText('Loading lotteries...')).toBeInTheDocument();
  });

  test('renders lottery cards with real games data', () => {
    const stateWithGames = {
      ...defaultState,
      lottery: {
        upcomingDraws: [],
        games: [
          {
            id: 1,
            name: 'EuroMillions',
            description: 'European lottery',
            currentJackpot: '100000000',
            nextDrawDate: '2025-12-31T20:00:00Z',
            ticketPrice: 2.5,
            status: 'active'
          },
          {
            id: 2,
            name: 'PowerBall',
            description: 'American lottery',
            currentJackpot: '50000000',
            nextDrawDate: '2025-12-30T20:00:00Z',
            ticketPrice: 3.0,
            status: 'active'
          }
        ],
        status: 'succeeded'
      }
    };
    
    renderWithProviders(<Dashboard />, stateWithGames);
    
    const lotteryCards = screen.getAllByTestId('lottery-card');
    expect(lotteryCards).toHaveLength(2);
    
    expect(screen.getByText('EuroMillions')).toBeInTheDocument();
    expect(screen.getByText('PowerBall')).toBeInTheDocument();
  });

  test('renders lottery cards with mock data when no games available', () => {
    renderWithProviders(<Dashboard />);
    
    const lotteryCards = screen.getAllByTestId('lottery-card');
    expect(lotteryCards).toHaveLength(4); // Mock data has 4 games
    
    expect(screen.getByText('EuroMillions')).toBeInTheDocument();
    expect(screen.getByText('EuroJackpot')).toBeInTheDocument();
    expect(screen.getByText('PowerBall')).toBeInTheDocument();
    expect(screen.getByText('MegaMillions')).toBeInTheDocument();
    
    // Check that first card is highlighted
    const firstCard = lotteryCards[0];
    expect(firstCard).toHaveTextContent('Highlighted: true');
  });

  test('renders recent results section', () => {
    renderWithProviders(<Dashboard />);
    
    expect(screen.getByTestId('gradient-heading')).toHaveTextContent('Recent Results');
    expect(screen.getByText('Check out the latest draw results and winning numbers')).toBeInTheDocument();
    
    const viewAllResultsButtons = screen.getAllByText('View All Results');
    expect(viewAllResultsButtons).toHaveLength(2); // One in heading, one in card
    
    fireEvent.click(viewAllResultsButtons[0]);
    expect(mockNavigate).toHaveBeenCalledWith('/draws');
  });

  test('dispatches required actions on mount', () => {
    const { store } = renderWithProviders(<Dashboard />);
    
    const actions = store.getActions();
    expect(actions).toEqual([
      { type: 'lottery/fetchUpcomingDraws' },
      { type: 'lottery/fetchLotteryGames' },
      { type: 'tickets/fetchUserTickets' }
    ]);
  });

  test('calculates won amount correctly', () => {
    const stateWithWinnings = {
      ...defaultState,
      ticket: {
        userTickets: [
          { id: 1, result_status: 'winning', winning_amount: '100.50' },
          { id: 2, result_status: 'winning', winning_amount: '25.75' },
          { id: 3, result_status: 'losing', winning_amount: '0' },
          { id: 4, result_status: 'pending', winning_amount: '0' }
        ],
        status: 'idle'
      }
    };
    
    renderWithProviders(<Dashboard />, stateWithWinnings);
    
    expect(screen.getByText('€126.25')).toBeInTheDocument(); // 100.50 + 25.75
  });

  test('handles buy tickets button click', () => {
    renderWithProviders(<Dashboard />);
    
    const buyTicketsButton = screen.getByText('Buy Tickets Now');
    fireEvent.click(buyTicketsButton);
    
    expect(mockNavigate).toHaveBeenCalledWith('/lotteries/1/buy-tickets/1');
  });

  test('handles missing user profile gracefully', () => {
    const stateWithoutProfile = {
      ...defaultState,
      user: {
        profile: null
      }
    };
    
    renderWithProviders(<Dashboard />, stateWithoutProfile);
    
    expect(screen.getByText('€0.00')).toBeInTheDocument(); // Should show default balance
  });

  test('handles empty tickets array gracefully', () => {
    const stateWithEmptyTickets = {
      ...defaultState,
      ticket: {
        userTickets: null,
        status: 'idle'
      }
    };
    
    renderWithProviders(<Dashboard />, stateWithEmptyTickets);
    
    expect(screen.getByText('0')).toBeInTheDocument(); // Should show 0 tickets
    expect(screen.getByText('€0.00')).toBeInTheDocument(); // Should show 0 winnings
  });

  test('renders with correct animation delays for lottery cards', () => {
    renderWithProviders(<Dashboard />);
    
    const lotteryCards = screen.getAllByTestId('lottery-card');
    
    expect(lotteryCards[0]).toHaveTextContent('Delay: 0');
    expect(lotteryCards[1]).toHaveTextContent('Delay: 0.1');
    expect(lotteryCards[2]).toHaveTextContent('Delay: 0.2');
    expect(lotteryCards[3]).toHaveTextContent('Delay: 0.3');
  });

  test('shows compact lottery cards', () => {
    renderWithProviders(<Dashboard />);
    
    const lotteryCards = screen.getAllByTestId('lottery-card');
    lotteryCards.forEach(card => {
      expect(card).toHaveTextContent('Compact: true');
      expect(card).toHaveTextContent('Action: Buy Tickets');
    });
  });

  test('renders countdown with correct props', () => {
    renderWithProviders(<Dashboard />);
    
    const countdown = screen.getByTestId('draw-countdown');
    expect(countdown).toHaveTextContent('large');
    expect(countdown).toHaveTextContent('primary');
  });

  test('handles loading state for tickets', () => {
    const stateWithLoadingTickets = {
      ...defaultState,
      ticket: {
        userTickets: [],
        status: 'loading'
      }
    };
    
    renderWithProviders(<Dashboard />, stateWithLoadingTickets);
    
    // Should render without errors
    expect(screen.getByText('Welcome to Euro Lottery')).toBeInTheDocument();
  });
});