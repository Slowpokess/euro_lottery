export const normalizeLotteryGame = (game, idFallback = 1) => {
  if (!game) {
    return null;
  }

  const gameId = game.id ?? Number(idFallback);
  const ticketPrice = Number(game.ticket_price ?? game.ticketPrice ?? 0);
  const image = game.image || `https://via.placeholder.com/800x400?text=${encodeURIComponent(game.name || 'Lottery')}`;

  return {
    id: gameId,
    name: game.name || 'Lottery',
    description: game.description || 'Lottery game details are currently unavailable.',
    currentJackpot: game.currentJackpot || game.jackpot_amount || game.current_jackpot || '€0',
    nextDrawDate: game.nextDrawDate || game.next_draw_date || null,
    ticketPrice,
    image,
    status: game.status || (game.is_active === false ? 'inactive' : 'active'),
    selectionRange: {
      main: {
        min: 1,
        max: Number(game.main_numbers_range ?? game.selectionRange?.main?.max ?? 50),
        required: Number(game.main_numbers_count ?? game.selectionRange?.main?.required ?? 5),
      },
      luckyStars: {
        min: 1,
        max: Number(game.extra_numbers_range ?? game.selectionRange?.luckyStars?.max ?? 12),
        required: Number(game.extra_numbers_count ?? game.selectionRange?.luckyStars?.required ?? 2),
      },
    },
    longDescription: game.longDescription || game.description || 'Lottery game details are currently unavailable.',
    rulesAndOdds: game.rulesAndOdds || '',
  };
};

export const normalizeDraw = (draw, lotteryIdFallback = 1) => ({
  id: draw.id,
  lotteryId: draw.lotteryId || draw.lottery_id || draw.lottery_game?.id || Number(lotteryIdFallback),
  drawDate: draw.draw_date || draw.drawDate,
  status: draw.status || (draw.is_completed ? 'completed' : 'upcoming'),
  jackpot: draw.jackpot || draw.jackpot_amount || '€0',
  ticketsAvailable: draw.ticketsAvailable ?? draw.is_open_for_tickets ?? true,
  winningNumbers: draw.winningNumbers || draw.main_numbers || [],
  luckyStars: draw.luckyStars || draw.extra_numbers || [],
  drawNumber: draw.draw_number,
});

export const buildFallbackLottery = (id = 1) => normalizeLotteryGame({
  id: Number(id),
  name: 'EuroMillions',
  description: 'Play Europe\'s biggest lottery game with huge jackpots!',
  currentJackpot: '€130,000,000',
  nextDrawDate: '2026-03-27T20:00:00',
  ticketPrice: 2.5,
  image: 'https://via.placeholder.com/800x400?text=EuroMillions',
  status: 'active',
  selectionRange: {
    main: { min: 1, max: 50, required: 5 },
    luckyStars: { min: 1, max: 12, required: 2 },
  },
  longDescription: 'EuroMillions is a transnational lottery that requires players to match 5 main numbers from 1-50 and 2 Lucky Star numbers from 1-12.',
  rulesAndOdds: 'Match 5 + 2 Lucky Stars: Jackpot (1:139,838,160)\nMatch 5 + 1 Lucky Star: €500,000 (1:6,991,908)\nMatch 5: €50,000 (1:3,107,515)',
}, id);

export const buildFallbackDraws = (lotteryId = 1, drawId = 101) => ([
  {
    id: Number(drawId),
    lotteryId: Number(lotteryId),
    drawDate: '2026-03-27T20:00:00',
    status: 'upcoming',
    jackpot: '€130,000,000',
    ticketsAvailable: true,
    drawNumber: 101,
  },
  {
    id: Number(drawId) + 1,
    lotteryId: Number(lotteryId),
    drawDate: '2026-03-30T20:00:00',
    status: 'upcoming',
    jackpot: '€145,000,000',
    ticketsAvailable: true,
    drawNumber: 102,
  },
  {
    id: Number(drawId) - 1 > 0 ? Number(drawId) - 1 : 100,
    lotteryId: Number(lotteryId),
    drawDate: '2026-03-20T20:00:00',
    status: 'completed',
    jackpot: '€120,000,000',
    ticketsAvailable: false,
    winningNumbers: [3, 17, 24, 33, 46],
    luckyStars: [7, 11],
    drawNumber: 100,
  },
]).map((draw) => normalizeDraw(draw, lotteryId));
