import React from 'react';

export const Section = ({ title, children }) => (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden transition-all hover:shadow-md mb-6">
        <div className="bg-gradient-to-r from-gray-50 to-white px-6 py-4 border-b border-gray-100 flex items-center gap-3">
            <div className="h-6 w-1.5 bg-gold rounded-full shadow-sm"></div>
            <h3 className="text-lg font-bold text-gray-800 tracking-wide">{title}</h3>
        </div>
        <div className="p-6 space-y-5">
            {children}
        </div>
    </div>
);
