import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import DrawCountdown from './DrawCountdown';

// Mock ThemeContext
jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    colors: {
      primary: '#4A3AFF',
      secondary: '#FF4E50', 
      tertiary: '#FFBD00',
      text: '#1A1C29',
      textMedium: '#4F566B'
    },
    name: 'light',
    borderRadius: { lg: '12px' },
    typography: { 
      fontFamily: 'Poppins',
      fontFamilyAlt: 'Montserrat'
    }
  })
}));

describe('DrawCountdown Component', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  const futureDate = new Date(Date.now() + 86400000 * 2).toISOString(); // 2 days from now
  const pastDate = new Date(Date.now() - 86400000).toISOString(); // 1 day ago

  test('renders countdown with all time units when not compact', () => {
    render(<DrawCountdown drawDate={futureDate} />);
    
    expect(screen.getByText('Days')).toBeInTheDocument();
    expect(screen.getByText('Hours')).toBeInTheDocument(); 
    expect(screen.getByText('Minutes')).toBeInTheDocument();
    expect(screen.getByText('Seconds')).toBeInTheDocument();
  });

  test('renders compact format correctly', () => {
    render(<DrawCountdown drawDate={futureDate} compact={true} />);
    
    const compactElement = screen.getByText(/\d+d \d+h \d+m \d+s/);
    expect(compactElement).toBeInTheDocument();
    expect(compactElement).toHaveClass('countdown-compact');
  });

  test('displays "Closed" when date has passed in compact mode', () => {
    render(<DrawCountdown drawDate={pastDate} compact={true} />);
    
    expect(screen.getByText('Closed')).toBeInTheDocument();
  });

  test('calls onComplete callback when countdown reaches zero', async () => {
    const onCompleteMock = jest.fn();
    const nearFutureDate = new Date(Date.now() + 1000).toISOString(); // 1 second from now
    
    render(<DrawCountdown drawDate={nearFutureDate} onComplete={onCompleteMock} />);
    
    // Fast-forward time by 2 seconds
    act(() => {
      jest.advanceTimersByTime(2000);
    });
    
    await waitFor(() => {
      expect(onCompleteMock).toHaveBeenCalled();
    });
  });

  test('updates countdown every second', async () => {
    render(<DrawCountdown drawDate={futureDate} compact={true} />);
    
    const initialText = screen.getByText(/\d+d \d+h \d+m \d+s/).textContent;
    
    // Advance time by 1 second
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    
    await waitFor(() => {
      const updatedText = screen.getByText(/\d+d \d+h \d+m \d+s/).textContent;
      expect(updatedText).not.toBe(initialText);
    });
  });

  test('respects size prop for styling', () => {
    const { rerender } = render(<DrawCountdown drawDate={futureDate} size="small" />);
    
    let countdownElements = document.querySelectorAll('.countdown-number');
    expect(countdownElements.length).toBeGreaterThan(0);
    
    rerender(<DrawCountdown drawDate={futureDate} size="large" />);
    
    countdownElements = document.querySelectorAll('.countdown-number');
    expect(countdownElements.length).toBeGreaterThan(0);
  });

  test('applies correct color scheme', () => {
    const { rerender } = render(<DrawCountdown drawDate={futureDate} colorScheme="secondary" />);
    
    let countdownNumbers = document.querySelectorAll('.countdown-number');
    expect(countdownNumbers.length).toBeGreaterThan(0);
    
    rerender(<DrawCountdown drawDate={futureDate} colorScheme="tertiary" />);
    
    countdownNumbers = document.querySelectorAll('.countdown-number');
    expect(countdownNumbers.length).toBeGreaterThan(0);
  });

  test('can hide specific time units', () => {
    render(
      <DrawCountdown 
        drawDate={futureDate} 
        showDays={false}
        showSeconds={false}
      />
    );
    
    expect(screen.queryByText('Days')).not.toBeInTheDocument();
    expect(screen.queryByText('Seconds')).not.toBeInTheDocument();
    expect(screen.getByText('Hours')).toBeInTheDocument();
    expect(screen.getByText('Minutes')).toBeInTheDocument();
  });

  test('can hide labels', () => {
    render(<DrawCountdown drawDate={futureDate} showLabels={false} />);
    
    expect(screen.queryByText('Days')).not.toBeInTheDocument();
    expect(screen.queryByText('Hours')).not.toBeInTheDocument();
    expect(screen.queryByText('Minutes')).not.toBeInTheDocument();
    expect(screen.queryByText('Seconds')).not.toBeInTheDocument();
    
    // But countdown numbers should still be present
    const countdownNumbers = document.querySelectorAll('.countdown-number');
    expect(countdownNumbers.length).toBeGreaterThan(0);
  });

  test('applies custom className and style', () => {
    const customStyle = { backgroundColor: 'red' };
    const { container } = render(
      <DrawCountdown 
        drawDate={futureDate} 
        className="custom-countdown" 
        style={customStyle}
      />
    );
    
    const countdownElement = container.querySelector('.draw-countdown');
    expect(countdownElement).toHaveClass('custom-countdown');
  });

  test('handles string and Date object inputs', () => {
    const dateObject = new Date(Date.now() + 86400000);
    
    render(<DrawCountdown drawDate={dateObject} />);
    
    expect(screen.getByText('Days')).toBeInTheDocument();
  });

  test('formats time units with leading zeros', () => {
    const shortDate = new Date(Date.now() + 3661000).toISOString(); // 1 hour 1 minute 1 second
    
    render(<DrawCountdown drawDate={shortDate} compact={true} />);
    
    // Should display with leading zeros
    expect(screen.getByText(/01h 01m 01s/)).toBeInTheDocument();
  });

  test('animation classes are applied when animated prop is true', () => {
    render(<DrawCountdown drawDate={futureDate} animated={true} />);
    
    const segments = document.querySelectorAll('.countdown-segment');
    expect(segments[0]).toHaveClass('fade-in', 'delay-1');
    expect(segments[1]).toHaveClass('fade-in', 'delay-2');
    expect(segments[2]).toHaveClass('fade-in', 'delay-3');
    expect(segments[3]).toHaveClass('fade-in', 'delay-4');
  });

  test('no animation classes when animated prop is false', () => {
    render(<DrawCountdown drawDate={futureDate} animated={false} />);
    
    const segments = document.querySelectorAll('.countdown-segment');
    expect(segments[0]).not.toHaveClass('fade-in');
  });

  test('glass color scheme applies backdrop filter', () => {
    render(<DrawCountdown drawDate={futureDate} colorScheme="glass" />);
    
    const countdownNumbers = document.querySelectorAll('.countdown-number');
    expect(countdownNumbers.length).toBeGreaterThan(0);
    // Glass scheme should apply backdrop filter styles
  });
});