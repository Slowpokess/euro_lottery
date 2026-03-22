const gameRegistry = {
  lottery: {
    id: 'lottery',
    title: 'Lottery',
    eyebrow: 'Jackpot Classics',
    description: 'Scheduled draws, large pooled jackpots, and repeatable ticket flows.',
    icon: 'ticket',
    accent: 'linear-gradient(135deg, #123f74 0%, #f3b431 100%)',
    status: 'live',
    routeBase: '/lotteries',
  },
  slots: {
    id: 'slots',
    title: 'Slots',
    eyebrow: 'Instant Play',
    description: 'Short session games with rapid outcomes and configurable volatility.',
    icon: 'powerball',
    accent: 'linear-gradient(135deg, #8a1c2f 0%, #ff9f1c 100%)',
    status: 'coming_soon',
    routeBase: '/games/slots',
  },
  scratch: {
    id: 'scratch',
    title: 'Scratch Cards',
    eyebrow: 'Reveal Wins',
    description: 'Simple instant-win mechanics with compact mobile-first interactions.',
    icon: 'megamillions',
    accent: 'linear-gradient(135deg, #0f766e 0%, #34d399 100%)',
    status: 'coming_soon',
    routeBase: '/games/scratch',
  },
  poker: {
    id: 'poker',
    title: 'Poker',
    eyebrow: 'Table Play',
    description: 'Session-based tables that will use the same wallet, auth, and risk controls.',
    icon: 'lotto',
    accent: 'linear-gradient(135deg, #2d1e2f 0%, #c94277 100%)',
    status: 'planned',
    routeBase: '/games/poker',
  },
};

export const getGameManifest = (gameType = 'lottery') => gameRegistry[gameType] || gameRegistry.lottery;

export const listRegisteredGameTypes = () => Object.values(gameRegistry);

export const normalizeLotteryToFrameworkGame = (lottery) => {
  const manifest = getGameManifest('lottery');

  return {
    id: `${manifest.id}-${lottery.id}`,
    entityId: lottery.id,
    type: 'lottery',
    title: lottery.name,
    eyebrow: manifest.eyebrow,
    description: lottery.description,
    accent: manifest.accent,
    icon: manifest.icon,
    status: lottery.status || 'live',
    price: lottery.ticketPrice,
    jackpot: lottery.currentJackpot,
    nextEventLabel: 'Next draw',
    nextEventDate: lottery.nextDrawDate,
    ctaLabel: 'Open game',
    href: `${manifest.routeBase}/${lottery.id}`,
    metadata: {
      source: 'lottery-api',
    },
  };
};

export const createPlaceholderFrameworkGame = (gameType) => {
  const manifest = getGameManifest(gameType);

  return {
    id: `${manifest.id}-placeholder`,
    entityId: null,
    type: manifest.id,
    title: manifest.title,
    eyebrow: manifest.eyebrow,
    description: manifest.description,
    accent: manifest.accent,
    icon: manifest.icon,
    status: manifest.status,
    price: null,
    jackpot: null,
    nextEventLabel: 'Availability',
    nextEventDate: null,
    ctaLabel: manifest.status === 'live' ? 'Open game' : 'Planned',
    href: manifest.routeBase,
    metadata: {
      source: 'registry',
      placeholder: true,
    },
  };
};

export default gameRegistry;
