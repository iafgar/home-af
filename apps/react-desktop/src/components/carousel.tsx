import { useState, useEffect, useCallback } from "react";

type SlideType = { src: string, caption?: string };

export function Carousel({ slides = [], autoplayMs = 4500 }: { slides?: SlideType[], autoplayMs?: number }) {
    const [current, setCurrent] = useState(0);
    const [prev, setPrev] = useState<number | null>(null);
    const [direction, setDirection] = useState("right"); // "right" | "left"
    const [animating, setAnimating] = useState(false);
    const [paused, setPaused] = useState(false);

    const count = slides.length;

    const goTo = useCallback(
        (index:number, dir = "right") => {
            if (animating || index === current) return;
            setDirection(dir);
            setPrev(current);
            setAnimating(true);
            setCurrent(index);
        },
        [animating, current]
    );

    const next = useCallback(() => goTo((current + 1) % count, "right"), [goTo, current, count]);
    const prev_ = useCallback(() => goTo((current - 1 + count) % count, "left"), [goTo, current, count]);

    // Autoplay
    useEffect(() => {
        if (paused) return;
        const id = setInterval(next, autoplayMs);
        return () => clearInterval(id);
    }, [next, paused, autoplayMs]);

    // Clear animation flag
    useEffect(() => {
        if (!animating) return;
        const id = setTimeout(() => {
            setPrev(null);
            setAnimating(false);
        }, 600);
        return () => clearTimeout(id);
    }, [animating]);

    // Keyboard
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "ArrowRight") next();
            if (e.key === "ArrowLeft") prev_();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [next, prev_]);

    return (
        <>
            {/* Google Fonts */}
            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Outfit:wght@300;400&display=swap');

        .carousel-root { font-family: 'Outfit', sans-serif; }
        .caption-font  { font-family: 'Playfair Display', serif; }

        @keyframes slide-in-right  { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        @keyframes slide-out-left  { from { transform: translateX(0);    opacity: 1; } to { transform: translateX(-100%); opacity: 0; } }
        @keyframes slide-in-left   { from { transform: translateX(-100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        @keyframes slide-out-right { from { transform: translateX(0);    opacity: 1; } to { transform: translateX(100%); opacity: 0; } }

        .enter-right { animation: slide-in-right  0.6s cubic-bezier(0.4,0,0.2,1) forwards; }
        .exit-left   { animation: slide-out-left  0.6s cubic-bezier(0.4,0,0.2,1) forwards; }
        .enter-left  { animation: slide-in-left   0.6s cubic-bezier(0.4,0,0.2,1) forwards; }
        .exit-right  { animation: slide-out-right 0.6s cubic-bezier(0.4,0,0.2,1) forwards; }

        @keyframes caption-up { from { transform: translateY(12px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        .caption-enter { animation: caption-up 0.5s 0.35s cubic-bezier(0.4,0,0.2,1) both; }

        .btn-arrow {
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          transition: background 0.2s, transform 0.15s;
        }
        .btn-arrow:hover { transform: scale(1.08); }
        .dot { transition: width 0.35s cubic-bezier(0.4,0,0.2,1), background 0.35s; }
      `}</style>

            <div
                className="carousel-root relative w-full max-w-[90%] lg:max-w-[70%] mx-auto select-none"
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                role="region"
                aria-label="Carrusel de imágenes"
            >
                {/* ── Track ── */}
                <div className="relative overflow-hidden rounded-sm shadow-2xl bg-neutral-900"
                    style={{ aspectRatio: "16/9" }}>

                    {/* Slide saliente */}
                    {animating && prev !== null && (
                        <Slide
                            slide={slides[prev]}
                            className={direction === "right" ? "exit-left" : "exit-right"}
                            showCaption={false}
                        />
                    )}

                    {/* Slide entrante */}
                    <Slide
                        slide={slides[current]}
                        className={animating ? (direction === "right" ? "enter-right" : "enter-left") : ""}
                        showCaption
                        key={current}
                    />

                    {/* Gradiente inferior */}
                    <div className="absolute inset-x-0 bottom-0 h-2/5 pointer-events-none"
                        style={{ background: "linear-gradient(to top, rgba(0,0,0,0.72) 0%, transparent 100%)" }} />

                    {/* Caption */}
                    {slides[current].caption && (
                        <div className="absolute inset-x-0 bottom-0 px-7 pb-5 caption-enter" key={`cap-${current}`}>
                            <p className="caption-font text-white text-sm md:text-lg italic leading-snug"
                                style={{ textShadow: "0 2px 12px rgba(0,0,0,0.6)" }}>
                                {slides[current].caption}
                            </p>
                        </div>
                    )}

                    {/* Flechas */}
                    <button
                        onClick={prev_}
                        aria-label="Anterior"
                        className="btn-arrow absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-white"
                        style={{ background: "rgba(255,255,255,0.18)", border: "1px solid rgba(255,255,255,0.25)" }}
                    >
                        <ChevronLeft />
                    </button>
                    <button
                        onClick={next}
                        aria-label="Siguiente"
                        className="btn-arrow absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-white"
                        style={{ background: "rgba(255,255,255,0.18)", border: "1px solid rgba(255,255,255,0.25)" }}
                    >
                        <ChevronRight />
                    </button>
                </div>

                {/* ── Dots ── */}
                <div className="flex items-center justify-center gap-2 mt-4">
                    {slides.map((_, i) => (
                        <button
                            key={i}
                            onClick={() => goTo(i, i > current ? "right" : "left")}
                            aria-label={`Ir a imagen ${i + 1}`}
                            className="dot h-1.5 rounded-full"
                            style={{
                                width: i === current ? "2rem" : "0.5rem",
                                background: i === current ? "#d4a853" : "rgba(0,0,0,0.25)",
                            }}
                        />
                    ))}
                </div>
            </div>
        </>
    );
}

/* ─── Slide helper ───────────────────────────────────────────────── */
function Slide({ slide, className = "", showCaption }: { slide: SlideType, className: string, showCaption: boolean }) {
    return (
        <div className={`absolute inset-0 ${className}`}>
            <img
                src={slide.src}
                alt={slide.caption || ""}
                className="w-full h-full object-cover"
                draggable={false}
            />
        </div>
    );
}

/* ─── Icons ─────────────────────────────────────────────────────── */
const ChevronLeft = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="15 18 9 12 15 6" />
    </svg>
);
const ChevronRight = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="9 18 15 12 9 6" />
    </svg>
);