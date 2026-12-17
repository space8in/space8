import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { buildWhatsAppUrl } from '../utils/whatsappHelper';
import { safeUrl } from '../utils/sanitize';
import {
  MapPin,
  Car,
  Compass,
  Phone,
  Navigation,
  CalendarCheck,
  ExternalLink,
  MessageCircle
} from 'lucide-react';

const Location = () => {
  const { settings, loungeName } = useSettings();
  const [mountMapIframe, setMountMapIframe] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const coordinates = '11°13\'58.4"N 76°02\'17.8"E';
  const mapDirectUrl = safeUrl(settings?.mapUrl, 'https://maps.google.com/?q=11.232889,76.038278');
  const mapEmbedSrc = safeUrl(
    settings?.mapEmbedUrl,
    'https://maps.google.com/maps?q=11.232889,76.038278&hl=en&z=16&output=embed'
  );

  // Defer heavy third-party map embed slightly after first paint so the page opens instantaneously
  useEffect(() => {
    const mountTimer = setTimeout(() => setMountMapIframe(true), 120);
    const safetyRevealTimer = setTimeout(() => setMapReady(true), 3200);
    return () => {
      clearTimeout(mountTimer);
      clearTimeout(safetyRevealTimer);
    };
  }, []);

  return (
    <div className="location-page py-8 md-py-12">
      <div className="container">
        {/* Header */}
        <div className="text-center max-w-xl mx-auto mb-8 md-mb-10">
          <span className="badge badge-gold mb-2">Find Us</span>
          <h1 className="text-3xl md-text-4xl font-serif">Location &amp; Directions</h1>
          <p className="text-secondary text-sm mt-2">
            Visit {loungeName} in Areekode, Malappuram with dedicated player parking and riverside access.
          </p>
        </div>

        {/* Responsive Map & Visit Info Grid */}
        <div className="location-layout-grid mb-10">
          {/* Interactive Map Card */}
          <div className="card p-2 border-gold location-map-card relative overflow-hidden min-w-0">
            {!mapReady && (
              <div className="location-map-placeholder">
                <div className="w-12 h-12 rounded-full bg-gold/20 text-gold border border-gold/40 flex items-center justify-center mb-2">
                  <MapPin size={22} />
                </div>
                <p className="font-serif font-bold text-main text-base">{loungeName} Arena</p>
                <p className="text-xs text-secondary mt-0.5">
                  {settings?.city || 'Areekode'}, Malappuram · Loading live map...
                </p>
                <a
                  href={mapDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-gold btn-xs mt-3 inline-flex items-center gap-1.5"
                >
                  <span>Open in Google Maps</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            )}

            {mountMapIframe && (
              <iframe
                src={mapEmbedSrc}
                width="100%"
                height="100%"
                onLoad={() => setMapReady(true)}
                style={{
                  border: 0,
                  borderRadius: 'var(--radius-md)',
                  opacity: mapReady ? 1 : 0,
                  transition: 'opacity 0.25s ease'
                }}
                allowFullScreen=""
                loading="eager"
                referrerPolicy="no-referrer-when-downgrade"
                title={`${loungeName} Location Map`}
              />
            )}
          </div>

          {/* Quick Info Card */}
          <div className="card p-5 md-p-6 flex flex-col justify-between min-w-0">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <h3 className="font-serif font-bold text-xl text-gold flex items-center gap-2">
                  <Navigation size={20} />
                  <span>Visit Details</span>
                </h3>
                <span className="badge badge-burgundy text-xs">{settings?.city || 'Areekode'}</span>
              </div>

              <div className="flex flex-col gap-3.5 text-sm">
                <div>
                  <p className="text-xs text-muted">Physical Address:</p>
                  <p className="font-bold text-main mt-0.5 break-words">
                    {settings?.address || 'Main Road, Areekode, Malappuram, Kerala 673639'}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted">GPS Coordinates:</p>
                  <p className="font-mono text-gold text-xs font-bold mt-0.5 flex items-center gap-1.5 break-all">
                    <Compass size={14} className="flex-shrink-0" />
                    <span>{coordinates}</span>
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted">Landmark &amp; Region:</p>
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
                      `Hello ${loungeName}! I'm checking directions & table availability.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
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
                    rel="noopener noreferrer"
                    className="btn btn-outline btn-sm w-full text-center flex items-center justify-center gap-1.5"
                  >
                    <span>Open in Google Maps</span>
                    <ExternalLink size={14} />
                  </a>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-color">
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

