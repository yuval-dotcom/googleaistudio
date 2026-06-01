import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PropertyEditor } from '../../../views/PropertyEditor';

describe('PropertyEditor', () => {
  it('calculates purchase price in NIS from purchase price and purchase FX rate', async () => {
    const service = {
      getCompanies: vi.fn().mockResolvedValue([]),
      addProperty: vi.fn().mockResolvedValue({ id: 'asset-1' }),
    };
    const onSave = vi.fn();

    render(
      <PropertyEditor
        onSave={onSave}
        onCancel={vi.fn()}
        lang="en"
        service={service}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('Address'), { target: { value: 'Berlin Asset' } });
    fireEvent.change(screen.getByLabelText('Purchase Price'), { target: { value: '200' } });
    fireEvent.change(screen.getByLabelText('Purchase FX Rate'), { target: { value: '4.5' } });

    expect(screen.getByLabelText('Calculated purchase price in NIS')).toHaveValue(900);

    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    await waitFor(() => expect(service.addProperty).toHaveBeenCalledTimes(1));
    const payload = service.addProperty.mock.calls[0][0];
    expect(payload.purchasePrice).toBe(200);
    expect(payload.purchaseExchangeRate).toBe(4.5);
    expect(payload.purchasePriceNIS).toBe(900);
  });
});
