import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';

export default function MemberDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [member, setMember] = useState(null);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    paymentMethod: 'cash',
    transactionRef: '',
  });
  const [loading, setLoading] = useState(true);

  const fetchMember = async () => {
    try {
      const { data } = await api.get(`/members/${id}`);
      setMember(data.data);
    } catch {
      navigate('/members');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMember();
  }, [id]);

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      await api.post('/payments', {
        memberId: id,
        amount: parseFloat(paymentForm.amount),
        paymentMethod: paymentForm.paymentMethod,
        transactionRef: paymentForm.transactionRef || null,
      });
      setShowPaymentForm(false);
      setPaymentForm({ amount: '', paymentMethod: 'cash', transactionRef: '' });
      fetchMember();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to record payment');
    }
  };

  const handleRenew = async () => {
    const startDate = new Date().toISOString().slice(0, 10);
    const endDate = prompt('Enter new end date (YYYY-MM-DD):');
    if (!endDate) return;
    const amountPaid = parseFloat(prompt('Amount paid:') || '0');
    const remainingAmount = parseFloat(prompt('Remaining amount:') || '0');
    try {
      await api.post(`/members/${id}/renew`, {
        startDate,
        endDate,
        amountPaid,
        remainingAmount,
      });
      fetchMember();
    } catch (err) {
      alert('Renewal failed');
    }
  };

  if (loading) return <p className="text-center py-8">Loading...</p>;
  if (!member) return <p className="text-center py-8">Member not found.</p>;

  const statusColors = {
    paid: 'bg-green-100 text-green-800',
    partial: 'bg-yellow-100 text-yellow-800',
    pending: 'bg-red-100 text-red-800',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link to="/members" className="text-sm text-gray-500 hover:underline mb-1 block">
            &larr; Back to Members
          </Link>
          <h1 className="text-3xl font-bold">{member.fullName}</h1>
        </div>
        <div className="space-x-2">
          <Link
            to={`/members/${id}/edit`}
            className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300 inline-block"
          >
            Edit
          </Link>
          <button
            onClick={handleRenew}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 cursor-pointer"
          >
            Renew
          </button>
        </div>
      </div>

      {/* Member info card */}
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
            <span
              className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors[member.paymentStatus]}`}
            >
              {member.paymentStatus}
            </span>
          </p>
        </div>
        <div>
          <span className="text-gray-500 text-sm">Start Date</span>
          <p className="font-medium">{new Date(member.startDate).toLocaleDateString()}</p>
        </div>
        <div>
          <span className="text-gray-500 text-sm">End Date</span>
          <p className="font-medium">{new Date(member.endDate).toLocaleDateString()}</p>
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

      {/* Payment section */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Payment History</h2>
          <button
            onClick={() => setShowPaymentForm(!showPaymentForm)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm cursor-pointer"
          >
            {showPaymentForm ? 'Cancel' : '+ Record Payment'}
          </button>
        </div>

        {showPaymentForm && (
          <form
            onSubmit={handleRecordPayment}
            className="border rounded-lg p-4 mb-4 bg-gray-50 flex gap-4 items-end flex-wrap"
          >
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm mb-1">Amount (Rs.) *</label>
              <input
                type="number"
                step="0.01"
                value={paymentForm.amount}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, amount: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-sm mb-1">Method</label>
              <select
                value={paymentForm.paymentMethod}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })
                }
                className="px-3 py-2 border rounded-lg"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
              </select>
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm mb-1">Reference</label>
              <input
                type="text"
                value={paymentForm.transactionRef}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, transactionRef: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg"
                placeholder="Optional (UPI ID, etc.)"
              />
            </div>
            <button
              type="submit"
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 cursor-pointer"
            >
              Save Payment
            </button>
          </form>
        )}

        {/* Payment table */}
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
                  <td className="py-3">{new Date(p.paidAt).toLocaleDateString()}</td>
                  <td className="py-3">Rs.{Number(p.amount).toLocaleString()}</td>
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
