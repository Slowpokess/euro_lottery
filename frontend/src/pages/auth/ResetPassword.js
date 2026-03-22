import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Form, Button, Alert, Spinner } from 'react-bootstrap';
import { Formik } from 'formik';
import * as Yup from 'yup';
import { FaLock, FaCheckCircle } from 'react-icons/fa';
import logger from '../../services/logger';

// Validation schema
const ResetPasswordSchema = Yup.object().shape({
  new_password: Yup.string()
    .required('New password is required')
    .min(8, 'Password must be at least 8 characters'),
  confirm_password: Yup.string()
    .required('Password confirmation is required')
    .oneOf([Yup.ref('new_password'), null], 'Passwords must match')
});

const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const [tokenStatus, setTokenStatus] = useState('validating'); // validating, valid, invalid
  const [userEmail, setUserEmail] = useState('');
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState(null);

  // Проверка валидности токена при загрузке
  useEffect(() => {
    const validateToken = async () => {
      try {
        const response = await fetch(`/api/users/password-reset-confirm/${token}/`, {
          method: 'GET'
        });

        const data = await response.json();

        if (response.ok) {
          setTokenStatus('valid');
          setUserEmail(data.email);
        } else {
          setTokenStatus('invalid');
          setError(data.error || 'Invalid or expired reset token');
        }
      } catch (error) {
        logger.error('ResetPassword', 'Token validation error', error);
        setTokenStatus('invalid');
        setError('Network error. Please try again.');
      }
    };

    if (token) {
      validateToken();
    } else {
      setTokenStatus('invalid');
      setError('No reset token provided');
    }
  }, [token]);

  // Handle form submission
  const handleSubmit = async (values, { setSubmitting }) => {
    setError(null);
    
    try {
      const response = await fetch(`/api/users/password-reset-confirm/${token}/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          token: token,
          new_password: values.new_password,
          confirm_password: values.confirm_password
        })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        logger.info('ResetPassword', 'Password reset successful', data);
        setSuccess(true);
        
        // Redirect to login after 3 seconds
        setTimeout(() => {
          navigate('/login', { 
            state: { 
              message: 'Password reset successful! Please log in with your new password.' 
            }
          });
        }, 3000);
      } else {
        logger.error('ResetPassword', 'Password reset failed', data);
        setError(data.new_password ? 
          `Password error: ${Array.isArray(data.new_password) ? data.new_password[0] : data.new_password}` :
          data.error || 'Failed to reset password. Please try again.'
        );
      }
    } catch (error) {
      logger.error('ResetPassword', 'Password reset error', error);
      setError('Network error. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Loading state
  if (tokenStatus === 'validating') {
    return (
      <div className="reset-password-page">
        <div className="text-center">
          <Spinner animation="border" variant="primary" />
          <p className="mt-3">Validating reset token...</p>
        </div>
      </div>
    );
  }

  // Invalid token
  if (tokenStatus === 'invalid') {
    return (
      <div className="reset-password-page">
        <Alert variant="danger">
          <h4>Invalid Reset Token</h4>
          <p>{error}</p>
          <div className="mt-3">
            <Link to="/forgot-password" className="btn btn-primary me-2">
              Request New Reset
            </Link>
            <Link to="/login" className="btn btn-outline-secondary">
              Back to Login
            </Link>
          </div>
        </Alert>
      </div>
    );
  }

  // Success state
  if (success) {
    return (
      <div className="reset-password-page">
        <div className="text-center mb-4">
          <FaCheckCircle size={64} className="text-success mb-3" />
          <h2 className="auth-title">Password Reset Successful!</h2>
        </div>
        
        <Alert variant="success">
          <h5>Your password has been updated</h5>
          <p>You can now log in with your new password.</p>
          <p className="mb-0">Redirecting to login page in a few seconds...</p>
        </Alert>
        
        <div className="text-center mt-4">
          <Link to="/login" className="btn btn-primary">
            Go to Login Now
          </Link>
        </div>
      </div>
    );
  }

  // Reset form
  return (
    <div className="reset-password-page">
      <div className="text-center mb-4">
        <FaLock size={48} className="text-primary mb-3" />
        <h2 className="auth-title">Reset Your Password</h2>
        {userEmail && (
          <p className="text-muted">Resetting password for: {userEmail}</p>
        )}
      </div>
      
      {error && (
        <Alert variant="danger" onClose={() => setError(null)} dismissible>
          {error}
        </Alert>
      )}
      
      <Formik
        initialValues={{ new_password: '', confirm_password: '' }}
        validationSchema={ResetPasswordSchema}
        onSubmit={handleSubmit}
      >
        {({
          values,
          errors,
          touched,
          handleChange,
          handleBlur,
          handleSubmit,
          isSubmitting
        }) => (
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3">
              <Form.Label>New Password</Form.Label>
              <Form.Control
                type="password"
                name="new_password"
                placeholder="Enter your new password"
                value={values.new_password}
                onChange={handleChange}
                onBlur={handleBlur}
                isInvalid={touched.new_password && errors.new_password}
              />
              <Form.Control.Feedback type="invalid">
                {errors.new_password}
              </Form.Control.Feedback>
            </Form.Group>
            
            <Form.Group className="mb-4">
              <Form.Label>Confirm New Password</Form.Label>
              <Form.Control
                type="password"
                name="confirm_password"
                placeholder="Confirm your new password"
                value={values.confirm_password}
                onChange={handleChange}
                onBlur={handleBlur}
                isInvalid={touched.confirm_password && errors.confirm_password}
              />
              <Form.Control.Feedback type="invalid">
                {errors.confirm_password}
              </Form.Control.Feedback>
            </Form.Group>
            
            <Button 
              variant="primary" 
              type="submit" 
              disabled={isSubmitting}
              className="w-100 mb-3"
            >
              {isSubmitting ? 'Resetting Password...' : 'Reset Password'}
            </Button>
            
            <div className="text-center mt-4">
              <Link to="/login">Remember your password? Sign in</Link>
            </div>
          </Form>
        )}
      </Formik>
    </div>
  );
};

export default ResetPassword;
