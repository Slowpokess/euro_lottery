import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import PremiumButton from './PremiumButton';

// Mock ThemeContext
jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    colors: {
      primary: '#4A3AFF',
      primaryLight: '#6B5AFF', 
      primaryDark: '#3A2ECC',
      secondary: '#FF4E50',
      secondaryLight: '#FF7470',
      tertiary: '#FFBD00',
      textOnPrimary: '#FFFFFF',
      primaryRgb: '74, 58, 255',
      gradient1: 'linear-gradient(135deg, #4A3AFF 0%, #842FE8 100%)',
      gradient2: 'linear-gradient(135deg, #FF4E50 0%, #F9D423 100%)'
    },
    typography: {
      fontFamily: 'Poppins'
    },
    borderRadius: {
      md: '8px'
    },
    shadows: {
      md: '0 4px 8px rgba(0,0,0,0.1)'
    }
  })
}));

describe('PremiumButton Component', () => {
  test('renders with default props', () => {
    render(<PremiumButton>Click me</PremiumButton>);
    
    const button = screen.getByText('Click me');
    expect(button).toBeInTheDocument();
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('premium-button');
  });

  test('handles onClick event', () => {
    const onClickMock = jest.fn();
    render(<PremiumButton onClick={onClickMock}>Click me</PremiumButton>);
    
    const button = screen.getByText('Click me');
    fireEvent.click(button);
    
    expect(onClickMock).toHaveBeenCalledTimes(1);
  });

  test('applies different variants correctly', () => {
    const { rerender } = render(<PremiumButton variant="primary">Primary</PremiumButton>);
    
    let button = screen.getByText('Primary');
    expect(button).toHaveStyle('background: #4A3AFF');
    
    rerender(<PremiumButton variant="secondary">Secondary</PremiumButton>);
    button = screen.getByText('Secondary');
    expect(button).toHaveStyle('background: #FF4E50');
    
    rerender(<PremiumButton variant="tertiary">Tertiary</PremiumButton>);
    button = screen.getByText('Tertiary');
    expect(button).toHaveStyle('background: #FFBD00');
    
    rerender(<PremiumButton variant="outline">Outline</PremiumButton>);
    button = screen.getByText('Outline');
    expect(button).toHaveStyle('background: transparent');
    expect(button).toHaveStyle('border: 2px solid #4A3AFF');
    
    rerender(<PremiumButton variant="ghost">Ghost</PremiumButton>);
    button = screen.getByText('Ghost');
    expect(button).toHaveStyle('background: transparent');
    
    rerender(<PremiumButton variant="text">Text</PremiumButton>);
    button = screen.getByText('Text');
    expect(button).toHaveStyle('background: transparent');
  });

  test('applies different sizes correctly', () => {
    const { rerender } = render(<PremiumButton size="sm">Small</PremiumButton>);
    
    let button = screen.getByText('Small');
    expect(button).toHaveStyle('padding: 0.4rem 0.8rem');
    expect(button).toHaveStyle('font-size: 0.875rem');
    expect(button).toHaveStyle('min-height: 36px');
    
    rerender(<PremiumButton size="md">Medium</PremiumButton>);
    button = screen.getByText('Medium');
    expect(button).toHaveStyle('padding: 0.625rem 1.25rem');
    expect(button).toHaveStyle('font-size: 0.9375rem');
    expect(button).toHaveStyle('min-height: 44px');
    
    rerender(<PremiumButton size="lg">Large</PremiumButton>);
    button = screen.getByText('Large');
    expect(button).toHaveStyle('padding: 0.75rem 1.5rem');
    expect(button).toHaveStyle('font-size: 1rem');
    expect(button).toHaveStyle('min-height: 52px');
  });

  test('applies fullWidth prop correctly', () => {
    render(<PremiumButton fullWidth>Full Width</PremiumButton>);
    
    const button = screen.getByText('Full Width');
    expect(button).toHaveStyle('width: 100%');
  });

  test('applies disabled state correctly', () => {
    const onClickMock = jest.fn();
    render(<PremiumButton disabled onClick={onClickMock}>Disabled</PremiumButton>);
    
    const button = screen.getByText('Disabled');
    expect(button).toBeDisabled();
    expect(button).toHaveStyle('opacity: 0.6');
    expect(button).toHaveStyle('cursor: not-allowed');
    
    fireEvent.click(button);
    expect(onClickMock).not.toHaveBeenCalled();
  });

  test('applies loading state correctly', () => {
    const onClickMock = jest.fn();
    render(<PremiumButton loading onClick={onClickMock}>Loading</PremiumButton>);
    
    const button = screen.getByText('Loading');
    expect(button).toBeDisabled();
    
    // Should have loading spinner
    const spinner = button.querySelector('.loading-spinner');
    expect(spinner).toBeInTheDocument();
    
    fireEvent.click(button);
    expect(onClickMock).not.toHaveBeenCalled();
  });

  test('displays icon correctly', () => {
    const icon = <span data-testid="test-icon">🎯</span>;
    render(<PremiumButton icon={icon}>With Icon</PremiumButton>);
    
    expect(screen.getByTestId('test-icon')).toBeInTheDocument();
    expect(screen.getByText('With Icon')).toBeInTheDocument();
  });

  test('displays only icon when no children', () => {
    const icon = <span data-testid="test-icon">🎯</span>;
    render(<PremiumButton icon={icon} />);
    
    const iconElement = screen.getByTestId('test-icon');
    expect(iconElement).toBeInTheDocument();
    expect(iconElement.parentElement).toHaveStyle('margin-right: 0px');
  });

  test('applies pulse animation when pulse prop is true', () => {
    render(<PremiumButton pulse>Pulse</PremiumButton>);
    
    const button = screen.getByText('Pulse');
    expect(button).toHaveClass('pulse');
  });

  test('applies gradient background when gradient prop is true', () => {
    const { rerender } = render(<PremiumButton variant="primary" gradient>Primary Gradient</PremiumButton>);
    
    let button = screen.getByText('Primary Gradient');
    expect(button).toHaveStyle('background: linear-gradient(135deg, #4A3AFF 0%, #842FE8 100%)');
    
    rerender(<PremiumButton variant="secondary" gradient>Secondary Gradient</PremiumButton>);
    button = screen.getByText('Secondary Gradient');
    expect(button).toHaveStyle('background: linear-gradient(135deg, #FF4E50 0%, #F9D423 100%)');
  });

  test('applies custom className', () => {
    render(<PremiumButton className="custom-button">Custom</PremiumButton>);
    
    const button = screen.getByText('Custom');
    expect(button).toHaveClass('premium-button');
    expect(button).toHaveClass('custom-button');
  });

  test('handles different button types', () => {
    const { rerender } = render(<PremiumButton type="submit">Submit</PremiumButton>);
    
    let button = screen.getByText('Submit');
    expect(button).toHaveAttribute('type', 'submit');
    
    rerender(<PremiumButton type="reset">Reset</PremiumButton>);
    button = screen.getByText('Reset');
    expect(button).toHaveAttribute('type', 'reset');
  });

  test('handles hover effects', () => {
    render(<PremiumButton variant="primary">Hover me</PremiumButton>);
    
    const button = screen.getByText('Hover me');
    
    fireEvent.mouseEnter(button);
    expect(button).toHaveStyle('transform: translateY(-2px)');
    expect(button).toHaveStyle('box-shadow: 0 4px 8px rgba(0,0,0,0.1)');
    
    fireEvent.mouseLeave(button);
    expect(button).toHaveStyle('transform: ');
    expect(button).toHaveStyle('box-shadow: ');
  });

  test('handles hover effects for outline variant', () => {
    render(<PremiumButton variant="outline">Outline Hover</PremiumButton>);
    
    const button = screen.getByText('Outline Hover');
    
    fireEvent.mouseEnter(button);
    expect(button).toHaveStyle('background: #4A3AFF');
    expect(button).toHaveStyle('color: #FFFFFF');
    
    fireEvent.mouseLeave(button);
    expect(button).toHaveStyle('background: transparent');
    expect(button).toHaveStyle('color: #4A3AFF');
  });

  test('handles hover effects for ghost variant', () => {
    render(<PremiumButton variant="ghost">Ghost Hover</PremiumButton>);
    
    const button = screen.getByText('Ghost Hover');
    
    fireEvent.mouseEnter(button);
    expect(button).toHaveStyle('background: rgba(74, 58, 255, 0.1)');
    
    fireEvent.mouseLeave(button);
    expect(button).toHaveStyle('background: transparent');
  });

  test('does not trigger hover effects when disabled', () => {
    render(<PremiumButton disabled>Disabled Hover</PremiumButton>);
    
    const button = screen.getByText('Disabled Hover');
    
    fireEvent.mouseEnter(button);
    expect(button).not.toHaveStyle('transform: translateY(-2px)');
    
    fireEvent.mouseLeave(button);
    expect(button).not.toHaveStyle('transform: translateY(-2px)');
  });

  test('passes through additional props', () => {
    render(<PremiumButton data-testid="custom-button" aria-label="Custom button">Test</PremiumButton>);
    
    const button = screen.getByTestId('custom-button');
    expect(button).toHaveAttribute('aria-label', 'Custom button');
  });

  test('shows loading spinner without children text', () => {
    const { rerender } = render(<PremiumButton loading>Loading Text</PremiumButton>);
    
    let button = screen.getByText('Loading Text');
    let spinner = button.querySelector('.loading-spinner');
    expect(spinner).toHaveStyle('margin-right: 8px');
    
    rerender(<PremiumButton loading />);
    button = screen.getByRole('button');
    spinner = button.querySelector('.loading-spinner');
    expect(spinner).toHaveStyle('margin-right: 0px');
  });

  test('handles gradient restoration on mouse leave', () => {
    render(<PremiumButton variant="primary" gradient>Gradient Hover</PremiumButton>);
    
    const button = screen.getByText('Gradient Hover');
    
    fireEvent.mouseEnter(button);
    expect(button).toHaveStyle('background: #6B5AFF');
    
    fireEvent.mouseLeave(button);
    expect(button).toHaveStyle('background: linear-gradient(135deg, #4A3AFF 0%, #842FE8 100%)');
  });

  test('handles secondary gradient restoration on mouse leave', () => {
    render(<PremiumButton variant="secondary" gradient>Secondary Gradient</PremiumButton>);
    
    const button = screen.getByText('Secondary Gradient');
    
    fireEvent.mouseEnter(button);
    expect(button).toHaveStyle('background: #FF7470');
    
    fireEvent.mouseLeave(button);
    expect(button).toHaveStyle('background: linear-gradient(135deg, #FF4E50 0%, #F9D423 100%)');
  });
});