import type { ReactNode, SVGProps } from "react";

export type IconProps = Omit<SVGProps<SVGSVGElement>, "color"> & {
    size?: number | string;
    /** Compatibilidad con usos antiguos que pasaban colores concretos. */
    color?: string;
};

function IconBase({ size = 24, color, children, ...props }: IconProps & { children: ReactNode }) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke={color ?? "currentColor"}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            {...props}
        >
            {children}
        </svg>
    );
}

export function EditIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </IconBase>
    );
}

export function TrashIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M3 6h18" />
            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6" />
            <path d="M14 11v6" />
        </IconBase>
    );
}

export function UploadIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <path d="m17 8-5-5-5 5" />
            <path d="M12 3v12" />
        </IconBase>
    );
}

export function PlusSignIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M12 5v14" />
            <path d="M5 12h14" />
        </IconBase>
    );
}

export function XIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
        </IconBase>
    );
}

export function MenuIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M4 6h16" />
            <path d="M4 12h16" />
            <path d="M4 18h16" />
        </IconBase>
    );
}

export function SunIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2" />
            <path d="M12 20v2" />
            <path d="m4.93 4.93 1.41 1.41" />
            <path d="m17.66 17.66 1.41 1.41" />
            <path d="M2 12h2" />
            <path d="M20 12h2" />
            <path d="m6.34 17.66-1.41 1.41" />
            <path d="m19.07 4.93-1.41 1.41" />
        </IconBase>
    );
}

export function MoonIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </IconBase>
    );
}

export function SearchIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
        </IconBase>
    );
}

export function HomeIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
            <path d="M9 21V12h6v9" />
        </IconBase>
    );
}

export function BuildingIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <rect x="4" y="3" width="16" height="18" rx="2" />
            <path d="M9 7h1" />
            <path d="M14 7h1" />
            <path d="M9 11h1" />
            <path d="M14 11h1" />
            <path d="M9 15h1" />
            <path d="M14 15h1" />
            <path d="M10 21v-3h4v3" />
        </IconBase>
    );
}

export function ListIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M8 6h13" />
            <path d="M8 12h13" />
            <path d="M8 18h13" />
            <path d="M3 6h.01" />
            <path d="M3 12h.01" />
            <path d="M3 18h.01" />
        </IconBase>
    );
}

export function ImageIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="9" cy="9" r="2" />
            <path d="m21 15-5-5L5 21" />
        </IconBase>
    );
}

export function UserIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
        </IconBase>
    );
}

export function UsersIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </IconBase>
    );
}

export function LogOutIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <path d="m16 17 5-5-5-5" />
            <path d="M21 12H9" />
        </IconBase>
    );
}

export function ChevronDownIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="m6 9 6 6 6-6" />
        </IconBase>
    );
}

export function ChevronLeftIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="m15 18-6-6 6-6" />
        </IconBase>
    );
}

export function ChevronRightIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="m9 18 6-6-6-6" />
        </IconBase>
    );
}

export function EyeIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
        </IconBase>
    );
}

export function EyeOffIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
            <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
            <path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
            <path d="m2 2 20 20" />
        </IconBase>
    );
}

export function MapPinIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z" />
            <circle cx="12" cy="10" r="3" />
        </IconBase>
    );
}

export function RulerIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M21.3 8.7 8.7 21.3a1 1 0 0 1-1.4 0l-4.6-4.6a1 1 0 0 1 0-1.4L15.3 2.7a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4Z" />
            <path d="m7.5 10.5 2 2" />
            <path d="m10.5 7.5 2 2" />
            <path d="m13.5 4.5 2 2" />
            <path d="m4.5 13.5 2 2" />
        </IconBase>
    );
}

export function TagIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" />
            <path d="M7 7h.01" />
        </IconBase>
    );
}

export function MailIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <rect x="2" y="4" width="20" height="16" rx="2" />
            <path d="m22 7-10 6L2 7" />
        </IconBase>
    );
}

export function PhoneIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.69 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.33 1.85.56 2.81.69A2 2 0 0 1 22 16.92Z" />
        </IconBase>
    );
}

export function LockIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <rect x="4" y="11" width="16" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </IconBase>
    );
}

export function ShieldCheckIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1Z" />
            <path d="m9 12 2 2 4-4" />
        </IconBase>
    );
}

export function AlertTriangleIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
        </IconBase>
    );
}

export function CheckCircleIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <path d="m22 4-10 10-3-3" />
        </IconBase>
    );
}

export function InfoIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4" />
            <path d="M12 8h.01" />
        </IconBase>
    );
}

export function ArrowLeftIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M19 12H5" />
            <path d="m12 19-7-7 7-7" />
        </IconBase>
    );
}

export function SparklesIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="m12 3 1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9Z" />
            <path d="M5 3v4" />
            <path d="M3 5h4" />
            <path d="M19 17v4" />
            <path d="M17 19h4" />
        </IconBase>
    );
}

export function RefreshIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <path d="M21 3v6h-6" />
        </IconBase>
    );
}

export function BedIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8" />
            <path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4" />
            <path d="M12 4v6" />
            <path d="M2 18h20" />
        </IconBase>
    );
}

export function BathIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M9 6 6.5 3.5a1.5 1.5 0 0 0-1-.5C4.683 3 4 3.683 4 4.5V17a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" />
            <path d="m10 5-2 2" />
            <path d="M2 12h20" />
            <path d="M7 19v2" />
            <path d="M17 19v2" />
        </IconBase>
    );
}

export function CarIcon(props: IconProps) {
    return (
        <IconBase {...props}>
            <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
            <circle cx="7" cy="17" r="2" />
            <path d="M9 17h6" />
            <circle cx="17" cy="17" r="2" />
        </IconBase>
    );
}
