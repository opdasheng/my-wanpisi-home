import type { ComponentType, CSSProperties } from 'react';

import {
  TECH_ICON_DEFS,
  TECH_ICON_STROKE_WIDTH,
  TECH_ICON_VIEWBOX,
  type TechIconName,
} from './techIconPaths.ts';

export type { TechIconName };

export type TechIconProps = {
  className?: string;
  strokeWidth?: number;
  style?: CSSProperties;
  size?: number | string;
  color?: string;
  /** HUD 角标括号（导航芯片/星图大图标用） */
  frame?: boolean;
  /** 外圈虚线轨道环，缓慢旋转（星图节点用） */
  orbit?: boolean;
  /** 当前项辉光呼吸 */
  active?: boolean;
};

export type TechIconComponent = ComponentType<TechIconProps>;

/**
 * OneFlow V11 专属科技图标：细线描边 + 电路节点圆点 + HUD 角标。
 * 悬停/点按时描边自绘（CSS .tech-icon 动画，reduced-motion 关闭），
 * 节点圆点脉冲点亮。颜色继承 currentColor，渐变辉光由父级芯片提供。
 */
export function TechIcon({
  name,
  className,
  strokeWidth = TECH_ICON_STROKE_WIDTH,
  style,
  size,
  color,
  frame = false,
  orbit = false,
  active = false,
}: TechIconProps & { name: TechIconName }) {
  const def = TECH_ICON_DEFS[name];
  return (
    <svg
      viewBox={TECH_ICON_VIEWBOX}
      className={`tech-icon${active ? ' tech-icon-active' : ''}${className ? ` ${className}` : ''}`}
      style={{ ...(size ? { width: size, height: size } : null), ...(color ? { color } : null), ...style }}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-tech-icon={name}
    >
      {orbit ? (
        <circle className="ti-orbit" cx="12" cy="12" r="10.6" strokeDasharray="2.4 3.4" strokeWidth="1" opacity="0.65" />
      ) : null}
      {frame ? (
        <path
          className="ti-frame"
          d="M2.6 6.4V4A1.4 1.4 0 0 1 4 2.6h2.4M17.6 2.6H20a1.4 1.4 0 0 1 1.4 1.4v2.4M21.4 17.6V20a1.4 1.4 0 0 1-1.4 1.4h-2.4M6.4 21.4H4a1.4 1.4 0 0 1-1.4-1.4v-2.4"
          strokeWidth="1.3"
          opacity="0.8"
        />
      ) : null}
      {def.paths.map((d, i) => (
        <path key={i} className="ti-path" d={d} pathLength={100} />
      ))}
      {def.dots.map(([cx, cy], i) => (
        <circle key={i} className="ti-dot" cx={cx} cy={cy} r="1.35" />
      ))}
    </svg>
  );
}

const componentCache = new Map<TechIconName, TechIconComponent>();

/** 把图标名变成可直接放进 icon: 字段的组件（替代 LucideIcon 用法）。 */
export function techIcon(name: TechIconName): TechIconComponent {
  const cached = componentCache.get(name);
  if (cached) return cached;
  const Component: TechIconComponent = (props) => <TechIcon name={name} {...props} />;
  Component.displayName = `TechIcon(${name})`;
  componentCache.set(name, Component);
  return Component;
}
