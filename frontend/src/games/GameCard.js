import React from 'react';
import PropTypes from 'prop-types';
import { Badge, Card } from 'react-bootstrap';
import { Link } from 'react-router-dom';

import LotteryIcon from '../components/LotteryIcon';
import PremiumButton from '../components/PremiumButton';
import { useTheme } from '../context/ThemeContext';

const statusLabelMap = {
  active: 'Live',
  live: 'Live',
  coming_soon: 'Coming Soon',
  planned: 'Planned',
};

const formatMoney = (value) => {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  if (typeof value === 'string') {
    return value.startsWith('€') ? value : `€${value}`;
  }

  return `€${Number(value).toLocaleString()}`;
};

const formatDate = (value) => {
  if (!value) {
    return 'TBA';
  }

  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const GameCard = ({ game }) => {
  const theme = useTheme();
  const isPlaceholder = Boolean(game.metadata?.placeholder);

  return (
    <Card
      className="game-card h-100 border-0"
      style={{
        borderRadius: '24px',
        overflow: 'hidden',
        background: theme?.colors?.card || '#ffffff',
        boxShadow: theme?.shadows?.md || '0 10px 30px rgba(0, 0, 0, 0.12)',
      }}
    >
      <div
        style={{
          background: game.accent,
          color: '#fff',
          padding: '1.25rem',
          position: 'relative',
          minHeight: '164px',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0.12,
            backgroundImage: 'linear-gradient(125deg, rgba(255,255,255,0.2) 0%, transparent 38%), radial-gradient(circle at top right, rgba(255,255,255,0.35), transparent 45%)',
          }}
        />
        <div className="d-flex justify-content-between align-items-start position-relative">
          <div>
            <div style={{ fontSize: '0.78rem', letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.85 }}>
              {game.eyebrow}
            </div>
            <h3 style={{ margin: '0.5rem 0 0', fontSize: '1.6rem', fontWeight: 700 }}>{game.title}</h3>
          </div>
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '16px',
              background: 'rgba(255,255,255,0.16)',
              display: 'grid',
              placeItems: 'center',
              backdropFilter: 'blur(6px)',
            }}
          >
            <LotteryIcon name={game.icon} size={26} color="white" />
          </div>
        </div>
      </div>

      <Card.Body className="d-flex flex-column" style={{ padding: '1.25rem', gap: '1rem' }}>
        <div className="d-flex justify-content-between align-items-center">
          <Badge bg={game.status === 'active' || game.status === 'live' ? 'success' : 'secondary'}>
            {statusLabelMap[game.status] || game.status}
          </Badge>
          {game.price ? (
            <span style={{ fontWeight: 700, color: theme?.colors?.text }}>
              From {formatMoney(game.price)}
            </span>
          ) : (
            <span style={{ fontSize: '0.9rem', color: theme?.colors?.textLight || '#6b7280' }}>
              Framework-ready
            </span>
          )}
        </div>

        <p style={{ margin: 0, color: theme?.colors?.textMedium || '#5f6470', lineHeight: 1.6 }}>
          {game.description}
        </p>

        <div
          style={{
            borderRadius: '18px',
            padding: '0.9rem 1rem',
            background: theme?.name === 'dark' ? 'rgba(255,255,255,0.06)' : '#f5f7fb',
          }}
        >
          <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: theme?.colors?.textLight || '#7a8190' }}>
            {game.jackpot ? 'Current jackpot' : game.nextEventLabel}
          </div>
          <div style={{ marginTop: '0.35rem', fontWeight: 700, fontSize: '1.1rem', color: theme?.colors?.text }}>
            {game.jackpot ? formatMoney(game.jackpot) : formatDate(game.nextEventDate)}
          </div>
          {game.jackpot && (
            <div style={{ marginTop: '0.25rem', fontSize: '0.9rem', color: theme?.colors?.textLight || '#7a8190' }}>
              {game.nextEventLabel}: {formatDate(game.nextEventDate)}
            </div>
          )}
        </div>

        <div className="mt-auto">
          {isPlaceholder ? (
            <PremiumButton disabled className="w-100">
              {game.ctaLabel}
            </PremiumButton>
          ) : (
            <Link to={game.href} style={{ textDecoration: 'none' }}>
              <PremiumButton className="w-100">{game.ctaLabel}</PremiumButton>
            </Link>
          )}
        </div>
      </Card.Body>
    </Card>
  );
};

GameCard.propTypes = {
  game: PropTypes.shape({
    title: PropTypes.string.isRequired,
    eyebrow: PropTypes.string,
    description: PropTypes.string,
    accent: PropTypes.string,
    icon: PropTypes.string,
    status: PropTypes.string,
    price: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    jackpot: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    nextEventLabel: PropTypes.string,
    nextEventDate: PropTypes.string,
    ctaLabel: PropTypes.string,
    href: PropTypes.string,
    metadata: PropTypes.object,
  }).isRequired,
};

export default GameCard;
