import React from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';

// Упрощенная версия LotteryCard для тестирования
const LotteryCard = ({ lottery, actionText }) => {
  return (
    <div data-testid="lottery-card" className="lottery-card">
      <div className="lottery-card-header">
        <h4>{lottery.name}</h4>
      </div>
      <div className="lottery-card-body">
        <p>{lottery.description}</p>
        <div className="jackpot">Jackpot: €{lottery.currentJackpot}</div>
        <div>
          <span>Next Draw: {new Date(lottery.nextDrawDate).toLocaleDateString()}</span>
          <span>Ticket Price: €{lottery.ticketPrice.toFixed(2)}</span>
        </div>
      </div>
      <div className="lottery-card-footer">
        <Link to={`/lotteries/${lottery.id}`}>{actionText}</Link>
      </div>
    </div>
  );
};

LotteryCard.propTypes = {
  lottery: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
    name: PropTypes.string.isRequired,
    description: PropTypes.string,
    currentJackpot: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
    nextDrawDate: PropTypes.string.isRequired,
    ticketPrice: PropTypes.number.isRequired,
    status: PropTypes.string
  }).isRequired,
  actionText: PropTypes.string
};

export default LotteryCard;