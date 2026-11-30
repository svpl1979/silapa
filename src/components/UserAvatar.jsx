import React, { useState, useEffect } from 'react';
import { UserCircle } from 'lucide-react';

const SIZE_CLASSES = {
  xs: 'w-5 h-5',
  sm: 'w-6 h-6 sm:w-7 sm:h-7',
  md: 'w-8 h-8',
  lg: 'w-12 h-12',
};

const ROUNDED_CLASSES = {
  full: 'rounded-full',
  '2xl': 'rounded-2xl',
};

/**
 * Displays a user's linked Google profile photo with no-referrer policy and graceful fallback.
 */
const UserAvatar = ({
  user,
  size = 'sm',
  rounded = 'full',
  className = '',
  fallback = null,
  showGoogleDot = false,
}) => {
  const photoUrl = user?.googlePhotoURL || user?.photoURL || '';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  if (photoUrl && !imgFailed) {
    const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.sm;
    const roundedClass = ROUNDED_CLASSES[rounded] || ROUNDED_CLASSES.full;
    return (
      <span className="relative inline-flex shrink-0">
        <img
          src={photoUrl}
          alt={user?.displayName || user?.linkedGmail || 'โปรไฟล์ผู้ใช้'}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className={`${sizeClass} ${roundedClass} object-cover bg-slate-100 block ${className}`}
        />
        {showGoogleDot && (
          <span
            aria-hidden="true"
            className="w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white absolute -bottom-0.5 -right-0.5"
          />
        )}
      </span>
    );
  }

  return fallback || <UserCircle className="w-4 h-4 text-white shrink-0" />;
};

export default UserAvatar;
