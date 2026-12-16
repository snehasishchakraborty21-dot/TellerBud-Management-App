import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';

export interface LiveSuperAdminConfigUnavailableProps {
  /** Short feature name used in the heading, e.g. "Vendors". */
  feature: string;
  /** Honest blocked-copy explaining there is no live Super Admin callable. */
  message: string;
  /** Optional document title override (defaults to "{feature} Unavailable"). */
  documentTitle?: string;
  /** Optional pointer to a live Configuration surface. */
  liveHint?: {
    label: string;
    to: string;
  };
}

/**
 * Early-return shell for Configuration features that have no Firebase Super
 * Admin callable. Mount this before any mock list/detail/edit controls.
 */
export const LiveSuperAdminConfigUnavailable: React.FC<
  LiveSuperAdminConfigUnavailableProps
> = ({ feature, message, documentTitle, liveHint }) => {
  useEffect(() => {
    document.title = `${documentTitle || `${feature} Unavailable`} | TellerBud`;
  }, [feature, documentTitle]);

  return (
    <div className="h-full min-h-0 p-3 sm:p-4 lg:p-5">
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-3 max-w-xl">
        <h1 className="text-base font-bold text-[#102025]">
          {feature} unavailable
        </h1>
        <p className="text-xs text-gray-600 leading-relaxed">{message}</p>
        {liveHint ? (
          <p className="text-xs text-gray-600 leading-relaxed">
            Related live configuration:{' '}
            <Link
              to={liveHint.to}
              className="font-semibold text-[#0D93AA] underline"
            >
              {liveHint.label}
            </Link>
            .
          </p>
        ) : null}
      </div>
    </div>
  );
};
