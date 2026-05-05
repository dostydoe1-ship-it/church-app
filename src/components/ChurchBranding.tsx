interface ChurchBrandingProps {
  size?: 'small' | 'medium' | 'large';
  showLogo?: boolean;
}

export function ChurchBranding({ size = 'medium', showLogo = true }: ChurchBrandingProps) {
  const sizeClasses = {
    small: 'text-sm md:text-base',
    medium: 'text-lg md:text-2xl',
    large: 'text-2xl md:text-4xl'
  };

  const logoSizes = {
    small: 'h-8 md:h-10',
    medium: 'h-12 md:h-16',
    large: 'h-16 md:h-24'
  };

  return (
    <div className="flex items-center gap-3 md:gap-4">
      {showLogo && (
        <img
          src="/logo.webp"
          alt="LIVING YAHWEH 7TH DAY SABBATH ASSEMBLIES GERMANY"
          className={`${logoSizes[size]} w-auto object-contain`}
        />
      )}
      <h1 className={`${sizeClasses[size]} font-bold tracking-wide leading-tight`}>
        <span className="text-yellow-500">LIVING</span>{' '}
        <span className="text-purple-600">YAHWEH</span>{' '}
        <span className="text-blue-600">7TH</span>{' '}
        <span className="text-green-600">DAY</span>{' '}
        <span className="text-white bg-gradient-to-r from-slate-700 to-slate-600 px-1 rounded">SABBATH</span>{' '}
        <span className="text-yellow-500">ASSEMBLIES</span>{' '}
        <span className="text-purple-600">GERMANY</span>
      </h1>
    </div>
  );
}
