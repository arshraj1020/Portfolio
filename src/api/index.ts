/**
 * Public surface of the data-access layer.
 *
 *   components  ->  src/api  ->  data/content.ts   (today)
 *   components  ->  src/api  ->  Spring Boot REST  (Phase 3)
 *
 * Import from `../api`, never from `../data/content`.
 */
export * from './types';
export * from './portfolio';
export * from './engineering';
export * from './vakilconnect-types';
export * from './vakilconnect';
export * from './architecture-types';
export * from './architecture-manifest';
export * from './architecture';
export * from './recruiter';
export * from './recruiter-types';
export * from './resources';
export * from './useResource';
export * from './http';
