import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getPublicRatesCached, getCachedRates } from '../services/gameService';
import { useSettings } from '../context/SettingsContext';
import { DollarSign, Clock, ShieldCheck, CalendarCheck, HelpCircle } from 'lucide-react';

const Rates = () => {
  const { currencySymbol, settings } = useSettings();
  const initialRates = getCachedRates();
  const [ratesData, setRatesData] = useState(initialRates);
  const [loading, setLoading] = useState(initialRates.length === 0);

  useEffect(() => {
    const fetchRates = async () => {
      try {
        const res = await getPublicRatesCached();
        if (res.success) {
          setRatesData(res.rates || []);
        }
      } catch (err) {
        console.error('Failed to load rates:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchRates();
  }, []);

  return (
    <div className="rates-page py-12">
      <div className="container">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="badge badge-gold mb-2">Honest & Transparent</span>
          <h1 className="text-4xl font-serif">Rates & Pricing Matrix</h1>
          <p className="text-secondary text-sm mt-2">
            Clear, all-inclusive table and activity rates. No surprise service charges or hidden locker fees.
          </p>
        </div>

        {/* Pricing Cards Grid */}
        {loading ? (
          <div className="text-center py-16 text-muted">Loading rates from database...</div>
        ) : (
          <div className="grid grid-cols-1 md-grid-cols-2 lg-grid-cols-3 gap-6 mb-12">
            {ratesData.map((game) => {
              const isPerHalf = game.pricingConfiguration?.priceUnit === 'per_30_min';
              return (
                <div key={game._id} className="card flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="badge badge-gold">{game.category}</span>
                      {game.pricingConfiguration.weekendMultiplier > 1 && (
                        <span className="badge badge-burgundy text-xs">
                          Weekend: {game.pricingConfiguration.weekendMultiplier}x
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif font-bold text-xl mb-2">{game.name}</h3>
                    <p className="text-secondary text-xs line-clamp-2 mb-4">{game.shortDescription}</p>

                    <div className="p-4 bg-secondary rounded-lg border border-color mb-4">
                      <span className="text-xs text-muted">Standard Rate</span>
                      <div className="flex items-baseline gap-1 mt-1">
                        <span className="text-3xl font-serif font-bold text-gold">
                          {currencySymbol}{game.pricingConfiguration.basePrice}
                        </span>
                        <span className="text-secondary text-sm">
                          /{isPerHalf ? '30 minutes' : 'hour'}
                        </span>
                      </div>

                      {game.pricingConfiguration.peakPrice && (
                        <div className="mt-2 pt-2 border-t border-color flex justify-between text-xs">
                          <span className="text-muted">Peak Hours:</span>
                          <span className="font-bold text-main">
                            {currencySymbol}{game.pricingConfiguration.peakPrice}/hr
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-2 text-xs text-secondary mb-4">
                      <div className="flex justify-between">
                        <span>Minimum Booking:</span>
                        <span className="font-bold text-main">{game.minimumDuration} mins</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Available Durations:</span>
                        <span className="font-bold text-main">
                          {game.allowedDurations?.map(d => `${d}m`).join(', ')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <Link to={`/book?gameId=${game._id}`} className="btn btn-primary btn-sm w-full">
                    <CalendarCheck size={16} />
                    <span>Book Session</span>
                  </Link>
                </div>
              );
            })}
          </div>
        )}

        {/* Cancellation and Policy Card */}
        <div className="card p-6 border-gold bg-secondary">
          <div className="flex items-start gap-3">
            <ShieldCheck size={28} className="text-gold flex-shrink-0 mt-1" />
            <div>
              <h3 className="text-lg font-bold font-serif mb-1">Cancellation & Reschedule Policy</h3>
              <p className="text-sm text-secondary leading-relaxed">
                {settings?.cancellationPolicy?.terms ||
                  'Cancellations made at least 2 hours prior to the reserved slot start time are fully eligible for a 100% refund or reschedule credit. Cancellations within 2 hours are non-refundable.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Rates;

