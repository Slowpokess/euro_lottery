import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Alert, Spinner, Button } from 'react-bootstrap';
import { useDispatch } from 'react-redux';
import { verifyEmail } from '../../store/slices/authSlice';
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || '/api';

// Компонент для повторной отправки верификационного письма
const ResendVerificationButton = () => {
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [resendStatus, setResendStatus] = useState(''); // success, error

  const handleResendVerification = async () => {
    const email = localStorage.getItem('userEmail') || prompt('Please enter your email address:');
    if (!email) return;

    setIsResending(true);
    setResendMessage('');
    setResendStatus('');

    try {
      // Используем публичный endpoint для повторной отправки верификации
      await axios.post(`${API_URL}/users/public-resend-verification/`, {
        email: email
      });
      
      setResendStatus('success');
      setResendMessage('Verification email has been sent! Please check your inbox.');
      
      // Сохраняем email для будущего использования
      localStorage.setItem('userEmail', email);
    } catch (error) {
      setResendStatus('error');
      setResendMessage(error.response?.data?.message || error.response?.data?.error || 'Failed to resend verification email.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="resend-verification">
      <Button 
        variant="outline-secondary" 
        onClick={handleResendVerification}
        disabled={isResending}
        size="sm"
      >
        {isResending ? 'Sending...' : 'Resend Verification Email'}
      </Button>
      
      {resendMessage && (
        <div className={`mt-2 text-${resendStatus === 'success' ? 'success' : 'danger'}`}>
          <small>{resendMessage}</small>
        </div>
      )}
    </div>
  );
};

const VerifyEmail = () => {
  const { token } = useParams();
  const dispatch = useDispatch();
  const [localStatus, setLocalStatus] = useState('verifying'); // verifying, success, error
  const [localMessage, setLocalMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (token && !isProcessing) {
      console.log('Verifying email with token:', token);
      setIsProcessing(true);
      
      // Используем реальный API вызов
      dispatch(verifyEmail(token))
        .unwrap()
        .then((result) => {
          console.log('Email verification successful:', result);
          setLocalStatus('success');
          setLocalMessage(result.message || 'Your email has been successfully verified!');
        })
        .catch((error) => {
          console.error('Email verification failed:', error);
          setLocalStatus('error');
          setLocalMessage(error.error || error.message || 'Invalid or expired verification token.');
        })
        .finally(() => {
          setIsProcessing(false);
        });
    } else if (!token) {
      setLocalStatus('error');
      setLocalMessage('No verification token provided.');
    }
  }, [token, dispatch, isProcessing]);

  return (
    <div className="verify-email-page">
      <h2 className="auth-title">Email Verification</h2>
      
      {localStatus === 'verifying' && (
        <div className="text-center my-5">
          <Spinner animation="border" variant="primary" />
          <p className="mt-3">Verifying your email address...</p>
        </div>
      )}
      
      {localStatus === 'success' && (
        <Alert variant="success">
          <h4>Email Verified!</h4>
          <p>{localMessage}</p>
          <div className="mt-3">
            <Link to="/login" className="btn btn-primary">Login to Your Account</Link>
          </div>
        </Alert>
      )}
      
      {localStatus === 'error' && (
        <Alert variant="danger">
          <h4>Verification Failed</h4>
          <p>{localMessage}</p>
          <div className="mt-3">
            <Link to="/login" className="btn btn-outline-primary me-2">Back to Login</Link>
            <ResendVerificationButton />
          </div>
        </Alert>
      )}
    </div>
  );
};

export default VerifyEmail;