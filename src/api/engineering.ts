import { engineeringEntries } from '../data/engineering';
import type { EngineeringCategory, EngineeringEntry } from './types';

/**
 * Engineering journal access. No UI consumes this yet (Phase 9), but it lives
 * behind the same seam as everything else so the eventual move to the API is a
 * change in this file only.
 */

export function getEngineeringEntries(): EngineeringEntry[] {
  return engineeringEntries;
}

export function getEngineeringEntry(id: string): EngineeringEntry | undefined {
  return engineeringEntries.find((e) => e.id === id);
}

export function getEngineeringEntriesByCategory(
  category: EngineeringCategory
): EngineeringEntry[] {
  return engineeringEntries.filter((e) => e.category === category);
}

/** Categories that actually have entries — for building filter controls. */
export function getEngineeringCategories(): EngineeringCategory[] {
  const order: EngineeringCategory[] = [
    'Architecture',
    'Backend',
    'Frontend',
    'AI',
    'Performance',
    'Security',
  ];
  return order.filter((c) => engineeringEntries.some((e) => e.category === c));
}
