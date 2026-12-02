'use client'

/** The datrust robot mascot (waving) — reused across dashboard heroes & empty states. */
export default function MascotRobot({ size = 190 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.05} viewBox="0 0 200 210" fill="none" xmlns="http://www.w3.org/2000/svg"
      className="animate-float" style={{ animationDuration: '5s' }}>
      {/* waving arm */}
      <path d="M60 150 q-26 -6 -30 -42" stroke="#5D52C9" strokeWidth="13" strokeLinecap="round" fill="none" />
      <circle cx="29" cy="102" r="11" fill="#7F77DD" />
      {/* antenna */}
      <line x1="100" y1="30" x2="100" y2="58" stroke="#F5A623" strokeWidth="4" strokeLinecap="round" />
      <circle cx="100" cy="26" r="7" fill="#F5A623" />
      {/* head */}
      <rect x="52" y="56" width="96" height="82" rx="26" fill="#5D52C9" />
      <rect x="52" y="56" width="96" height="82" rx="26" fill="url(#mg)" fillOpacity="0.35" />
      {/* visor */}
      <rect x="66" y="80" width="68" height="34" rx="17" fill="#14132A" />
      <circle cx="88" cy="97" r="7" fill="#F5A623" />
      <circle cx="112" cy="97" r="7" fill="#7BC79E" />
      {/* cheeks + smile */}
      <circle cx="72" cy="111" r="4" fill="#F5A623" opacity="0.5" />
      <circle cx="128" cy="111" r="4" fill="#F5A623" opacity="0.5" />
      <path d="M86 122 q14 10 28 0" stroke="#C9C4F5" strokeWidth="3" strokeLinecap="round" fill="none" />
      {/* body */}
      <rect x="64" y="146" width="72" height="56" rx="18" fill="#7F77DD" />
      <rect x="80" y="160" width="40" height="10" rx="5" fill="#14132A" opacity="0.4" />
      <circle cx="100" cy="184" r="6" fill="#F5A623" />
      {/* resting arm */}
      <rect x="146" y="150" width="14" height="40" rx="7" fill="#5D52C9" />
      <defs>
        <linearGradient id="mg" x1="52" y1="56" x2="148" y2="138" gradientUnits="userSpaceOnUse">
          <stop stopColor="#C9C4F5" /><stop offset="1" stopColor="#5D52C9" />
        </linearGradient>
      </defs>
    </svg>
  )
}
