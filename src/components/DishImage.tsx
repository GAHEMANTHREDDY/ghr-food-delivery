import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { isSafeHttpUrl } from '../utils/orderMath';

interface DishImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export function DishImage({ src, alt, className = '' }: DishImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = src && isSafeHttpUrl(src) ? src : '';

  if (!validSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#191714] via-[#111115] to-[#0B0B0D] text-[#C9A24B]/70 ${className}`}
        role="img"
        aria-label={alt}
      >
        <UtensilsCrossed className="w-8 h-8 mb-2 stroke-[1.5]" />
        <span className="text-xs text-[#C8C1B4]/80 px-3 text-center truncate max-w-full">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
