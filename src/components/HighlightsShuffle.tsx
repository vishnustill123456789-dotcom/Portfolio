import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { Heart, Shuffle, Sparkles } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { HIGHLIGHTS, HighlightCard } from '../data/portfolioData';

interface HighlightsShuffleProps {
  userId: string;
}

export function HighlightsShuffle({ userId }: HighlightsShuffleProps) {
  const [deck, setDeck] = useState<HighlightCard[]>(HIGHLIGHTS);
  const [shuffling, setShuffling] = useState(false);
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [userLikes, setUserLikes] = useState<Set<string>>(new Set());

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'highlightLikes'),
      (snap) => {
        const counts: Record<string, number> = {};
        const mine = new Set<string>();
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          const hId = String(data.highlightId || '');
          if (!hId) return;
          counts[hId] = (counts[hId] || 0) + 1;
          if (data.ownerId === userId) {
            mine.add(hId);
          }
        });
        setLikeCounts(counts);
        setUserLikes(mine);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'highlightLikes');
        } catch {
          // Non-fatal UI display
        }
      },
    );
    return () => unsub();
  }, [userId]);

  const shuffleDeck = () => {
    if (shuffling) return;
    setShuffling(true);
    setTimeout(() => {
      setDeck((prev) => {
        const next = [...prev];
        const first = next.shift();
        if (first) next.push(first);
        return next;
      });
      setShuffling(false);
    }, 240);
  };

  const bringToFront = (id: string) => {
    setDeck((prev) => {
      const idx = prev.findIndex((c) => c.id === id);
      if (idx <= 0) return prev;
      return [...prev.slice(idx), ...prev.slice(0, idx)];
    });
  };

  const toggleLike = async (e: React.MouseEvent, highlightId: string) => {
    e.stopPropagation();
    const docId = `${highlightId}_${userId}`;
    const ref = doc(db, 'highlightLikes', docId);
    try {
      if (userLikes.has(highlightId)) {
        await deleteDoc(ref);
      } else {
        await setDoc(ref, {
          ownerId: userId,
          highlightId,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `highlightLikes/${docId}`);
    }
  };

  const active = deck[0];

  return (
    <section id="highlights" className="relative py-24">
      <div className="mx-auto w-[min(1180px,calc(100%-36px))]">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <div className="glass-panel mb-3 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--accent-1)]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Interactive Glass Deck</span>
          </div>
          <h2 className="highlights-gradient-text text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl">
            My Highlights
          </h2>
          <p className="mt-3 text-sm text-[var(--text-muted)] sm:text-base">
            Click any glass card to shuffle the deck in 3D. Every highlight reflects real
            craft, motion, and problem solving.
          </p>
        </div>

        <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Interactive 3D Fanned Glass Card Deck */}
          <div className="relative mx-auto flex h-[380px] w-full max-w-[520px] items-center justify-center sm:h-[430px]">
            {deck.slice(0, 4).map((card, index) => {
              const isTop = index === 0;
              const rotateDeg = index * 5.5 - (shuffling && isTop ? 16 : 0);
              const translateX = index * 18 + (shuffling && isTop ? -120 : 0);
              const translateY = index * 10 + (shuffling && isTop ? -26 : 0);
              const scale = 1 - index * 0.055;
              const opacity = shuffling && isTop ? 0.2 : 1 - index * 0.14;
              const liked = userLikes.has(card.id);
              const count = likeCounts[card.id] || 0;

              return (
                <div
                  key={card.id}
                  role="button"
                  tabIndex={0}
                  onClick={shuffleDeck}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      shuffleDeck();
                    }
                  }}
                  style={{
                    zIndex: deck.length - index,
                    transform: `translate3d(${translateX}px, ${translateY}px, 0) rotate(${rotateDeg}deg) scale(${scale})`,
                    opacity,
                    transition:
                      'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease',
                  }}
                  className="cursor-interactive glass-panel absolute inset-0 overflow-hidden rounded-[2rem] p-3 select-none"
                >
                  <div className="relative h-full w-full overflow-hidden rounded-[1.5rem]">
                    <img
                      src={card.image}
                      alt={card.title}
                      className="h-full w-full object-cover transition duration-700 hover:scale-105"
                      draggable={false}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                    <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
                      <span
                        className={`rounded-full bg-gradient-to-r ${card.accent} px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md`}
                      >
                        {card.tag}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => void toggleLike(e, card.id)}
                        aria-label={`Like ${card.title}`}
                        className={`cursor-interactive inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold backdrop-blur-md transition ${
                          liked
                            ? 'border-rose-400/60 bg-rose-500/80 text-white shadow-[0_0_18px_rgba(244,63,94,0.5)]'
                            : 'border-white/25 bg-black/40 text-white hover:bg-white/20'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
                        <span>{count}</span>
                      </button>
                    </div>

                    <div className="absolute bottom-5 left-5 right-5 text-white">
                      <h3 className="text-2xl font-extrabold tracking-tight">
                        {card.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-200/90 sm:text-sm">
                        {card.subtitle}
                      </p>
                      {isTop && (
                        <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-200">
                          <Shuffle className="h-3 w-3" />
                          Tap card to shuffle next
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Control column & quick thumbnails */}
          <div className="flex flex-col gap-5">
            <div className="glass-panel rounded-3xl p-6">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--accent-1)]">
                Featured Now
              </p>
              <h3 className="mt-1 text-2xl font-extrabold tracking-tight">
                {active.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                {active.subtitle}
              </p>
              <button
                type="button"
                onClick={shuffleDeck}
                className="cursor-interactive mt-5 inline-flex h-11 items-center gap-2 rounded-2xl bg-gradient-to-r from-[var(--accent-1)] to-[var(--accent-2)] px-5 text-xs font-bold text-white shadow-[0_12px_28px_rgba(56,189,248,0.28)] transition hover:-translate-y-0.5 hover:brightness-110"
              >
                <Shuffle className="h-4 w-4" />
                <span>Shuffle Highlights</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {HIGHLIGHTS.map((card) => {
                const isActive = card.id === active.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => bringToFront(card.id)}
                    className={`cursor-interactive group relative aspect-[4/3] overflow-hidden rounded-2xl border-2 transition ${
                      isActive
                        ? 'scale-[1.03] border-[var(--accent-1)] shadow-[0_0_22px_rgba(56,189,248,0.35)]'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={card.image}
                      alt={card.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    <span className="absolute bottom-1.5 left-2 right-2 truncate text-left text-[10px] font-bold text-white">
                      {card.tag}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
