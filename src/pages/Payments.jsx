import { useState, useEffect } from 'react';
import api from '../api/axios';

export default function Payments() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/payments/summary')
      .then(({ data }) => setSummary(data.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-center py-8">Loading...</p>;

  return (
    <div>
      <h1 className="text-3xl font-bold mb-8">Payments & Revenue</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-6 rounded-xl shadow-sm">
          <p className="text-gray-500 text-sm">Total Revenue</p>
          <p className="text-3xl font-bold">
            Rs.{Number(summary?.totalRevenue || 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm">
          <p className="text-gray-500 text-sm">This Month</p>
          <p className="text-3xl font-bold text-green-600">
            Rs.{Number(summary?.monthlyRevenue || 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm">
          <p className="text-gray-500 text-sm">Last Month</p>
          <p className="text-3xl font-bold text-blue-600">
            Rs.{Number(summary?.lastMonthRevenue || 0).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6">
        <h2 className="text-lg font-semibold mb-4">Recent Payments</h2>
        {!summary?.recentPayments?.length ? (
          <p className="text-gray-400">No payments recorded yet.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b text-gray-500 text-sm">
                <th className="pb-2">Member</th>
                <th className="pb-2">Amount</th>
                <th className="pb-2">Method</th>
                <th className="pb-2">Date</th>
              </tr>
            </thead>
            <tbody>
              {summary.recentPayments.map((p) => (
                <tr key={p.id} className="border-b last:border-0">
                  <td className="py-3">{p.member?.fullName}</td>
                  <td className="py-3">Rs.{Number(p.amount).toLocaleString()}</td>
                  <td className="py-3 uppercase text-sm">{p.paymentMethod}</td>
                  <td className="py-3">{new Date(p.paidAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
