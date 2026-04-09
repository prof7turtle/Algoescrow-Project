import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useWallet } from '@txnlab/use-wallet-react';
import { addShippingDetails, listEscrowsByAddress, type EscrowRecord } from '../lib/escrowApi';

const stateStyles: Record<EscrowRecord['state'], string> = {
  CREATED: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  FUNDED: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40',
  COMPLETED: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  DISPUTED: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
  REFUNDED: 'bg-slate-400/20 text-slate-100 border-slate-300/40',
  EXPIRED: 'bg-zinc-500/20 text-zinc-200 border-zinc-300/40',
};

const transactionRoleStyles: Record<'BUYER' | 'SELLER' | 'BROKER', string> = {
  BUYER: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40',
  SELLER: 'bg-violet-500/20 text-violet-200 border-violet-400/40',
  BROKER: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40',
};

const truncateAddress = (value: string) => {
  if (!value) return '-';
  if (value.length <= 16) return value;
  return `${value.slice(0, 8)}...${value.slice(-8)}`;
};

const formatAmount = (escrow: EscrowRecord) => {
  if (escrow.currency === 'ALGO') {
    const algo = Number(escrow.amount || 0) / 1_000_000;
    return `${algo.toLocaleString(undefined, { maximumFractionDigits: 6 })} ALGO`;
  }
  return `${Number(escrow.amount || 0).toLocaleString()} ${escrow.currency}`;
};

