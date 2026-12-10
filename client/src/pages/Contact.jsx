import React, { useState } from 'react';
import { useSettings } from '../context/SettingsContext';
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  Send,
  MessageSquare,
  HelpCircle,
  ChevronDown
} from 'lucide-react';
import toast from 'react-hot-toast';

const Contact = () => {
  const { settings, businessHours } = useSettings();
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitting(true);
    setTimeout(() => {
      toast.success('Your message has been sent to lounge reception. We will contact you shortly!');
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
      setSubmitting(false);
    }, 800);
  };

  const faqs = settings?.faqs || [
    {
      question: 'Do I need to book in advance?',
      answer: 'Walk-ins are welcome subject to table availability, but we strongly recommend booking online via our site to guarantee your preferred table or station without waiting.'
    },
    {
      question: 'Can I bring my own cue stick?',
      answer: 'Absolutely! Players are welcome to bring their own personal cues. We also provide balanced house cues, chalks, and accessories free with every session.'
    },
    {
      question: 'What is your cancellation policy?',
      answer: 'You can cancel any booking up to 2 hours before the start time directly from your "My Bookings" dashboard for a full refund or reschedule credit.'
    },
    {
      question: 'Is there food and beverage service available?',
      answer: 'Yes, our lounge offers specialty gourmet appetizers, artisan coffee, chilled mocktails, and fresh snacks served directly to your table.'
    }
  ];

  return (
    <div className="contact-page py-12">
      <div className="container">
        {/* Header */}
        <div className="text-center max-w-xl mx-auto mb-12">
          <span className="badge badge-gold mb-2">Get In Touch</span>
          <h1 className="text-4xl font-serif">Contact Reception</h1>
          <p className="text-secondary text-sm mt-2">
            Have questions about club memberships, corporate events, or tournament registrations? Reach out to our concierge desk.
          </p>
        </div>

        <div className="grid grid-cols-1 lg-grid-cols-3 gap-8 mb-16">
          {/* Contact Information (1 col) */}
          <div className="card p-6 flex flex-col justify-between">
            <div>
              <h3 className="font-serif font-bold text-xl mb-6 text-gold">Lounge Concierge</h3>

              <div className="flex flex-col gap-5">
                <div className="flex items-start gap-3">
                  <div className="kpi-icon-box" style={{ width: '40px', height: '40px' }}>
                    <MapPin size={18} />
                  </div>
                  <div>
                    <h5 className="font-bold text-sm text-main">Physical Address</h5>
                    <p className="text-xs text-secondary mt-0.5 leading-relaxed">
                      {settings?.address || 'Main Road, Areekode, Malappuram, Kerala 673639'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="kpi-icon-box" style={{ width: '40px', height: '40px' }}>
                    <Phone size={18} />
                  </div>
                  <div>
                    <h5 className="font-bold text-sm text-main">Telephone & WhatsApp</h5>
                    <p className="text-xs text-secondary mt-0.5">
                      {settings?.contactPhone || '+91 98765 43210'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="kpi-icon-box" style={{ width: '40px', height: '40px' }}>
                    <Mail size={18} />
                  </div>
                  <div>
                    <h5 className="font-bold text-sm text-main">Email Inquiries</h5>
                    <p className="text-xs text-secondary mt-0.5">
                      {settings?.contactEmail || 'contact@billiardslounge.site'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="kpi-icon-box" style={{ width: '40px', height: '40px' }}>
                    <Clock size={18} />
                  </div>
                  <div>
                    <h5 className="font-bold text-sm text-main">Club Hours</h5>
                    <p className="text-xs text-secondary mt-0.5">
                      Daily: 10:00 AM – 11:30 PM (Midnight on Fri-Sun)
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-color text-xs text-muted">
              Reservations are exclusively managed online via our real-time booking engine.
            </div>
          </div>

          {/* Interactive Contact Form (2 cols) */}
          <div className="card p-6 col-span-2">
            <h3 className="font-serif font-bold text-xl mb-4 text-gold flex items-center gap-2">
              <MessageSquare size={20} />
              <span>Send Us a Message</span>
            </h3>

            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 md-grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Your Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vikramaditya"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="form-control"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. +91 98765 43210"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="form-control"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md-grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. vikram@example.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="form-control"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Subject</label>
                  <input
                    type="text"
                    placeholder="e.g. Corporate Event / Frame Coaching"
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    className="form-control"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Message *</label>
                <textarea
                  required
                  rows={4}
                  placeholder="How can our concierge assist your visit?"
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="form-control"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-gold btn-md"
              >
                <Send size={16} />
                <span>{submitting ? 'Sending...' : 'Send Message'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* FAQs Accordion */}
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-6">
            <span className="badge badge-burgundy mb-2">Common Inquiries</span>
            <h2 className="text-2xl font-serif">Frequently Asked Questions</h2>
          </div>

          <div className="flex flex-col gap-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className="card p-4">
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between text-left font-bold text-main"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      size={18}
                      className={`text-gold transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <p className="text-sm text-secondary mt-3 pt-3 border-t border-color leading-relaxed">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Contact;

