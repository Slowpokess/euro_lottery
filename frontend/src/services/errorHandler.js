/**
 * Enhanced Error Handler for API requests
 * Provides centralized error handling with proper logging and user feedback
 */

import store from '../store';
import { setNetworkStatus } from '../store/slices/networkSlice';

// Error types for better categorization
export const ERROR_TYPES = {
  NETWORK: 'NETWORK_ERROR',
  AUTHENTICATION: 'AUTH_ERROR',
  AUTHORIZATION: 'AUTHORIZATION_ERROR',
  VALIDATION: 'VALIDATION_ERROR',
  SERVER: 'SERVER_ERROR',
  TIMEOUT: 'TIMEOUT_ERROR',
  OFFLINE: 'OFFLINE_ERROR',
  UNKNOWN: 'UNKNOWN_ERROR'
};

// User-friendly error messages
const ERROR_MESSAGES = {
  [ERROR_TYPES.NETWORK]: 'Network connection error. Please check your internet connection.',
  [ERROR_TYPES.AUTHENTICATION]: 'Authentication failed. Please log in again.',
  [ERROR_TYPES.AUTHORIZATION]: 'You are not authorized to perform this action.',
  [ERROR_TYPES.VALIDATION]: 'Invalid data provided. Please check your input.',
  [ERROR_TYPES.SERVER]: 'Server error occurred. Please try again later.',
  [ERROR_TYPES.TIMEOUT]: 'Request timed out. Please try again.',
  [ERROR_TYPES.OFFLINE]: 'You are currently offline. Some features may not be available.',
  [ERROR_TYPES.UNKNOWN]: 'An unexpected error occurred. Please try again.'
};

/**
 * Determines the error type based on the error object
 * @param {Error} error - The error object from axios or other sources
 * @returns {string} - The error type
 */
export const getErrorType = (error) => {
  // Check for offline condition
  if (!navigator.onLine || error.isOffline) {
    return ERROR_TYPES.OFFLINE;
  }

  // Check for network errors
  if (!error.response) {
    if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
      return ERROR_TYPES.TIMEOUT;
    }
    return ERROR_TYPES.NETWORK;
  }

  // Check HTTP status codes
  const status = error.response.status;
  
  switch (true) {
    case status === 401:
      return ERROR_TYPES.AUTHENTICATION;
    case status === 403:
      return ERROR_TYPES.AUTHORIZATION;
    case status >= 400 && status < 500:
      return ERROR_TYPES.VALIDATION;
    case status >= 500:
      return ERROR_TYPES.SERVER;
    default:
      return ERROR_TYPES.UNKNOWN;
  }
};

/**
 * Extracts error details from different error formats
 * @param {Error} error - The error object
 * @returns {object} - Structured error details
 */
export const extractErrorDetails = (error) => {
  const errorType = getErrorType(error);
  
  const details = {
    type: errorType,
    message: ERROR_MESSAGES[errorType],
    originalMessage: error.message,
    status: error.response?.status,
    statusText: error.response?.statusText,
    timestamp: new Date().toISOString(),
    url: error.config?.url,
    method: error.config?.method?.toUpperCase()
  };

  // Extract server-side error messages if available
  if (error.response?.data) {
    const responseData = error.response.data;
    
    // Handle different response formats
    if (typeof responseData === 'string') {
      details.serverMessage = responseData;
    } else if (responseData.message) {
      details.serverMessage = responseData.message;
    } else if (responseData.detail) {
      details.serverMessage = responseData.detail;
    } else if (responseData.error) {
      details.serverMessage = responseData.error;
    } else if (responseData.non_field_errors) {
      // Handle Django REST Framework non_field_errors
      details.serverMessage = Array.isArray(responseData.non_field_errors) 
        ? responseData.non_field_errors[0] 
        : responseData.non_field_errors;
    } else if (responseData.errors) {
      // Handle validation errors
      details.validationErrors = responseData.errors;
      if (Array.isArray(responseData.errors)) {
        details.serverMessage = responseData.errors.join(', ');
      } else if (typeof responseData.errors === 'object') {
        details.serverMessage = Object.values(responseData.errors).flat().join(', ');
      }
    } else {
      // Handle field-specific errors from Django
      const fieldErrors = [];
      Object.keys(responseData).forEach(field => {
        if (Array.isArray(responseData[field])) {
          fieldErrors.push(`${field}: ${responseData[field][0]}`);
        } else if (typeof responseData[field] === 'string') {
          fieldErrors.push(`${field}: ${responseData[field]}`);
        }
      });
      if (fieldErrors.length > 0) {
        details.serverMessage = fieldErrors.join(', ');
        details.validationErrors = responseData;
      }
    }
  }

  return details;
};

/**
 * Logs error details for debugging and monitoring
 * @param {object} errorDetails - Structured error details
 * @param {object} context - Additional context information
 */
