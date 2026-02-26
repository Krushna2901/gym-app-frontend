import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';

export default function Dashboard() {
  const [stats, setStats] = useState({ totalMembers: 0, expiring: [] });
  const [revenue, setRevenue] = useState({ totalRevenue: 0, monthlyRevenue: 0, recentPayments: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const [membersRes, expiringRes, revenueRes] = await Promise.all([
          api.get('/members?limit=1'),
          api.get('/members/expiring?days=15'),
          api.get('/payments/summary'),
        ]);
        setStats({
          totalMembers: membersRes.data.pagination.total,
          expiring: expiringRes.data.data,
        });
        setRevenue(revenueRes.data.data);
      } catch (err) {
        console.error('Dashboard fetch error:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchDashboard();
  }, []);

  if (loading) return <div className="text-center py-8">Loading dashboard...</div>;

  return (
    <div>
      <h1 className="text-3xl font-bold mb-8">Dashboard</h1>

      {/* Stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-6 rounded-xl shadow-sm">
          <p className="text-gray-500 text-sm">Total Members</p>
          <p className="text-3xl font-bold">{stats.totalMembers}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm">
          <p className="text-gray-500 text-sm">This Month Revenue</p>
          <p className="text-3xl font-bold text-green-600">
            Rs.{Number(revenue.monthlyRevenue).toLocaleString()}
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm">
          <p className="text-gray-500 text-sm">Expiring Soon (15 days)</p>
          <p className="text-3xl font-bold text-orange-500">{stats.expiring.length}</p>
        </div>
      </div>

      {/* Expiring members */}
      <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
        <h2 className="text-lg font-semibold mb-4">Members Expiring Within 15 Days</h2>
        {stats.expiring.length === 0 ? (
          <p className="text-gray-400">No memberships expiring soon.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b text-gray-500 text-sm">
                <th className="pb-2">Name</th>
                <th className="pb-2">Mobile</th>
                <th className="pb-2">Expires</th>
                <th className="pb-2">Status</th>
                <th className="pb-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {stats.expiring.map((m) => (
                <tr key={m.id} className="border-b last:border-0">
                  <td className="py-3">{m.fullName}</td>
                  <td className="py-3">{m.mobile}</td>
                  <td className="py-3">{new Date(m.endDate).toLocaleDateString()}</td>
                  <td className="py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      m.paymentStatus === 'paid' ? 'bg-green-100 text-green-800' :
                      m.paymentStatus === 'partial' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {m.paymentStatus}
                    </span>
                  </td>
                  <td className="py-3">
                    <Link to={`/members/${m.id}`} className="text-blue-600 hover:underline text-sm">
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Recent payments */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <h2 className="text-lg font-semibold mb-4">Recent Payments</h2>
        {!revenue.recentPayments?.length ? (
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
              {revenue.recentPayments.map((p) => (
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
