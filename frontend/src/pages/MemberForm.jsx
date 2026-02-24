import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';

// Fee per month for standard plans
const STANDARD_FEES = { normal: 2000, athlete: 8000 };

function addMonths(dateStr, months) {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export default function MemberForm() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    mobile: '',
    email: '',
    address: '',
    membershipType: 'normal',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    amountPaid: '',
    remainingAmount: '',
    initialPaymentMethod: 'cash',
    transactionRef: '',
  });

  const [duration, setDuration] = useState('1');
  // Custom fee per month — used only when plan = 'other'
  const [customFeePerMonth, setCustomFeePerMonth] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // ─── Derived: total fee for this registration ─────────────
  const months = parseInt(duration) || 1;
  const feePerMonth =
    form.membershipType === 'other'
      ? parseFloat(customFeePerMonth) || 0
      : STANDARD_FEES[form.membershipType] || 0;
  const totalFee = isEditing ? null : feePerMonth * months;

  // ─── Auto-calculate end date ──────────────────────────────
  useEffect(() => {
    if (!isEditing && form.startDate && months > 0) {
      setForm((prev) => ({ ...prev, endDate: addMonths(form.startDate, months) }));
    }
  }, [form.startDate, duration, isEditing]);

  // ─── Auto-calculate remaining amount ─────────────────────
  useEffect(() => {
    if (!isEditing && totalFee !== null) {
      const paid = parseFloat(form.amountPaid) || 0;
      setForm((prev) => ({
        ...prev,
        remainingAmount: Math.max(0, totalFee - paid),
      }));
    }
  }, [form.membershipType, duration, customFeePerMonth, form.amountPaid, isEditing]);

  // ─── Load existing member when editing ───────────────────
  useEffect(() => {
    if (isEditing) {
      api.get(`/members/${id}`)
        .then(({ data }) => {
          const m = data.data;
          setForm({
            fullName: m.fullName,
            mobile: m.mobile,
            email: m.email || '',
            address: m.address || '',
            membershipType: m.membershipType,
            startDate: m.startDate.slice(0, 10),
            endDate: m.endDate.slice(0, 10),
            amountPaid: m.amountPaid,
            remainingAmount: m.remainingAmount,
            initialPaymentMethod: 'cash',
            transactionRef: '',
          });
        })
        .catch(() => navigate('/members'));
    }
  }, [id]);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.membershipType === 'other' && (!customFeePerMonth || parseFloat(customFeePerMonth) <= 0)) {
      setError('Please enter a valid custom fee per month for the "Other" plan.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...form,
        amountPaid: parseFloat(form.amountPaid) || 0,
        remainingAmount: parseFloat(form.remainingAmount) || 0,
      };
      // Strip fields that aren't needed by the API on edit
      if (isEditing) {
        delete payload.initialPaymentMethod;
        delete payload.transactionRef;
        await api.put(`/members/${id}`, payload);
      } else {
        await api.post('/members', payload);
      }
      navigate('/members');
    } catch (err) {
      setError(
        err.response?.data?.error ||
        err.response?.data?.errors?.[0]?.msg ||
        'Failed to save'
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none';
  const amountPaidNum = parseFloat(form.amountPaid) || 0;

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">
        {isEditing ? 'Edit Member' : 'Add New Member'}
      </h1>

      {error && (
        <div className="bg-red-100 text-red-700 p-3 rounded-lg mb-4 text-sm">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-xl shadow-sm space-y-6">

        {/* ── Personal Info ── */}
        <div>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">
            Personal Info
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Full Name *</label>
              <input name="fullName" value={form.fullName} onChange={handleChange}
                placeholder="e.g. Rahul Sharma" className={inputClass} required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Mobile *</label>
              <input name="mobile" value={form.mobile} onChange={handleChange}
                placeholder="10-digit number" className={inputClass} required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input name="email" type="email" value={form.email} onChange={handleChange}
                placeholder="optional" className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Address</label>
              <input name="address" value={form.address} onChange={handleChange}
                placeholder="optional" className={inputClass} />
            </div>
          </div>
        </div>

        {/* ── Membership Plan ── */}
        <div>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">
            Membership Plan
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Plan</label>
              <select name="membershipType" value={form.membershipType} onChange={handleChange}
                className={inputClass}>
                <option value="normal">Normal — Rs.2,000/month</option>
                <option value="athlete">Athlete — Rs.8,000/month</option>
                <option value="other">Other (Custom / Discount)</option>
              </select>
            </div>

            {/* Custom fee — only shown for "Other" plan */}
            {form.membershipType === 'other' && (
              <div>
                <label className="block text-sm font-medium mb-1">
                  Custom Fee / Month (Rs.) *
                  <span className="ml-2 text-xs font-normal text-orange-500">e.g. discounted rate</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={customFeePerMonth}
                  onChange={(e) => setCustomFeePerMonth(e.target.value)}
                  placeholder="e.g. 1500"
                  className={`${inputClass} border-orange-300 focus:ring-orange-400`}
                />
              </div>
            )}

            {/* Duration — only on create */}
            {!isEditing && (
              <div className={form.membershipType !== 'other' ? '' : ''}>
                <label className="block text-sm font-medium mb-1">Duration</label>
                <div className="flex gap-2 items-center">
                  <input
                    type="number" min="1" max="36" value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-20 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none text-center font-semibold"
                  />
                  <span className="text-gray-500 text-sm">month{months !== 1 ? 's' : ''}</span>
                  <div className="flex gap-1 ml-auto">
                    {[1, 3, 6, 12].map((m) => (
                      <button key={m} type="button" onClick={() => setDuration(String(m))}
                        className={`px-2 py-1 text-xs rounded-md border cursor-pointer transition-colors ${
                          months === m ? 'bg-blue-600 text-white border-blue-600' : 'text-gray-600 hover:bg-gray-100'
                        }`}>
                        {m}M
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium mb-1">Start Date *</label>
              <input name="startDate" type="date" value={form.startDate} onChange={handleChange}
                className={inputClass} required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                End Date *
                {!isEditing && <span className="ml-2 text-xs font-normal text-blue-500">auto-calculated</span>}
              </label>
              <input name="endDate" type="date" value={form.endDate} onChange={handleChange}
                className={`${inputClass} ${!isEditing ? 'bg-blue-50 text-blue-700 font-medium' : ''}`}
                required />
            </div>
          </div>
        </div>

        {/* ── Payment ── */}
        <div>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">
            Payment
          </h2>

          {/* Fee summary card — only on create */}
          {!isEditing && (
            <div className={`border rounded-lg p-4 mb-4 flex items-center justify-between ${
              form.membershipType === 'other' ? 'bg-orange-50 border-orange-200' : 'bg-gray-50'
            }`}>
              <div>
                <p className="text-sm text-gray-500">Total Fee</p>
                <p className="text-2xl font-bold text-gray-800">
                  {feePerMonth > 0 ? `Rs.${totalFee.toLocaleString()}` : '—'}
                </p>
                <p className="text-xs text-gray-400">
                  {feePerMonth > 0
                    ? `Rs.${feePerMonth.toLocaleString()} × ${months} month${months !== 1 ? 's' : ''}`
                    : form.membershipType === 'other' ? 'Enter custom fee above' : ''}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-500">Collecting Today</p>
                <p className="text-2xl font-bold text-green-600">Rs.{amountPaidNum.toLocaleString()}</p>
                <p className="text-xs text-gray-400">
                  Due: Rs.{feePerMonth > 0 ? Math.max(0, totalFee - amountPaidNum).toLocaleString() : '—'}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Amount Paid Today (Rs.)</label>
              <input name="amountPaid" type="number" step="1" min="0"
                value={form.amountPaid} onChange={handleChange}
                placeholder="0" className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Remaining (Rs.)
                {!isEditing && <span className="ml-2 text-xs font-normal text-blue-500">auto-calculated</span>}
              </label>
              <input name="remainingAmount" type="number" step="1" min="0"
                value={form.remainingAmount} onChange={handleChange}
                className={`${inputClass} ${!isEditing ? 'bg-blue-50 text-blue-700 font-medium' : ''}`} />
            </div>

            {/* Payment method — only on create (edit uses the Record Payment button on detail page) */}
            {!isEditing && (
              <>
                <div>
                  <label className="block text-sm font-medium mb-1">Payment Method</label>
                  <select name="initialPaymentMethod" value={form.initialPaymentMethod}
                    onChange={handleChange} className={inputClass}>
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Reference / UPI ID
                    <span className="ml-2 text-xs font-normal text-gray-400">optional</span>
                  </label>
                  <input name="transactionRef" value={form.transactionRef} onChange={handleChange}
                    placeholder="UPI txn ID, cheque no., etc." className={inputClass} />
                </div>
              </>
            )}
          </div>
        </div>

        {/* ── Actions ── */}
        <div className="flex gap-4 pt-1">
          <button type="submit" disabled={loading}
            className="bg-blue-600 text-white px-8 py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer font-medium transition-colors">
            {loading ? 'Saving...' : isEditing ? 'Update Member' : 'Add Member'}
          </button>
          <button type="button" onClick={() => navigate('/members')}
            className="px-6 py-2.5 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
