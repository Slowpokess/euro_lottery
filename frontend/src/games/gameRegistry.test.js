import {
  createPlaceholderFrameworkGame,
  getGameManifest,
  normalizeLotteryToFrameworkGame,
} from './gameRegistry';

describe('gameRegistry', () => {
  test('returns lottery manifest as fallback', () => {
    expect(getGameManifest('unknown').id).toBe('lottery');
  });

  test('normalizes lottery entities into framework games', () => {
    const game = normalizeLotteryToFrameworkGame({
      id: 7,
      name: 'EuroMillions',
      description: 'Large draw',
      currentJackpot: '€25,000,000',
      nextDrawDate: '2026-03-25T20:00:00',
      ticketPrice: 2.5,
      status: 'active',
    });

    expect(game.type).toBe('lottery');
    expect(game.href).toBe('/lotteries/7');
    expect(game.ctaLabel).toBe('Open game');
  });

  test('creates placeholder games for planned modules', () => {
    const game = createPlaceholderFrameworkGame('slots');

    expect(game.metadata.placeholder).toBe(true);
    expect(game.status).toBe('coming_soon');
  });
});