export const logError = (errorDetails, context = {}) => {
  const logData = {
    ...errorDetails,
    context,
    userAgent: navigator.userAgent,
    url: window.location.href,
    userId: store.getState().auth?.user?.id || 'anonymous'
  };

  // Log to console in development
  if (process.env.NODE_ENV === 'development') {
    // eslint-disable-next-line no-console
    console.group(`🚨 API Error: ${errorDetails.type}`);
    // eslint-disable-next-line no-console
    console.error('Error Details:', logData);
    // eslint-disable-next-line no-console
    console.groupEnd();
  }

  // Here you could send to external logging service
  // Example: Sentry, LogRocket, or custom logging endpoint
  if (process.env.REACT_APP_ENABLE_ERROR_LOGGING === 'true') {
    try {
      // Send to logging service
      // logToExternalService(logData);
    } catch (loggingError) {
      console.warn('Failed to log error to external service:', loggingError);
    }
  }
};

/**
 * Handles rate limiting with exponential backoff
 * @param {number} retryCount - Current retry attempt
 * @returns {number} - Delay in milliseconds
 */
export const calculateRetryDelay = (retryCount) => {
  const baseDelay = 1000; // 1 second
  const maxDelay = 30000; // 30 seconds
  const delay = Math.min(baseDelay * Math.pow(2, retryCount), maxDelay);
  
  // Add jitter to prevent thundering herd
  const jitter = Math.random() * 0.1 * delay;
  return delay + jitter;
};

/**
 * Determines if an error is retryable
 * @param {object} errorDetails - Structured error details
 * @returns {boolean} - Whether the error should be retried
 */
export const isRetryableError = (errorDetails) => {
  const retryableTypes = [
    ERROR_TYPES.NETWORK,
    ERROR_TYPES.TIMEOUT,
    ERROR_TYPES.SERVER
  ];
  
  const retryableStatusCodes = [429, 502, 503, 504];
  
  return (
    retryableTypes.includes(errorDetails.type) ||
    retryableStatusCodes.includes(errorDetails.status)
  );
};

/**
 * Creates a retry mechanism for API calls
 * @param {Function} apiCall - The API function to retry
 * @param {object} options - Retry options
 * @returns {Promise} - Promise that resolves with the API response
 */
export const createRetryWrapper = (apiCall, options = {}) => {
  const {
    maxRetries = 3,
    retryCondition = isRetryableError,
    onRetry = () => {}
  } = options;

  return async (...args) => {
    let lastError;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await apiCall(...args);
      } catch (error) {
        const errorDetails = extractErrorDetails(error);
        lastError = errorDetails;
        
        // Log the error
        logError(errorDetails, { attempt, maxRetries });
        
        // Don't retry if this is the last attempt or error is not retryable
        if (attempt === maxRetries || !retryCondition(errorDetails)) {
          break;
        }
        
        // Calculate delay and wait before retry
        const delay = calculateRetryDelay(attempt);
        onRetry(attempt + 1, delay, errorDetails);
        
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    // If we get here, all retries failed
    throw lastError;
  };
};

/**
 * Main error handler function for API responses
 * @param {Error} error - The error object from axios
 * @param {object} context - Additional context for the error
 * @returns {Promise} - Rejected promise with structured error details
 */
export const handleApiError = async (error, context = {}) => {
  const errorDetails = extractErrorDetails(error);
  
  // Update network status in Redux store
  if (errorDetails.type === ERROR_TYPES.OFFLINE || errorDetails.type === ERROR_TYPES.NETWORK) {
    store.dispatch(setNetworkStatus(false));
  }
  
  // Log the error
  logError(errorDetails, context);
  
  // Handle specific error types
  switch (errorDetails.type) {
    case ERROR_TYPES.AUTHENTICATION:
      // Redirect to login or refresh token
      // This should be handled by the auth interceptor
      break;
      
    case ERROR_TYPES.AUTHORIZATION:
      // Show unauthorized message
      break;
      
    case ERROR_TYPES.OFFLINE:
      // Handle offline functionality
      break;
      
    default:
      // Generic error handling
      break;
  }
  
  // Return structured error for calling code, but preserve original error structure
  const enhancedError = {
    ...error,
    ...errorDetails,
    response: error.response // Preserve original response
  };
  
  return Promise.reject(enhancedError);
};

/**
 * Error boundary helper for React components
 * @param {Error} error - The error object
 * @param {object} errorInfo - React error boundary info
 */
export const handleComponentError = (error, errorInfo) => {
  const errorDetails = {
    type: ERROR_TYPES.UNKNOWN,
    message: 'Component rendering error',
    originalMessage: error.message,
    stack: error.stack,
    componentStack: errorInfo.componentStack,
    timestamp: new Date().toISOString()
  };
  
  logError(errorDetails, { source: 'ReactErrorBoundary' });
};

export default {
  handleApiError,
  extractErrorDetails,
  getErrorType,
  logError,
  createRetryWrapper,
  isRetryableError,
  calculateRetryDelay,
  handleComponentError,
  ERROR_TYPES,
  ERROR_MESSAGES
};