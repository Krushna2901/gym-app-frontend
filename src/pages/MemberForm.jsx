import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';

const STANDARD_FEES = { normal: 2000, athlete: 8000 };

// Parse and add months entirely in UTC to avoid IST/timezone day-shift bugs.
// new Date("2024-01-01") is UTC midnight; local setMonth() + toISOString()
// can shift the date by -1 day in +5:30 timezones. UTC is always consistent.
function addMonths(dateStr, months) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + months, d)).toISOString().slice(0, 10);
}

// ── Validation rules ──────────────────────────────────────────────────────────
function validateField(name, value, extras = {}) {
  const v = String(value ?? '').trim();

  switch (name) {
    case 'fullName':
      if (!v) return 'Full name is required.';
      if (v.length < 2) return 'Name must be at least 2 characters.';
      if (v.length > 100) return 'Name must be under 100 characters.';
      if (!/^[a-zA-Z\s.'-]+$/.test(v)) return 'Name can only contain letters, spaces, or . \' -';
      return '';

    case 'mobile':
      if (!v) return 'Mobile number is required.';
      if (!/^\d{10}$/.test(v)) return 'Mobile must be exactly 10 digits.';
      if (!/^[6-9]/.test(v)) return 'Mobile must start with 6, 7, 8, or 9.';
      return '';

    case 'email':
      if (!v) return ''; // optional
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter a valid email address.';
      return '';

    case 'startDate':
      if (!v) return 'Start date is required.';
      return '';

    case 'endDate':
      if (!v) return 'End date is required.';
      if (extras.startDate && v <= extras.startDate) return 'End date must be after start date.';
      return '';

    case 'amountPaid': {
      if (v === '' || v === undefined) return '';
      const n = Number(v);
      if (isNaN(n)) return 'Amount must be a number.';
      if (n < 0) return 'Amount cannot be negative.';
      if (extras.totalFee != null && n > extras.totalFee)
        return `Amount paid cannot exceed total fee (Rs.${extras.totalFee.toLocaleString()}).`;
      return '';
    }

    case 'customFeePerMonth': {
      if (!extras.isOther) return '';
      const n = Number(v);
      if (!v) return 'Custom fee is required for Other plan.';
      if (isNaN(n) || n <= 0) return 'Custom fee must be a positive number.';
      return '';
    }

    case 'duration': {
      const n = parseInt(v);
      if (!v || isNaN(n)) return 'Duration is required.';
      if (n < 1) return 'Minimum duration is 1 month.';
      if (n > 36) return 'Maximum duration is 36 months.';
      return '';
    }

    default:
      return '';
  }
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
  const [customFeePerMonth, setCustomFeePerMonth] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);

  // ── Derived values ──────────────────────────────────────────────────────────
  const months      = parseInt(duration) || 1;
  const feePerMonth = form.membershipType === 'other'
    ? parseFloat(customFeePerMonth) || 0
    : STANDARD_FEES[form.membershipType] || 0;
  const totalFee    = isEditing ? null : feePerMonth * months;

  // ── Auto-calculate end date ────────────────────────────────────────────────
  useEffect(() => {
    if (!isEditing && form.startDate && months > 0) {
      setForm((p) => ({ ...p, endDate: addMonths(form.startDate, months) }));
    }
  }, [form.startDate, duration, isEditing]);

  // ── Auto-calculate remaining ───────────────────────────────────────────────
  useEffect(() => {
    if (!isEditing && totalFee !== null) {
      const paid = parseFloat(form.amountPaid) || 0;
      setForm((p) => ({ ...p, remainingAmount: Math.max(0, totalFee - paid) }));
    }
  }, [form.membershipType, duration, customFeePerMonth, form.amountPaid, isEditing]);

  // ── Load existing member when editing ─────────────────────────────────────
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

  // ── Field change handler ───────────────────────────────────────────────────
  const handleChange = (e) => {
    let { name, value } = e.target;

    // Strip non-digits for mobile, max 10 chars
    if (name === 'mobile') value = value.replace(/\D/g, '').slice(0, 10);

    // Prevent negative for numeric amount fields
    if ((name === 'amountPaid' || name === 'remainingAmount') && Number(value) < 0) return;

    setForm((p) => ({ ...p, [name]: value }));

    // Clear field error as user types
    if (fieldErrors[name]) {
      setFieldErrors((p) => ({ ...p, [name]: '' }));
    }
  };

  // ── Validate on blur ──────────────────────────────────────────────────────
  const handleBlur = (e) => {
    const { name, value } = e.target;
    const err = validateField(name, value, {
      startDate: form.startDate,
      totalFee,
      isOther: form.membershipType === 'other',
    });
    setFieldErrors((p) => ({ ...p, [name]: err }));
  };

  const handleCustomFeeBlur = () => {
    const err = validateField('customFeePerMonth', customFeePerMonth, { isOther: true });
    setFieldErrors((p) => ({ ...p, customFeePerMonth: err }));
  };

  const handleDurationBlur = () => {
    const err = validateField('duration', duration);
    setFieldErrors((p) => ({ ...p, duration: err }));
  };

  // ── Full form validation before submit ────────────────────────────────────
  const validateAll = () => {
    const extras = {
      startDate: form.startDate,
      totalFee,
      isOther: form.membershipType === 'other',
    };
    const checks = {
      fullName:          validateField('fullName',          form.fullName,         extras),
      mobile:            validateField('mobile',            form.mobile,           extras),
      email:             validateField('email',             form.email,            extras),
      startDate:         validateField('startDate',         form.startDate,        extras),
      endDate:           validateField('endDate',           form.endDate,          extras),
      amountPaid:        validateField('amountPaid',        form.amountPaid,       extras),
      customFeePerMonth: validateField('customFeePerMonth', customFeePerMonth,     extras),
      duration:          isEditing ? '' : validateField('duration', duration),
    };
    setFieldErrors(checks);
    return Object.values(checks).every((e) => !e);
  };

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validateAll()) return;

    setLoading(true);
    try {
      const payload = {
        ...form,
        amountPaid:      parseFloat(form.amountPaid)      || 0,
        remainingAmount: parseFloat(form.remainingAmount) || 0,
      };
      if (isEditing) {
        delete payload.initialPaymentMethod;
        delete payload.transactionRef;
        await api.put(`/members/${id}`, payload);
      } else {
        await api.post('/members', payload);
      }
      navigate('/members');
    } catch (err) {
      const errRes = err.response?.data;
      if (errRes?.errors && Array.isArray(errRes.errors)) {
        setSubmitError(errRes.errors.map((e) => e.msg).join(' | '));
      } else {
        setSubmitError(errRes?.error || 'Failed to save. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // ── Helpers ───────────────────────────────────────────────────────────────
  const inputClass = (field) =>
    `w-full px-4 py-2 border rounded-lg focus:ring-2 focus:outline-none transition-colors ${
      fieldErrors[field]
        ? 'border-red-400 focus:ring-red-300 bg-red-50'
        : 'border-gray-300 focus:ring-blue-500'
    }`;

  const FieldError = ({ field }) =>
    fieldErrors[field] ? (
      <p className="text-red-500 text-xs mt-1">{fieldErrors[field]}</p>
    ) : null;

  const amountPaidNum = parseFloat(form.amountPaid) || 0;

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">
        {isEditing ? 'Edit Member' : 'Add New Member'}
      </h1>

      {submitError && (
        <div className="bg-red-100 text-red-700 p-3 rounded-lg mb-4 text-sm">{submitError}</div>
      )}

      <form onSubmit={handleSubmit} noValidate className="bg-white p-6 rounded-xl shadow-sm space-y-6">

        {/* ── Personal Info ── */}
        <div>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Personal Info</h2>
          <div className="grid grid-cols-2 gap-4">

            <div>
              <label className="block text-sm font-medium mb-1">Full Name *</label>
              <input name="fullName" value={form.fullName} onChange={handleChange} onBlur={handleBlur}
                placeholder="e.g. Rahul Sharma" className={inputClass('fullName')} />
              <FieldError field="fullName" />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Mobile *
                <span className="ml-2 text-xs font-normal text-gray-400">10 digits only</span>
              </label>
              <input name="mobile" type="tel" value={form.mobile} onChange={handleChange} onBlur={handleBlur}
                placeholder="98XXXXXXXX" className={inputClass('mobile')}
                inputMode="numeric" maxLength={10} />
              <FieldError field="mobile" />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Email
                <span className="ml-2 text-xs font-normal text-gray-400">optional</span>
              </label>
              <input name="email" type="email" value={form.email} onChange={handleChange} onBlur={handleBlur}
                placeholder="rahul@example.com" className={inputClass('email')} />
              <FieldError field="email" />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Address
                <span className="ml-2 text-xs font-normal text-gray-400">optional</span>
              </label>
              <input name="address" value={form.address} onChange={handleChange}
                placeholder="optional" className={inputClass('address')} />
            </div>

          </div>
        </div>

        {/* ── Membership Plan ── */}
        <div>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Membership Plan</h2>
          <div className="grid grid-cols-2 gap-4">

            <div>
              <label className="block text-sm font-medium mb-1">Plan</label>
              <select name="membershipType" value={form.membershipType} onChange={handleChange}
                className={inputClass('membershipType')}>
                <option value="normal">Normal — Rs.2,000/month</option>
                <option value="athlete">Athlete — Rs.8,000/month</option>
                <option value="other">Other (Custom / Discount)</option>
              </select>
            </div>

            {form.membershipType === 'other' && (
              <div>
                <label className="block text-sm font-medium mb-1">
                  Custom Fee / Month (Rs.) *
                  <span className="ml-2 text-xs font-normal text-orange-500">discounted rate</span>
                </label>
                <input type="number" min="1" step="1"
                  value={customFeePerMonth}
                  onChange={(e) => {
                    setCustomFeePerMonth(e.target.value);
                    if (fieldErrors.customFeePerMonth) setFieldErrors((p) => ({ ...p, customFeePerMonth: '' }));
                  }}
                  onBlur={handleCustomFeeBlur}
                  placeholder="e.g. 1500"
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:outline-none transition-colors ${
                    fieldErrors.customFeePerMonth
                      ? 'border-red-400 focus:ring-red-300 bg-red-50'
                      : 'border-orange-300 focus:ring-orange-400'
                  }`}
                />
                <FieldError field="customFeePerMonth" />
              </div>
            )}

            {!isEditing && (
              <div>
                <label className="block text-sm font-medium mb-1">Duration</label>
                <div className="flex gap-2 items-center">
                  <input type="number" min="1" max="36" value={duration}
                    onChange={(e) => {
                      setDuration(e.target.value);
                      if (fieldErrors.duration) setFieldErrors((p) => ({ ...p, duration: '' }));
                    }}
                    onBlur={handleDurationBlur}
                    className={`w-20 px-3 py-2 border rounded-lg focus:ring-2 focus:outline-none text-center font-semibold ${
                      fieldErrors.duration ? 'border-red-400 focus:ring-red-300' : 'border-gray-300 focus:ring-blue-500'
                    }`}
                  />
                  <span className="text-gray-500 text-sm">month{months !== 1 ? 's' : ''}</span>
                  <div className="flex gap-1 ml-auto">
                    {[1, 3, 6, 12].map((m) => (
                      <button key={m} type="button"
                        onClick={() => { setDuration(String(m)); setFieldErrors((p) => ({ ...p, duration: '' })); }}
                        className={`px-2 py-1 text-xs rounded-md border cursor-pointer transition-colors ${
                          months === m ? 'bg-blue-600 text-white border-blue-600' : 'text-gray-600 hover:bg-gray-100'
                        }`}>
                        {m}M
                      </button>
                    ))}
                  </div>
                </div>
                <FieldError field="duration" />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium mb-1">Start Date *</label>
              <input name="startDate" type="date" value={form.startDate}
                onChange={handleChange} onBlur={handleBlur}
                className={inputClass('startDate')} />
              <FieldError field="startDate" />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                End Date *
                {!isEditing && <span className="ml-2 text-xs font-normal text-blue-500">auto-calculated</span>}
              </label>
              <input name="endDate" type="date" value={form.endDate}
                onChange={handleChange} onBlur={handleBlur}
                className={`${inputClass('endDate')} ${!isEditing && !fieldErrors.endDate ? 'bg-blue-50 text-blue-700 font-medium' : ''}`} />
              <FieldError field="endDate" />
            </div>

          </div>
        </div>

        {/* ── Payment ── */}
        <div>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Payment</h2>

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
                value={form.amountPaid} onChange={handleChange} onBlur={handleBlur}
                placeholder="0" className={inputClass('amountPaid')} inputMode="numeric" />
              <FieldError field="amountPaid" />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Remaining (Rs.)
                {!isEditing && <span className="ml-2 text-xs font-normal text-blue-500">auto-calculated</span>}
              </label>
              <input name="remainingAmount" type="number" step="1" min="0"
                value={form.remainingAmount} onChange={handleChange}
                className={`${inputClass('remainingAmount')} ${!isEditing && !fieldErrors.remainingAmount ? 'bg-blue-50 text-blue-700 font-medium' : ''}`}
                readOnly={!isEditing} />
            </div>

            {!isEditing && (
              <>
                <div>
                  <label className="block text-sm font-medium mb-1">Payment Method</label>
                  <select name="initialPaymentMethod" value={form.initialPaymentMethod}
                    onChange={handleChange} className={inputClass('initialPaymentMethod')}>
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
                    placeholder="UPI txn ID, cheque no., etc." className={inputClass('transactionRef')} />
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
