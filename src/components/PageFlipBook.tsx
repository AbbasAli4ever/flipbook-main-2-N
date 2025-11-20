import { useEffect, useRef, useState, memo, useMemo, useCallback } from "react";
import { PageFlip, WidgetEvent } from "page-flip";

const IMAGES = [
  "/images/1.jpg", "/images/2.jpg", "/images/3.jpg", "/images/4.jpg",
  "/images/5.jpg", "/images/6.jpg", "/images/7.jpg", "/images/8.jpg",
  "/images/9.jpg", "/images/10.jpg", "/images/11.jpg", "/images/12.jpg",
  "/images/13.jpg", "/images/14.jpg", "/images/15.jpg", "/images/16.jpg",
  "/images/17.jpg", "/images/18.jpg", "/images/19.jpg", "/images/20.jpg",
  "/images/21.jpg", "/images/22.jpg", "/images/23.jpg"
];

// Progressive loader hook
const useProgressiveImageLoader = (imageUrls: string[]) => {
  const [initialImagesLoaded, setInitialImagesLoaded] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const imageCache = useRef<Map<string, HTMLImageElement>>(new Map());
  const loadedCount = useRef(0);
  const INITIAL_LOAD_COUNT = 4;

  useEffect(() => {
    const totalImages = imageUrls.length;
    if (totalImages === 0) { setInitialImagesLoaded(true); return; }

    const loadImage = (src: string): Promise<HTMLImageElement> => {
      if (imageCache.current.has(src)) return Promise.resolve(imageCache.current.get(src)!);

      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => { loadedCount.current++; setLoadingProgress(Math.round((loadedCount.current / totalImages) * 100)); imageCache.current.set(src, img); resolve(img); };
        img.onerror = () => { loadedCount.current++; setLoadingProgress(Math.round((loadedCount.current / totalImages) * 100)); reject(new Error(`Failed to load image: ${src}`)); };
        img.src = src;
      });
    };

    const initialImages = imageUrls.slice(0, INITIAL_LOAD_COUNT);
    Promise.allSettled(initialImages.map(loadImage)).then(() => {
      setInitialImagesLoaded(true);
      const remainingImages = imageUrls.slice(INITIAL_LOAD_COUNT);
      Promise.allSettled(remainingImages.map(loadImage));
    });

    return () => imageCache.current.clear();
  }, [imageUrls]);

  return { initialImagesLoaded, loadingProgress, imageCache: imageCache.current };
};

// Page component
const Page = memo(({ image, index }: { image: string; index: number }) => {
  const [isLoaded, setIsLoaded] = useState(false);
  return (
    <div className="flex flex-col items-center justify-center bg-white shadow-inner page">
      <img
        src={image}
        alt={`Page ${index + 1}`}
        className={`object-cover w-full shadow-lg transition-all duration-300 ${isLoaded ? "blur-0" : "blur-sm"}`}
        loading="lazy"
        decoding="async"
        onLoad={() => setIsLoaded(true)}
      />
    </div>
  );
});

Page.displayName = "Page";

