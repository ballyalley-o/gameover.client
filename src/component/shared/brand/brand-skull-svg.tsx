import { ASSET_DIR } from 'config/dir.config'
import { cn } from 'utility'

const BrandSkullSVG = ({ className }: { className?: string }) => {
  return (
    <img src={ASSET_DIR.SKULL} alt={'gameover-skull-image'} className={cn('w-full', className)} />
  )
}

export default BrandSkullSVG