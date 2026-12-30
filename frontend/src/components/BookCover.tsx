import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';

interface BookCoverProps {
  src?: string;
  alt: string;
  className?: string;
  iconClassName?: string;
  iconSize?: number;
}

const BookCover = ({
  src,
  alt,
  className = '',
  iconClassName = 'text-purple-500',
  iconSize = 24,
}: BookCoverProps) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  return (
    <div className={`overflow-hidden flex items-center justify-center ${className}`}>
      {src && !hasError ? (
        <img
          src={src}
          alt={alt}
          onError={() => setHasError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <BookOpen className={iconClassName} size={iconSize} />
      )}
    </div>
  );
};

export default BookCover;
