import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { BrowserRouter } from 'react-router-dom';
import LotteryCard from './LotteryCard';

// Mock компонентов
jest.mock('./LotteryIcon', () => {
  return function MockLotteryIcon({ name, size, color }) {
    return (
      <div data-testid="lottery-icon">
        {name}-{size}-{color}
      </div>
    );
  };
});

jest.mock('./PremiumButton', () => {
  return function MockPremiumButton({ children, onClick, variant, fullWidth, size, gradient }) {
    return (
      <button 
        onClick={onClick}
        data-testid="premium-button"
        data-variant={variant}
        data-fullwidth={fullWidth ? 'true' : 'false'}
        data-size={size}
        data-gradient={gradient ? 'true' : 'false'}
      >
        {children}
      </button>
    );
  };
});

// Mock ThemeContext
jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    colors: {
      primary: '#4A3AFF',
      secondary: '#FF4E50',
      jackpot: '#FFC107',
      text: '#1A1C29',
      textMedium: '#4F566B',
      card: '#FFFFFF',
      border: '#E5E7EB'
    },
    name: 'light',
    borderRadius: { md: '8px', lg: '12px' },
    shadows: { sm: '0 2px 4px rgba(0,0,0,0.1)', lg: '0 4px 12px rgba(0,0,0,0.15)' },
    typography: { fontFamilyAlt: 'Montserrat' }
  })
}));

