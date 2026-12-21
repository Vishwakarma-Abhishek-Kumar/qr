import { memo, useMemo } from 'react'
import { coverSvg, isPreset } from '../lib/covers'

interface Props {
  thumbnail: string
  hue: string
  uid: string
  alt: string
  className?: string
}

/** Project cover: a generated SVG preset, or a lazily loaded image if a path/URL is given. */
export const Cover = memo(function Cover({ thumbnail, hue, uid, alt, className = '' }: Props) {
  const svg = useMemo(() => (isPreset(thumbnail) ? coverSvg(thumbnail, hue, uid) : null), [thumbnail, hue, uid])
  if (svg) {
    return <div role="img" aria-label={alt} className={`cover-svg ${className}`} dangerouslySetInnerHTML={{ __html: svg }} />
  }
  return <img src={thumbnail} alt={alt} loading="lazy" decoding="async" className={`object-cover ${className}`} />
})
