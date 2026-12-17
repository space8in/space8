import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getGameBySlug, getCachedGameBySlug } from '../services/gameService';
import { useSettings } from '../context/SettingsContext';
import {
  CalendarCheck,
  Clock,
  Layers,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  DollarSign
} from 'lucide-react';

const GameDetails = () => {
  const { slug } = useParams();
  const { currencySymbol } = useSettings();
  const cachedInitial = getCachedGameBySlug(slug);
  const [game, setGame] = useState(cachedInitial);
  const [activeImage, setActiveImage] = useState(cachedInitial?.coverImage || '');
  const [loading, setLoading] = useState(!cachedInitial);
  const [error, setError] = useState(null);

  useEffect(() => {
    const cached = getCachedGameBySlug(slug);
    if (cached) {
      setGame(cached);
      setActiveImage(cached.coverImage || '');
      setLoading(false);
    } else {
      setLoading(true);
    }

    const fetchDetails = async () => {
      try {
        const res = await getGameBySlug(slug);
        if (res.success) {
          setGame(res.data);
          setActiveImage(res.data.coverImage);
        } else {
          setError(res.message || 'Game not found.');
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load game details.');
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [slug]);

  if (loading) {
    return (
      <div className="container py-24 text-center text-muted">
        Loading game specifications...
      </div>
    );
  }

  if (error || !game) {
    return (
      <div className="container py-24 text-center">
        <h2 className="text-2xl font-serif text-danger mb-3">Game Not Found</h2>
        <p className="text-secondary text-sm mb-6">{error || 'This activity is currently unavailable.'}</p>
        <Link to="/games" className="btn btn-outline btn-sm">
          <ArrowLeft size={16} /> Back to Games
        </Link>
      </div>
    );
  }

  const galleryList = [game.coverImage, ...(game.galleryImages || [])].filter(Boolean);
  const isPerHalfHour = game.pricingConfiguration?.priceUnit === 'per_30_min';

  return (
    <div className="game-details-page py-12">
      <div className="container">
        {/* Breadcrumb Navigation */}
        <div className="mb-6">
          <Link to="/games" className="text-sm text-secondary hover:text-gold flex items-center gap-1 inline-flex">
            <ArrowLeft size={14} /> Back to all games
          </Link>
        </div>

        <div className="grid grid-cols-1 lg-grid-cols-3 gap-8">
          {/* Left Column: Visuals & Description (2 cols) */}
          <div className="col-span-2 flex flex-col gap-8">
            {/* Gallery Section */}
            <div className="card p-3">
              <div className="main-display-image-box mb-3 rounded-lg overflow-hidden" style={{ maxHeight: '460px' }}>
                <img
                  src={activeImage}
                  alt={game.name}
                  className="w-full h-full object-cover rounded-lg"
                  style={{ maxHeight: '460px', width: '100%', objectFit: 'cover' }}
                />
              </div>

              {galleryList.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {galleryList.map((imgUrl, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveImage(imgUrl)}
                      className={`thumbnail-selector-btn rounded-md overflow-hidden ${activeImage === imgUrl ? 'active-thumb' : ''}`}
                      style={{
                        width: '80px',
                        height: '60px',
                        flexShrink: 0,
                        border: activeImage === imgUrl ? '2px solid var(--accent-gold)' : '1px solid var(--border-color)',
                        cursor: 'pointer',
                        padding: 0,
                        background: 'transparent'
                      }}
                    >
                      <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Description & Specs */}
            <div className="card">
              <span className="badge badge-gold mb-2">{game.category}</span>
              <h1 className="text-3xl font-serif font-bold mb-4">{game.name}</h1>
              <p className="text-secondary leading-relaxed mb-6 whitespace-pre-line">
                {game.description}
              </p>

              {/* Bookable Tables / Stations from Database */}
              <div className="pt-6 border-t border-color">
                <h3 className="text-xl font-bold font-serif mb-4 flex items-center gap-2">
                  <Layers size={20} className="text-gold" />
                  <span>Available Bookable Units ({game.resources?.length || 0})</span>
                </h3>

                <div className="grid grid-cols-1 md-grid-cols-2 gap-4">
                  {game.resources?.map((res) => (
                    <div key={res._id} className="p-3 bg-secondary rounded-md border border-color flex items-center justify-between">
                      <div>
                        <p className="font-bold text-sm text-main">{res.name}</p>
                        <p className="text-xs text-muted">Code: {res.resourceCode} • Capacity: {res.capacity} Players</p>
                      </div>
                      <span className="badge badge-success text-xs">Ready</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Rules & Lounge Etiquette */}
              {game.bookingRules && game.bookingRules.length > 0 && (
                <div className="pt-6 mt-6 border-t border-color">
                  <h3 className="text-xl font-bold font-serif mb-3 flex items-center gap-2">
                    <ShieldCheck size={20} className="text-gold" />
                    <span>Lounge Rules & Etiquette</span>
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {game.bookingRules.map((rule, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-sm text-secondary">
                        <CheckCircle2 size={16} className="text-gold flex-shrink-0 mt-0.5" />
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Pricing & Booking Action Card (1 col) */}
          <div>
            <div className="card sticky-pricing-card" style={{ position: 'sticky', top: '90px' }}>
              <div className="border-b border-color pb-4 mb-4">
                <span className="text-xs text-muted uppercase tracking-wider">Standard Hourly Rate</span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-bold font-serif text-gold">
                    {currencySymbol}{game.pricingConfiguration.basePrice}
                  </span>
                  <span className="text-secondary text-sm">
                    /{isPerHalfHour ? '30 minutes' : 'hour'}
                  </span>
                </div>
                {game.pricingConfiguration.peakPrice && (
                  <p className="text-xs text-muted mt-1">
                    * Peak rate: {currencySymbol}{game.pricingConfiguration.peakPrice}/hr ({game.pricingConfiguration.peakHoursStart || '18:00'} to {game.pricingConfiguration.peakHoursEnd || '23:30'})
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-3 mb-6">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-secondary">Minimum Session:</span>
                  <span className="font-bold">{game.minimumDuration} minutes</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-secondary">Allowed Durations:</span>
                  <span className="font-bold">
                    {game.allowedDurations?.map(d => `${d}m`).join(', ')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-secondary">Slot Interval:</span>
                  <span className="font-bold">Every {game.bookingIncrement || 30} mins</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-secondary">Advance Booking:</span>
                  <span className="font-bold">Up to {game.advanceBookingDays || 14} days</span>
                </div>
              </div>

              <Link
                to={`/book?gameId=${game._id}`}
                className="btn btn-gold w-full text-center py-3"
              >
                <CalendarCheck size={18} />
                <span>Reserve A Table Now</span>
              </Link>

              <p className="text-center text-xs text-muted mt-3">
                Live availability verified by backend engine. No double-bookings.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GameDetails;

