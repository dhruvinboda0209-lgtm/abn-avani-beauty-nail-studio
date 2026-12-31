import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BrandLogo } from '@/components/brand/BrandLogo';

describe('BrandLogo', () => {
  it('renders the official logo uncropped with 1:1 square proportions', () => {
    render(<BrandLogo size="lg" showWordmark />);

    const img = screen.getByRole('img', {
      name: /ABN – Avani Beauty and Nail Studio official logo/i,
    });
    expect(img).toBeInTheDocument();
    expect(img.getAttribute('width')).toBe(img.getAttribute('height'));
    expect(img).toHaveClass('object-contain');
    expect(screen.getByText('ABN')).toBeInTheDocument();
    expect(screen.getByText(/Avani Beauty & Nail Studio/i)).toBeInTheDocument();
  });
});
