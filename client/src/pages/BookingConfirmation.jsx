import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getBookingByIdentifier } from '../services/bookingService';
import { useSettings } from '../context/SettingsContext';
import { saveGuestBookingRef } from '../utils/guestBookingsStorage';
import { formatVenueDateTime, formatVenueTime } from '../utils/venueDate';
import { downloadBookingBill } from '../utils/bookingBill';
import {
  CheckCircle2,
  Printer,
  Download,
  MapPin,
  Phone,
  ArrowRight
} from 'lucide-react';

const BookingConfirmation = () => {
  const { bookingId } = useParams();
  const { currencySymbol, settings } = useSettings();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchBooking = async () => {
      setLoading(true);
      try {
        const res = await getBookingByIdentifier(bookingId);
        if (res.success) {
          setBooking(res.data);
          if (res.data?.bookingReference && !res.data?.customerId) {
            saveGuestBookingRef(res.data.bookingReference);
          }
        } else {
          setError(res.message || 'Reservation not found.');
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to retrieve reservation details.');
      } finally {
        setLoading(false);
      }
    };

    fetchBooking();
  }, [bookingId]);

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="container py-24 text-center text-muted">
        Loading confirmation ticket...
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="container py-24 text-center">
        <h2 className="text-2xl font-serif text-danger mb-3">Reservation Not Found</h2>
        <p className="text-secondary text-sm mb-6">{error}</p>
        <Link to="/" className="btn btn-outline btn-sm">
          Return to Home
        </Link>
      </div>
    );
  }

  const startFormatted = formatVenueDateTime(booking.startAt, {
    dateStyle: 'full',
    timeStyle: 'short'
  });

  const endFormatted = formatVenueTime(booking.endAt);

  return (
    <div className="booking-confirmation-page py-12">
      <div className="container max-w-2xl mx-auto">
        {/* Printable Ticket Card */}
        <div className="card p-8 border-gold printable-receipt">
          {/* Top Success Banner */}
          <div className="text-center pb-6 border-b border-color">
            <div className="w-16 h-16 rounded-full bg-success-light text-success flex items-center justify-center mx-auto mb-4 border border-success">
              <CheckCircle2 size={36} />
            </div>
            <span className="badge badge-gold mb-2">Reservation Confirmed</span>
            <h1 className="text-3xl font-serif font-bold text-main mb-1">
              You're Booked & Ready!
            </h1>
            <p className="text-secondary text-sm">
              We look forward to hosting you at {settings?.loungeName || 'Space8'}.
            </p>
          </div>

          {/* Order ID & Booking Reference Pill */}
          <div className="my-6 p-4 bg-secondary rounded-lg border border-color flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-xs text-muted">Order ID</p>
              <p className="text-xl font-mono font-bold text-burgundy tracking-wider">
                {booking.orderId || booking.bookingReference}
              </p>
              {booking.orderId && (
                <p className="text-xs text-muted font-mono mt-0.5">
                  Ref: {booking.bookingReference}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="badge badge-gold">
                {booking.paymentStatus === 'paid' ? 'Paid' : 'Pay After Play'}
              </span>
              <span className="badge badge-success">
                {booking.bookingStatus?.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Details Table */}
          <div className="flex flex-col gap-3 text-sm pb-6 border-b border-color">
            <div className="flex justify-between py-1">
              <span className="text-secondary">Customer Name:</span>
              <span className="font-bold text-main">{booking.customerName}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-secondary">Game & Activity:</span>
              <span className="font-bold text-main">{booking.gameId?.name || 'Lounge Activity'}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-secondary">Assigned Table / Station:</span>
              <span className="font-bold text-gold">
                {booking.resourceId?.name || 'Auto-Assigned Station'} ({booking.resourceId?.resourceCode || 'Ready'})
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-secondary">Date & Time:</span>
              <span className="font-bold text-main text-right">
                {startFormatted} – {endFormatted}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-secondary">Duration:</span>
              <span className="font-bold text-main">{booking.durationMinutes} Minutes</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-secondary">Payment Mode:</span>
              <span className="font-bold text-burgundy uppercase">
                {booking.paymentStatus === 'paid'
                  ? `PAID (${booking.paymentMode || 'DESK'})`
                  : booking.paymentStatus === 'refunded'
                  ? `REFUNDED (${currencySymbol}${booking.refundAmount || booking.totalAmount})`
                  : 'PAY AFTER PLAY (CASH / UPI AT DESK)'}
              </span>
            </div>
            <div className="flex justify-between py-2 border-t border-color text-base">
              <span className="font-bold text-secondary">Total Amount:</span>
              <span className="text-xl font-serif font-bold text-gold">
                {currencySymbol}{booking.totalAmount}
              </span>
            </div>
          </div>

          {/* Lounge Location & Arrival Notice */}
          <div className="my-6 p-4 bg-secondary rounded-lg border border-color text-xs text-secondary flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <MapPin size={16} className="text-gold flex-shrink-0 mt-0.5" />
              <span>{settings?.address || 'Main Road, Areekode, Malappuram, Kerala 673639'}</span>
            </div>
            <div className="flex items-start gap-2">
              <Phone size={16} className="text-gold flex-shrink-0 mt-0.5" />
              <span>Reception Assistance: {settings?.contactPhone || '+91 98765 43210'}</span>
            </div>
            <p className="text-muted mt-1 border-t border-color pt-2">
              * Please arrive 10 minutes prior to your session start. Tables are held for up to 15 minutes past start time.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between flex-wrap gap-3 pt-2 no-print">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => downloadBookingBill(booking, settings)}
                className="btn btn-gold btn-sm flex items-center gap-2 font-bold"
              >
                <Download size={16} />
                <span>Download Bill</span>
              </button>
              <button onClick={handlePrint} className="btn btn-outline btn-sm flex items-center gap-2">
                <Printer size={16} />
                <span>Print Ticket</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Link to="/my-bookings" className="btn btn-outline btn-sm">
                My Bookings
              </Link>
              <Link to="/book" className="btn btn-primary btn-sm flex items-center gap-1">
                <span>Book Another</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingConfirmation;

