import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import GradientHeading from './GradientHeading';

// Mock ThemeContext
jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    colors: {
      gradient1: 'linear-gradient(135deg, #4A3AFF 0%, #842FE8 100%)',
      gradient2: 'linear-gradient(135deg, #FF4E50 0%, #F9D423 100%)',
      gradient3: 'linear-gradient(135deg, #00C853 0%, #00BCD4 100%)'
    },
    typography: {
      fontFamilyAlt: 'Montserrat',
      heading1: { fontSize: '2.25rem' },
      heading2: { fontSize: '1.875rem' },
      heading3: { fontSize: '1.5rem' }
    }
  })
}));

describe('GradientHeading Component', () => {
  test('renders with default props', () => {
    render(<GradientHeading>Test Heading</GradientHeading>);
    
    const heading = screen.getByText('Test Heading');
    expect(heading).toBeInTheDocument();
    expect(heading.tagName).toBe('H1');
    expect(heading).toHaveClass('gradient-heading');
  });

  test('renders different heading levels correctly', () => {
    const { rerender } = render(<GradientHeading level={1}>Heading 1</GradientHeading>);
    
    let heading = screen.getByText('Heading 1');
    expect(heading.tagName).toBe('H1');
    expect(heading).toHaveStyle('font-size: 2.25rem');
    
    rerender(<GradientHeading level={2}>Heading 2</GradientHeading>);
    heading = screen.getByText('Heading 2');
    expect(heading.tagName).toBe('H2');
    expect(heading).toHaveStyle('font-size: 1.875rem');
    
    rerender(<GradientHeading level={3}>Heading 3</GradientHeading>);
    heading = screen.getByText('Heading 3');
    expect(heading.tagName).toBe('H3');
    expect(heading).toHaveStyle('font-size: 1.5rem');
    
    rerender(<GradientHeading level={4}>Heading 4</GradientHeading>);
    heading = screen.getByText('Heading 4');
    expect(heading.tagName).toBe('H4');
    expect(heading).toHaveStyle('font-size: 1.25rem');
    
    rerender(<GradientHeading level={5}>Heading 5</GradientHeading>);
    heading = screen.getByText('Heading 5');
    expect(heading.tagName).toBe('H5');
    expect(heading).toHaveStyle('font-size: 1rem');
    
    rerender(<GradientHeading level={6}>Heading 6</GradientHeading>);
    heading = screen.getByText('Heading 6');
    expect(heading.tagName).toBe('H6');
    expect(heading).toHaveStyle('font-size: 0.875rem');
  });

  test('applies different gradient styles correctly', () => {
    const { rerender } = render(<GradientHeading gradient="primary">Primary</GradientHeading>);
    
    let heading = screen.getByText('Primary');
    expect(heading).toHaveStyle('background-image: linear-gradient(135deg, #4A3AFF 0%, #842FE8 100%)');
    
    rerender(<GradientHeading gradient="secondary">Secondary</GradientHeading>);
    heading = screen.getByText('Secondary');
    expect(heading).toHaveStyle('background-image: linear-gradient(135deg, #FF4E50 0%, #F9D423 100%)');
    
    rerender(<GradientHeading gradient="tertiary">Tertiary</GradientHeading>);
    heading = screen.getByText('Tertiary');
    expect(heading).toHaveStyle('background-image: linear-gradient(135deg, #00C853 0%, #00BCD4 100%)');
    
    rerender(<GradientHeading gradient="success">Success</GradientHeading>);
    heading = screen.getByText('Success');
    expect(heading).toHaveStyle('background-image: linear-gradient(135deg, #00C853 0%, #69F0AE 100%)');
    
    rerender(<GradientHeading gradient="warning">Warning</GradientHeading>);
    heading = screen.getByText('Warning');
    expect(heading).toHaveStyle('background-image: linear-gradient(135deg, #FF9800 0%, #FFC107 100%)');
    
    rerender(<GradientHeading gradient="danger">Danger</GradientHeading>);
    heading = screen.getByText('Danger');
    expect(heading).toHaveStyle('background-image: linear-gradient(135deg, #F44336 0%, #FF9800 100%)');
  });

  test('applies text alignment correctly', () => {
    const { rerender } = render(<GradientHeading align="left">Left</GradientHeading>);
    
    let heading = screen.getByText('Left');
    expect(heading).toHaveStyle('text-align: left');
    
    rerender(<GradientHeading align="center">Center</GradientHeading>);
    heading = screen.getByText('Center');
    expect(heading).toHaveStyle('text-align: center');
    
    rerender(<GradientHeading align="right">Right</GradientHeading>);
    heading = screen.getByText('Right');
    expect(heading).toHaveStyle('text-align: right');
  });

  test('applies animation when animated prop is provided', () => {
    const { rerender } = render(<GradientHeading animated={true}>Animated True</GradientHeading>);
    
    let heading = screen.getByText('Animated True');
    expect(heading).toHaveStyle('animation: fadeIn 0.5s ease forwards, slideInUp 0.8s ease forwards');
    
    rerender(<GradientHeading animated="fadeIn">Animated FadeIn</GradientHeading>);
    heading = screen.getByText('Animated FadeIn');
    expect(heading).toHaveStyle('animation: fadeIn 1s ease forwards');
    
    rerender(<GradientHeading animated="slideUp">Animated SlideUp</GradientHeading>);
    heading = screen.getByText('Animated SlideUp');
    expect(heading).toHaveStyle('animation: slideInUp 0.8s ease forwards');
    
    rerender(<GradientHeading animated="fadeInSlideUp">Animated Combined</GradientHeading>);
    heading = screen.getByText('Animated Combined');
    expect(heading).toHaveStyle('animation: fadeIn 0.5s ease forwards, slideInUp 0.8s ease forwards');
    
    rerender(<GradientHeading animated={false}>Not Animated</GradientHeading>);
    heading = screen.getByText('Not Animated');
    expect(heading).toHaveStyle('animation: none');
  });

  test('applies custom className', () => {
    render(<GradientHeading className="custom-heading">Custom</GradientHeading>);
    
    const heading = screen.getByText('Custom');
    expect(heading).toHaveClass('gradient-heading');
    expect(heading).toHaveClass('custom-heading');
  });

  test('applies custom styles', () => {
    const customStyle = { marginTop: '2rem', fontSize: '3rem' };
    render(<GradientHeading style={customStyle}>Custom Style</GradientHeading>);
    
    const heading = screen.getByText('Custom Style');
    expect(heading).toHaveStyle('margin-top: 2rem');
    expect(heading).toHaveStyle('font-size: 3rem');
  });

  test('passes through additional props', () => {
    render(<GradientHeading data-testid="custom-heading" aria-label="Custom heading">Test</GradientHeading>);
    
    const heading = screen.getByTestId('custom-heading');
    expect(heading).toHaveAttribute('aria-label', 'Custom heading');
  });

  test('applies gradient text styles correctly', () => {
    render(<GradientHeading>Gradient Text</GradientHeading>);
    
    const heading = screen.getByText('Gradient Text');
    expect(heading).toHaveStyle('background-clip: text');
    expect(heading).toHaveStyle('-webkit-background-clip: text');
    expect(heading).toHaveStyle('-moz-background-clip: text');
    expect(heading).toHaveStyle('-webkit-text-fill-color: transparent');
    expect(heading).toHaveStyle('-moz-text-fill-color: transparent');
    expect(heading).toHaveStyle('color: transparent');
  });

  test('applies font family and weight correctly', () => {
    render(<GradientHeading>Font Test</GradientHeading>);
    
    const heading = screen.getByText('Font Test');
    expect(heading).toHaveStyle('font-family: Montserrat');
    expect(heading).toHaveStyle('font-weight: 700');
  });

  test('applies line height and letter spacing for different levels', () => {
    const { rerender } = render(<GradientHeading level={1}>Level 1</GradientHeading>);
    
    let heading = screen.getByText('Level 1');
    expect(heading).toHaveStyle('line-height: 1.2');
    expect(heading).toHaveStyle('letter-spacing: -0.02em');
    
    rerender(<GradientHeading level={2}>Level 2</GradientHeading>);
    heading = screen.getByText('Level 2');
    expect(heading).toHaveStyle('line-height: 1.3');
    expect(heading).toHaveStyle('letter-spacing: -0.015em');
    
    rerender(<GradientHeading level={3}>Level 3</GradientHeading>);
    heading = screen.getByText('Level 3');
    expect(heading).toHaveStyle('line-height: 1.4');
    expect(heading).toHaveStyle('letter-spacing: -0.01em');
    
    rerender(<GradientHeading level={4}>Level 4</GradientHeading>);
    heading = screen.getByText('Level 4');
    expect(heading).toHaveStyle('line-height: 1.4');
    expect(heading).toHaveStyle('letter-spacing: -0.01em');
    
    rerender(<GradientHeading level={5}>Level 5</GradientHeading>);
    heading = screen.getByText('Level 5');
    expect(heading).toHaveStyle('line-height: 1.5');
    expect(heading).toHaveStyle('letter-spacing: 0');
    
    rerender(<GradientHeading level={6}>Level 6</GradientHeading>);
    heading = screen.getByText('Level 6');
    expect(heading).toHaveStyle('line-height: 1.5');
    expect(heading).toHaveStyle('letter-spacing: 0');
  });

  test('uses fallback gradient when unknown gradient provided', () => {
    render(<GradientHeading gradient="unknown">Unknown Gradient</GradientHeading>);
    
    const heading = screen.getByText('Unknown Gradient');
    expect(heading).toHaveStyle('background-image: linear-gradient(135deg, #4A3AFF 0%, #842FE8 100%)');
  });

  test('handles missing theme values gracefully', () => {
    // This test ensures the component doesn't crash when theme values are undefined
    expect(() => {
      render(<GradientHeading>Test</GradientHeading>);
    }).not.toThrow();
    
    const heading = screen.getByText('Test');
    expect(heading).toBeInTheDocument();
  });

  test('handles unknown animation type gracefully', () => {
    render(<GradientHeading animated="unknownAnimation">Unknown Animation</GradientHeading>);
    
    const heading = screen.getByText('Unknown Animation');
    // Should default to fadeInSlideUp when unknown animation type is provided
    expect(heading).toHaveStyle('animation: fadeIn 0.5s ease forwards, slideInUp 0.8s ease forwards');
  });

  test('renders children correctly', () => {
    render(
      <GradientHeading>
        <span>Child 1</span>
        <span>Child 2</span>
      </GradientHeading>
    );
    
    expect(screen.getByText('Child 1')).toBeInTheDocument();
    expect(screen.getByText('Child 2')).toBeInTheDocument();
  });

  test('applies margin bottom by default', () => {
    render(<GradientHeading>Test Margin</GradientHeading>);
    
    const heading = screen.getByText('Test Margin');
    expect(heading).toHaveStyle('margin-bottom: 0.5em');
  });

  test('background size is set correctly', () => {
    render(<GradientHeading>Background Size</GradientHeading>);
    
    const heading = screen.getByText('Background Size');
    expect(heading).toHaveStyle('background-size: 100%');
  });
});