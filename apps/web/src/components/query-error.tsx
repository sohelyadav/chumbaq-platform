import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api-error';

export function QueryError({ error, onRetry, what }: { error: unknown; onRetry?: () => void; what?: string }) {
  const message = errorMessage(error);
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>Could not load {what ?? 'this'}.</AlertTitle>
      {message !== 'Unknown error' && <AlertDescription>{message}</AlertDescription>}
      {onRetry && (
        <div className="col-start-2 mt-2">
          <Button variant="outline" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      )}
    </Alert>
  );
}
