'use client'

/** The DA/TRUST brand lockup — icon mark + wordmark, in the Rajdhani logo font. */
export default function Wordmark({ size = 'md', mark = false }: { size?: 'sm' | 'md' | 'lg'; mark?: boolean }) {
  const text = size === 'lg' ? 'text-3xl' : size === 'sm' ? 'text-lg' : 'text-2xl'
  const box = size === 'lg' ? 'w-11 h-11 text-2xl' : size === 'sm' ? 'w-8 h-8 text-base' : 'w-9 h-9 text-lg'

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {mark && (
        <span className={`${box} rounded-[10px] flex items-center justify-center font-syne font-bold leading-none`}
          style={{ background: '#17141F', border: '1px solid rgba(240,160,38,0.25)' }}>
          <span style={{ color: '#F0A026' }}>D</span>
          <span className="text-white/90">/</span>
        </span>
      )}
      <span className={`font-syne font-bold ${text} tracking-[0.14em] leading-none`}>
        <span className="text-white">DA</span>
        <span style={{ color: '#F0A026' }}>/</span>
        <span style={{ color: '#9B7BFF' }}>TRUST</span>
      </span>
    </span>
  )
}
