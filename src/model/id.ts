import { ComponentInstance } from './types';

let counter = 0;

/** Generate a clean, collision-resistant stable entity ID. */
export function createId(prefix: string): string {
  counter += 1;
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}_${rand}`;
}

/**
 * Generate the lowest available numbered reference designator for a given prefix
 * (e.g., M1, M2, R1, C1, U1).
 */
export function generateInstanceName(
  prefix: string,
  existingInstances: ReadonlyArray<Pick<ComponentInstance, 'name'>>,
): string {
  const used = new Set(existingInstances.map((i) => i.name.trim().toUpperCase()));
  const cleanPrefix = prefix.trim() || 'X';
  let idx = 1;
  while (used.has(`${cleanPrefix}${idx}`.toUpperCase())) {
    idx += 1;
  }
  return `${cleanPrefix}${idx}`;
}

/**
 * Generate a copied instance name preserving prefix when copying (e.g. M1 -> M2).
 */
export function generateCopiedInstanceName(
  sourceName: string,
  fallbackPrefix: string,
  existingInstances: ReadonlyArray<Pick<ComponentInstance, 'name'>>,
): string {
  const match = /^([A-Za-z_]+)\d+$/.exec(sourceName.trim());
  const prefix = match ? match[1] : fallbackPrefix;
  return generateInstanceName(prefix, existingInstances);
}
