import { useState } from 'react';
import { Utensils } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EBF3F0] dark:bg-[#16241F] text-[#007B5F] dark:text-[#4AD7B4] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="h-5 w-5 opacity-80" />
        {fallbackLabel && (
          <span className="mt-1 px-2 text-center text-[11px] font-medium leading-tight">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
