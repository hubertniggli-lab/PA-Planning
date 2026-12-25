import rawToc from '../data/toc.json';

export interface TocPage {
  slug: string;
  title: string;
  subtitle?: string;
  formulaFile?: string;
}

export interface TocChapter {
  id: string;
  number: number;
  title: string;
  description?: string;
  pages: TocPage[];
}

export interface TocData {
  title: string;
  subtitle: string;
  chapters: TocChapter[];
}

export interface FlatTocEntry {
  page: TocPage;
  chapter: TocChapter;
  chapterIndex: number;
  pageIndexInChapter: number;
  sectionNumber: string;
  globalIndex: number;
}

export const toc: TocData = rawToc as TocData;

export function getFlatPages(): FlatTocEntry[] {
  const entries: FlatTocEntry[] = [];
  toc.chapters.forEach((chapter, chapterIndex) => {
    chapter.pages.forEach((page, pageIndexInChapter) => {
      entries.push({
        page,
        chapter,
        chapterIndex,
        pageIndexInChapter,
        sectionNumber: `${chapter.number}.${pageIndexInChapter + 1}`,
        globalIndex: entries.length,
      });
    });
  });
  return entries;
}

export function getPageContext(slug: string): {
  current: FlatTocEntry;
  prev: FlatTocEntry | null;
  next: FlatTocEntry | null;
} | null {
  const flat = getFlatPages();
  const idx = flat.findIndex((entry) => entry.page.slug === slug);
  if (idx === -1) return null;
  return {
    current: flat[idx],
    prev: idx > 0 ? flat[idx - 1] : null,
    next: idx < flat.length - 1 ? flat[idx + 1] : null,
  };
}

export function formatChapterNumber(num: number): string {
  return String(num).padStart(2, '0');
}
