import type { IDetectedBarcode, IScannerProps } from '@yudiel/react-qr-scanner'

function detected(rawValue: string): IDetectedBarcode {
  return {
    rawValue,
    format: 'qr_code',
    boundingBox: { x: 0, y: 0, width: 0, height: 0 },
    cornerPoints: [],
  }
}

// Stands in for the camera library: jsdom has no camera. Each button plays one thing the real scanner can do.
export function FakeScanner({ onScan, onError }: IScannerProps) {
  return (
    <>
      <button
        type="button"
        onClick={() => onScan([detected('k7qx-2abc-3def-4ghj')])}
      >
        Fake scan
      </button>
      <button
        type="button"
        onClick={() => onScan([detected('https://viko.lt')])}
      >
        Fake scan of another QR
      </button>
      <button
        type="button"
        onClick={() =>
          onError?.({
            kind: 'permission-denied',
            message: 'Permission denied',
            cause: null,
          })
        }
      >
        Fake camera denied
      </button>
    </>
  )
}
