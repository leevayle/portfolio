import { useEffect } from 'react';

export function useTitle(title) {
  useEffect(() => {
    document.title = title
      ? `${title} · Leevayle`
      : 'Leevayle · Digital marketing, design, video, development and photography';
  }, [title]);
}
