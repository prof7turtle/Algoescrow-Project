import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useWallet } from '@txnlab/use-wallet-react';
import algosdk from 'algosdk';
import {
  acceptEscrowRequest,
  confirmCreateEscrow,
  confirmEscrowFund,
  getEscrowByShareToken,
  requestFundEscrowTransaction,
} from '../lib/escrowApi';
import type { EscrowRecord } from '../lib/escrowApi';

const CREATE_ESCROW_SIGNATURE_FEE_MICROALGO = 1000;

const MarketplaceAccept = () => {
  const { shareToken = '' } = useParams();
  const { activeAddress, signTransactions, algodClient } = useWallet();
  const [escrow, setEscrow] = useState<EscrowRecord | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const record = await getEscrowByShareToken(shareToken);
        setEscrow(record);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load transaction request');
      }
    };
    if (shareToken) void load();
  }, [shareToken]);

  const signAndFund = async () => {
    if (!escrow) return;
    if (!activeAddress) {
      setError('Connect buyer wallet first.');
      return;
    }
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const accepted = await acceptEscrowRequest(escrow.escrowId, { buyerAddress: activeAddress });

      const suggestedParams = await algodClient.getTransactionParams().do();
      const createSignatureTxn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
        sender: activeAddress,
        receiver: String(accepted.appAddress || ''),
        amount: CREATE_ESCROW_SIGNATURE_FEE_MICROALGO,
        note: new TextEncoder().encode(`create:${accepted.escrowId}`),
        suggestedParams,
      });

      const signedCreate = await signTransactions([createSignatureTxn] as unknown as Parameters<typeof signTransactions>[0]);
      const createBlob = signedCreate[0];
      if (!createBlob) throw new Error('Wallet did not return create signature');
      const createBytes = typeof createBlob === 'string' ? Uint8Array.from(atob(createBlob), (c) => c.charCodeAt(0)) : createBlob;
      const createSubmit = await algodClient.sendRawTransaction(createBytes).do();
      await algosdk.waitForConfirmation(algodClient, createSubmit.txid, 4);
      await confirmCreateEscrow(accepted.escrowId, { txId: createSubmit.txid });

      const fundPrepared = await requestFundEscrowTransaction(accepted.escrowId, { buyerAddress: activeAddress });
      const encodedFund = fundPrepared.unsignedTransaction;
      const unsignedFund = algosdk.decodeUnsignedTransaction(Uint8Array.from(atob(encodedFund), (c) => c.charCodeAt(0)));
      const signedFund = await signTransactions([unsignedFund] as unknown as Parameters<typeof signTransactions>[0]);
      const fundBlob = signedFund[0];
      if (!fundBlob) throw new Error('Wallet did not return fund signature');
      const fundBytes = typeof fundBlob === 'string' ? Uint8Array.from(atob(fundBlob), (c) => c.charCodeAt(0)) : fundBlob;
      const fundSubmit = await algodClient.sendRawTransaction(fundBytes).do();
      await algosdk.waitForConfirmation(algodClient, fundSubmit.txid, 4);
      const funded = await confirmEscrowFund(accepted.escrowId, { txId: fundSubmit.txid });
      setEscrow(funded);
      setStatus(`Transaction accepted and funded. Tx: ${fundSubmit.txid}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept/fund transaction');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="min-h-screen bg-[#0a0a0c] px-6 pb-20 pt-8 text-white">
      <div className="mx-auto max-w-4xl rounded-2xl border border-white/10 bg-[#141418] p-8">
        <h1 className="font-['Outfit'] text-3xl font-extrabold">Buyer Acceptance</h1>
        {escrow && (
          <div className="mt-5 grid gap-4 text-sm md:grid-cols-2">
            <div><span className="text-white/60">Title:</span> {escrow.itemName}</div>
            <div><span className="text-white/60">Amount:</span> {Number(escrow.amount || 0) / 1_000_000} {escrow.currency}</div>
            <div><span className="text-white/60">Role:</span> {escrow.transactionRole || 'BUYER'}</div>
            <div><span className="text-white/60">Status:</span> {escrow.requestStatus || escrow.state}</div>
          </div>
        )}

        {status && <p className="mt-5 rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-3 text-emerald-100">{status}</p>}
        {error && <p className="mt-5 rounded-lg border border-rose-400/30 bg-rose-500/10 p-3 text-rose-100">{error}</p>}

        <div className="mt-6 flex gap-3">
          <button onClick={() => void signAndFund()} disabled={busy || !escrow} className="rounded-lg bg-[#22c55e] px-5 py-3 font-bold text-white disabled:opacity-60">
            {busy ? 'Processing...' : 'Accept & Sign in Pera'}
          </button>
          <Link to="/my-transactions" className="rounded-lg border border-white/20 bg-white/5 px-5 py-3 font-semibold text-white">
            My Transactions
          </Link>
        </div>
      </div>
    </section>
  );
};

export default MarketplaceAccept;
