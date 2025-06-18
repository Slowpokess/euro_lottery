import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  LoadingProvider,
  useLoading,
  GlobalLoadingOverlay,
  MinimalLoadingIndicator,
  LoadingPlaceholder,
  ApiLoadingMonitor
} from './LoadingOverlay';

// Mock ThemeContext
jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    colors: {
      primary: '#4a3aff',
      text: '#333',
      textMedium: '#6c757d',
      cardBg: '#f8f9fa'
    }
  })
}));

// Test component that uses useLoading hook
const TestComponent = ({ onLoadingState }) => {
  const { startLoading, stopLoading, globalCount, showGlobalSpinner, showMinimalIndicator } = useLoading();
  
  React.useEffect(() => {
    if (onLoadingState) {
      onLoadingState({ globalCount, showGlobalSpinner, showMinimalIndicator });
    }
  }, [globalCount, showGlobalSpinner, showMinimalIndicator, onLoadingState]);
  
  return (
    <div>
      <button onClick={() => startLoading('test-1', { text: 'Loading test...' })}>
        Start Loading
      </button>
      <button onClick={() => stopLoading('test-1')}>
        Stop Loading
      </button>
      <button onClick={() => startLoading('test-minimal', { global: false, minimal: true })}>
        Start Minimal
      </button>
      <div data-testid="global-count">{globalCount}</div>
      <div data-testid="global-spinner">{showGlobalSpinner ? 'true' : 'false'}</div>
      <div data-testid="minimal-indicator">{showMinimalIndicator ? 'true' : 'false'}</div>
    </div>
  );
};

