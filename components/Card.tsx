import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({ children, className = '', onClick }) => {
  return (
    <div 
      onClick={onClick}
      className={`estate-panel rounded-lg p-4 transition-all duration-200 ${onClick ? 'active:scale-[0.99] cursor-pointer hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-[0_24px_58px_rgba(23,32,51,0.13)]' : ''} ${className}`}
    >
      {children}
    </div>
  );
};
