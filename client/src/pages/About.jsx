import React from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { buildWhatsAppUrl } from '../utils/whatsappHelper';
import {
  Award,
  Coffee,
  Target,
  Gamepad2,
  CalendarCheck,
  MessageCircle
} from 'lucide-react';

const InstagramIcon = ({ size = 17, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const SPACE8_INSTAGRAM_URL =
  'https://www.instagram.com/space.8_?utm_source=ig_web_button_share_sheet&fqnt=ZDNlZDc0MzIxNw==';

const About = () => {
  const { settings, loungeName } = useSettings();

  return (
    <div className="about-page py-10 md-py-12">
      <div className="container">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-10 md-mb-12">
          <span className="badge badge-gold mb-2">About {loungeName}</span>
          <h1 className="text-4xl font-serif">One Space. Built for Every Game.</h1>
          <p className="text-secondary text-sm mt-3">
            Where American 8-ball pool, championship snooker, and next-gen PS5 gaming pods come together under one signature roof.
          </p>
        </div>

        {/* Story Section */}
        <div className="grid grid-cols-1 lg-grid-cols-2 gap-10 lg-gap-12 items-center mb-14">
          <div className="min-w-0">
            <span className="badge badge-burgundy mb-3">The {loungeName} Story</span>
            <h2 className="text-2xl font-serif font-bold mb-4">Modern Lounge Culture. Zero Compromises.</h2>
            <p className="text-secondary leading-relaxed mb-4">
              {loungeName} was created as Areekode&apos;s dedicated indoor social arena — bringing friends, competitive players, and casual gamers into one refined space. Whether you&apos;re lining up a tournament break on Brunswick pool slate, chasing centuries on our championship snooker table, or locking into head-to-head FIFA &amp; CoD sessions inside private PS5 OLED pods, every setup is maintained to pro standards.
            </p>
            <p className="text-secondary leading-relaxed mb-6">
              Skip crowded parlours and endless waitlists. With real-time online slot reservations and effortless in-person desk settlement after your session, your table or pod is always ready the moment you arrive.
            </p>

            <div className="flex items-center gap-3 flex-wrap">
              <Link to="/book" className="btn btn-primary btn-md rounded-full">
                <CalendarCheck size={18} />
                <span>Reserve A Table Today</span>
              </Link>
              <a
                href={buildWhatsAppUrl(settings?.contactPhone, `Hello ${loungeName}! I'd like to know more about booking a session.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-whatsapp"
              >
                <MessageCircle size={16} />
                <span>WhatsApp</span>
              </a>
              <a
                href={SPACE8_INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-md rounded-full flex items-center gap-2 border-gold text-main"
                aria-label="Follow Space8 on Instagram"
                title="Follow @space.8_ on Instagram"
              >
                <InstagramIcon size={17} className="text-burgundy" />
                <span>Instagram</span>
              </a>
            </div>
          </div>

          <div className="card p-2 border-gold min-w-0 overflow-hidden">
            <img
              src="/images/games/8-ball-pool.jpg"
              alt={`${loungeName} American 8-Ball Pool & Gaming Arena`}
              className="rounded-lg shadow-lg w-full"
            />
          </div>
        </div>

        {/* Arena Highlights Grid */}
        <div className="mb-14">
          <div className="text-center max-w-xl mx-auto mb-8">
            <span className="badge badge-gold mb-2">Inside {loungeName}</span>
            <h2 className="text-3xl font-serif">What Makes {loungeName} Different</h2>
          </div>

          <div className="grid grid-cols-1 md-grid-cols-2 lg-grid-cols-4 gap-6">
            <div className="card p-5 text-center">
              <div className="kpi-icon-box mx-auto mb-3">
                <Target size={22} />
              </div>
              <h4 className="font-bold mb-1">8-Ball Tournament Pool</h4>
              <p className="text-xs text-secondary">
                Brunswick slate beds, crisp tournament speed rails, and balanced cues inspected daily.
              </p>
            </div>

            <div className="card p-5 text-center">
              <div className="kpi-icon-box mx-auto mb-3">
                <Award size={22} />
              </div>
              <h4 className="font-bold mb-1">Championship Snooker</h4>
              <p className="text-xs text-secondary">
                Strachan 6811 pure wool felt paired with genuine Aramith phenolic resin ball sets.
              </p>
            </div>

            <div className="card p-5 text-center">
              <div className="kpi-icon-box mx-auto mb-3">
                <Gamepad2 size={22} />
              </div>
              <h4 className="font-bold mb-1">PS5 4K 120Hz Pods</h4>
              <p className="text-xs text-secondary">
                Next-gen console bays with responsive OLED displays, DualSense controllers, and lounge seating.
              </p>
            </div>

            <div className="card p-5 text-center">
              <div className="kpi-icon-box mx-auto mb-3">
                <Coffee size={22} />
              </div>
              <h4 className="font-bold mb-1">Chilled Refreshments</h4>
              <p className="text-xs text-secondary">
                Cold brews, signature mocktails, and courtside snacks ready between frames.
              </p>
            </div>
          </div>
        </div>

        {/* Space8 Stats */}
        <div className="card bg-secondary p-6 md-p-8 border-gold">
          <div className="grid grid-cols-2 md-grid-cols-4 gap-6 text-center">
            {[
              { label: 'Gaming Zones', value: 'Pool · Snooker · PS5' },
              { label: 'Slot Booking', value: 'Instant' },
              { label: 'Community Players', value: '2,500+' },
              { label: 'Player Rating', value: '4.9 ★' }
            ].map((s, idx) => (
              <div key={idx}>
                <p className="font-serif font-bold text-2xl md-text-3xl text-gold mb-1">{s.value}</p>
                <p className="text-xs text-secondary uppercase tracking-wider">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default About;

