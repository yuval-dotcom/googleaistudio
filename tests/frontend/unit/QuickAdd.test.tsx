import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QuickAdd } from '../../../views/QuickAdd';
import type { Property } from '../../../types';

const property: Property = {
  id: 'asset-1',
  userId: 'user-1',
  address: 'Family Office Asset',
  country: 'Israel',
  type: 'Commercial',
  currency: 'NIS',
  purchasePrice: 100,
  marketValue: 100,
  incomeTaxRate: 0,
  propertyTaxRate: 0,
};

describe('QuickAdd', () => {
  it('saves a free-text reason as transaction notes', async () => {
    const service = {
      addTransaction: vi.fn().mockResolvedValue({ id: 'tx-1' }),
    };

    render(
      <QuickAdd
        properties={[property]}
        service={service}
        onComplete={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    fireEvent.change(screen.getByLabelText('Reason / Notes'), {
      target: { value: 'Paid by partner and needs reimbursement' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save transaction/i }));

    await waitFor(() => expect(service.addTransaction).toHaveBeenCalledTimes(1));
    expect(service.addTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 123,
        category: 'Rent',
        notes: 'Paid by partner and needs reimbursement',
        propertyId: 'asset-1',
        type: 'income',
      }),
    );
  });
});
