import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useWallet } from '@txnlab/use-wallet-react';
import { createEscrow } from '../lib/escrowApi';

const toMicroAlgo = (algoAmount: string) => {
  const parsed = Number(algoAmount);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.max(1, Math.round(parsed * 1_000_000));
};

const StartTransaction = () => {
  const navigate = useNavigate();
  const { activeAddress } = useWallet();
  const [search] = useSearchParams();
  const role = useMemo(() => String(search.get('role') || 'selling'), [search]);
  const prefilledAmount = useMemo(() => String(search.get('amount') || ''), [search]);
  const prefilledAssetType = useMemo(() => String(search.get('assetType') || ''), [search]);
  const prefilledCurrency = useMemo(() => String(search.get('currency') || 'ALGO'), [search]);

  const [title, setTitle] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState(prefilledAssetType || 'software');
  const [itemDescription, setItemDescription] = useState('');
  const [priceAlgo, setPriceAlgo] = useState(prefilledAmount || '');
  const [currency, setCurrency] = useState(prefilledCurrency);
  const [buyerWalletAddress, setBuyerWalletAddress] = useState('');
  const [inspectionDays, setInspectionDays] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const roleValue = role === 'brokering' ? 'BROKER' : role === 'buying' ? 'BUYER' : 'SELLER';

  const submitRequest = async () => {
    if (!activeAddress) {
      setError('Connect your wallet first.');
      return;
    }
    if (!title.trim() || !itemName.trim()) {
      setError('Transaction title and item name are required.');
      return;
    }
    const amount = toMicroAlgo(priceAlgo);
    if (amount <= 0) {
      setError('Enter a valid ALGO amount.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const deadlineHours = Math.max(24, Number(inspectionDays || '1') * 24);
      const created = await createEscrow({
        sellerAddress: activeAddress,
        buyerAddress: buyerWalletAddress.trim() || undefined,
        transactionRole: roleValue,
        itemName: `${title.trim()} - ${itemName.trim()}`,
        itemCategory: itemCategory.trim(),
        itemDescription: itemDescription.trim(),
        escrowType: 'MARKETPLACE',
        amount,
        currency,
        deadlineHours,
        requirements: [],
      });

      if (!created.escrowId) {
        throw new Error('Failed to create transaction request');
      }

      navigate(`/marketplace/share/${created.escrowId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create transaction request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="min-h-screen bg-[#0a0a0c] px-6 pb-20 pt-8 text-white">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 rounded-2xl border border-white/10 bg-[#141418] p-6">
          <p className="text-xs uppercase tracking-[0.22em] text-white/50">Marketplace</p>
          <h1 className="mt-2 font-['Outfit'] text-3xl font-extrabold">Start Transaction</h1>
          <p className="mt-2 text-sm text-white/60">Create a transaction request, then share it with buyer for wallet acceptance.</p>
        </header>

        <div className="grid gap-4 rounded-2xl border border-white/10 bg-[#11111a] p-6 md:grid-cols-3">
          <div>
            <label className="mb-2 block text-sm text-white/70">My Role</label>
            <input className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white" value={roleValue} disabled />
          </div>
          <div>
            <label className="mb-2 block text-sm text-white/70">Currency</label>
            <select className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              <option value="ALGO">ALGO</option>
              <option value="USDC">USDC</option>
              <option value="USD">USD</option>
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm text-white/70">Inspection Period (days)</label>
            <input className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white" value={inspectionDays} onChange={(e) => setInspectionDays(e.target.value)} />
          </div>

          <div className="md:col-span-3">
            <label className="mb-2 block text-sm text-white/70">Transaction Title</label>
            <input className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Domain Transfer - Web3Data.com" />
          </div>

          <div className="md:col-span-3">
            <label className="mb-2 block text-sm text-white/70">Item Category</label>
            <input className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white" value={itemCategory} onChange={(e) => setItemCategory(e.target.value)} placeholder="domain / software / goods / services" />
          </div>

          <div className="md:col-span-2">
            <label className="mb-2 block text-sm text-white/70">Item Name</label>
            <input className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white" value={itemName} onChange={(e) => setItemName(e.target.value)} />
          </div>
          <div>
            <label className="mb-2 block text-sm text-white/70">Price (ALGO)</label>
            <input className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white" value={priceAlgo} onChange={(e) => setPriceAlgo(e.target.value)} />
          </div>

          <div className="md:col-span-3">
            <label className="mb-2 block text-sm text-white/70">Item Description</label>
            <textarea className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white" value={itemDescription} onChange={(e) => setItemDescription(e.target.value)} rows={3} />
          </div>

          <div className="md:col-span-3">
            <label className="mb-2 block text-sm text-white/70">Buyer Wallet Address</label>
            <input className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white" value={buyerWalletAddress} onChange={(e) => setBuyerWalletAddress(e.target.value)} placeholder="Optional now. Buyer can set while accepting request." />
          </div>
        </div>

        {error && <p className="mt-4 rounded-lg border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-100">{error}</p>}

        <div className="mt-6 flex gap-3">
          <button onClick={() => void submitRequest()} disabled={submitting} className="rounded-lg bg-[#22c55e] px-5 py-3 font-bold text-white disabled:opacity-60">
            {submitting ? 'Creating Request...' : 'Send Request to Buyer'}
          </button>
          <Link to="/marketplace" className="rounded-lg border border-white/20 bg-white/5 px-5 py-3 font-semibold text-white">
            Back
          </Link>
        </div>
      </div>
    </section>
  );
};

export default StartTransaction;
