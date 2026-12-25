import { Link } from 'react-router-dom'
import { NAV_DIR } from "config"
import { ASSET_DIR } from "config/dir.config"

const BrandNavLogo = () => {
  return (
        <div className={'inline'}>
            <Link to={NAV_DIR.ROOT} className={"inline"}>
                <img alt="GameOver" src={ASSET_DIR.NAV} className={'brand-logo-size'} />
            </Link>
        </div>
  )
}

export default BrandNavLogo