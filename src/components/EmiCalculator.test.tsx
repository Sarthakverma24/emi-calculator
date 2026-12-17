import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EmiCalculator } from './EmiCalculator';

const setup = (props: Parameters<typeof EmiCalculator>[0] = {}) => {
  const user = userEvent.setup();
  render(<EmiCalculator {...props} />);
  return {
    user,
    amount: screen.getByLabelText('Loan amount') as HTMLInputElement,
    rate: screen.getByLabelText('Interest rate (per year)') as HTMLInputElement,
    tenure: screen.getByLabelText('Loan tenure') as HTMLInputElement,
  };
};

const retype = async (user: ReturnType<typeof userEvent.setup>, el: HTMLElement, text: string) => {
  await user.clear(el);
  if (text) await user.type(el, text);
};

// Use en-US/USD in these tests so expected strings are easy to read.
const usd = { locale: 'en-US', currency: 'USD' };

describe('<EmiCalculator />', () => {
  it('renders defaults and a result straight away', () => {
    const { amount, rate, tenure } = setup(usd);
    expect(amount).toHaveValue('1000000');
    expect(rate).toHaveValue('9');
    expect(tenure).toHaveValue('5');
    expect(screen.getByTestId('emi-value')).toHaveTextContent('$20,758.36');
    expect(screen.getByTestId('interest-value')).toHaveTextContent('$245,501.31');
    expect(screen.getByTestId('total-value')).toHaveTextContent('$1,245,501.31');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('recalculates as the user types', async () => {
    const { user, amount, rate, tenure } = setup({
      ...usd,
      defaultValues: { amount: 1, rate: 1, tenure: 1 },
      limits: { minAmount: 1 },
    });
    await retype(user, amount, '1000000');
    await retype(user, rate, '10');
    await retype(user, tenure, '10');
    expect(screen.getByTestId('emi-value')).toHaveTextContent('$13,215.07');
    expect(screen.getByTestId('interest-value')).toHaveTextContent('$585,808.84');
  });

  it('accepts thousands separators in the amount', async () => {
    const { user, amount } = setup(usd);
    await retype(user, amount, '10,00,000');
    expect(screen.getByTestId('emi-value')).toHaveTextContent('$20,758.36');
  });

  it('shows an error and hides results for an empty amount', async () => {
    const { user, amount } = setup(usd);
    await retype(user, amount, '');
    expect(screen.getByRole('alert')).toHaveTextContent(/enter the amount/i);
    expect(amount).toHaveAttribute('aria-invalid', 'true');
    expect(amount).toHaveAccessibleDescription(/enter the amount/i);
    expect(screen.queryByTestId('emi-value')).not.toBeInTheDocument();
    expect(screen.getByText(/enter a valid loan amount/i)).toBeInTheDocument();
  });

  it.each([
    ['Loan amount', 'abc', /valid number/i],
    ['Loan amount', '5', /between/i],
    ['Interest rate (per year)', '-3', /negative/i],
    ['Interest rate (per year)', '99', /between 0% and 50%/],
    ['Loan tenure', '0', /between/i],
    ['Loan tenure', '2.55', /whole number of months/i],
  ])('flags %s = %j', async (label, text, message) => {
    const user = userEvent.setup();
    render(<EmiCalculator {...usd} />);
    await retype(user, screen.getByLabelText(label), text);
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByTestId('emi-value')).not.toBeInTheDocument();
  });

  it('only shows errors once a field has been touched', async () => {
    const { user, amount } = setup({ ...usd, defaultValues: { amount: 5 } });
    // Invalid default, but nothing has been touched yet.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(amount);
    await user.tab();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('recovers when the input is corrected', async () => {
    const { user, amount } = setup(usd);
    await retype(user, amount, 'oops');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await retype(user, amount, '250000');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('emi-value')).toBeInTheDocument();
  });

  it('supports a 0% loan', async () => {
    const { user, rate } = setup({ ...usd, defaultValues: { amount: 120000, tenure: 1 } });
    await retype(user, rate, '0');
    expect(screen.getByTestId('emi-value')).toHaveTextContent('$10,000.00');
    expect(screen.getByTestId('interest-value')).toHaveTextContent('$0.00');
  });

  it('keeps the same loan when switching the tenure unit', async () => {
    const { user, tenure } = setup(usd);
    const before = screen.getByTestId('emi-value').textContent;
    await user.click(screen.getByRole('button', { name: 'Months' }));
    expect(tenure).toHaveValue('60');
    expect(screen.getByTestId('emi-value').textContent).toBe(before);
    await user.click(screen.getByRole('button', { name: 'Years' }));
    expect(tenure).toHaveValue('5');
  });

  it('keeps the slider and text box in sync', () => {
    setup(usd);
    const slider = screen.getByLabelText('Interest rate (per year) slider');
    expect(slider).toHaveValue('9');
  });

  it('updates the text box and result when the slider moves', () => {
    const { amount } = setup(usd);
    // jsdom has no native arrow-key handling for range inputs, so dispatch the change directly.
    fireEvent.change(screen.getByLabelText('Loan amount slider'), { target: { value: '2000000' } });
    expect(amount).toHaveValue('2000000');
    expect(screen.getByTestId('emi-value')).toHaveTextContent('$41,516.71');
  });

  it('resets to the defaults', async () => {
    const { user, amount } = setup(usd);
    await retype(user, amount, 'junk');
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(amount).toHaveValue('1000000');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('reports results through onResult, and null while invalid', async () => {
    const onResult = vi.fn();
    const { user, amount } = setup({ ...usd, onResult });
    expect(onResult).toHaveBeenLastCalledWith(
      expect.objectContaining({ principal: 1_000_000, months: 60 }),
    );
    await retype(user, amount, '');
    expect(onResult).toHaveBeenLastCalledWith(null);
  });

  it('reveals the amortization schedule on demand', async () => {
    const { user } = setup({ ...usd, defaultValues: { tenure: 2 } });
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    await user.click(screen.getByText('Amortization schedule'));
    const table = await screen.findByRole('table');
    // header + 2 yearly rows
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Monthly' }));
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(25);
    const lastRow = within(screen.getByRole('table')).getAllByRole('row').at(-1)!;
    expect(lastRow).toHaveTextContent('$0.00');
  });

  it('formats in the default locale (INR, Indian grouping)', () => {
    setup();
    expect(screen.getByTestId('total-value').textContent).toMatch(/₹\s?12,45,501\.31/);
  });
});
