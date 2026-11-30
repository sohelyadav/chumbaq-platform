import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Spinner } from '@/components/loading';

export default function ShortRedirectPage() {
  const { shortCode } = useParams<{ shortCode: string }>();

  useEffect(() => {
    if (shortCode) {
      window.location.href = `/redirect/${shortCode}`;
    }
  }, [shortCode]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner className="size-8" />
    </div>
  );
}
