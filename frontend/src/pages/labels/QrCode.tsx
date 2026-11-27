import { create } from 'qrcode'

type QrCodeProps = {
  value: string
  className?: string
}

// Drawn as one SVG path, so it stays sharp at any print size. No quiet zone: the label's white margin is one.
function QrCode({ value, className }: QrCodeProps) {
  const { modules } = create(value, { errorCorrectionLevel: 'M' })
  let path = ''
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.get(row, col)) {
        path += `M${col} ${row}h1v1h-1z`
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${modules.size} ${modules.size}`}
      className={className}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`QR kodas ${value}`}
    >
      <path d={path} />
    </svg>
  )
}

export default QrCode
