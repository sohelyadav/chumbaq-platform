import { createContext, useContext, useEffect } from 'react';

/** The open project's name, provided by the app layout so every page's tab title names it. */
const ProjectTitleContext = createContext<string | undefined>(undefined);
export const ProjectTitleProvider = ProjectTitleContext.Provider;

/** The only writer of `document.title`: "<page> · <project> · Chumbaq", or "<page> · Chumbaq" outside a project. */
export function useDocumentTitle(title: string | undefined) {
  const project = useContext(ProjectTitleContext);
  useEffect(() => {
    document.title = [title, project, 'Chumbaq'].filter(Boolean).join(' · ');
  }, [title, project]);
}