describe('LotteryCard Component', () => {
  const mockLottery = {
    id: 1,
    name: 'EuroMillions',
    description: 'Play Europe\'s biggest lottery game with huge jackpots!',
    currentJackpot: '130000000.00',
    nextDrawDate: '2025-12-31T20:00:00Z',
    ticketPrice: 2.50,
    status: 'active'
  };

  const renderWithRouter = (component) => {
    return render(
      <BrowserRouter>
        {component}
      </BrowserRouter>
    );
  };

  test('renders lottery card with all basic information', () => {
    renderWithRouter(<LotteryCard lottery={mockLottery} />);
    
    expect(screen.getByText('EuroMillions')).toBeInTheDocument();
    expect(screen.getByText(/Play Europe's biggest lottery/)).toBeInTheDocument();
    expect(screen.getByText(/€130,000,000/)).toBeInTheDocument();
    expect(screen.getByText(/€2.50/)).toBeInTheDocument();
  });

  test('renders with compact layout when compact prop is true', () => {
    renderWithRouter(<LotteryCard lottery={mockLottery} compact={true} />);
    
    expect(screen.getByText('EuroMillions')).toBeInTheDocument();
    // Description should not be visible in compact mode
    expect(screen.queryByText(/Play Europe's biggest lottery/)).not.toBeInTheDocument();
  });

  test('displays correct lottery icon based on name', () => {
    const { rerender } = renderWithRouter(<LotteryCard lottery={mockLottery} />);
    
    expect(screen.getByTestId('lottery-icon')).toHaveTextContent('euromillions');
    
    rerender(
      <BrowserRouter>
        <LotteryCard lottery={{...mockLottery, name: 'PowerBall'}} />
      </BrowserRouter>
    );
    
    expect(screen.getByTestId('lottery-icon')).toHaveTextContent('powerball');
  });

  test('handles onAction callback when provided', () => {
    const onActionMock = jest.fn();
    
    renderWithRouter(
      <LotteryCard 
        lottery={mockLottery} 
        onAction={onActionMock}
        actionText="Buy Now"
      />
    );
    
    const button = screen.getByText('Buy Now');
    fireEvent.click(button);
    
    expect(onActionMock).toHaveBeenCalledWith(mockLottery);
  });

  test('renders as Link when no onAction provided', () => {
    renderWithRouter(<LotteryCard lottery={mockLottery} />);
    
    const link = screen.getByText('View Details').closest('a');
    expect(link).toHaveAttribute('href', '/lotteries/1');
  });

  test('displays status badge correctly', () => {
    const { rerender } = renderWithRouter(<LotteryCard lottery={mockLottery} />);
    
    expect(screen.getByText('Open')).toBeInTheDocument();
    
    rerender(
      <BrowserRouter>
        <LotteryCard lottery={{...mockLottery, status: 'closed'}} />
      </BrowserRouter>
    );
    
    expect(screen.getByText('closed')).toBeInTheDocument();
  });

  test('formats jackpot amount correctly', () => {
    renderWithRouter(<LotteryCard lottery={mockLottery} />);
    
    // Should display formatted amount with commas
    expect(screen.getByText(/130,000,000/)).toBeInTheDocument();
  });

  test('handles string jackpot amounts', () => {
    const lotteryWithStringJackpot = {
      ...mockLottery,
      currentJackpot: '€50,000,000'
    };
    
    renderWithRouter(<LotteryCard lottery={lotteryWithStringJackpot} />);
    
    expect(screen.getByText(/50,000,000/)).toBeInTheDocument();
  });

  test('displays time remaining calculation', () => {
    renderWithRouter(<LotteryCard lottery={mockLottery} />);
    
    // Should show time remaining text
    expect(screen.getByText(/remaining/)).toBeInTheDocument();
  });

  test('applies highlighted styling when highlighted prop is true', () => {
    const { container } = renderWithRouter(
      <LotteryCard lottery={mockLottery} highlighted={true} />
    );
    
    const card = container.querySelector('.lottery-card');
    expect(card).toHaveStyle('transform: scale(1.03)');
  });

  test('applies animation delay', () => {
    const { container } = renderWithRouter(
      <LotteryCard lottery={mockLottery} animationDelay={0.5} />
    );
    
    const card = container.querySelector('.lottery-card');
    expect(card).toHaveStyle('animation: fadeIn 0.5s ease-out 0.5s forwards');
  });

  test('applies custom className', () => {
    const { container } = renderWithRouter(
      <LotteryCard lottery={mockLottery} className="custom-card" />
    );
    
    const card = container.querySelector('.lottery-card');
    expect(card).toHaveClass('custom-card');
  });

  test('renders different header gradients for different lottery types', () => {
    const { container, rerender } = renderWithRouter(<LotteryCard lottery={mockLottery} />);
    
    let header = container.querySelector('.lottery-card-header');
    expect(header).toHaveStyle('background: linear-gradient(135deg, #4A3AFF 0%, #842FE8 100%)');
    
    rerender(
      <BrowserRouter>
        <LotteryCard lottery={{...mockLottery, name: 'EuroJackpot'}} />
      </BrowserRouter>
    );
    
    header = container.querySelector('.lottery-card-header');
    expect(header).toHaveStyle('background: linear-gradient(135deg, #5146C0 0%, #9446E0 100%)');
  });

  test('formats date correctly', () => {
    renderWithRouter(<LotteryCard lottery={mockLottery} />);
    
    // Should display formatted date
    expect(screen.getByText(/December/)).toBeInTheDocument();
    expect(screen.getByText(/2025/)).toBeInTheDocument();
  });

  test('handles missing optional props gracefully', () => {
    const minimalLottery = {
      id: 1,
      name: 'Test Lottery',
      currentJackpot: '1000000',
      nextDrawDate: '2025-12-31T20:00:00Z',
      ticketPrice: 5.00
    };
    
    expect(() => {
      renderWithRouter(<LotteryCard lottery={minimalLottery} />);
    }).not.toThrow();
    
    expect(screen.getByText('Test Lottery')).toBeInTheDocument();
  });

  test('JackpotAmount component works with different amount formats', () => {
    const { rerender } = render(
      <div>
        <LotteryCard lottery={{...mockLottery, currentJackpot: 1000000}} />
      </div>,
      { wrapper: BrowserRouter }
    );
    
    expect(screen.getByText(/1,000,000/)).toBeInTheDocument();
    
    rerender(
      <div>
        <LotteryCard lottery={{...mockLottery, currentJackpot: '€2,500,000'}} />
      </div>
    );
    
    expect(screen.getByText(/2,500,000/)).toBeInTheDocument();
  });

  test('button size changes in compact mode', () => {
    const { rerender } = renderWithRouter(<LotteryCard lottery={mockLottery} />);
    
    let button = screen.getByTestId('premium-button');
    expect(button).toHaveAttribute('data-size', 'md');
    
    rerender(
      <BrowserRouter>
        <LotteryCard lottery={mockLottery} compact={true} />
      </BrowserRouter>
    );
    
    button = screen.getByTestId('premium-button');
    expect(button).toHaveAttribute('data-size', 'sm');
    expect(button).toHaveAttribute('data-fullwidth', 'true');
  });

  test('displays correct icon for various lottery names', () => {
    const testCases = [
      { name: 'EuroMillions', expectedIcon: 'euromillions' },
      { name: 'EuroJackpot', expectedIcon: 'eurojackpot' },
      { name: 'PowerBall', expectedIcon: 'powerball' },
      { name: 'MegaMillions', expectedIcon: 'megamillions' },
      { name: 'Lotto 6/49', expectedIcon: 'lotto' },
      { name: 'Unknown Lottery', expectedIcon: 'ticket' }
    ];
    
    testCases.forEach(({ name, expectedIcon }, index) => {
      const { rerender } = renderWithRouter(
        <LotteryCard lottery={{...mockLottery, name, id: index}} />
      );
      
      expect(screen.getByTestId('lottery-icon')).toHaveTextContent(expectedIcon);
      
      if (index < testCases.length - 1) {
        rerender(<div />);
      }
    });
  });
});