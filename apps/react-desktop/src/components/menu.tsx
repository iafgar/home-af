import { useState, type ReactNode } from "react";

export const Header = ({ logo, navItems }: { logo: ReactNode, navItems: { tag: string, href: string }[] }) => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    return (
        <header className="flex items-center justify-between py-2 px-12 bg-background-dark shadow-md sticky md:static top-0 z-10">
            {/* Logo */}
            {logo}

            {/* Navigation Links (Desktop) */}
            <nav className="hidden md:flex space-x-6">
                {navItems.map((item) => (
                    <a
                        key={item.tag}
                        href={item.href}
                        className="text-text-inverse hover:opacity-80 transition duration-50 md:text-lg lg:text-xl"
                    >
                        {item.tag}
                    </a>
                ))}
            </nav>

            {/* Mobile Menu Button */}
            <div className="md:hidden">
                <button
                    onClick={() => setIsMenuOpen(!isMenuOpen)}
                    className="text-text-inverse hover:text-accent focus:outline-none"
                    aria-label="Toggle Menu"
                >
                    {/* Hamburger Icon */}
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org">
                        {isMenuOpen ? (
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        ) : (
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" />
                        )}
                    </svg>
                </button>
            </div>

            {/* Mobile Dropdown Menu (Conditional Rendering) */}
            {isMenuOpen && (
                <div className="absolute top-full left-0 right-0 bg-primary shadow-lg md:hidden">
                    <nav className="flex flex-col p-4 space-y-4">
                        {navItems.map((item) => (
                            <a
                                key={item.tag}
                                href={item.href}
                                className="block text-text-inverse hover:opacity-80 transition duration-50"
                            >
                                {item.tag}
                            </a>
                        ))}
                    </nav>
                </div>
            )}
        </header>
    );
};