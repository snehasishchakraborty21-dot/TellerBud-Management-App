import React from 'react';

export const AdminEmptyBusinessDirectoryState: React.FC<{
  purpose: string;
}> = ({ purpose }) => {
  return (
    <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl">
      <h2 className="text-sm font-bold text-[#102025]">
        No Businesses available
      </h2>
      <p className="text-xs text-gray-500 mt-1 max-w-xl">
        The Business Directory returned no Businesses. {purpose} Choose a
        Business after one appears in the directory. One Business is never shown
        as an all-Business result.
      </p>
    </div>
  );
};
