import React from 'react';
import { act } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';

import BuyTickets from './BuyTickets';
import apiService from '../../services/api';

const mockNavigate = jest.fn();
let consoleErrorSpy;

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
  useParams: () => ({
    id: '1',
    drawId: '101',
  }),
}));

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: {
    lottery: {
      getLotteryDetails: jest.fn(),
      getDrawDetails: jest.fn(),
      purchaseTicket: jest.fn(),
    },
  },
}));

const lotteryPayload = {
  id: 1,
  name: 'EuroMillions',
  description: 'Play Europe&apos;s biggest lottery game with huge jackpots!',
  ticket_price: 2.5,
  main_numbers_count: 5,
  main_numbers_range: 50,
  extra_numbers_count: 2,
  extra_numbers_range: 12,
  image: 'https://example.com/euromillions.png',
  is_active: true,
};

const drawPayload = {
  id: 101,
  draw_date: '2026-03-27T20:00:00Z',
  status: 'scheduled',
  jackpot_amount: '€130,000,000',
  is_open_for_tickets: true,
  draw_number: 101,
};

const renderWithRouter = async () => {
  let rendered;

  await act(async () => {
    rendered = render(
      <MemoryRouter
        initialEntries={['/lotteries/1/buy-tickets/101']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <BuyTickets />
      </MemoryRouter>
    );
  });

  return rendered;
};

describe('BuyTickets Component', () => {
  beforeAll(() => {
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation((message, ...args) => {
      if (typeof message === 'string' && (
        message.includes('ReactDOMTestUtils.act is deprecated')
        || message.includes('An update to BuyTickets inside a test was not wrapped in act')
      )) {
        return;
      }

      // Keep unexpected console errors visible to the test runner.
      // eslint-disable-next-line no-console
      console.warn(message, ...args);
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();

    apiService.lottery.getLotteryDetails.mockResolvedValue({ data: lotteryPayload });
    apiService.lottery.getDrawDetails.mockResolvedValue({ data: drawPayload });
    apiService.lottery.purchaseTicket.mockResolvedValue({
      data: {
        tickets: [{ id: 1 }],
        current_balance: 92.5,
      },
    });
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  afterAll(() => {
    consoleErrorSpy.mockRestore();
  });

  test('renders loading state initially', async () => {
    let resolveLottery;
    let resolveDraw;

    apiService.lottery.getLotteryDetails.mockImplementation(() => new Promise((resolve) => {
      resolveLottery = resolve;
    }));
    apiService.lottery.getDrawDetails.mockImplementation(() => new Promise((resolve) => {
      resolveDraw = resolve;
    }));

    await renderWithRouter();

    expect(screen.getByText('Loading ticket purchase page...')).toBeInTheDocument();

    act(() => {
      resolveLottery({ data: lotteryPayload });
      resolveDraw({ data: drawPayload });
    });
  });

  test('renders lottery data after load', async () => {
    await renderWithRouter();

    expect(await screen.findByText('Buy Tickets - EuroMillions')).toBeInTheDocument();
    expect(screen.getByText('Select Your Numbers')).toBeInTheDocument();
    expect(screen.getByText('Game Details')).toBeInTheDocument();
  });

  test('allows selecting and deselecting main numbers', async () => {
    await renderWithRouter();

    expect(await screen.findByText('Main Numbers')).toBeInTheDocument();

    const button = screen.getAllByRole('button', { name: '1' })[0];
    fireEvent.click(button);
    expect(button).toHaveClass('btn-primary');

    fireEvent.click(button);
    expect(button).toHaveClass('btn-outline-primary');
  });

  test('quick pick fills numbers and stars', async () => {
    await renderWithRouter();

    expect(await screen.findByText('Quick Pick')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Quick Pick'));

    expect(screen.queryByText('No numbers selected')).not.toBeInTheDocument();
    expect(screen.queryByText('No lucky stars selected')).not.toBeInTheDocument();
  });

  test('updates ticket count and total cost', async () => {
    await renderWithRouter();

    expect(await screen.findByText('Total Cost: €2.50')).toBeInTheDocument();

    const ticketInput = screen.getByLabelText('Number of Tickets');
    fireEvent.change(ticketInput, { target: { value: '3' } });

    expect(screen.getByText('Total Cost: €7.50')).toBeInTheDocument();
  });

  test('shows add funds when balance is insufficient', async () => {
    await renderWithRouter();

    expect(await screen.findByText('Quick Pick')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Quick Pick'));

    const ticketInput = screen.getByLabelText('Number of Tickets');
    fireEvent.change(ticketInput, { target: { value: '50' } });

    expect(screen.getByText('Add Funds')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /purchase tickets/i })).toBeDisabled();
  });

  test('submits purchase and redirects to my tickets', async () => {
    await renderWithRouter();

    expect(await screen.findByText('Quick Pick')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Quick Pick'));

    const purchaseButton = screen.getByRole('button', { name: /purchase tickets/i });
    fireEvent.click(purchaseButton);

    expect(apiService.lottery.purchaseTicket).toHaveBeenCalledWith({
      draw_id: 101,
      tickets: [
        {
          main_numbers: expect.any(Array),
          extra_numbers: expect.any(Array),
        },
      ],
    });

    await waitFor(() => {
      expect(screen.getByText('Purchase Successful!')).toBeInTheDocument();
    });

    act(() => {
      jest.advanceTimersByTime(3000);
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/my-tickets');
    });
  });

  test('shows api error when purchase fails', async () => {
    apiService.lottery.purchaseTicket.mockRejectedValue({
      response: {
        data: {
          error: 'Insufficient funds',
        },
      },
    });

    await renderWithRouter();

    expect(await screen.findByText('Quick Pick')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Quick Pick'));
    fireEvent.click(screen.getByRole('button', { name: /purchase tickets/i }));

    await waitFor(() => {
      expect(screen.getByText('Insufficient funds')).toBeInTheDocument();
    });
  });
});
