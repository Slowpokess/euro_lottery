import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Alert } from 'react-bootstrap';
import { FaEnvelope, FaCheckCircle } from 'react-icons/fa';

const VerifyEmailInfo = () => {
  const location = useLocation();
  const { email, message } = location.state || {};

  return (
    <div className="verify-email-info-page">
      <div className="text-center mb-4">
        <FaEnvelope size={64} className="text-primary mb-3" />
        <h2 className="auth-title">Check Your Email</h2>
      </div>
      
      <Alert variant="info">
        <div className="d-flex align-items-start">
          <FaCheckCircle className="text-success me-2 mt-1" />
          <div>
            <h5>Registration Successful!</h5>
            <p className="mb-2">
              {message || 'We have sent a verification email to your email address.'}
            </p>
            {email && (
              <p className="mb-2">
                <strong>Email sent to:</strong> {email}
              </p>
            )}
            <p className="mb-0">
              Please check your inbox and click the verification link to activate your account.
            </p>
          </div>
        </div>
      </Alert>
      
      <div className="text-center mt-4">
        <h6 className="mb-3">What&apos;s next?</h6>
        <ol className="text-start mb-4" style={{ maxWidth: '400px', margin: '0 auto' }}>
          <li className="mb-2">Check your email inbox for a verification message</li>
          <li className="mb-2">Click the verification link in the email</li>
          <li className="mb-2">Return to the login page to access your account</li>
        </ol>
        
        <div className="mt-4">
          <Link to="/login" className="btn btn-primary me-2">
            Go to Login
          </Link>
          <Link to="/verify-email/resend" className="btn btn-outline-secondary">
            Didn&apos;t receive email?
          </Link>
        </div>
      </div>
      
      <div className="text-center mt-4">
        <small className="text-muted">
          Already verified your email? <Link to="/login">Sign in here</Link>
        </small>
      </div>
    </div>
  );
};

export default VerifyEmailInfo;
