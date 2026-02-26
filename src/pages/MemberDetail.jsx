import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';

const STANDARD_FEES = { normal: 2000, athlete: 8000 };

// Add months in UTC to avoid timezone day-shift (same fix as MemberForm)
function addMonths(dateStr, months) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + months, d)).toISOString().slice(0, 10);
}

const STATUS_COLORS = {
  paid:    'bg-green-100 text-green-800',
  partial: 'bg-yellow-100 text-yellow-800',
  pending: 'bg-red-100 text-red-800',
};

export default function MemberDetail() {
  const { id }   = useParams();
  const navigate = useNavigate();

  const [member, setMember]                 = useState(null);
  const [loading, setLoading]               = useState(true);

  // ── Payment form state ───────────────────────────────────────────────────────
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentForm, setPaymentForm]         = useState({ amount: '', paymentMethod: 'cash', transactionRef: '' });
  const [paymentError, setPaymentError]       = useState('');
  const [paymentLoading, setPaymentLoading]   = useState(false);

  // ── Renewal form state ───────────────────────────────────────────────────────
  const [showRenewForm, setShowRenewForm]     = useState(false);
  const [renewDuration, setRenewDuration]     = useState('1');
  const [customRenewFee, setCustomRenewFee]   = useState('');
  const [renewForm, setRenewForm]             = useState({
    startDate:     '',
    endDate:       '',
    amountPaid:    '',
    remainingAmount: '',
    paymentMethod: 'cash',
    transactionRef: '',
  });
  const [renewError, setRenewError]           = useState('');
  const [renewLoading, setRenewLoading]       = useState(false);

  // ── Fetch member ─────────────────────────────────────────────────────────────
  const fetchMember = useCallback(async () => {
    try {
      const { data } = await api.get(`/members/${id}`);
      setMember(data.data);
    } catch {
      navigate('/members');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { fetchMember(); }, [fetchMember]);

  // ── Auto-calculate renewal end date ──────────────────────────────────────────
  useEffect(() => {
    if (!renewForm.startDate) return;
    const months = Math.max(1, parseInt(renewDuration) || 1);
    const end    = addMonths(renewForm.startDate, months);
    setRenewForm((p) => ({ ...p, endDate: end }));
  }, [renewForm.startDate, renewDuration]);

  // ── Auto-calculate renewal remaining ─────────────────────────────────────────
  useEffect(() => {
    if (!member) return;
    const months     = Math.max(1, parseInt(renewDuration) || 1);
    const feePerMonth = member.membershipType === 'other'
      ? parseFloat(customRenewFee) || 0
      : STANDARD_FEES[member.membershipType] || 0;
    const totalFee  = feePerMonth * months;
    const paid      = parseFloat(renewForm.amountPaid) || 0;
    const remaining = Math.max(0, totalFee - paid);
    setRenewForm((p) => ({ ...p, remainingAmount: remaining }));
  }, [renewDuration, customRenewFee, renewForm.amountPaid, member]);

  // Open renewal form — prefill startDate to today (or day after current endDate)
  const openRenewForm = () => {
    const today = new Date().toISOString().slice(0, 10);
    setRenewDuration('1');
    setCustomRenewFee('');
    setRenewError('');
    setRenewForm({
      startDate:      today,
      endDate:        addMonths(today, 1),
      amountPaid:     '',
      remainingAmount: '',
      paymentMethod:  'cash',
      transactionRef: '',
    });
    setShowRenewForm(true);
    setShowPaymentForm(false);
  };

  // ── Handle record payment ────────────────────────────────────────────────────
  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setPaymentError('');

    const amount = parseFloat(paymentForm.amount);
    if (!paymentForm.amount || isNaN(amount) || amount <= 0) {
      setPaymentError('Enter a valid positive amount.');
      return;
    }

    setPaymentLoading(true);
    try {
      await api.post('/payments', {
        memberId:      id,
        amount,
        paymentMethod: paymentForm.paymentMethod,
        transactionRef: paymentForm.transactionRef || null,
      });
      setShowPaymentForm(false);
      setPaymentForm({ amount: '', paymentMethod: 'cash', transactionRef: '' });
      fetchMember();
    } catch (err) {
      setPaymentError(err.response?.data?.error || 'Failed to record payment. Please try again.');
    } finally {
      setPaymentLoading(false);
    }
  };

  // ── Handle renewal ───────────────────────────────────────────────────────────
  const handleRenew = async (e) => {
    e.preventDefault();
    setRenewError('');

    if (!renewForm.startDate) { setRenewError('Start date is required.'); return; }
    if (!renewForm.endDate)   { setRenewError('End date is required.'); return; }
    if (renewForm.endDate <= renewForm.startDate) { setRenewError('End date must be after start date.'); return; }

    const paid = parseFloat(renewForm.amountPaid) || 0;
    if (paid < 0) { setRenewError('Amount paid cannot be negative.'); return; }

    setRenewLoading(true);
    try {
      await api.post(`/members/${id}/renew`, {
        startDate:      renewForm.startDate,
        endDate:        renewForm.endDate,
        amountPaid:     paid,
        remainingAmount: parseFloat(renewForm.remainingAmount) || 0,
        paymentMethod:  renewForm.paymentMethod,
        transactionRef: renewForm.transactionRef || null,
      });
      setShowRenewForm(false);
      fetchMember();
    } catch (err) {
      const errData = err.response?.data;
      if (errData?.errors) {
        setRenewError(errData.errors.map((e) => e.msg).join(' | '));
      } else {
        setRenewError(errData?.error || 'Renewal failed. Please try again.');
      }
    } finally {
      setRenewLoading(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  if (loading) return <p className="text-center py-8">Loading...</p>;
  if (!member) return <p className="text-center py-8">Member not found.</p>;

  const renewMonths    = Math.max(1, parseInt(renewDuration) || 1);
  const renewFeePerMonth = member.membershipType === 'other'
    ? parseFloat(customRenewFee) || 0
    : STANDARD_FEES[member.membershipType] || 0;
  const renewTotalFee  = renewFeePerMonth * renewMonths;

  return (
    <div className="max-w-4xl mx-auto">
      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link to="/members" className="text-sm text-gray-500 hover:underline mb-1 block">
            &larr; Back to Members
          </Link>
          <h1 className="text-3xl font-bold">{member.fullName}</h1>
        </div>
        <div className="flex gap-2">
          <Link
            to={`/members/${id}/edit`}
            className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300 inline-block text-sm font-medium"
          >
            Edit
          </Link>
          <button
            onClick={openRenewForm}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 cursor-pointer text-sm font-medium"
          >
            Renew Membership
          </button>
        </div>
      </div>

      {/* ── Member info card ── */}
      <div className="bg-white rounded-xl shadow-sm p-6 mb-6 grid grid-cols-2 gap-4">
        <div>
          <span className="text-gray-500 text-sm">Mobile</span>
          <p className="font-medium">{member.mobile}</p>
        </div>
        <div>
          <span className="text-gray-500 text-sm">Email</span>
          <p className="font-medium">{member.email || '-'}</p>
        </div>
        <div>
          <span className="text-gray-500 text-sm">Membership</span>
          <p className="font-medium capitalize">{member.membershipType}</p>
        </div>
        <div>
          <span className="text-gray-500 text-sm">Payment Status</span>
          <p>
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[member.paymentStatus]}`}>
              {member.paymentStatus}
            </span>
          </p>
        </div>
        <div>
          <span className="text-gray-500 text-sm">Start Date</span>
          <p className="font-medium">{new Date(member.startDate).toLocaleDateString('en-IN')}</p>
        </div>
        <div>
          <span className="text-gray-500 text-sm">End Date</span>
          <p className="font-medium">{new Date(member.endDate).toLocaleDateString('en-IN')}</p>
        </div>
        <div>
          <span className="text-gray-500 text-sm">Amount Paid</span>
          <p className="font-medium text-green-600">Rs.{Number(member.amountPaid).toLocaleString()}</p>
        </div>
        <div>
          <span className="text-gray-500 text-sm">Remaining</span>
          <p className="font-medium text-red-600">Rs.{Number(member.remainingAmount).toLocaleString()}</p>
        </div>
        {member.address && (
          <div className="col-span-2">
            <span className="text-gray-500 text-sm">Address</span>
            <p className="font-medium">{member.address}</p>
          </div>
        )}
      </div>

      {/* ── Renewal form (inline, replaces the old prompt-based flow) ── */}
      {showRenewForm && (
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6 border-2 border-green-200">
          <h2 className="text-lg font-semibold mb-4 text-green-700">Renew Membership</h2>

          {renewError && (
            <div className="bg-red-100 text-red-700 text-sm p-3 rounded-lg mb-4">{renewError}</div>
          )}

          <form onSubmit={handleRenew} noValidate>
            <div className="grid grid-cols-2 gap-4 mb-4">

              {/* Duration */}
              <div className="col-span-2">
                <label className="block text-sm font-medium mb-1">Duration</label>
                <div className="flex gap-2 items-center">
                  <input
                    type="number" min="1" max="36"
                    value={renewDuration}
                    onChange={(e) => setRenewDuration(e.target.value)}
                    className="w-20 px-3 py-2 border rounded-lg text-center font-semibold focus:ring-2 focus:ring-green-400 focus:outline-none"
                  />
                  <span className="text-gray-500 text-sm">month{renewMonths !== 1 ? 's' : ''}</span>
                  <div className="flex gap-1 ml-auto">
                    {[1, 3, 6, 12].map((m) => (
                      <button key={m} type="button"
                        onClick={() => setRenewDuration(String(m))}
                        className={`px-2 py-1 text-xs rounded-md border cursor-pointer transition-colors ${
                          renewMonths === m ? 'bg-green-600 text-white border-green-600' : 'text-gray-600 hover:bg-gray-100'
                        }`}>
                        {m}M
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Custom fee for "other" plan */}
              {member.membershipType === 'other' && (
                <div className="col-span-2">
                  <label className="block text-sm font-medium mb-1">
                    Custom Fee / Month (Rs.)
                    <span className="ml-2 text-xs font-normal text-orange-500">required for Other plan</span>
                  </label>
                  <input
                    type="number" min="1" step="1" placeholder="e.g. 1500"
                    value={customRenewFee}
                    onChange={(e) => setCustomRenewFee(e.target.value)}
                    className="w-full px-4 py-2 border border-orange-300 rounded-lg focus:ring-2 focus:ring-orange-400 focus:outline-none"
                  />
                </div>
              )}

              {/* Fee summary */}
              <div className="col-span-2 bg-green-50 border border-green-200 rounded-lg p-4 flex justify-between items-center">
                <div>
                  <p className="text-sm text-gray-500">Total Fee</p>
                  <p className="text-2xl font-bold">
                    {renewFeePerMonth > 0 ? `Rs.${renewTotalFee.toLocaleString()}` : '—'}
                  </p>
                  <p className="text-xs text-gray-400">
                    {renewFeePerMonth > 0
                      ? `Rs.${renewFeePerMonth.toLocaleString()} × ${renewMonths} month${renewMonths !== 1 ? 's' : ''}`
                      : 'Enter custom fee above'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500">Remaining after payment</p>
                  <p className="text-xl font-bold text-red-600">
                    Rs.{(parseFloat(renewForm.remainingAmount) || 0).toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Start date */}
              <div>
                <label className="block text-sm font-medium mb-1">Start Date *</label>
                <input
                  type="date"
                  value={renewForm.startDate}
                  onChange={(e) => setRenewForm((p) => ({ ...p, startDate: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-green-400 focus:outline-none"
                  required
                />
              </div>

              {/* End date (auto-calculated) */}
              <div>
                <label className="block text-sm font-medium mb-1">
                  End Date *
                  <span className="ml-2 text-xs font-normal text-blue-500">auto-calculated</span>
                </label>
                <input
                  type="date"
                  value={renewForm.endDate}
                  onChange={(e) => setRenewForm((p) => ({ ...p, endDate: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg bg-blue-50 text-blue-700 font-medium focus:ring-2 focus:ring-blue-400 focus:outline-none"
                />
              </div>

              {/* Amount paid */}
              <div>
                <label className="block text-sm font-medium mb-1">Amount Paid (Rs.)</label>
                <input
                  type="number" min="0" step="1" placeholder="0"
                  value={renewForm.amountPaid}
                  onChange={(e) => {
                    if (Number(e.target.value) < 0) return;
                    setRenewForm((p) => ({ ...p, amountPaid: e.target.value }));
                  }}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-green-400 focus:outline-none"
                  inputMode="numeric"
                />
              </div>

              {/* Remaining (auto-calculated) */}
              <div>
                <label className="block text-sm font-medium mb-1">
                  Remaining (Rs.)
                  <span className="ml-2 text-xs font-normal text-blue-500">auto-calculated</span>
                </label>
                <input
                  type="number"
                  value={renewForm.remainingAmount}
                  readOnly
                  className="w-full px-4 py-2 border rounded-lg bg-blue-50 text-blue-700 font-medium"
                />
              </div>

              {/* Payment method */}
              <div>
                <label className="block text-sm font-medium mb-1">Payment Method</label>
                <select
                  value={renewForm.paymentMethod}
                  onChange={(e) => setRenewForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-green-400 focus:outline-none"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                </select>
              </div>

              {/* Transaction ref */}
              <div>
                <label className="block text-sm font-medium mb-1">
                  Reference
                  <span className="ml-2 text-xs font-normal text-gray-400">optional</span>
                </label>
                <input
                  type="text"
                  value={renewForm.transactionRef}
                  onChange={(e) => setRenewForm((p) => ({ ...p, transactionRef: e.target.value }))}
                  placeholder="UPI txn ID, cheque no., etc."
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-green-400 focus:outline-none"
                />
              </div>

            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={renewLoading}
                className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 cursor-pointer font-medium"
              >
                {renewLoading ? 'Renewing...' : 'Confirm Renewal'}
              </button>
              <button
                type="button"
                onClick={() => setShowRenewForm(false)}
                className="px-5 py-2 border rounded-lg hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Payment section ── */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Payment History</h2>
          <button
            onClick={() => {
              setShowPaymentForm(!showPaymentForm);
              setPaymentError('');
              setShowRenewForm(false);
            }}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm cursor-pointer"
          >
            {showPaymentForm ? 'Cancel' : '+ Record Payment'}
          </button>
        </div>

        {showPaymentForm && (
          <form
            onSubmit={handleRecordPayment}
            noValidate
            className="border rounded-lg p-4 mb-4 bg-gray-50 flex gap-4 items-end flex-wrap"
          >
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm mb-1">Amount (Rs.) *</label>
              <input
                type="number"
                step="1"
                min="1"
                value={paymentForm.amount}
                onChange={(e) => {
                  setPaymentError('');
                  setPaymentForm({ ...paymentForm, amount: e.target.value });
                }}
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:outline-none ${
                  paymentError ? 'border-red-400 focus:ring-red-300' : 'focus:ring-blue-500'
                }`}
                placeholder="e.g. 500"
                inputMode="numeric"
              />
              {paymentError && <p className="text-red-500 text-xs mt-1">{paymentError}</p>}
            </div>
            <div>
              <label className="block text-sm mb-1">Method</label>
              <select
                value={paymentForm.paymentMethod}
                onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                className="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
              </select>
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm mb-1">Reference <span className="text-gray-400 text-xs">optional</span></label>
              <input
                type="text"
                value={paymentForm.transactionRef}
                onChange={(e) => setPaymentForm({ ...paymentForm, transactionRef: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                placeholder="UPI ID, etc."
              />
            </div>
            <button
              type="submit"
              disabled={paymentLoading}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 cursor-pointer disabled:opacity-50"
            >
              {paymentLoading ? 'Saving...' : 'Save Payment'}
            </button>
          </form>
        )}

        {!member.payments?.length ? (
          <p className="text-gray-400">No payments recorded yet.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b text-gray-500 text-sm">
                <th className="pb-2">Date</th>
                <th className="pb-2">Amount</th>
                <th className="pb-2">Method</th>
                <th className="pb-2">Reference</th>
              </tr>
            </thead>
            <tbody>
              {member.payments.map((p) => (
                <tr key={p.id} className="border-b last:border-0">
                  <td className="py-3">{new Date(p.paidAt).toLocaleDateString('en-IN')}</td>
                  <td className="py-3 font-medium">Rs.{Number(p.amount).toLocaleString()}</td>
                  <td className="py-3 uppercase text-sm">{p.paymentMethod}</td>
                  <td className="py-3 text-sm text-gray-500">{p.transactionRef || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
