import React from 'react';

export function LiveUnavailablePage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 w-full">
      <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-3 shadow-sm w-full">
        <h1 className="text-base font-bold text-[#102025]">{title}</h1>
        {children}
      </div>
    </div>
  );
}
