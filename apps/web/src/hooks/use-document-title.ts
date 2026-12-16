import { createContext, useContext, useEffect } from 'react';

/** The open project's name, provided by the app layout so every page's tab title names it. */
const ProjectTitleContext = createContext<string | undefined>(undefined);
export const ProjectTitleProvider = ProjectTitleContext.Provider;

const titleOf = (...parts: Array<string | undefined>) => [...parts, 'Chumbaq'].filter(Boolean).join(' · ');

/**
 * The only writer of `document.title`: "<page> · <project> · Chumbaq", or "<page> · Chumbaq" outside a project.
 * When the page goes, the title falls back to "<project> · Chumbaq" (or "Chumbaq"), so a page that shows no header
 * (loading, failed, not found) never carries the previous page's name. React runs the old page's cleanup before the
 * new page's effect, so on a normal navigation the new title wins.
 */
export function useDocumentTitle(title: string | undefined) {
  const project = useContext(ProjectTitleContext);
  useEffect(() => {
    document.title = titleOf(title, project);
    return () => {
      document.title = titleOf(project);
    };
  }, [title, project]);
}
