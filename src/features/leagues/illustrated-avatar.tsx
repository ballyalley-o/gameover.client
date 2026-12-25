import { memo } from 'react'
import {
  avatarIdentity,
  avatarTraits,
  AVATAR_STYLE_VERSION,
  type AvatarIdentity,
} from './avatar-model'
import { playerPortrait } from './pixel-player'

function IllustratedAvatar({
  player,
  compact = false,
  jersey,
}: {
  player: AvatarIdentity
  compact?: boolean
  jersey?: string
}) {
  const traits = avatarTraits(player)
  return (
    <svg
      className='go-illustrated-avatar'
      viewBox={compact ? '3 1 34 34' : '0 0 40 40'}
      preserveAspectRatio='xMidYMid slice'
      shapeRendering='crispEdges'
      role='img'
      aria-label={player.name + ' illustrated avatar'}
      data-avatar-identity={avatarIdentity(player)}
      data-avatar-version={AVATAR_STYLE_VERSION}
      data-avatar-recipe={JSON.stringify(traits)}
    >
      {playerPortrait(traits, jersey).map(([x, y, width, height, fill], i) => (
        <rect key={i} x={x} y={y} width={width} height={height} fill={fill} />
      ))}
    </svg>
  )
}

export default memo(IllustratedAvatar)
