import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getGames, getCachedGames } from '../services/gameService';
import { useSettings } from '../context/SettingsContext';
import { ArrowRight, Search } from 'lucide-react';

const Games = () => {
  const { currencySymbol } = useSettings();
  const navigate = useNavigate();
  const initialCached = getCachedGames();
  const [games, setGames] = useState(initialCached);
  const [loading, setLoading] = useState(initialCached.length === 0);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = [
    'All',
    'Snooker & Pool',
    'Console Gaming',
    'Board Games',
    'Wellness & Relaxation'
  ];

  const fetchGamesList = async () => {
    const cachedMatch = getCachedGames({ category: selectedCategory, search: searchTerm });
    if (cachedMatch.length > 0) {
      setGames(cachedMatch);
      setLoading(false);
    } else if (games.length === 0) {
      setLoading(true);
    }
    try {
      const params = {};
      if (selectedCategory !== 'All') params.category = selectedCategory;
      if (searchTerm.trim()) params.search = searchTerm.trim();

      const res = await getGames(params);
      if (res.success) {
        setGames(res.data);
      }
    } catch (err) {
      console.error('Failed to load games:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGamesList();
  }, [selectedCategory]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchGamesList();
  };

  return (
    <div className="games-page py-8">
      <div className="container max-w-4xl mx-auto">
        {/* Clean Editorial Video Header */}
        <div className="mb-6">
          <h1 className="text-3xl md-text-4xl font-serif font-extrabold text-main leading-tight">
            What are you <span className="text-burgundy italic">playing</span> today?
          </h1>
          <p className="text-secondary text-sm mt-1">
            Tap any table or zone to pick your slot. No advance payment — pay after play.
          </p>
        </div>

        {/* Compact Filter + Search Row */}
        <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
          <div className="flex items-center gap-2 flex-wrap">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`btn btn-xs rounded-full ${
                  selectedCategory === cat ? 'btn-primary' : 'btn-outline'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative">
              <input
                type="text"
                placeholder="Search games..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="form-control"
                style={{ paddingLeft: '2.2rem', height: '36px', minWidth: '170px', borderRadius: '9999px' }}
              />
              <Search size={14} className="text-muted absolute left-3 top-2.5" />
            </div>
            <button type="submit" className="btn btn-outline btn-xs rounded-full">
              Go
            </button>
          </form>
        </div>

        {/* Video-Inspired Photo Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md-grid-cols-2 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="card p-0 overflow-hidden animate-pulse" style={{ height: '300px' }} />
            ))}
          </div>
        ) : games.length === 0 ? (
          <div className="card text-center py-12">
            <h3 className="text-lg font-bold mb-1">No Games Found</h3>
            <p className="text-secondary text-sm mb-4">
              Try a different category or search keyword.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSelectedCategory('All');
              }}
              className="btn btn-outline btn-sm mx-auto"
            >
              Show All Games
            </button>
          </div>
        ) : (
          <div className="play-cards-stack">
            {games.map((game) => {
              const unitLabel = game.pricingConfiguration?.priceUnit === 'per_30_min' ? '30 min' : 'hr';
              return (
                <div
                  key={game._id}
                  onClick={() => navigate(`/book?gameId=${game._id}`)}
                  className="play-card"
                >
                  <div className="play-card-img-wrap">
                    <img src={game.coverImage} alt={game.name} />
                    <div className="game-card-badge-top">
                      <span className="badge badge-gold">{game.category}</span>
                    </div>
                  </div>

                  <div className="play-card-body">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-serif font-extrabold text-lg text-main uppercase truncate">
                          {game.name}
                        </h3>
                        <p className="text-xs text-secondary line-clamp-2 mt-0.5">
                          {game.shortDescription}
                        </p>
                      </div>
                      <span className="play-card-circle-btn" aria-label={`Book ${game.name}`}>
                        <ArrowRight size={18} />
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-color">
                      <div>
                        <span className="text-xxs text-muted block">Starting from</span>
                        <span className="font-serif font-bold text-base text-burgundy">
                          {currencySymbol}{game.pricingConfiguration?.basePrice}
                          <span className="text-xs text-muted font-normal">/{unitLabel}</span>
                        </span>
                      </div>

                      <Link
                        to={`/games/${game.slug}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs font-semibold text-gold hover:underline"
                      >
                        Table Details →
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Games;
