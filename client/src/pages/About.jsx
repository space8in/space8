import React from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { buildWhatsAppUrl } from '../utils/whatsappHelper';
import {
  Sparkles,
  Award,
  ShieldCheck,
  Coffee,
  Users,
  Target,
  Gamepad2,
  CalendarCheck,
  MessageCircle
} from 'lucide-react';

const About = () => {
  const { settings, loungeName } = useSettings();
  const about = settings?.aboutContent || {};

  return (
    <div className="about-page py-12">
      <div className="container">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="badge badge-gold mb-2">Our Heritage</span>
          <h1 className="text-4xl font-serif">{about.title || 'Crafted for Connoisseurs of the Game'}</h1>
          <p className="text-secondary text-sm mt-3">
            A sanctuary where craftsmanship, acoustic comfort, and championship play converge.
          </p>
        </div>

        {/* Story Section */}
        <div className="grid grid-cols-1 lg-grid-cols-2 gap-12 items-center mb-16">
          <div>
            <span className="badge badge-burgundy mb-3">Our Philosophy</span>
            <h2 className="text-2xl font-serif font-bold mb-4">Precision. Ambiance. Mastery.</h2>
            <p className="text-secondary leading-relaxed mb-4">
              {about.story ||
                `Founded with an uncompromising passion for precision American cue sports and refined leisure, ${loungeName} brings an elevated club atmosphere where players of all skill levels can hone their craft. From tournament-grade Simonis cloths and Aramith balls to atmospheric lounge lighting and high-fidelity sound, every detail is engineered for perfection.`}
            </p>
            <p className="text-secondary leading-relaxed mb-6">
              Unlike crowded commercial parlours, our lounge guarantees reserved tables through our real-time online reservation platform. You never have to wait in line or settle for warped cues or worn cloths.
            </p>

            <div className="flex items-center gap-3 flex-wrap">
              <Link to="/book" className="btn btn-primary btn-md rounded-full">
                <CalendarCheck size={18} />
                <span>Reserve A Table Today</span>
              </Link>
              <a
                href={buildWhatsAppUrl(settings?.contactPhone, `Hello ${loungeName}! I'd like to know more about the club.`)}
                target="_blank"
                rel="noreferrer"
                className="btn-whatsapp"
              >
                <MessageCircle size={16} />
                <span>WhatsApp Lounge</span>
              </a>
            </div>
          </div>

          <div className="card p-2 border-gold">
            <img
              src="https://images.unsplash.com/photo-1544919982-b61976f0ba43?auto=format&fit=crop&w=1200&q=85"
              alt={`${loungeName} American Billiards Table`}
              className="rounded-lg shadow-lg w-full"
            />
          </div>
        </div>

        {/* Equipment & Standards Grid */}
        <div className="mb-16">
          <div className="text-center max-w-xl mx-auto mb-8">
            <span className="badge badge-gold mb-2">The Difference</span>
            <h2 className="text-3xl font-serif">Tournament Specifications</h2>
          </div>

          <div className="grid grid-cols-1 md-grid-cols-2 lg-grid-cols-4 gap-6">
            <div className="card p-5 text-center">
              <div className="kpi-icon-box mx-auto mb-3">
                <Target size={22} />
              </div>
              <h4 className="font-bold mb-1">Strachan 6811 Cloth</h4>
              <p className="text-xs text-secondary">
                100% pure English wool cloth, maintained and ironed daily for pinpoint nap speed.
              </p>
            </div>

            <div className="card p-5 text-center">
              <div className="kpi-icon-box mx-auto mb-3">
                <Award size={22} />
              </div>
              <h4 className="font-bold mb-1">Aramith Pro Balls</h4>
              <p className="text-xs text-secondary">
                Genuine phenolic resin tournament balls offering perfect spherical balance and rebound.
              </p>
            </div>

            <div className="card p-5 text-center">
              <div className="kpi-icon-box mx-auto mb-3">
                <Gamepad2 size={22} />
              </div>
              <h4 className="font-bold mb-1">Next-Gen PS5 Bays</h4>
              <p className="text-xs text-secondary">
                4K 120Hz OLED monitors with DualSense haptic feedback and premium leather seating.
              </p>
            </div>

            <div className="card p-5 text-center">
              <div className="kpi-icon-box mx-auto mb-3">
                <Coffee size={22} />
              </div>
              <h4 className="font-bold mb-1">Boutique Cafe Bar</h4>
              <p className="text-xs text-secondary">
                Pour-over single origins, chilled artisan mocktails, and freshly baked appetizers.
              </p>
            </div>
          </div>
        </div>

        {/* Club Stats */}
        <div className="card bg-secondary p-8 border-gold">
          <div className="grid grid-cols-2 md-grid-cols-4 gap-6 text-center">
            {(about.stats || [
              { label: 'Championship Tables', value: '8+' },
              { label: 'Club Members', value: '2,500+' },
              { label: 'Tournaments Hosted', value: '45+' },
              { label: 'Customer Rating', value: '4.9 ★' }
            ]).map((s, idx) => (
              <div key={idx}>
                <p className="font-serif font-bold text-3xl md-text-4xl text-gold mb-1">{s.value}</p>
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

