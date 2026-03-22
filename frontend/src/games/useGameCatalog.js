import { useEffect, useState } from 'react';

import apiService from '../services/api';
import useApi from '../hooks/useApi';
import { createPlaceholderFrameworkGame, listRegisteredGameTypes, normalizeLotteryToFrameworkGame } from './gameRegistry';

const buildFallbackLotteryGames = () => ([
  {
    id: 1,
    name: 'EuroMillions',
    description: 'Flagship multi-country draw with oversized jackpots and repeat draws.',
    currentJackpot: '€130,000,000',
    nextDrawDate: '2026-03-25T20:00:00',
    ticketPrice: 2.5,
    status: 'active',
  },
  {
    id: 2,
    name: 'EuroJackpot',
    description: 'High-frequency jackpot game tuned for broad European coverage.',
    currentJackpot: '€90,000,000',
    nextDrawDate: '2026-03-26T20:00:00',
    ticketPrice: 2,
    status: 'active',
  },
]).map(normalizeLotteryToFrameworkGame);

export const useGameCatalog = () => {
  const { loading, error, execute } = useApi();
  const [games, setGames] = useState([]);
  const [dataSource, setDataSource] = useState('network');

  useEffect(() => {
    let isMounted = true;

    const loadCatalog = async () => {
      try {
        const result = await execute(
          () => apiService.lottery.getLotteries({}, {}),
          {
            useOfflineFallback: true,
            retryCount: 1,
            onSuccess: (_data, meta) => {
              if (!isMounted) {
                return;
              }
              setDataSource(meta.fromCache ? 'cache' : 'network');
            },
          }
        );

        const normalizedLotteryGames = Array.isArray(result)
          ? result.map(normalizeLotteryToFrameworkGame)
          : buildFallbackLotteryGames();

        const placeholders = listRegisteredGameTypes()
          .filter((manifest) => manifest.id !== 'lottery')
          .map((manifest) => createPlaceholderFrameworkGame(manifest.id));

        if (isMounted) {
          setGames([...normalizedLotteryGames, ...placeholders]);
        }
      } catch (_catalogError) {
        if (isMounted) {
          setDataSource('fallback');
          setGames([
            ...buildFallbackLotteryGames(),
            ...listRegisteredGameTypes()
              .filter((manifest) => manifest.id !== 'lottery')
              .map((manifest) => createPlaceholderFrameworkGame(manifest.id)),
          ]);
        }
      }
    };

    loadCatalog();

    return () => {
      isMounted = false;
    };
  }, [execute]);

  return {
    games,
    loading,
    error,
    dataSource,
  };
};

export default useGameCatalog;
