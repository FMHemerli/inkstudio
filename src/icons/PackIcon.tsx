import React from 'react';
import type { LucideProps } from 'lucide-react';
import type { IconPackId } from '../types/appearance';
import { useIconPack } from './iconPack';
import { OLD_ART, PALETTE } from './oldArt';

export interface PackIconProps extends LucideProps {
  /** Draws the icon from this pack instead of the active one, for previews. */
  pack?: IconPackId;
}

export type PackIconComponent = React.ForwardRefExoticComponent<
  PackIconProps & React.RefAttributes<SVGSVGElement>
>;

function renderShape(shape: string, index: number): React.ReactElement {
  const split = shape.indexOf(':');
  const geometry = shape.slice(split + 1);
  const paint = {
    key: index,
    fill: PALETTE[shape[0]],
    stroke: PALETTE[shape[1]],
    strokeWidth: shape.slice(2, split) || undefined,
  };
  const numbers = () => geometry.slice(1).trim().split(/\s+/);
  if (geometry[0] === '@') {
    const [cx, cy, r] = numbers();
    return <circle {...paint} key={index} cx={cx} cy={cy} r={r} />;
  }
  if (geometry[0] === '#') {
    const [x, y, width, height, rx] = numbers();
    return <rect {...paint} key={index} x={x} y={y} width={width} height={height} rx={rx} />;
  }
  return <path {...paint} key={index} d={geometry} />;
}

const shapeCache = new Map<string, React.ReactElement[]>();

function getShapes(art: string): React.ReactElement[] {
  let shapes = shapeCache.get(art);
  if (!shapes) {
    shapes = OLD_ART[art].split('|').map(renderShape);
    shapeCache.set(art, shapes);
  }
  return shapes;
}

export interface OldIconProps
  extends Pick<React.SVGProps<SVGSVGElement>, 'className' | 'style'>,
    Record<`data-${string}`, unknown> {
  art: string;
  pack: IconPackId;
  size?: number | string;
}

/** An icon of the old packs. The gray pack is the same artwork without its colors. */
export const OldIcon = React.forwardRef<SVGSVGElement, OldIconProps & React.AriaAttributes>(
  ({ art, pack, className = '', size = 24, ...rest }, ref) => (
    <svg
      aria-hidden="true"
      {...rest}
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      width={size}
      height={size}
      strokeLinejoin="round"
      data-icon-pack={pack}
      className={`ui-old-icon ${className}`}
    >
      {getShapes(art)}
    </svg>
  )
);
OldIcon.displayName = 'OldIcon';

/** These show on and off by being filled, so the old artwork fades while they are off. */
const FILLED_WHEN_ON = new Set(['Star', 'Diamond']);

/** Joins an icon of the default pack with its artwork in the old packs. */
export function packIcon(name: string, Line: React.ElementType): PackIconComponent {
  const Icon = React.forwardRef<SVGSVGElement, PackIconProps>(({ pack: ownPack, ...props }, ref) => {
    const activePack = useIconPack();
    const pack = ownPack ?? activePack;
    if (pack === 'line') return <Line ref={ref} {...props} />;

    const { fill, stroke, color, strokeWidth, absoluteStrokeWidth, children, ...rest } = props;
    const isOff =
      FILLED_WHEN_ON.has(name) &&
      (fill === undefined || fill === 'none') &&
      !/\bfill-current\b/.test(props.className ?? '');
    return (
      <OldIcon
        {...(rest as Omit<OldIconProps, 'art' | 'pack'>)}
        ref={ref}
        art={name}
        pack={pack}
        data-off={isOff ? 'true' : undefined}
      />
    );
  });
  Icon.displayName = name;
  return Icon;
}