const MyEscrows = () => {
  const { activeAddress } = useWallet();
  const [escrows, setEscrows] = useState<EscrowRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'ALL' | 'BUYER' | 'SELLER' | 'BROKER'>('ALL');
  const [shippingFormByEscrow, setShippingFormByEscrow] = useState<Record<string, { carrier: string; trackingNumber: string; notes: string }>>({});
  const [shippingBusyEscrow, setShippingBusyEscrow] = useState('');

  const address = useMemo(() => String(activeAddress || '').trim(), [activeAddress]);

  const loadEscrows = async () => {
    if (!address) {
      setEscrows([]);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const list = await listEscrowsByAddress(address);
      setEscrows(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load your escrows');
      setEscrows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEscrows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);

  const submitShipping = async (escrowId: string) => {
    if (!address) return;
    const form = shippingFormByEscrow[escrowId] || { carrier: '', trackingNumber: '', notes: '' };
    if (!form.carrier.trim() || !form.trackingNumber.trim()) {
      setError('Carrier and tracking number are required to add shipping details.');
      return;
    }
    setShippingBusyEscrow(escrowId);
    setError('');
    try {
      await addShippingDetails(escrowId, {
        actor: address,
        carrier: form.carrier.trim(),
        trackingNumber: form.trackingNumber.trim(),
        notes: form.notes.trim(),
      });
      await loadEscrows();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add shipping details');
    } finally {
      setShippingBusyEscrow('');
    }
  };

  const visibleEscrows = useMemo(() => {
    if (tab === 'ALL') return escrows;
    return escrows.filter((escrow) => String(escrow.transactionRole || 'SELLER') === tab);
  }, [escrows, tab]);

  return (
    <section className="min-h-screen bg-[#0a0a0c] px-6 pb-20 pt-8 text-white">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 rounded-2xl border border-white/10 bg-linear-to-br from-[#171720] via-[#121219] to-[#0d0d12] p-6 shadow-2xl">
          <p className="text-xs uppercase tracking-[0.22em] text-white/50">Transaction History</p>
          <h1 className="mt-2 font-['Outfit'] text-3xl font-extrabold">My Transactions</h1>
          <p className="mt-2 text-sm text-white/60">Track buying, selling, brokering, and escrow lifecycle activity.</p>
        </header>

        <div className="mb-5 flex flex-wrap gap-2">
          {(['ALL', 'BUYER', 'SELLER', 'BROKER'] as const).map((candidate) => (
            <button
              key={candidate}
              onClick={() => setTab(candidate)}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                tab === candidate
                  ? 'border-[#a855f7]/50 bg-[#a855f7]/20 text-white'
                  : 'border-white/15 bg-white/5 text-white/70 hover:bg-white/10'
              }`}
            >
              {candidate === 'ALL' ? 'All' : candidate.charAt(0) + candidate.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        {!address && (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-5 text-amber-100">
            Connect your wallet to view your escrows.
          </div>
        )}

        {address && (
          <div className="mb-5 rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-widest text-white/50">Active Wallet</p>
            <p className="mt-1 text-sm font-mono text-white">{address}</p>
          </div>
        )}

        {loading && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-white/75">Loading escrows...</div>
        )}

        {!loading && !!error && (
          <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-6 text-rose-100">
            {error}
          </div>
        )}

        {!loading && !error && address && visibleEscrows.length === 0 && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-white/70">
            No transactions found for this filter.
          </div>
        )}

        {!loading && !error && visibleEscrows.length > 0 && (
          <div className="space-y-4">
            {visibleEscrows.map((escrow) => (
              <article key={escrow._id || escrow.escrowId} className="rounded-2xl border border-white/10 bg-[#11111a] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-white/60">{escrow.itemName || 'Untitled Escrow'}</p>
                    <p className="mt-1 text-lg font-bold text-white">{escrow.escrowId}</p>
                  </div>
                  <div className="flex gap-2">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${transactionRoleStyles[String(escrow.transactionRole || 'SELLER') as 'BUYER' | 'SELLER' | 'BROKER']}`}>
                      {String(escrow.transactionRole || 'SELLER')}
                    </span>
                    <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${stateStyles[escrow.state]}`}>
                      {escrow.requestStatus || escrow.state}
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 text-sm text-white/80 md:grid-cols-4">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-white/50">Type</p>
                    <p className="mt-1">{escrow.escrowType}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-widest text-white/50">Amount</p>
                    <p className="mt-1">{formatAmount(escrow)}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-widest text-white/50">Buyer</p>
                    <p className="mt-1">{truncateAddress(escrow.buyerAddress)}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-widest text-white/50">Seller</p>
                    <p className="mt-1">{truncateAddress(escrow.sellerAddress)}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-widest text-white/50">Shipping</p>
                    <p className="mt-1">{escrow.shippingDetails?.trackingNumber || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-widest text-white/50">Order Confirmation</p>
                    <p className="mt-1">{escrow.orderConfirmation?.message || '-'}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    to={`/escrow/${escrow.escrowId}`}
                    className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-cyan-400"
                  >
                    Open Escrow
                  </Link>
                </div>

                {escrow.state === 'FUNDED' && String(escrow.transactionRole || 'SELLER') !== 'BUYER' && (
                  <div className="mt-4 rounded-xl border border-white/10 bg-black/25 p-4">
                    <p className="text-xs uppercase tracking-widest text-white/50">Seller Shipping Details</p>
                    <div className="mt-3 grid gap-3 md:grid-cols-3">
                      <input
                        className="rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none"
                        placeholder="Carrier"
                        value={shippingFormByEscrow[escrow.escrowId]?.carrier || ''}
                        onChange={(event) =>
                          setShippingFormByEscrow((prev) => ({
                            ...prev,
                            [escrow.escrowId]: {
                              carrier: event.target.value,
                              trackingNumber: prev[escrow.escrowId]?.trackingNumber || '',
                              notes: prev[escrow.escrowId]?.notes || '',
                            },
                          }))
                        }
                      />
                      <input
                        className="rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none"
                        placeholder="Tracking number"
                        value={shippingFormByEscrow[escrow.escrowId]?.trackingNumber || ''}
                        onChange={(event) =>
                          setShippingFormByEscrow((prev) => ({
                            ...prev,
                            [escrow.escrowId]: {
                              carrier: prev[escrow.escrowId]?.carrier || '',
                              trackingNumber: event.target.value,
                              notes: prev[escrow.escrowId]?.notes || '',
                            },
                          }))
                        }
                      />
                      <input
                        className="rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none"
                        placeholder="Notes (optional)"
                        value={shippingFormByEscrow[escrow.escrowId]?.notes || ''}
                        onChange={(event) =>
                          setShippingFormByEscrow((prev) => ({
                            ...prev,
                            [escrow.escrowId]: {
                              carrier: prev[escrow.escrowId]?.carrier || '',
                              trackingNumber: prev[escrow.escrowId]?.trackingNumber || '',
                              notes: event.target.value,
                            },
                          }))
                        }
                      />
                    </div>
                    <button
                      onClick={() => void submitShipping(escrow.escrowId)}
                      disabled={shippingBusyEscrow === escrow.escrowId}
                      className="mt-3 rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-60"
                    >
                      {shippingBusyEscrow === escrow.escrowId ? 'Saving...' : 'Save Shipping'}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default MyEscrows;
