import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  getCustomers,
  getCustomerDetails,
  toggleCustomerStatus
} from '../../services/adminService';
import { useSettings } from '../../context/SettingsContext';
import {
  Users,
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  CalendarCheck,
  Mail,
  Phone
} from 'lucide-react';
import toast from 'react-hot-toast';

const AdminCustomers = () => {
  const { currencySymbol } = useSettings();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [inspectCustomer, setInspectCustomer] = useState(null);

  const fetchCustomerList = async () => {
    setLoading(true);
    try {
      const res = await getCustomers({ search: searchTerm.trim() });
      if (res.success) {
        setCustomers(res.data || []);
      }
    } catch (err) {
      toast.error('Failed to load customer directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomerList();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchCustomerList();
  };

  const handleToggleStatus = async (id) => {
    try {
      const res = await toggleCustomerStatus(id);
      if (res.success) {
        toast.success(res.message);
        fetchCustomerList();
      }
    } catch (err) {
      toast.error('Failed to update status.');
    }
  };

  const handleInspect = async (id) => {
    try {
      const res = await getCustomerDetails(id);
      if (res.success) {
        setInspectCustomer(res.data);
      }
    } catch (err) {
      toast.error('Failed to load customer profile.');
    }
  };

  return (
    <div className="admin-customers-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">Club Members</span>
          <h1 className="text-3xl font-serif">Customer Directory</h1>
          <p className="text-secondary text-sm mt-0.5">
            Registered customer accounts, booking history, and account activity states.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2 w-full sm-w-auto" style={{ minWidth: 'min(100%, 260px)' }}>
          <div className="relative flex-1 min-w-0">
            <input
              type="text"
              placeholder="Search name, email, phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-control text-sm w-full"
              style={{ paddingLeft: '2.4rem', height: '38px' }}
            />
            <Search size={16} className="text-muted absolute left-3 top-2.5" />
          </div>
          <button type="submit" className="btn btn-primary btn-sm flex-shrink-0">Search</button>
        </form>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden mb-6">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Joined Date</th>
                <th>Total Bookings</th>
                <th>Upcoming</th>
                <th>Completed</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-muted">Retrieving customer accounts...</td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-secondary">No customer records found.</td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="user-avatar">{c.name.charAt(0)}</div>
                        <div>
                          <p className="font-bold text-main">{c.name}</p>
                          <p className="text-xs text-muted">{c.email}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="text-xs text-secondary">{c.phone}</span>
                    </td>
                    <td>
                      <span className="text-xs text-muted">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td>
                      <span className="font-bold text-main">{c.totalBookings || 0}</span>
                    </td>
                    <td>
                      <span className="text-xs text-gold font-bold">{c.upcomingBookings || 0}</span>
                    </td>
                    <td>
                      <span className="text-xs text-success font-bold">{c.completedBookings || 0}</span>
                    </td>
                    <td>
                      {c.isGuest ? (
                        <span className="badge badge-gold">Phone Guest</span>
                      ) : (
                        <button
                          onClick={() => handleToggleStatus(c._id)}
                          className={`badge cursor-pointer ${c.isActive ? 'badge-success' : 'badge-danger'}`}
                        >
                          {c.isActive ? 'Active' : 'Deactivated'}
                        </button>
                      )}
                    </td>
                    <td className="text-right">
                      <button
                        onClick={() => handleInspect(c._id)}
                        className="btn btn-outline btn-sm p-1.5"
                        title="View profile and bookings"
                      >
                        <Eye size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Customer Modal (Portaled) */}
      {inspectCustomer &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setInspectCustomer(null)}>
            <div
              className="modal-content"
              style={{ maxWidth: 'min(650px, calc(100vw - 1.5rem))' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-gold truncate">
                  Customer Profile: {inspectCustomer.customer.name}
                </h3>
                <button onClick={() => setInspectCustomer(null)} className="btn btn-outline btn-sm flex-shrink-0">✕</button>
              </div>

              <div className="modal-body text-sm">
                <div className="p-3 bg-secondary rounded border border-color mb-4 grid grid-cols-1 sm-grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-muted block">Email:</span>
                    <span className="font-bold text-main break-all">{inspectCustomer.customer.email}</span>
                  </div>
                  <div>
                    <span className="text-muted block">Phone:</span>
                    <span className="font-bold text-main">{inspectCustomer.customer.phone}</span>
                  </div>
                </div>

              <h4 className="font-serif font-bold text-base mb-3 text-gold">
                Booking History ({inspectCustomer.bookings?.length || 0})
              </h4>

              <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
                {inspectCustomer.bookings?.length === 0 ? (
                  <p className="text-xs text-muted text-center py-4">No reservations yet.</p>
                ) : (
                  inspectCustomer.bookings.map((b) => (
                    <div key={b._id} className="p-2.5 bg-secondary rounded border border-color flex items-center justify-between text-xs">
                      <div>
                        <span className="font-mono text-gold font-bold block">{b.bookingReference}</span>
                        <span className="text-secondary">{b.gameId?.name} • {new Date(b.startAt).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-main block">{currencySymbol}{b.totalAmount}</span>
                        <span className="badge badge-gold" style={{ fontSize: '0.65rem' }}>{b.bookingStatus}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="modal-footer">
              <button onClick={() => setInspectCustomer(null)} className="btn btn-outline btn-sm">Close</button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
};

export default AdminCustomers;

