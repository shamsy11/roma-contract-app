import React from 'react';

export const Input = ({ label, name, type = "text", value, onChange }) => (
    <div className="group relative">
        <label className="block text-xs font-bold text-gray-500 mb-2 transition-colors group-focus-within:text-gold uppercase tracking-wider">{label}</label>
        <input 
            type={type} 
            name={name}
            value={value}
            onChange={onChange}
            className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gold/20 focus:border-gold focus:bg-white transition-all duration-200 shadow-sm"
        />
    </div>
);
