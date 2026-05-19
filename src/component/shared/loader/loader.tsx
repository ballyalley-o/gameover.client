import { useState, useEffect } from "react"
import { BrandSkullSVG } from "component/shared/brand"

const SPEED               = 10
const MIN                 = 20
const MAX                 = 180
const PROGRESS_BAR_LENGTH = 9
const THRESHOLD_ARR       = Array.from({ length: PROGRESS_BAR_LENGTH}, (_, index) => MIN * (index))
const LOADER_SYMBOL       = "■"

export default function Loader() {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((oldProgress) => {
        if (oldProgress >= MAX) {
          clearInterval(interval)
          return MAX
        }
        return oldProgress + 1
      })
    }, SPEED)

    return () => clearInterval(interval)
  }, [])

  return (
    <div className={"relative flex flex-col items-center justify-center min-h-screen bg-(--color-palette-gray-400) font-mono select-none overflow-hidden text-error"}>
      <div className={"absolute top-6 left-6 text-sm tracking-widest animate-pulse"}>
        <span>{'[BOOTING]'}</span>
      </div>
      <div className={"absolute top-6 right-6 text-sm tracking-widest text-(--color-palette-gray-500)"}>
       {'SYS_VER.01'}
      </div>
      <div className={"flex flex-col items-center gap-6 z-10"}>
        <div className={"relative w-16 h-16"}>
          <BrandSkullSVG />
        </div>
        <div className={"flex gap-1 text-xs mt-2 select-none"}>
          <span className={"animate-pulse flex gap-1"}>
            {THRESHOLD_ARR.map((threshold) => (
              <span
                key={threshold}
                className={progress >= threshold ? "text-(--color-palette-success)" : "text-(--color-palette-gray-600)"}>
                {LOADER_SYMBOL}
              </span>
            ))}
          </span>
        </div>
      </div>
    </div>
  )
}
