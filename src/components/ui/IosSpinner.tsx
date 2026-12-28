/** Indicador de actividade no estilo do spinner do iOS (8 barras que desvanecem). */
export function IosSpinner({ className = 'h-5 w-5', label }: { className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={`shrink-0 animate-spin ${className}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {Array.from({ length: 8 }, (_, index) => (
        <path
          key={index}
          d="M16 3.5v5"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          opacity={(index + 1) / 8}
          transform={`rotate(${index * 45} 16 16)`}
        />
      ))}
    </svg>
  )
}