describe('LoadingOverlay System', () => {
  describe('LoadingProvider and useLoading hook', () => {
    test('provides loading context correctly', () => {
      const loadingStateMock = jest.fn();
      
      render(
        <LoadingProvider>
          <TestComponent onLoadingState={loadingStateMock} />
        </LoadingProvider>
      );
      
      expect(loadingStateMock).toHaveBeenCalledWith({
        globalCount: 0,
        showGlobalSpinner: false,
        showMinimalIndicator: false
      });
    });

    test('starts and stops loading correctly', () => {
      render(
        <LoadingProvider>
          <TestComponent />
        </LoadingProvider>
      );
      
      const startButton = screen.getByText('Start Loading');
      const stopButton = screen.getByText('Stop Loading');
      
      act(() => {
        startButton.click();
      });
      
      expect(screen.getByTestId('global-count')).toHaveTextContent('1');
      expect(screen.getByTestId('global-spinner')).toHaveTextContent('true');
      
      act(() => {
        stopButton.click();
      });
      
      expect(screen.getByTestId('global-count')).toHaveTextContent('0');
      expect(screen.getByTestId('global-spinner')).toHaveTextContent('false');
    });

    test('handles minimal loading indicator separately', () => {
      render(
        <LoadingProvider>
          <TestComponent />
        </LoadingProvider>
      );
      
      const minimalButton = screen.getByText('Start Minimal');
      
      act(() => {
        minimalButton.click();
      });
      
      expect(screen.getByTestId('global-count')).toHaveTextContent('0');
      expect(screen.getByTestId('global-spinner')).toHaveTextContent('false');
      expect(screen.getByTestId('minimal-indicator')).toHaveTextContent('true');
    });

    test('throws error when useLoading used outside provider', () => {
      // Suppress console.error for this test
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      
      expect(() => {
        render(<TestComponent />);
      }).toThrow('useLoading must be used within a LoadingProvider');
      
      consoleSpy.mockRestore();
    });
  });

  describe('GlobalLoadingOverlay', () => {
    test('does not render when no loading active', () => {
      render(
        <LoadingProvider>
          <GlobalLoadingOverlay />
        </LoadingProvider>
      );
      
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    test('renders when global loading is active', () => {
      render(
        <LoadingProvider>
          <TestComponent />
          <GlobalLoadingOverlay />
        </LoadingProvider>
      );
      
      const startButton = screen.getByText('Start Loading');
      
      act(() => {
        startButton.click();
      });
      
      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByText('Loading test...')).toBeInTheDocument();
    });

    test('displays default text when no custom text provided', () => {
      const TestComponentNoText = () => {
        const { startLoading } = useLoading();
        
        return (
          <button onClick={() => startLoading('test-no-text')}>
            Start Loading No Text
          </button>
        );
      };
      
      render(
        <LoadingProvider>
          <TestComponentNoText />
          <GlobalLoadingOverlay />
        </LoadingProvider>
      );
      
      const startButton = screen.getByText('Start Loading No Text');
      
      act(() => {
        startButton.click();
      });
      
      expect(screen.getByText('Загрузка...')).toBeInTheDocument();
    });
  });

  describe('MinimalLoadingIndicator', () => {
    test('does not render when no loading active', () => {
      render(
        <LoadingProvider>
          <MinimalLoadingIndicator />
        </LoadingProvider>
      );
      
      expect(screen.queryByText('Загрузка...')).not.toBeInTheDocument();
    });

    test('renders when minimal loading is active', () => {
      render(
        <LoadingProvider>
          <TestComponent />
          <MinimalLoadingIndicator />
        </LoadingProvider>
      );
      
      const minimalButton = screen.getByText('Start Minimal');
      
      act(() => {
        minimalButton.click();
      });
      
      expect(screen.getByText('Загрузка...')).toBeInTheDocument();
    });

    test('applies different position styles', () => {
      const { rerender } = render(
        <LoadingProvider>
          <TestComponent />
          <MinimalLoadingIndicator position="top-left" />
        </LoadingProvider>
      );
      
      const minimalButton = screen.getByText('Start Minimal');
      
      act(() => {
        minimalButton.click();
      });
      
      let indicator = screen.getByText('Загрузка...').parentElement;
      expect(indicator).toHaveStyle('top: 1rem; left: 1rem');
      
      rerender(
        <LoadingProvider>
          <TestComponent />
          <MinimalLoadingIndicator position="bottom-right" />
        </LoadingProvider>
      );
      
      indicator = screen.getByText('Загрузка...').parentElement;
      expect(indicator).toHaveStyle('bottom: 1rem; right: 1rem');
    });
  });

  describe('LoadingPlaceholder', () => {
    test('renders when isLoading is true', () => {
      render(<LoadingPlaceholder isLoading={true} text="Loading data..." />);
      
      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.getByText('Loading data...')).toBeInTheDocument();
    });

    test('does not render when isLoading is false', () => {
      render(<LoadingPlaceholder isLoading={false} text="Loading data..." />);
      
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.queryByText('Loading data...')).not.toBeInTheDocument();
    });

    test('applies custom height and width', () => {
      const { container } = render(
        <LoadingPlaceholder isLoading={true} height="300px" width="50%" />
      );
      
      const placeholder = container.firstChild;
      expect(placeholder).toHaveStyle('height: 300px; width: 50%');
    });

    test('renders without text when not provided', () => {
      render(<LoadingPlaceholder isLoading={true} />);
      
      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.queryByText(/Loading/)).not.toBeInTheDocument();
    });
  });

  describe('ApiLoadingMonitor', () => {
    test('starts loading when apiCounter > 0', () => {
      const { rerender } = render(
        <LoadingProvider>
          <ApiLoadingMonitor apiCounter={0} />
          <MinimalLoadingIndicator />
        </LoadingProvider>
      );
      
      expect(screen.queryByText('Загрузка...')).not.toBeInTheDocument();
      
      rerender(
        <LoadingProvider>
          <ApiLoadingMonitor apiCounter={1} />
          <MinimalLoadingIndicator />
        </LoadingProvider>
      );
      
      expect(screen.getByText('Загрузка...')).toBeInTheDocument();
    });

    test('stops loading when apiCounter becomes 0', () => {
      const { rerender } = render(
        <LoadingProvider>
          <ApiLoadingMonitor apiCounter={1} />
          <MinimalLoadingIndicator />
        </LoadingProvider>
      );
      
      expect(screen.getByText('Загрузка...')).toBeInTheDocument();
      
      rerender(
        <LoadingProvider>
          <ApiLoadingMonitor apiCounter={0} />
          <MinimalLoadingIndicator />
        </LoadingProvider>
      );
      
      expect(screen.queryByText('Загрузка...')).not.toBeInTheDocument();
    });
  });

  describe('Multiple concurrent loading states', () => {
    test('handles multiple global loading requests', () => {
      const TestMultipleLoading = () => {
        const { startLoading, stopLoading, globalCount } = useLoading();
        
        return (
          <div>
            <button onClick={() => startLoading('req-1')}>Start 1</button>
            <button onClick={() => startLoading('req-2')}>Start 2</button>
            <button onClick={() => stopLoading('req-1')}>Stop 1</button>
            <button onClick={() => stopLoading('req-2')}>Stop 2</button>
            <div data-testid="count">{globalCount}</div>
          </div>
        );
      };
      
      render(
        <LoadingProvider>
          <TestMultipleLoading />
        </LoadingProvider>
      );
      
      act(() => {
        screen.getByText('Start 1').click();
      });
      expect(screen.getByTestId('count')).toHaveTextContent('1');
      
      act(() => {
        screen.getByText('Start 2').click();
      });
      expect(screen.getByTestId('count')).toHaveTextContent('2');
      
      act(() => {
        screen.getByText('Stop 1').click();
      });
      expect(screen.getByTestId('count')).toHaveTextContent('1');
      
      act(() => {
        screen.getByText('Stop 2').click();
      });
      expect(screen.getByTestId('count')).toHaveTextContent('0');
    });

    test('handles mixed global and minimal loading', () => {
      const TestMixedLoading = () => {
        const { startLoading, stopLoading, showGlobalSpinner, showMinimalIndicator } = useLoading();
        
        return (
          <div>
            <button onClick={() => startLoading('global', { global: true })}>Start Global</button>
            <button onClick={() => startLoading('minimal', { global: false, minimal: true })}>Start Minimal</button>
            <div data-testid="global">{showGlobalSpinner ? 'true' : 'false'}</div>
            <div data-testid="minimal">{showMinimalIndicator ? 'true' : 'false'}</div>
          </div>
        );
      };
      
      render(
        <LoadingProvider>
          <TestMixedLoading />
        </LoadingProvider>
      );
      
      act(() => {
        screen.getByText('Start Minimal').click();
      });
      expect(screen.getByTestId('global')).toHaveTextContent('false');
      expect(screen.getByTestId('minimal')).toHaveTextContent('true');
      
      act(() => {
        screen.getByText('Start Global').click();
      });
      expect(screen.getByTestId('global')).toHaveTextContent('true');
      expect(screen.getByTestId('minimal')).toHaveTextContent('true');
    });
  });

  describe('Edge cases', () => {
    test('stopping non-existent loading request does nothing', () => {
      const TestNonExistent = () => {
        const { stopLoading, globalCount } = useLoading();
        
        return (
          <div>
            <button onClick={() => stopLoading('non-existent')}>Stop Non-existent</button>
            <div data-testid="count">{globalCount}</div>
          </div>
        );
      };
      
      render(
        <LoadingProvider>
          <TestNonExistent />
        </LoadingProvider>
      );
      
      act(() => {
        screen.getByText('Stop Non-existent').click();
      });
      
      expect(screen.getByTestId('count')).toHaveTextContent('0');
    });

    test('auto-generates ID when not provided', () => {
      const TestAutoId = () => {
        const { startLoading, globalCount } = useLoading();
        
        return (
          <div>
            <button onClick={() => startLoading()}>Start Auto ID</button>
            <div data-testid="count">{globalCount}</div>
          </div>
        );
      };
      
      render(
        <LoadingProvider>
          <TestAutoId />
        </LoadingProvider>
      );
      
      act(() => {
        screen.getByText('Start Auto ID').click();
      });
      
      expect(screen.getByTestId('count')).toHaveTextContent('1');
    });
  });
});