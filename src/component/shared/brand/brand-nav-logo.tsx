import { Link } from 'react-router-dom'
import { useId } from 'react'
import { NAV_DIR } from "config"
import { ASSET_DIR } from "config/dir.config"

const BrandNavLogo = () => {
  const filterId = `logo-ink-${useId().replace(/:/g, '')}`
  return (
        <div className={'inline'}>
            <svg width='0' height='0' aria-hidden='true' focusable='false' style={{ position: 'absolute' }}>
                <defs>
                    <filter id={filterId} colorInterpolationFilters='sRGB'>
                        {/* Isolate light lettering while retaining the red skull and source transparency. */}
                        <feColorMatrix in='SourceGraphic' type='matrix' values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .2126 .7152 .0722 0 0' />
                        <feComponentTransfer>
                            <feFuncA type='discrete' tableValues='0 0 0 1' />
                        </feComponentTransfer>
                        <feComposite in2='SourceGraphic' operator='in' />
                        <feComposite in2='SourceGraphic' operator='over' />
                    </filter>
                </defs>
            </svg>
            <Link to={NAV_DIR.ROOT} className={"inline"}>
                <img alt="GameOver" src={ASSET_DIR.NAV} className={'brand-logo-size'} style={{ filter: `url(#${filterId})` }} />
            </Link>
        </div>
  )
}

export default BrandNavLogo
