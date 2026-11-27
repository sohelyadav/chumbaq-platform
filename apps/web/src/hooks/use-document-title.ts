import { useEffect } from 'react';

export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Chumbaq` : 'Chumbaq';
  }, [title]);
}
