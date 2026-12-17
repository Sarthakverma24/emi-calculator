import { EmiCalculator } from './components/EmiCalculator';

export function App() {
  return (
    <main className="page">
      <EmiCalculator />
      <p className="page__note">
        EMI = P · r · (1 + r)<sup>n</sup> / ((1 + r)<sup>n</sup> − 1), where r is the monthly rate
        and n the number of monthly instalments.
      </p>
    </main>
  );
}
