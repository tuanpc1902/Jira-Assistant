import type { Issue } from './model';

export type Detail = Issue & {
  assignee?: string;
  reporter?: string;
  parent?: string;
  description?: unknown;
  labels?: string[];
  components?: string[];
  versions?: string[];
  remaining?: number;
  updated?: string;
  due?: string;
  created?: string;
  project?: string;
};

