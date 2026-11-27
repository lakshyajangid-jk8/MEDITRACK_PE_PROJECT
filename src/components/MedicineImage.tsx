import { useState } from 'react';
import { Pill, FlaskConical, Syringe, Droplets, Sparkles } from 'lucide-react';
import type { MedicineCategory } from '../types';
import { CATEGORY_IMAGES } from '../utils/medicineRules';

interface MedicineImageProps {
  src?: string;
  alt: string;
  category: MedicineCategory;
  className?: string;
}

export function MedicineImage({ src, alt, category, className = '' }: MedicineImageProps) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = src || CATEGORY_IMAGES[category];

  if (failed || !resolvedSrc) {
    const Icon =
      category === 'Syrups'
        ? FlaskConical
        : category === 'Injections'
          ? Syringe
          : category === 'Drops'
            ? Droplets
            : category === 'Ointments'
              ? Sparkles
              : Pill;

    return (
      <div
        className={`bg-gradient-to-br from-teal-50 via-sky-50 to-slate-100 flex flex-col items-center justify-center text-teal-700 ${className}`}
        aria-label={alt}
      >
        <Icon className="w-7 h-7 opacity-80" />
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
