import search from '../../content/search.json';
import type { PortfolioProject } from '../data/projects';

interface ProjectSearch {
  title: string;
  description?: string;
  alt: string;
  gallery?: string[];
  chapters?: { seconds: number; label: string }[];
}

const entries = search.projects as Record<string, ProjectSearch>;
export const projectSearch = (slug?: string) =>
  slug ? entries[slug] : undefined;
export const galleryAlt = (project: PortfolioProject, index: number) =>
  projectSearch(project.slug)?.gallery?.[index] ??
  `${project.title} artwork ${index + 1}`;
