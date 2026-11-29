type IconProps = {
    size?: string;
    color?: string;
    className?: string;
    onClick?: { (): void };
};

export function EditIcon({ size = "24", color = "currentColor", className, onClick }: IconProps) {
    return (
        <svg
            xmlns="http://www.w3.org"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill={color} // Inherit color by default
            className={className}
            onClick={onClick}
        // {...props}
        >
            <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
        </svg>
    );
};

export function UploadIcon({ size = "24", color = "currentColor", className, onClick }: IconProps) {
    return (
        <svg
            xmlns="http://www.w3.org"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none" stroke={color}
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            className={className}
            onClick={onClick}
        >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="17 8 12 3 7 8"></polyline>
            <line x1="12" y1="3" x2="12" y2="15"></line>
        </svg>
    );
};

export function PlusSignIcon({ size = "24", color = "currentColor", className, onClick }: IconProps) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            onClick={onClick}
        >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
    );
};

export const XIcon = ({ size = "24", color = "currentColor", className, onClick }: IconProps) => {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            onClick={onClick}
        //   {...rest} // Allows passing other attributes like className
        >
            {/* The specific path for an 'x' icon */}
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
    );
};
