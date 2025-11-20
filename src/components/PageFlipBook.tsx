import { useEffect, useRef, useState, memo, useMemo, useCallback } from "react";
import { PageFlip, WidgetEvent } from "page-flip";


const IMAGES = [
  "/images/1.jpg",
  "/images/2.jpg",
  "/images/3.jpg",
  "/images/4.jpg",
  "/images/5.jpg",
  "/images/6.jpg",
  "/images/7.jpg",
  "/images/8.jpg",
  "/images/9.jpg",
  "/images/10.jpg",
  "/images/11.jpg",
  "/images/12.jpg",
  "/images/13.jpg",
  "/images/14.jpg",
  "/images/15.jpg",
  "/images/16.jpg",
  "/images/17.jpg",
  "/images/18.jpg",
  "/images/19.jpg",
  "/images/20.jpg",
  "/images/21.jpg",
  "/images/22.jpg",
  "/images/23.jpg",
];

// Optimized hook for progressive image loading
const useProgressiveImageLoader = (imageUrls: string[]) => {
  const [initialImagesLoaded, setInitialImagesLoaded] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const imageCache = useRef<Map<string, HTMLImageElement>>(new Map());
  const loadedCount = useRef(0);

  // Load only first 4 images initially for faster startup
  const INITIAL_LOAD_COUNT = 4;

  useEffect(() => {
    const totalImages = imageUrls.length;
    if (totalImages === 0) {
      setInitialImagesLoaded(true);
      return;
    }

    const loadImage = (src: string): Promise<HTMLImageElement> => {
      // Return cached image if already loaded
      if (imageCache.current.has(src)) {
        return Promise.resolve(imageCache.current.get(src)!);
      }

      return new Promise((resolve, reject) => {
        const img = new Image();

        img.onload = () => {
          loadedCount.current++;
          setLoadingProgress(Math.round((loadedCount.current / totalImages) * 100));
          imageCache.current.set(src, img);
          resolve(img);
        };

        img.onerror = () => {
          loadedCount.current++;
          setLoadingProgress(Math.round((loadedCount.current / totalImages) * 100));
          reject(new Error(`Failed to load image: ${src}`));
        };

        img.src = src;
      });
    };

    // Load initial images first (critical for first render)
    const initialImages = imageUrls.slice(0, INITIAL_LOAD_COUNT);
    Promise.allSettled(initialImages.map(loadImage))
      .then(() => {
        setInitialImagesLoaded(true);

        // Load remaining images in background
        const remainingImages = imageUrls.slice(INITIAL_LOAD_COUNT);
        Promise.allSettled(remainingImages.map(loadImage));
      });

    return () => {
      imageCache.current.clear();
    };
  }, [imageUrls]);

  return { initialImagesLoaded, loadingProgress, imageCache: imageCache.current };
};

// Memoized Page component with progressive loading
const Page = memo(({ image, index }: { image: string; index: number }) => {
  const [isLoaded, setIsLoaded] = useState(false);

  return (
    <div className="flex flex-col items-center justify-center bg-white shadow-inner page">
      <img
        src={image}
        alt={`Page ${index + 1}`}
        className={`object-cover w-full shadow-lg transition-all duration-300 ${
          isLoaded ? 'blur-0' : 'blur-sm'
        }`}
        loading="lazy"
        decoding="async"
        onLoad={() => setIsLoaded(true)}
      />
    </div>
  );
});

Page.displayName = 'Page';

function RealBookFlip() {
  const bookRef = useRef<HTMLDivElement>(null);
  const pageFlipRef = useRef<PageFlip | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const { initialImagesLoaded, loadingProgress } = useProgressiveImageLoader(IMAGES);

  // Memoize flip handler to prevent recreation on every render
  const handleFlip = useCallback((e: WidgetEvent) => {
    setCurrentPage(e.data as number);
  }, []);

  useEffect(() => {
    if (bookRef.current && !pageFlipRef.current && initialImagesLoaded) {
      pageFlipRef.current = new PageFlip(bookRef.current, {
        width: 765,
        height: 1020,
        size: "stretch",
        minWidth: 765,
        maxWidth: 765,
        minHeight: 1020,
        maxHeight: 1020,
        showCover: true,
        drawShadow: true,
        maxShadowOpacity: 0.5,
        animationDuration: 700,
        mobileScrollSupport: true,
        disableFlipByClick: true, // Disable click-to-flip, only allow drag/swipe
        
      });

      pageFlipRef.current.loadFromHTML(
        document.querySelectorAll(".page") as NodeListOf<HTMLElement>
      );

      pageFlipRef.current.on("flip", handleFlip);
      setTotalPages(pageFlipRef.current.getPageCount());
    }
  }, [initialImagesLoaded, handleFlip]);


  // Memoize loading screen to prevent unnecessary re-renders during progress updates
  const loadingScreen = useMemo(() => (
    <div className="flex flex-col items-center justify-center w-full max-w-5xl min-h-screen gap-6">
      <div className="flex flex-col items-center gap-4">
        <div className="w-64 h-2 overflow-hidden bg-gray-200 rounded-full">
          <div
            className="h-full transition-all duration-300 ease-out bg-blue-500"
            style={{ width: `${loadingProgress}%` }}
          />
        </div>
        <p className="text-lg font-medium text-gray-700">
          Loading flipbook... {loadingProgress}%
        </p>
        <p className="text-sm text-gray-500">
          Preparing first pages for quick start
        </p>
      </div>
    </div>
  ), [loadingProgress]);

  // Show loading screen while initial images are loading
  if (!initialImagesLoaded) {
    return loadingScreen;
  }

  return (
    <div className="flex flex-col items-center w-full max-w-5xl gap-6">
      <div className="relative perspective-1500">
        <div ref={bookRef} className="overflow-hidden shadow-2xl">
          {/* Front Cover */}


          {/* Inner Pages */}
          {IMAGES.map((image, index) => (
            <Page key={index} image={image} index={index} />
          ))}

          {/* Back Cover */}

        </div>

        {/* Navigation Buttons */}

      </div>

      <p className="absolute text-gray-700 bottom-5">
        Page {currentPage + 1} / {totalPages}
      </p>
    </div>
  );
}

export default memo(RealBookFlip);
