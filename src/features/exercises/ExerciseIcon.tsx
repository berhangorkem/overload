/*
 * Exercise pictograms (drawn in-house; see ./pictograms.ts). No third-party
 * artwork, so no attribution is required.
 */
import { createElement, useId, type ReactNode } from 'react';
import type { MuscleGroup } from '../../data';
import { renderPictogram, resolvePictogram, type Equipment, type SvgNode } from './pictograms';

function camel(k: string): string {
  return k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}

function toReact(nodes: SvgNode[]): ReactNode[] {
  return nodes.map((n, i) => {
    const props: Record<string, string | number> = { key: i };
    for (const [k, v] of Object.entries(n.attrs)) props[camel(k)] = v;
    return createElement(n.tag, props, ...(n.children ? toReact(n.children) : []));
  });
}

export function ExerciseIcon(p: {
  group: MuscleGroup;
  exercise?: { family?: string; equipment?: Equipment };
  size?: number;
}): React.JSX.Element {
  const size = p.size ?? 24;
  const maskId = `xi${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { pose, equipment } = resolvePictogram(p.group, p.exercise);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      aria-hidden="true"
      focusable="false"
      style={{ flex: '0 0 auto', color: 'var(--accent)' }}
    >
      {toReact(renderPictogram(pose, equipment, maskId))}
    </svg>
  );
}
