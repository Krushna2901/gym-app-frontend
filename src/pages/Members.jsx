import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import api from '../api/axios';

export default function Members() {
  const [members, setMembers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const fetchMembers = async (page = 1) => {
    setLoading(true);
    try {
      const { data } = await api.get('/members', { params: { page, search, limit: 20 } });
      setMembers(data.data);
      setPagination(data.pagination);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => fetchMembers(), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete ${name}?`)) return;
    try {
      await api.delete(`/members/${id}`);
      fetchMembers(pagination.page);
    } catch (err) {
      alert('Failed to delete member');
    }
  };

  const exportToExcel = async () => {
    setExporting(true);
    try {
      // Fetch ALL members (ignore pagination)
      const { data } = await api.get('/members', { params: { page: 1, limit: 9999, search: '' } });
      const allMembers = data.data;

      if (allMembers.length === 0) {
        alert('No members to export.');
        return;
      }

      // Format rows for Excel
      // NOTE: durationMonths and feePerMonth are not stored in the DB — omitted.
      // totalFee is derived as amountPaid + remainingAmount (always accurate).
      const rows = allMembers.map((m, index) => {
        const amountPaid     = Number(m.amountPaid)      || 0;
        const remaining      = Number(m.remainingAmount) || 0;
        const totalFee       = amountPaid + remaining;
        return {
          'Sr. No.':           index + 1,
          'Full Name':         m.fullName,
          'Mobile':            m.mobile,
          'Email':             m.email || '-',
          'Membership Type':   m.membershipType.charAt(0).toUpperCase() + m.membershipType.slice(1),
          'Start Date':        m.startDate ? new Date(m.startDate).toLocaleDateString('en-IN') : '-',
          'End Date':          m.endDate   ? new Date(m.endDate).toLocaleDateString('en-IN')   : '-',
          'Total Fee (Rs.)':   totalFee,
          'Amount Paid (Rs.)': amountPaid,
          'Remaining (Rs.)':   remaining,
          'Payment Status':    m.paymentStatus.charAt(0).toUpperCase() + m.paymentStatus.slice(1),
          'Join Date':         new Date(m.createdAt).toLocaleDateString('en-IN'),
        };
      });

      // Create worksheet & workbook
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Members');

      // Auto-fit column widths
      const colWidths = Object.keys(rows[0]).map((key) => ({
        wch: Math.max(key.length, ...rows.map((r) => String(r[key] ?? '').length)) + 2,
      }));
      ws['!cols'] = colWidths;

      // Download file with today's date in filename
      const today = new Date().toISOString().split('T')[0];
      XLSX.writeFile(wb, `gym-members-${today}.xlsx`);
    } catch (err) {
      alert('Failed to export. Please try again.');
      console.error(err);
    } finally {
      setExporting(false);
    }
  };

  const statusColor = (status) => {
    const map = {
      paid:    'bg-green-100 text-green-800',
      partial: 'bg-yellow-100 text-yellow-800',
      pending: 'bg-red-100 text-red-800',
    };
    return map[status] || 'bg-gray-100';
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold">Members</h1>
        <div className="flex gap-3">
          {/* Export Excel Button */}
          <button
            onClick={exportToExcel}
            disabled={exporting}
            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {exporting ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                </svg>
                Exporting...
              </>
            ) : (
              <>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M12 10v6m0 0l-3-3m3 3l3-3M3 17V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
                </svg>
                Export Excel
              </>
            )}
          </button>

          <Link
            to="/members/new"
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            + Add Member
          </Link>
        </div>
      </div>

      <input
        type="text"
        placeholder="Search by name, mobile, or email..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full px-4 py-2 border rounded-lg mb-6 focus:ring-2 focus:ring-blue-500 focus:outline-none"
      />

      {loading ? (
        <p className="text-center py-8">Loading...</p>
      ) : members.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl shadow-sm">
          <p className="text-gray-400 mb-4">No members found.</p>
          <Link to="/members/new" className="text-blue-600 hover:underline">Add your first member</Link>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-gray-50">
                <tr className="text-gray-500 text-sm">
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Mobile</th>
                  <th className="px-6 py-3">Type</th>
                  <th className="px-6 py-3">End Date</th>
                  <th className="px-6 py-3">Payment</th>
                  <th className="px-6 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className="border-t hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium">{m.fullName}</td>
                    <td className="px-6 py-4">{m.mobile}</td>
                    <td className="px-6 py-4 capitalize">{m.membershipType}</td>
                    <td className="px-6 py-4">{new Date(m.endDate).toLocaleDateString()}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColor(m.paymentStatus)}`}>
                        {m.paymentStatus}
                      </span>
                    </td>
                    <td className="px-6 py-4 space-x-3">
                      <Link to={`/members/${m.id}`} className="text-blue-600 hover:underline text-sm">View</Link>
                      <Link to={`/members/${m.id}/edit`} className="text-gray-600 hover:underline text-sm">Edit</Link>
                      <button
                        onClick={() => handleDelete(m.id, m.fullName)}
                        className="text-red-600 hover:underline text-sm cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-gray-500">{pagination.total} total members</span>
            <div className="space-x-2">
              <button
                onClick={() => fetchMembers(pagination.page - 1)}
                disabled={pagination.page <= 1}
                className="px-3 py-1 border rounded disabled:opacity-50 cursor-pointer"
              >
                Prev
              </button>
              <span className="text-sm">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                onClick={() => fetchMembers(pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages}
                className="px-3 py-1 border rounded disabled:opacity-50 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
