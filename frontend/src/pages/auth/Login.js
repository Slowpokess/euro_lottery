import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Form, Button, Alert } from 'react-bootstrap';
import { Formik } from 'formik';
import * as Yup from 'yup';
import { useDispatch, useSelector } from 'react-redux';
import { loginUser } from '../../store/slices/authSlice';

// Validation schema
const LoginSchema = Yup.object().shape({
  email: Yup.string()
    .email('Invalid email address')
    .required('Email is required'),
  password: Yup.string()
    .required('Password is required')
    .min(8, 'Password must be at least 8 characters')
});

const Login = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { status, error } = useSelector(state => state.auth);
  const [localError, setLocalError] = useState(null);

  // Handle form submission - НАСТОЯЩИЙ API ВЫЗОВ
  const handleSubmit = async (values, { setSubmitting }) => {
    setLocalError(null);
    
    try {
      console.log('Login attempt with:', { email: values.email });
      
      // Используем реальный Redux thunk для логина
      const result = await dispatch(loginUser({
        email: values.email,
        password: values.password
      })).unwrap();
      
      console.log('Login successful:', result);
      
      // Если логин успешен, перенаправляем на дашборд
      navigate('/');
      
    } catch (error) {
      // Обрабатываем ошибку входа
      console.error('Login error details:', error);
      console.error('Error type:', typeof error);
      console.error('Error keys:', Object.keys(error || {}));
      
      setLocalError(
        error.message || 
        error.detail || 
        'Login failed. Please check your credentials and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <h2 className="auth-title">Login to Your Account</h2>
      
      {(localError || error) && (
        <Alert variant="danger" onClose={() => setLocalError(null)} dismissible>
          {localError || error?.message || 'An error occurred during login'}
        </Alert>
      )}
      
      <Formik
        initialValues={{ email: '', password: '' }}
        validationSchema={LoginSchema}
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
              <Form.Label>Email Address</Form.Label>
              <Form.Control
                type="email"
                name="email"
                placeholder="Enter your email"
                value={values.email}
                onChange={handleChange}
                onBlur={handleBlur}
                isInvalid={touched.email && errors.email}
              />
              <Form.Control.Feedback type="invalid">
                {errors.email}
              </Form.Control.Feedback>
            </Form.Group>
            
            <Form.Group className="mb-4">
              <Form.Label>Password</Form.Label>
              <Form.Control
                type="password"
                name="password"
                placeholder="Enter your password"
                value={values.password}
                onChange={handleChange}
                onBlur={handleBlur}
                isInvalid={touched.password && errors.password}
              />
              <Form.Control.Feedback type="invalid">
                {errors.password}
              </Form.Control.Feedback>
              <div className="mt-2 text-end">
                <Link to="/forgot-password">Forgot password?</Link>
              </div>
            </Form.Group>
            
            <Button 
              variant="primary" 
              type="submit" 
              disabled={isSubmitting || status === 'loading'}
              className="w-100 mb-3"
            >
              {isSubmitting || status === 'loading' ? 'Logging in...' : 'Login'}
            </Button>
            
            <div className="text-center mt-4">
              <p>
                Don't have an account? <Link to="/register">Register</Link>
              </p>
            </div>
          </Form>
        )}
      </Formik>
    </div>
  );
};

export default Login;