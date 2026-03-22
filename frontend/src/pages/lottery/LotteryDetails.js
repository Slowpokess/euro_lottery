import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Container, Row, Spinner, Table } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';

import apiService from '../../services/api';
import { buildFallbackDraws, buildFallbackLottery, normalizeDraw, normalizeLotteryGame } from './lotteryUiData';

const LotteryDetails = () => {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [lottery, setLottery] = useState(null);
  const [draws, setDraws] = useState([]);

  useEffect(() => {
    let isMounted = true;

    const loadLottery = async () => {
      setLoading(true);

      try {
        const [lotteryResponse, upcomingResponse, pastResponse] = await Promise.all([
          apiService.lottery.getLotteryDetails(id, { forceRefresh: true }),
          apiService.lottery.getUpcomingDraws({ lottery_id: id }, { forceRefresh: true }),
          apiService.lottery.getPastDraws({ lottery_id: id }, { forceRefresh: true }),
        ]);

        if (!isMounted) {
          return;
        }

        const normalizedLottery = normalizeLotteryGame(lotteryResponse?.data || lotteryResponse, id);
        const normalizedUpcoming = Array.isArray(upcomingResponse?.data || upcomingResponse)
          ? (upcomingResponse?.data || upcomingResponse).map((draw) => normalizeDraw(draw, id))
          : [];
        const normalizedPast = Array.isArray(pastResponse?.data || pastResponse)
          ? (pastResponse?.data || pastResponse).map((draw) => normalizeDraw(draw, id))
          : [];

        const mergedDraws = [...normalizedUpcoming, ...normalizedPast];
        setLottery({
          ...normalizedLottery,
          currentJackpot: normalizedUpcoming[0]?.jackpot || normalizedLottery.currentJackpot,
          nextDrawDate: normalizedUpcoming[0]?.drawDate || normalizedLottery.nextDrawDate,
        });
        setDraws(mergedDraws);
      } catch (_error) {
        if (!isMounted) {
          return;
        }

        setLottery(buildFallbackLottery(id));
        setDraws(buildFallbackDraws(id));
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadLottery();

    return () => {
      isMounted = false;
    };
  }, [id]);

  const formatDate = (dateString) => new Date(dateString).toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const sortedDraws = useMemo(
    () => [...draws].sort((a, b) => {
      if (a.status === 'upcoming' && b.status !== 'upcoming') return -1;
      if (a.status !== 'upcoming' && b.status === 'upcoming') return 1;
      return new Date(b.drawDate) - new Date(a.drawDate);
    }),
    [draws]
  );

  if (loading) {
    return (
      <Container className="text-center my-5">
        <Spinner animation="border" variant="primary" />
        <p className="mt-3">Loading lottery details...</p>
      </Container>
    );
  }

  if (!lottery) {
    return (
      <Container className="my-5">
        <Alert variant="danger">
          <Alert.Heading>Lottery Not Found</Alert.Heading>
          <p>Sorry, we couldn&apos;t find the lottery you&apos;re looking for.</p>
          <hr />
          <div className="d-flex justify-content-end">
            <Link to="/lotteries">
              <Button variant="outline-danger">Back to Lotteries</Button>
            </Link>
          </div>
        </Alert>
      </Container>
    );
  }

  const nextUpcomingDraw = sortedDraws.find((draw) => draw.status === 'upcoming');

  return (
    <Container className="py-4">
      <Row className="mb-4">
        <Col>
          <Link to="/lotteries" className="btn btn-outline-primary mb-3">
            &laquo; Back to Lotteries
          </Link>
          <h1>{lottery.name}</h1>
        </Col>
      </Row>

      <Row className="mb-5">
        <Col md={6}>
          <img src={lottery.image} alt={lottery.name} className="img-fluid rounded shadow mb-4" />
        </Col>
        <Col md={6}>
          <Card>
            <Card.Body>
              <Card.Title as="h2">Game Information</Card.Title>
              <p className="lead">{lottery.description}</p>
              <hr />
              <div className="mb-3"><strong>Current Jackpot:</strong> {lottery.currentJackpot}</div>
              <div className="mb-3"><strong>Next Draw:</strong> {lottery.nextDrawDate ? formatDate(lottery.nextDrawDate) : 'TBA'}</div>
              <div className="mb-3"><strong>Ticket Price:</strong> €{Number(lottery.ticketPrice || 0).toFixed(2)}</div>
              <div className="mt-4">
                {nextUpcomingDraw && (
                  <Link to={`/lotteries/${lottery.id}/buy-tickets/${nextUpcomingDraw.id}`}>
                    <Button variant="success" size="lg" className="w-100">
                      Buy Tickets for Next Draw
                    </Button>
                  </Link>
                )}
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row className="mb-5">
        <Col>
          <h2>About {lottery.name}</h2>
          <p>{lottery.longDescription}</p>
        </Col>
      </Row>

      {lottery.rulesAndOdds && (
        <Row className="mb-5">
          <Col>
            <h2>Prize Structure and Odds</h2>
            <Table striped bordered>
              <thead>
                <tr>
                  <th>Match</th>
                  <th>Prize</th>
                  <th>Odds</th>
                </tr>
              </thead>
              <tbody>
                {lottery.rulesAndOdds.split('\n').map((line, index) => {
                  const [match, prizeAndOdds] = line.split(':');
                  const [prize, odds] = (prizeAndOdds || '').trim().split('(');
                  return (
                    <tr key={index}>
                      <td>{match}</td>
                      <td>{prize?.trim()}</td>
                      <td>{odds ? odds.replace(')', '') : ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Col>
        </Row>
      )}

      <Row className="mb-5">
        <Col>
          <h2>Upcoming Draws</h2>
          <Table responsive>
            <thead>
              <tr>
                <th>Draw Date</th>
                <th>Jackpot</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {sortedDraws.filter((draw) => draw.status === 'upcoming').map((draw) => (
                <tr key={draw.id}>
                  <td>{formatDate(draw.drawDate)}</td>
                  <td>{draw.jackpot}</td>
                  <td><Badge bg="primary">Upcoming</Badge></td>
                  <td>
                    {draw.ticketsAvailable ? (
                      <Link to={`/lotteries/${lottery.id}/buy-tickets/${draw.id}`}>
                        <Button variant="success" size="sm">Buy Tickets</Button>
                      </Link>
                    ) : (
                      <Button variant="secondary" size="sm" disabled>Closed</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Col>
      </Row>

      <Row>
        <Col>
          <h2>Past Results</h2>
          <Table responsive>
            <thead>
              <tr>
                <th>Draw Date</th>
                <th>Winning Numbers</th>
                <th>Jackpot</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {sortedDraws.filter((draw) => draw.status === 'completed').map((draw) => (
                <tr key={draw.id}>
                  <td>{formatDate(draw.drawDate)}</td>
                  <td>
                    {draw.winningNumbers?.map((number) => (
                      <Badge bg="light" text="dark" className="me-1" key={`main-${draw.id}-${number}`}>
                        {number}
                      </Badge>
                    ))}
                    {draw.luckyStars?.length > 0 && ' Lucky Stars: '}
                    {draw.luckyStars?.map((number) => (
                      <Badge bg="warning" text="dark" className="me-1" key={`extra-${draw.id}-${number}`}>
                        {number}
                      </Badge>
                    ))}
                  </td>
                  <td>{draw.jackpot}</td>
                  <td>
                    <Link to={`/draws/${draw.id}`}>
                      <Button variant="info" size="sm">View Results</Button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Col>
      </Row>
    </Container>
  );
};

export default LotteryDetails;
