import React from 'react';
import {
  X, CheckCircle2, Share2, HelpCircle, ArrowLeft,
  ArrowRight, Copy, Clock3, Wallet, ReceiptText
} from 'lucide-react';

const formatAmount = (amount) =>
  `₹${Number(amount || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  })}`;

const formatDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';

  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export default function ReceiptDetailModal({
  txn,
  onClose,
  onPayAgain,
  onViewHistory,
  onHelp
}) {
  if (!txn) return null;

  const isDebit = txn.type === 'DEBIT';
  const payeeVpa = txn.payeeVpa || txn.subtitle?.replace(/^Paid to\s*/, '') || '';
  const paymentSource = txn.paymentSource || 'ApexPay Wallet';
  const isSuccessful = (txn.status || 'SUCCESS').toUpperCase() === 'SUCCESS';

  const handleShare = async () => {
    const text = [
      'ApexPay payment receipt',
      `${isDebit ? 'Paid to' : 'Received'}: ${txn.title || 'Unknown'}`,
      `Amount: ${formatAmount(txn.amount)}`,
      `Status: ${isSuccessful ? 'Successful' : txn.status}`,
      `Reference: ${txn.refNo || txn.id || 'Unavailable'}`,
      `Date: ${formatDate(txn.date)}`
    ].join('\n');

    try {
      if (navigator.share) {
        await navigator.share({ title: 'ApexPay receipt', text });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        window.alert('Receipt details copied to clipboard.');
      } else {
        window.alert(text);
      }
    } catch (error) {
      if (error?.name !== 'AbortError') {
        console.warn('Unable to share receipt:', error);
      }
    }
  };

  const handleCopyReference = async () => {
    const reference = txn.refNo || txn.id || '';
    try {
      await navigator.clipboard.writeText(reference);
      window.alert('Reference number copied.');
    } catch {
      window.prompt('Copy transaction reference:', reference);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-white text-slate-900 animate-fadeIn">
      <div className="mx-auto flex h-full w-full max-w-md flex-col bg-white">
        {/* Receipt header */}
        <header className="flex shrink-0 items-center justify-between px-5 pb-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="rounded-full p-1 text-slate-800 hover:bg-slate-100"
            >
              <ArrowLeft className="h-7 w-7" />
            </button>
            <h1 className="truncate text-xl font-extrabold tracking-tight">
              {isSuccessful ? 'Payment Details' : 'Transaction Details'}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-4 text-sm font-bold text-blue-800">
            <button type="button" onClick={handleShare}>Share</button>
            <button type="button" onClick={onHelp}>Help</button>
          </div>
        </header>

        {/* Scrollable receipt */}
        <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-5">
          <section className="rounded-[1.6rem] border border-slate-200 bg-white px-5 py-6 shadow-sm">
            {/* Amount and status */}
            <div className="pb-6">
              <p className="mb-3 text-base font-bold text-slate-800">Amount</p>
              <div className="flex items-center gap-3">
                <h2 className="text-[2.65rem] font-extrabold leading-none tracking-tight">
                  {formatAmount(txn.amount)}
                </h2>
                {isSuccessful && (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white">
                    <CheckCircle2 className="h-7 w-7" />
                  </span>
                )}
              </div>
              <p className="mt-3 text-base text-slate-700">
                {isSuccessful ? 'Transaction completed successfully' : `Status: ${txn.status || 'Pending'}`}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-4 py-2 text-sm font-bold text-slate-800">
                  <span aria-hidden="true">🛍️</span>
                  {txn.category || (isDebit ? 'UPI Payment' : 'Wallet Credit')}
                </span>
                <span className="text-sm font-semibold text-blue-800">
                  Demo receipt
                </span>
              </div>
            </div>

            <div className="border-t border-slate-200 py-6">
              <p className="mb-4 text-base font-bold text-slate-800">
                {isDebit ? 'To' : 'From'}
              </p>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="break-words text-xl font-extrabold leading-tight">
                    {txn.title || 'ApexPay user'}
                  </h3>
                  {payeeVpa && (
                    <>
                      <p className="mt-3 text-sm text-slate-600">UPI ID:</p>
                      <p className="mt-1 break-all text-base leading-relaxed text-slate-800">
                        {payeeVpa}
                      </p>
                    </>
                  )}
                  <p className="mt-2 text-sm text-slate-600">
                    {isDebit ? 'Paid using' : 'Credited to'}
                  </p>
                  <p className="text-base font-semibold text-slate-800">
                    {paymentSource}
                  </p>
                </div>
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xl font-extrabold text-emerald-700">
                  {(txn.title || 'A').trim().charAt(0).toUpperCase()}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                {isDebit && onPayAgain && (
                  <button
                    type="button"
                    onClick={() => onPayAgain(txn)}
                    className="rounded-full border border-blue-800 px-5 py-2.5 text-sm font-semibold text-blue-900 transition hover:bg-blue-50"
                  >
                    Pay Again
                  </button>
                )}
                {onViewHistory && (
                  <button
                    type="button"
                    onClick={onViewHistory}
                    className="rounded-full border border-blue-800 px-5 py-2.5 text-sm font-semibold text-blue-900 transition hover:bg-blue-50"
                  >
                    View History
                  </button>
                )}
              </div>
            </div>

            <div className="border-t border-slate-200 py-6">
              <p className="mb-3 text-base font-bold text-slate-800">Payment details</p>
              <div className="space-y-4 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <span className="shrink-0 text-slate-500">Transaction ID</span>
                  <span className="break-all text-right font-semibold text-slate-800">{txn.id || 'Unavailable'}</span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="shrink-0 text-slate-500">UPI reference</span>
                  <span className="flex min-w-0 items-center gap-2 text-right font-semibold text-slate-800">
                    <span className="break-all">{txn.refNo || 'Unavailable'}</span>
                    {txn.refNo && (
                      <button
                        type="button"
                        onClick={handleCopyReference}
                        aria-label="Copy reference number"
                        className="shrink-0 rounded p-1 text-blue-800 hover:bg-blue-50"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    )}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="shrink-0 text-slate-500">Date & time</span>
                  <span className="text-right font-medium text-slate-800">{formatDate(txn.date)}</span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="shrink-0 text-slate-500">Status</span>
                  <span className={`font-bold ${isSuccessful ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {txn.status || 'SUCCESS'}
                  </span>
                </div>
                {txn.note && (
                  <div className="flex items-start justify-between gap-4">
                    <span className="shrink-0 text-slate-500">Note</span>
                    <span className="text-right font-medium text-slate-800">{txn.note}</span>
                  </div>
                )}
              </div>
            </div>
          </section>

          <p className="py-5 text-center text-[11px] font-semibold tracking-wide text-slate-400">
            APEXPAY · DEMO TRANSACTION RECEIPT
          </p>
        </main>

        {/* Persistent footer actions */}
        <footer className="flex shrink-0 gap-3 border-t border-slate-100 bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={handleShare}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-slate-100 px-4 py-3 text-sm font-bold text-slate-800 hover:bg-slate-200"
          >
            <Share2 className="h-4 w-4" />
            Share receipt
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-fintech-blue px-4 py-3 text-sm font-bold text-white hover:bg-[#00225e]"
          >
            Done
          </button>
        </footer>
      </div>
    </div>
  );
}
