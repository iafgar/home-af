import React from 'react';

const LoadingSpinner = ({ size = 'md', color = 'blue-500', className = "" }) => {
    const sizeClasses = {
        sm: 'h-6 w-6 border-2',
        md: 'h-10 w-10 border-4',
        lg: 'h-16 w-16 border-4',
    };

    return (
        <div
            className={`animate-spin ${sizeClasses[size as keyof typeof sizeClasses]} border-t-${color} border-${color} rounded-full border-t-transparent ${className}`}
            role="status"
            aria-label="loading"
        >
            <span className="sr-only">Loading...</span>
        </div>
    );
};

export default LoadingSpinner;
