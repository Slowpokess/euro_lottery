import React, { useMemo } from 'react';
import { Alert, Badge, Col, Container, Row, Spinner } from 'react-bootstrap';
import { FaChartLine } from 'react-icons/fa';

import GameCard from '../../games/GameCard';
import useGameCatalog from '../../games/useGameCatalog';
import { useTheme } from '../../context/ThemeContext';

const GameHub = () => {
  const theme = useTheme();
  const { games, loading, error, dataSource } = useGameCatalog();

  const liveGames = useMemo(
    () => games.filter((game) => game.status === 'active' || game.status === 'live'),
    [games]
  );
  const pipelineGames = useMemo(
    () => games.filter((game) => game.status !== 'active' && game.status !== 'live'),
    [games]
  );

  return (
    <Container className="py-4">
      <section
        style={{
          borderRadius: '32px',
          padding: '2rem',
          background: 'linear-gradient(135deg, #f1efe8 0%, #d6e8f5 48%, #f7c66c 100%)',
          color: '#12263f',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0.16,
            backgroundImage: 'radial-gradient(circle at 15% 20%, #ffffff, transparent 22%), radial-gradient(circle at 86% 18%, #ffffff, transparent 18%), linear-gradient(120deg, transparent 25%, rgba(18,38,63,0.12) 25%, rgba(18,38,63,0.12) 27%, transparent 27%)',
          }}
        />
        <div className="position-relative">
          <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
            <Badge bg="dark">Frontend Game Framework</Badge>
            <Badge bg="light" text="dark">Source: {dataSource}</Badge>
          </div>
          <h1 style={{ maxWidth: '720px', fontSize: 'clamp(2rem, 4vw, 3.4rem)', lineHeight: 1.05, marginBottom: '1rem' }}>
            Shared entry point for every game vertical, not just lottery.
          </h1>
          <p style={{ maxWidth: '720px', fontSize: '1.05rem', marginBottom: 0 }}>
            The catalog, card rendering, metadata registry, and future routing now live in one framework layer.
            Lottery is the first integrated module. Slots, scratch cards, and table formats can plug into the same shell next.
          </p>
        </div>
      </section>

      <div className="d-flex align-items-center gap-2 mt-4 mb-3">
        <FaChartLine color={theme?.colors?.primary || '#123f74'} />
        <h2 style={{ margin: 0 }}>Live Games</h2>
      </div>

      {loading && games.length === 0 ? (
        <div className="text-center py-5">
          <Spinner animation="border" />
        </div>
      ) : (
        <Row xs={1} md={2} xl={3} className="g-4">
          {liveGames.map((game) => (
            <Col key={game.id}>
              <GameCard game={game} />
            </Col>
          ))}
        </Row>
      )}

      {error && (
        <Alert variant="warning" className="mt-4">
          Catalog fallback is active. {error.message || 'Game catalog could not be refreshed from the API.'}
        </Alert>
      )}

      <div className="d-flex align-items-center gap-2 mt-5 mb-3">
        <FaChartLine color={theme?.colors?.primary || '#123f74'} />
        <h2 style={{ margin: 0 }}>Pipeline</h2>
      </div>

      <Row xs={1} md={2} xl={3} className="g-4">
        {pipelineGames.map((game) => (
          <Col key={game.id}>
            <GameCard game={game} />
          </Col>
        ))}
      </Row>
    </Container>
  );
};

export default GameHub;
