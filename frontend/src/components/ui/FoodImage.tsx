import { useState } from 'react';

interface FoodImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function FoodImage({ src, alt, className = '' }: FoodImageProps) {
  const [imgSrc, setImgSrc] = useState(src);

  return (
    <img
      src={imgSrc}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (imgSrc !== '/images/hero-dining-spread.jpg') {
          setImgSrc('/images/hero-dining-spread.jpg');
        }
      }}
      className={`object-cover ${className}`}
    />
  );
}