function RealBookFlip() {
  const bookRef = useRef<HTMLDivElement>(null);
  const pageFlipRef = useRef<PageFlip | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const { initialImagesLoaded, loadingProgress } = useProgressiveImageLoader(IMAGES);

  const [started, setStarted] = useState(false);

  // Audio refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const fallbackAudioPoolRef = useRef<HTMLAudioElement[]>([]);
  const currentFallbackIndex = useRef(0);
  const audioInitializedRef = useRef(false);
  const useWebAudioRef = useRef(true);

  // Start flipbook (fullscreen + audio unlock)
  const startFlipbook = useCallback(async () => {
    setStarted(true);

    // Request fullscreen
    const elem = document.documentElement;
    if (elem.requestFullscreen) elem.requestFullscreen();
    else if ((elem as any).webkitRequestFullscreen) (elem as any).webkitRequestFullscreen();
    else if ((elem as any).msRequestFullscreen) (elem as any).msRequestFullscreen();

    // Unlock Web Audio / fallback audios
    if (audioContextRef.current?.state === "suspended") await audioContextRef.current.resume();
    fallbackAudioPoolRef.current.forEach(audio => {
      audio.play().then(() => audio.pause()).catch(() => {});
      audio.currentTime = 0;
    });
  }, []);

  // Initialize audio
  useEffect(() => {
    const initAudio = async () => {
      try {
        const AudioContextClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioContextRef.current = new AudioContextClass();

        const response = await fetch("/audio/page-flip-102.mp3");
        const arrayBuffer = await response.arrayBuffer();
        const audioBuffer = await audioContextRef.current.decodeAudioData(arrayBuffer);
        audioBufferRef.current = audioBuffer;
        useWebAudioRef.current = true;
        audioInitializedRef.current = true;
      } catch (err) {
        console.warn("Web Audio API failed, using HTML5 Audio fallback:", err);
        useWebAudioRef.current = false;
        for (let i = 0; i < 5; i++) {
          const audio = new Audio("/audio/page-flip-102.mp3");
          audio.volume = 0.3;
          audio.preload = "auto";
          audio.load();
          fallbackAudioPoolRef.current.push(audio);
        }
        audioInitializedRef.current = true;
      }
    };
    initAudio();
  }, []);

  // Page flip handler
  const handleFlip = useCallback((e: WidgetEvent) => {
    setCurrentPage(e.data as number);
    if (!audioInitializedRef.current) return;

    // Play Web Audio if available
    if (useWebAudioRef.current && audioContextRef.current && audioBufferRef.current) {
      try {
        const source = audioContextRef.current.createBufferSource();
        source.buffer = audioBufferRef.current;
        const gainNode = audioContextRef.current.createGain();
        gainNode.gain.value = 0.3;
        source.connect(gainNode);
        gainNode.connect(audioContextRef.current.destination);
        source.start(0);
      } catch (err) {
        console.warn("Web Audio playback failed:", err);
      }
    } else if (fallbackAudioPoolRef.current.length > 0) {
      // HTML5 fallback
      const audio = fallbackAudioPoolRef.current[currentFallbackIndex.current];
      audio.currentTime = 0;
      audio.play().catch(() => {});
      currentFallbackIndex.current = (currentFallbackIndex.current + 1) % fallbackAudioPoolRef.current.length;
    }
  }, []);

  // Initialize PageFlip
  useEffect(() => {
    if (bookRef.current && !pageFlipRef.current && initialImagesLoaded && started) {
      pageFlipRef.current = new PageFlip(bookRef.current, {
        width: 810,
        height: 1140,
        size: "fixed",
        showCover: true,
        drawShadow: true,
        maxShadowOpacity: 0.5,
        flippingTime: 400,
        mobileScrollSupport: true,
        disableFlipByClick: false
      });
      pageFlipRef.current.loadFromHTML(document.querySelectorAll(".page") as NodeListOf<HTMLElement>);
      pageFlipRef.current.on("flip", handleFlip);
      setTotalPages(pageFlipRef.current.getPageCount());
    }
  }, [initialImagesLoaded, started, handleFlip]);

  // Loading screen
  const loadingScreen = useMemo(() => (
    <div className="flex flex-col items-center justify-center w-full max-w-5xl min-h-screen gap-6">
      <div className="flex flex-col items-center gap-4">
        <div className="w-64 h-2 overflow-hidden bg-gray-200 rounded-full">
          <div className="h-full transition-all duration-300 ease-out bg-blue-500" style={{ width: `${loadingProgress}%` }} />
        </div>
        <p className="text-lg font-medium text-gray-700">Loading flipbook... {loadingProgress}%</p>
        <p className="text-sm text-gray-500">Preparing first pages for quick start</p>
      </div>
    </div>
  ), [loadingProgress]);

  if (!started) {
    return (
      <div className="flex items-center justify-center min-h-screen">

  <div
    className="absolute inset-0 z-50 flex items-center justify-center bg-white cursor-pointer"
    onClick={startFlipbook}
  >
    <img src="/images/book.gif" alt="Starting flipbook..." className="w-44" />
  </div>

      </div>
    );
  }

  if (!initialImagesLoaded) return loadingScreen;

  return (
    <div className="flex flex-col items-center w-full max-w-5xl gap-6">
      <div className="relative perspective-1500">
        <div ref={bookRef} className="overflow-hidden shadow-2xl">
          {IMAGES.map((image, index) => (
            <Page key={index} image={image} index={index} />
          ))}
        </div>
      </div>
      
    </div>
  );
}

export default memo(RealBookFlip);
