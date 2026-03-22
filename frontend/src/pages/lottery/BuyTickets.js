import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Container, Form, Row, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';

import apiService from '../../services/api';
import store from '../../store';
import { buildFallbackDraws, buildFallbackLottery, normalizeDraw, normalizeLotteryGame } from './lotteryUiData';

const BuyTickets = () => {
  const { id: lotteryId, drawId } = useParams();
  const navigate = useNavigate();
  const profileBalance = store.getState().user?.profile?.balance;

  const [loading, setLoading] = useState(true);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [lottery, setLottery] = useState(null);
  const [draw, setDraw] = useState(null);
  const [selectedNumbers, setSelectedNumbers] = useState([]);
  const [selectedLuckyStars, setSelectedLuckyStars] = useState([]);
  const [numTickets, setNumTickets] = useState(1);
  const [randomSelection, setRandomSelection] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [userBalance, setUserBalance] = useState(() => Number(profileBalance ?? 100));

  useEffect(() => {
    if (profileBalance !== undefined && profileBalance !== null) {
      setUserBalance(Number(profileBalance));
    }
  }, [profileBalance]);

  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      setLoading(true);

      try {
        const [lotteryResponse, drawResponse] = await Promise.all([
          apiService.lottery.getLotteryDetails(lotteryId, { forceRefresh: true }),
          apiService.lottery.getDrawDetails(drawId, { forceRefresh: true }),
        ]);

        if (!isMounted) {
          return;
        }

        const normalizedLottery = normalizeLotteryGame(lotteryResponse?.data || lotteryResponse, lotteryId);
        const normalizedDraw = normalizeDraw(drawResponse?.data || drawResponse, lotteryId);

        setLottery({
          ...normalizedLottery,
          currentJackpot: normalizedDraw.jackpot || normalizedLottery.currentJackpot,
          nextDrawDate: normalizedDraw.drawDate || normalizedLottery.nextDrawDate,
        });
        setDraw(normalizedDraw);
      } catch (_error) {
        if (!isMounted) {
          return;
        }

        const fallbackLottery = buildFallbackLottery(lotteryId);
        const fallbackDraw = buildFallbackDraws(lotteryId, drawId).find((item) => item.id === Number(drawId))
          || buildFallbackDraws(lotteryId, drawId)[0];

        setLottery(fallbackLottery);
        setDraw(fallbackDraw);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      isMounted = false;
    };
  }, [drawId, lotteryId]);

  const formatDate = (dateString) => new Date(dateString).toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const toggleMainNumber = (number) => {
    if (randomSelection || !lottery) {
      return;
    }

    if (selectedNumbers.includes(number)) {
      setSelectedNumbers(selectedNumbers.filter((item) => item !== number));
      return;
    }

    if (selectedNumbers.length < lottery.selectionRange.main.required) {
      setSelectedNumbers([...selectedNumbers, number].sort((a, b) => a - b));
    }
  };

  const toggleLuckyStar = (number) => {
    if (randomSelection || !lottery) {
      return;
    }

    if (selectedLuckyStars.includes(number)) {
      setSelectedLuckyStars(selectedLuckyStars.filter((item) => item !== number));
      return;
    }

    if (selectedLuckyStars.length < lottery.selectionRange.luckyStars.required) {
      setSelectedLuckyStars([...selectedLuckyStars, number].sort((a, b) => a - b));
    }
  };

  const generateRandomSet = (count, min, max) => {
    const values = new Set();
    while (values.size < count) {
      values.add(Math.floor(Math.random() * (max - min + 1)) + min);
    }
    return [...values].sort((a, b) => a - b);
  };

  const generateRandomNumbers = () => {
    if (!lottery) {
      return;
    }

    setSelectedNumbers(
      generateRandomSet(
        lottery.selectionRange.main.required,
        lottery.selectionRange.main.min,
        lottery.selectionRange.main.max
      )
    );
    setSelectedLuckyStars(
      generateRandomSet(
        lottery.selectionRange.luckyStars.required,
        lottery.selectionRange.luckyStars.min,
        lottery.selectionRange.luckyStars.max
      )
    );
    setRandomSelection(true);
  };

  const clearSelections = () => {
    setSelectedNumbers([]);
    setSelectedLuckyStars([]);
    setRandomSelection(false);
  };

  const totalCost = useMemo(
    () => (lottery ? Number(numTickets || 0) * Number(lottery.ticketPrice || 0) : 0),
    [lottery, numTickets]
  );

  const isSelectionComplete = selectedNumbers.length === lottery?.selectionRange.main.required
    && selectedLuckyStars.length === lottery?.selectionRange.luckyStars.required;

  const handlePurchase = async () => {
    setErrorMessage('');

    if (userBalance < totalCost) {
      setErrorMessage('Insufficient funds. Please add money to your wallet.');
      return;
    }

    if (!isSelectionComplete) {
      setErrorMessage('Please complete your number selection before purchasing tickets.');
      return;
    }

    setIsPurchasing(true);

    try {
      const tickets = Array.from({ length: Number(numTickets) || 1 }, () => ({
        main_numbers: selectedNumbers,
        extra_numbers: selectedLuckyStars,
      }));

      const response = await apiService.lottery.purchaseTicket({
        draw_id: Number(drawId),
        tickets,
      });

      const payload = response?.data || response;
      if (payload?.current_balance !== undefined) {
        setUserBalance(Number(payload.current_balance));
      } else {
        setUserBalance((current) => Number(current) - totalCost);
      }

      setSuccessMessage(`Successfully purchased ${numTickets} ticket(s) for the draw on ${formatDate(draw.drawDate)}.`);

      setTimeout(() => {
        navigate('/my-tickets');
      }, 3000);
    } catch (error) {
      const apiError = error?.response?.data?.error || error?.response?.data?.message;
      setErrorMessage(apiError || 'Failed to purchase ticket. Please try again.');
    } finally {
      setIsPurchasing(false);
    }
  };

  if (loading && !lottery) {
    return (
      <Container className="text-center my-5">
        <Spinner animation="border" variant="primary" />
        <p className="mt-3">Loading ticket purchase page...</p>
      </Container>
    );
  }

  return (
    <Container className="py-4">
      <Row className="mb-4">
        <Col>
          <Link to={`/lotteries/${lotteryId}`} className="btn btn-outline-primary mb-3">
            &laquo; Back to Lottery Details
          </Link>
          <h1>Buy Tickets - {lottery?.name}</h1>
          <p className="lead">Draw date: {draw?.drawDate ? formatDate(draw.drawDate) : 'TBA'}</p>
        </Col>
      </Row>

      {successMessage && (
        <Alert variant="success" onClose={() => setSuccessMessage('')} dismissible>
          <Alert.Heading>Purchase Successful!</Alert.Heading>
          <p>{successMessage}</p>
          <div className="d-flex justify-content-end">
            <Link to="/my-tickets">
              <Button variant="outline-success">View My Tickets</Button>
            </Link>
          </div>
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="danger" onClose={() => setErrorMessage('')} dismissible>
          {errorMessage}
        </Alert>
      )}

      <Row>
        <Col lg={8}>
          <Card className="mb-4">
            <Card.Body>
              <Card.Title>Select Your Numbers</Card.Title>
              <p>
                Choose {lottery?.selectionRange.main.required} numbers from 1-{lottery?.selectionRange.main.max}
                {' '}and {lottery?.selectionRange.luckyStars.required} Lucky Stars from 1-{lottery?.selectionRange.luckyStars.max}.
              </p>

              <div className="d-flex justify-content-end mb-3">
                <Button variant="outline-primary" className="me-2" onClick={generateRandomNumbers}>
                  Quick Pick
                </Button>
                <Button
                  variant="outline-secondary"
                  onClick={clearSelections}
                  disabled={selectedNumbers.length === 0 && selectedLuckyStars.length === 0}
                >
                  Clear
                </Button>
              </div>

              <h5>Main Numbers</h5>
              <div className="number-grid mb-4">
                <Row xs={5} md={10} className="g-2">
                  {Array.from({ length: lottery?.selectionRange.main.max || 0 }, (_, index) => index + 1).map((number) => (
                    <Col key={number} className="text-center">
                      <Button
                        variant={selectedNumbers.includes(number) ? 'primary' : 'outline-primary'}
                        className="number-button rounded-circle"
                        onClick={() => toggleMainNumber(number)}
                        disabled={!selectedNumbers.includes(number) && selectedNumbers.length >= lottery?.selectionRange.main.required}
                        style={{ width: '40px', height: '40px', padding: 0 }}
                      >
                        {number}
                      </Button>
                    </Col>
                  ))}
                </Row>
              </div>

              <h5>Lucky Stars</h5>
              <div className="lucky-star-grid">
                <Row xs={6} md={12} className="g-2">
                  {Array.from({ length: lottery?.selectionRange.luckyStars.max || 0 }, (_, index) => index + 1).map((number) => (
                    <Col key={number} className="text-center">
                      <Button
                        variant={selectedLuckyStars.includes(number) ? 'warning' : 'outline-warning'}
                        className="number-button rounded-circle"
                        onClick={() => toggleLuckyStar(number)}
                        disabled={!selectedLuckyStars.includes(number) && selectedLuckyStars.length >= lottery?.selectionRange.luckyStars.required}
                        style={{ width: '40px', height: '40px', padding: 0 }}
                      >
                        {number}
                      </Button>
                    </Col>
                  ))}
                </Row>
              </div>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4}>
          <Card className="mb-4">
            <Card.Body>
              <Card.Title>Your Selection</Card.Title>

              <div className="mb-3">
                <h6>Main Numbers:</h6>
                {selectedNumbers.length > 0 ? (
                  <div>
                    {selectedNumbers.map((number) => (
                      <Badge bg="primary" className="me-1 p-2" key={number}>
                        {number}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted">No numbers selected</p>
                )}
              </div>

              <div className="mb-4">
                <h6>Lucky Stars:</h6>
                {selectedLuckyStars.length > 0 ? (
                  <div>
                    {selectedLuckyStars.map((number) => (
                      <Badge bg="warning" text="dark" className="me-1 p-2" key={number}>
                        {number}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted">No lucky stars selected</p>
                )}
              </div>

              <div className="mb-3">
                <Form.Group controlId="ticket-count">
                  <Form.Label>Number of Tickets</Form.Label>
                  <Form.Control
                    type="number"
                    min="1"
                    max="10"
                    value={numTickets}
                    onChange={(event) => setNumTickets(Math.max(1, parseInt(event.target.value, 10) || 1))}
                  />
                  <Form.Text className="text-muted">Maximum 10 tickets per purchase</Form.Text>
                </Form.Group>
              </div>

              <div className="mb-3">
                <h5>Total Cost: €{totalCost.toFixed(2)}</h5>
                <p className="text-muted">Your balance: €{Number(userBalance).toFixed(2)}</p>
              </div>

              <div className="d-grid">
                <Button
                  variant="success"
                  size="lg"
                  onClick={handlePurchase}
                  disabled={isPurchasing || !isSelectionComplete || userBalance < totalCost}
                >
                  {isPurchasing ? 'Processing...' : 'Purchase Tickets'}
                </Button>
              </div>

              {userBalance < totalCost && (
                <div className="mt-3 text-center">
                  <Link to="/deposit">
                    <Button variant="outline-primary">Add Funds</Button>
                  </Link>
                </div>
              )}
            </Card.Body>
          </Card>

          <Card className="mb-4">
            <Card.Body>
              <Card.Title>Game Details</Card.Title>
              <p><strong>Lottery:</strong> {lottery?.name}</p>
              <p><strong>Draw Date:</strong> {draw?.drawDate ? formatDate(draw.drawDate) : 'TBA'}</p>
              <p><strong>Jackpot:</strong> {draw?.jackpot}</p>
              <p><strong>Ticket Price:</strong> €{Number(lottery?.ticketPrice || 0).toFixed(2)}</p>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default BuyTickets;
