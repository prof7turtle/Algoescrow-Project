import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getEscrow } from '../lib/escrowApi';
import type { EscrowRecord } from '../lib/escrowApi';

const toQrSrc = (content: string) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(content)}`;

const MarketplaceShare = () => {
  const { escrowId = '' } = useParams();
  const [escrow, setEscrow] = useState<EscrowRecord | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => String(escrow?.shareUrl || ''), [escrow]);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getEscrow(escrowId);
        setEscrow(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load share details');
      }
    };
    if (escrowId) void load();
  }, [escrowId]);

  const copyLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  if (error) {
    return <section className="min-h-screen bg-[#0a0a0c] px-6 pt-24 text-rose-300">{error}</section>;
  }

  return (
    <section className="min-h-screen bg-[#0a0a0c] px-6 pb-20 pt-8 text-white">
      <div className="mx-auto max-w-3xl rounded-2xl border border-white/10 bg-[#141418] p-8 text-center">
        <h1 className="font-['Outfit'] text-4xl font-extrabold">Transaction Created!</h1>
        <p className="mt-3 text-[#8a8a98]">
          Share this transaction URL or QR code with buyer. Buyer must accept and sign in Pera wallet.
        </p>

        {shareUrl && (
          <>
            <div className="mt-8 flex justify-center">
              <img src={toQrSrc(shareUrl)} alt="Transaction QR code" className="h-64 w-64 rounded-lg border border-white/10 bg-white p-2" />
            </div>
            <div className="mt-6 rounded-lg border border-white/10 bg-black/30 px-4 py-3 text-left font-mono text-sm break-all">
              {shareUrl}
            </div>
            <button onClick={() => void copyLink()} className="mt-4 rounded-lg bg-[#22c55e] px-5 py-2.5 font-semibold text-white">
              {copied ? 'Copied!' : 'Copy link'}
            </button>
          </>
        )}

        <div className="mt-8 flex justify-center gap-3">
          <Link to="/my-transactions" className="rounded-lg border border-white/20 bg-white/5 px-5 py-2.5 font-semibold text-white">
            View Transactions
          </Link>
          <Link to="/marketplace" className="rounded-lg border border-white/20 bg-white/5 px-5 py-2.5 font-semibold text-white">
            Back to Marketplace
          </Link>
        </div>
      </div>
    </section>
  );
};

export default MarketplaceShare;
