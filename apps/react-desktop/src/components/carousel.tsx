import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import imgNotFound from "@/assets/imgNotFound.jpg";
import { ChevronLeftIcon, ChevronRightIcon, ImageIcon } from "./icons";

type SlideType = { src: string; caption?: string };

export function Carousel({ slides = [], autoplayMs = 4500 }: { slides?: SlideType[]; autoplayMs?: number }) {
    const [current, setCurrent] = useState(0);
    const [prev, setPrev] = useState<number | null>(null);
    const [direction, setDirection] = useState<"right" | "left">("right");
    const [animating, setAnimating] = useState(false);
    const [paused, setPaused] = useState(false);

    const count = slides.length;

    const goTo = useCallback(
        (index: number, dir: "right" | "left" = "right") => {
            if (animating || index === current || count === 0) return;
            setDirection(dir);
            setPrev(current);
            setAnimating(true);
            setCurrent(index);
        },
        [animating, current, count],
    );

    const next = useCallback(
        () => goTo((current + 1) % count, "right"),
        [goTo, current, count],
    );
    const previous = useCallback(
        () => goTo((current - 1 + count) % count, "left"),
        [goTo, current, count],
    );

    // Autoplay
    useEffect(() => {
        if (paused || count <= 1) return;
        const id = setInterval(next, autoplayMs);
        return () => clearInterval(id);
    }, [next, paused, autoplayMs, count]);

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
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "ArrowRight") next();
            if (event.key === "ArrowLeft") previous();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [next, previous]);

    if (count === 0 || slides[current] == null) {
        return (
            <div className="mx-auto flex aspect-video w-full max-w-5xl flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-muted text-subtle">
                <ImageIcon size={28} />
                <p className="text-sm">Este inmueble no tiene imágenes en su galería.</p>
            </div>
        );
    }

    return (
        <>
            <style>{`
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
      `}</style>

            <div
                className="relative mx-auto w-full max-w-5xl select-none"
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                role="region"
                aria-label="Carrusel de imágenes"
            >
                <div
                    className="relative overflow-hidden rounded-xl border border-border bg-neutral-900 shadow-lg"
                    style={{ aspectRatio: "16/9" }}
                >
                    {animating && prev !== null && slides[prev] && (
                        <Slide
                            slide={slides[prev]}
                            className={direction === "right" ? "exit-left" : "exit-right"}
                        />
                    )}

                    <Slide
                        slide={slides[current]}
                        className={animating ? (direction === "right" ? "enter-right" : "enter-left") : ""}
                        key={current}
                    />

                    <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5"
                        style={{
                            background:
                                "linear-gradient(to top, rgba(0,0,0,0.72) 0%, transparent 100%)",
                        }}
                        aria-hidden="true"
                    />

                    {slides[current].caption && (
                        <div
                            className="caption-enter absolute inset-x-0 bottom-0 px-5 pb-5 sm:px-7"
                            key={`caption-${current}`}
                        >
                            <p
                                className="font-display text-sm italic leading-snug text-white md:text-lg"
                                style={{ textShadow: "0 2px 12px rgba(0,0,0,0.6)" }}
                            >
                                {slides[current].caption}
                            </p>
                        </div>
                    )}

                    {count > 1 && (
                        <>
                            <button
                                type="button"
                                onClick={previous}
                                aria-label="Imagen anterior"
                                className="absolute left-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/40 text-white backdrop-blur transition-all hover:scale-105 hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                            >
                                <ChevronLeftIcon size={20} />
                            </button>
                            <button
                                type="button"
                                onClick={next}
                                aria-label="Imagen siguiente"
                                className="absolute right-3 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/40 text-white backdrop-blur transition-all hover:scale-105 hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                            >
                                <ChevronRightIcon size={20} />
                            </button>
                        </>
                    )}
                </div>

                {count > 1 && (
                    <div className="mt-4 flex items-center justify-center gap-2">
                        {slides.map((_, index) => (
                            <button
                                key={index}
                                type="button"
                                onClick={() => goTo(index, index > current ? "right" : "left")}
                                aria-label={`Ir a la imagen ${index + 1}`}
                                aria-current={index === current}
                                className={cn(
                                    "h-1.5 rounded-full transition-all duration-300",
                                    index === current
                                        ? "w-8 bg-primary"
                                        : "w-2 bg-border-strong hover:bg-muted",
                                )}
                            />
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}

function Slide({ slide, className = "" }: { slide: SlideType; className?: string }) {
    return (
        <div className={`absolute inset-0 ${className}`}>
            <img
                src={slide.src}
                alt={slide.caption || ""}
                className="h-full w-full object-cover"
                draggable={false}
                onError={({ currentTarget }) => {
                    currentTarget.onerror = null;
                    currentTarget.src = imgNotFound;
                }}
            />
        </div>
    );
}
