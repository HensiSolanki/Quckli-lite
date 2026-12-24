import { CalculatorApp } from '@/components/calculator-app';

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-5 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">
            Quckli-lite
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Borrowing power
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 sm:text-base">
            Compare how much three lenders will lend the same client, using each
            lender&apos;s own rules.
          </p>
        </div>
      </header>
      <CalculatorApp />
    </main>
  );
}
