import React from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { buildWhatsAppUrl } from '../utils/whatsappHelper';
import { safeUrl } from '../utils/sanitize';
import {
  MapPin,
  Car,
  Compass,
  Clock,
  Phone,
  Navigation,
  CalendarCheck,
  ExternalLink,
  MessageCircle
} from 'lucide-react';

const Location = () => {
  const { settings, loungeName } = useSettings();

  const coordinates = '11°13\'58.4"N 76°02\'17.8"E';
  const mapDirectUrl = safeUrl(settings?.mapUrl, 'https://maps.google.com/?q=11.232889,76.038278');
  const mapEmbedSrc = safeUrl(settings?.mapEmbedUrl, 'https://maps.google.com/maps?q=11.232889,76.038278&hl=en&z=17&output=embed');

  return (
    <div className="location-page py-12">
      <div className="container">
        {/* Header */}
        <div className="text-center max-w-xl mx-auto mb-10">
          <span className="badge badge-gold mb-2">Find Us</span>
          <h1 className="text-4xl font-serif">Location & Directions</h1>
          <p className="text-secondary text-sm mt-2">
            Visit our premium billiards and gaming lounge in Areekode, Malappuram with dedicated player parking and riverside ambiance.
          </p>
        </div>

        {/* Map & Location Info */}
        <div className="grid grid-cols-1 lg-grid-cols-3 gap-8 mb-12">
          {/* Map Embed (2 cols) */}
          <div className="card p-2 border-gold col-span-2 location-map-card">
            <iframe
              src={mapEmbedSrc}
              width="100%"
              height="100%"
              style={{ border: 0, minHeight: '420px', borderRadius: 'var(--radius-md)' }}
              allowFullScreen=""
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title={`${loungeName} Location Map`}
            />
          </div>

          {/* Quick Info (1 col) */}
          <div className="card p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-serif font-bold text-xl text-gold flex items-center gap-2">
                  <Navigation size={20} />
                  <span>Visit Details</span>
                </h3>
                <span className="badge badge-burgundy text-xs">{settings?.city || 'Areekode'}</span>
              </div>

              <div className="flex flex-col gap-4 text-sm">
                <div>
                  <p className="text-xs text-muted">Physical Address:</p>
                  <p className="font-bold text-main mt-0.5">
                    {settings?.address || 'Main Road, Areekode, Malappuram, Kerala 673639'}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted">GPS Coordinates:</p>
                  <p className="font-mono text-gold text-xs font-bold mt-0.5 flex items-center gap-1.5">
                    <Compass size={14} />
                    <span>{coordinates}</span>
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted">Landmark & Region:</p>
                  <p className="font-bold text-main mt-0.5">Near Chaliyar River Corridor, Areekode Town</p>
                </div>

                <div className="flex items-start gap-2 pt-2 border-t border-color">
                  <Car size={18} className="text-gold flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-main">Parking Access</p>
                    <p className="text-xs text-secondary">Dedicated parking space available for cars and two-wheelers.</p>
                  </div>
                </div>

                <div className="pt-2 flex flex-col gap-2">
                  <a
                    href={buildWhatsAppUrl(
                      settings?.contactPhone,
                      `Hello ${settings?.loungeName || 'Space8'}! I'm checking directions & table availability.`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-whatsapp w-full justify-center"
                  >
                    <MessageCircle size={15} />
                    <span>Chat on WhatsApp</span>
                  </a>
                  <a
                    href={`tel:${(settings?.contactPhone || '+919876543210').replace(/\s+/g, '')}`}
                    className="btn btn-outline btn-sm w-full text-center flex items-center justify-center gap-1.5"
                  >
                    <Phone size={14} />
                    <span>Call {settings?.contactPhone || '+91 98765 43210'}</span>
                  </a>
                  <a
                    href={mapDirectUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline btn-sm w-full text-center flex items-center justify-center gap-1.5"
                  >
                    <span>Open in Google Maps</span>
                    <ExternalLink size={14} />
                  </a>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-color">
              <Link to="/book" className="btn btn-gold w-full text-center flex items-center justify-center gap-2">
                <CalendarCheck size={18} />
                <span>Book Table Online</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Location;

