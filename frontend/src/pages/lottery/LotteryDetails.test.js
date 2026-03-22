import React from 'react';
import { act } from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';

import LotteryDetails from './LotteryDetails';
import apiService from '../../services/api';

let consoleErrorSpy;

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useParams: () => ({
    id: '1',
  }),
}));

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: {
    lottery: {
      getLotteryDetails: jest.fn(),
      getUpcomingDraws: jest.fn(),
      getPastDraws: jest.fn(),
    },
  },
}));

const lotteryPayload = {
  id: 1,
  name: 'EuroMillions',
  description: 'Europe&apos;s biggest lottery game.',
  ticket_price: 2.5,
  image: 'https://example.com/euromillions.png',
  is_active: true,
};

const upcomingDrawsPayload = [
  {
    id: 101,
    draw_date: '2026-03-27T20:00:00Z',
    status: 'upcoming',
    jackpot_amount: '€130,000,000',
    is_open_for_tickets: true,
  },
];

const pastDrawsPayload = [
  {
    id: 100,
    draw_date: '2026-03-20T20:00:00Z',
    status: 'completed',
    jackpot_amount: '€120,000,000',
    main_numbers: [3, 17, 24, 33, 46],
    extra_numbers: [7, 11],
    is_open_for_tickets: false,
  },
];

const renderWithRouter = async () => {
  let rendered;

  await act(async () => {
    rendered = render(
      <MemoryRouter
        initialEntries={['/lotteries/1']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <LotteryDetails />
      </MemoryRouter>
    );
  });

  return rendered;
};

describe('LotteryDetails Component', () => {
  beforeAll(() => {
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation((message, ...args) => {
      if (typeof message === 'string' && message.includes('ReactDOMTestUtils.act is deprecated')) {
        return;
      }

      // Keep unexpected console errors visible to the test runner.
      // eslint-disable-next-line no-console
      console.warn(message, ...args);
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();

    apiService.lottery.getLotteryDetails.mockResolvedValue({ data: lotteryPayload });
    apiService.lottery.getUpcomingDraws.mockResolvedValue({ data: upcomingDrawsPayload });
    apiService.lottery.getPastDraws.mockResolvedValue({ data: pastDrawsPayload });
  });

  afterAll(() => {
    consoleErrorSpy.mockRestore();
  });

  test('renders lottery details from api data', async () => {
    await renderWithRouter();

    expect(await screen.findByText('EuroMillions')).toBeInTheDocument();
    expect(screen.getByText('Game Information')).toBeInTheDocument();
    expect(screen.getByText('Buy Tickets for Next Draw')).toBeInTheDocument();
    expect(screen.getByText('Upcoming Draws')).toBeInTheDocument();
    expect(screen.getByText('Past Results')).toBeInTheDocument();
  });

  test('links next draw purchase button to the buy tickets route', async () => {
    await renderWithRouter();

    const buyLink = await screen.findByRole('link', { name: /buy tickets for next draw/i });
    expect(buyLink).toHaveAttribute('href', '/lotteries/1/buy-tickets/101');
  });

  test('falls back to local lottery data when api fails', async () => {
    apiService.lottery.getLotteryDetails.mockRejectedValue(new Error('network'));
    apiService.lottery.getUpcomingDraws.mockRejectedValue(new Error('network'));
    apiService.lottery.getPastDraws.mockRejectedValue(new Error('network'));

    await renderWithRouter();

    expect(await screen.findByText('EuroMillions')).toBeInTheDocument();
    expect(screen.getByText('Buy Tickets for Next Draw')).toBeInTheDocument();
  });
});
