import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { getGames } from '../services/gameService';
import { ArrowRight } from 'lucide-react';

const TAGLINES = [
  'Make your shot count.',
  'Good games start here.',
  'Aim. Strike. Repeat.',
  'Precision & lounge comfort.'
];

const Home = () => {
  const { settings, currencySymbol } = useSettings();
  const navigate = useNavigate();
  const [games, setGames] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);

  // Interactive 3D Hold-and-Drag State
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [tuckingIdx, setTuckingIdx] = useState(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const draggedDistanceRef = useRef(0);
  const activeDragRef = useRef(false);

  useEffect(() => {
    const loadGames = async () => {
      try {
        const res = await getGames();
        if (res.success && Array.isArray(res.data)) {
          const activeList = res.data.filter((g) => g.isActive !== false);
          setGames(activeList);
        }
      } catch (err) {
        console.error('Failed to load Space8 games:', err);
      }
    };
    loadGames();
  }, []);

  const deckItems =
    games.length > 0
      ? games
      : [
          {
            _id: 'fallback-1',
            name: '8-Ball American Pool',
            category: 'American Billiards',
            coverImage:
              'https://images.unsplash.com/photo-1544919982-b61976f0ba43?auto=format&fit=crop&w=1000&q=85',
            pricingConfiguration: { basePrice: 150, priceUnit: 'per_hour' }
          },
          {
            _id: 'fallback-2',
            name: 'Championship Snooker',
            category: 'Snooker & Pool',
            coverImage:
              'https://images.unsplash.com/photo-1575361204480-aadea25e6e68?auto=format&fit=crop&w=1000&q=85',
            pricingConfiguration: { basePrice: 250, priceUnit: 'per_hour' }
          },
          {
            _id: 'fallback-3',
            name: 'PS5 Gaming Pods',
            category: 'Console Gaming',
            coverImage:
              'https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?auto=format&fit=crop&w=1000&q=85',
            pricingConfiguration: { basePrice: 100, priceUnit: 'per_hour' }
          }
        ];

  const cycleCardBehind = (currentActiveIdx) => {
    if (deckItems.length <= 1) return;
    setTuckingIdx(currentActiveIdx);
    setActiveIndex((prev) => (prev + 1) % deckItems.length);
    setTimeout(() => {
      setTuckingIdx(null);
    }, 450);
  };

  // Gentle auto-cycle when user is not touching/dragging
  useEffect(() => {
    if (deckItems.length <= 1 || isDragging) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % deckItems.length);
    }, 4200);
    return () => clearInterval(timer);
  }, [deckItems.length, isDragging]);

  // Global pointer tracking while holding/dragging anywhere on screen
  useEffect(() => {
    const handlePointerMove = (e) => {
      if (!activeDragRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      draggedDistanceRef.current = Math.max(draggedDistanceRef.current, Math.hypot(dx, dy));
      setDragOffset({ x: dx, y: dy });
    };

    const handlePointerUp = () => {
      if (!activeDragRef.current) return;
      activeDragRef.current = false;
      setIsDragging(false);

      const movedDist = draggedDistanceRef.current;
      setDragOffset({ x: 0, y: 0 });

      // Whenever dragged to any position (> 16px) and released, send it behind the stack!
      if (movedDist > 16) {
        cycleCardBehind(activeIndex);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [activeIndex, deckItems.length]);

  const handleCardPointerDown = (e, isActiveCard) => {
    if (!isActiveCard) return;
    e.preventDefault();
    activeDragRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    draggedDistanceRef.current = 0;
    setIsDragging(true);
    setDragOffset({ x: 0, y: 0 });
  };

  const handleCardClick = (item, isActiveCard) => {
    // Only navigate when it was a crisp tap (not a drag gesture)
    if (draggedDistanceRef.current > 12) return;
    if (!isActiveCard) return;
    if (!String(item._id).startsWith('fallback-')) {
      navigate(`/book?gameId=${item._id}`);
    } else {
      navigate('/book');
    }
  };

  const getPositionClass = (idx) => {
    if (tuckingIdx === idx) return 'deck-card--tucking';
    const n = deckItems.length;
    if (n === 1) return 'deck-card--active';
    const offset = (idx - activeIndex + n) % n;
    if (offset === 0) return 'deck-card--active';
    if (offset === 1) return 'deck-card--below-1';
    if (offset === 2) return 'deck-card--below-2';
    return 'deck-card--back';
  };

  const getCardDynamicStyle = (idx, isActiveCard, posClass) => {
    const dist = Math.hypot(dragOffset.x, dragOffset.y);
    const dragProgress = Math.min(1, dist / 140);
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
    const baseX = isMobile ? -10 : -16;
    const baseY = isMobile ? -4 : -6;
    const baseZ = isMobile ? 46 : 52;

    if (isActiveCard && isDragging) {
      const { x, y } = dragOffset;
      const rotY = Math.max(-24, Math.min(24, x * 0.12));
      const rotX = Math.max(-20, Math.min(20, -y * 0.1));
      const rotZ = Math.max(-14, Math.min(14, -2.5 + x * 0.055));
      const scale = Math.max(0.95, 1.03 - dist * 0.00025);

      return {
        transform: `translate3d(${baseX + x}px, ${baseY + y}px, 65px) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg) scale(${scale})`,
        zIndex: 10
      };
    }

    // Smoothly advance the next diagonal angled card up-left behind the dragged card
    if (isDragging && posClass === 'deck-card--below-1') {
      const startX = 12;
      const startY = isMobile ? 14 : 16;
      const curX = startX + (baseX - startX) * dragProgress;
      const curY = startY + (baseY - startY) * dragProgress;
      const curZ = -12 + (baseZ + 12) * dragProgress * 0.5;
      const curRot = 2.2 + (-2.5 - 2.2) * dragProgress;
      const curScale = 0.96 + 0.04 * dragProgress;
      return {
        transform: `translate3d(${curX}px, ${curY}px, ${curZ}px) rotateZ(${curRot}deg) scale(${curScale})`,
        zIndex: 4,
        transition: 'transform 0.08s linear'
      };
    }

    return undefined;
  };

  const getSheenStyle = (isActiveCard) => {
    if (!isActiveCard || !isDragging) return undefined;
    const angle = 130 + dragOffset.x * 0.25 - dragOffset.y * 0.15;
    return {
      background: `linear-gradient(${angle}deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.1) 38%, transparent 66%)`
    };
  };

  const rawHeading = settings?.heroContent?.heading?.trim();
  const isDefaultHeading =
    !rawHeading ||
    rawHeading === 'One Space Endless Experience' ||
    rawHeading === 'Your Game. Your Time. Space8.';
  const heroSubheading =
    settings?.heroContent?.subheading?.trim() ||
    'Experience world-class American tournament pool, championship snooker tables, next-gen PS5 gaming pods. Book online in seconds.';
  const rawBadge = settings?.heroContent?.badge?.trim();
  const customBadge =
    rawBadge && rawBadge !== 'Space8 Premium Billiards & Lounge' ? rawBadge : null;

  return (
    <div className="home-page">
      <section className="hero-video-showcase">
        <div className="container flex flex-col items-center">
          {customBadge && (
            <span className="badge badge-gold mb-2 text-xs">{customBadge}</span>
          )}
          {/* Editorial Headline */}
          <h1 className="hero-showcase-title">
            {isDefaultHeading ? (
              <>
                One Space <span className="accent-word">Endless Experience</span>
              </>
            ) : (
              rawHeading
            )}
          </h1>
          <p className="hero-showcase-sub">
            {heroSubheading}
          </p>

          {/* Interactive 3D Draggable Below-to-Above Card Deck */}
          <div className="deck-stage">
            {deckItems.map((item, idx) => {
              const posClass = getPositionClass(idx);
              const isActive = posClass === 'deck-card--active';
              const price = item.pricingConfiguration?.basePrice;
              const unit = item.pricingConfiguration?.priceUnit === 'per_30_min' ? '30m' : 'hr';

              return (
                <div
                  key={item._id}
                  onPointerDown={(e) => handleCardPointerDown(e, isActive)}
                  onClick={() => handleCardClick(item, isActive)}
                  className={`deck-card ${posClass} ${isActive && isDragging ? 'is-dragging' : ''}`}
                  style={getCardDynamicStyle(idx, isActive, posClass)}
                >
                  <img src={item.coverImage} alt={item.name} draggable={false} />
                  <div className="deck-card-sheen" style={getSheenStyle(isActive)} />
                  <div className="deck-card-overlay">
                    <span
                      className="text-xs uppercase tracking-wider font-semibold"
                      style={{ color: '#F6DFAF' }}
                    >
                      {item.name}
                    </span>
                    <p className="font-serif font-bold text-lg text-white mt-0.5">
                      {TAGLINES[idx % TAGLINES.length]}
                    </p>
                    {price && (
                      <span
                        className="text-xs font-bold mt-1 inline-block"
                        style={{ color: 'rgba(255,255,255,0.88)' }}
                      >
                        From {currencySymbol}{price}/{unit} • Pay after play
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Card Stack Dots */}
          {deckItems.length > 1 && (
            <div className="deck-dots">
              {deckItems.map((item, idx) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`deck-dot ${idx === activeIndex ? 'active' : ''}`}
                  aria-label={`Show ${item.name}`}
                />
              ))}
            </div>
          )}

          {/* Primary Pill CTA Button */}
          <Link to="/book" className="reserve-pill-cta">
            <span>Reserve your table</span>
            <span className="reserve-pill-arrow">
              <ArrowRight size={20} />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Home;
