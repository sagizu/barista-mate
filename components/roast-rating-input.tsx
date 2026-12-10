import { useState } from 'react';
import { Coffee } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RoastRatingInputProps {
  rating: number;
  onRatingChange: (rating: number) => void;
  disabled?: boolean;
  size?: 'sm' | 'default';
}

export const RoastRatingInput = ({
  rating,
  onRatingChange,
  disabled = false,
  size = 'default',
}: RoastRatingInputProps) => {
  const [hoverRating, setHoverRating] = useState(0);

  const handleClick = (newRating: number) => {
    if (!disabled) {
      const finalRating = newRating === rating ? 0 : newRating;
      onRatingChange(finalRating);
    }
  };

  if (disabled) {
    return (
      <div
        className="flex gap-1"
        dir="rtl"
        role="img"
        aria-label={`דרגת קלייה ${rating} מתוך 5`}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = star <= rating;
          return (
            <span
              key={star}
              className={cn(isFilled ? 'text-[#C67C4E]' : 'text-[#EAE0D5]/30')}
            >
              <Coffee
                className={cn(size === 'sm' ? 'h-4 w-4' : 'h-6 w-6')}
                fill={isFilled ? 'currentColor' : 'none'}
              />
            </span>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1" dir="rtl" role="radiogroup" aria-label="בחירת דרגת קלייה">
      {[1, 2, 3, 4, 5].map((star) => {
        const isFilled = star <= (hoverRating || rating);
        return (
          <div
            key={star}
            role="radio"
            aria-checked={star === rating}
            aria-label={`דרגת קלייה ${star} מתוך 5`}
            tabIndex={0}
            onMouseEnter={() => setHoverRating(star)}
            onMouseLeave={() => setHoverRating(0)}
            onClick={() => handleClick(star)}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                handleClick(star);
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                onRatingChange(Math.min(5, (rating || 0) + 1));
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                onRatingChange(Math.max(1, (rating || 2) - 1));
              }
            }}
            className={cn(
              'cursor-pointer transition-colors p-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C67C4E]',
              {
                'text-[#C67C4E]': isFilled,
                'text-[#EAE0D5]/40': !isFilled,
                'hover:text-[#E6D2B5]': true,
              }
            )}
          >
            <Coffee
              className={cn(size === 'sm' ? 'h-4 w-4' : 'h-6 w-6')}
              fill={isFilled ? 'currentColor' : 'none'}
            />
          </div>
        );
      })}
    </div>
  );
};
