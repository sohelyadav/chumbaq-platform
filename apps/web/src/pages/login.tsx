import { useSearchParams } from "react-router-dom";
import { LoginForm } from "@/components/login-form";
import { Alert } from "@/components/ui/alert";
import { sessionLimitNotice } from "@/lib/session-limit";

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const suspended = searchParams.get("suspended") === "1";
  const passwordChanged = searchParams.get("passwordChanged") === "1";
  const sessionLimit = sessionLimitNotice(searchParams.get("sessionLimit"));

  const notices = (
    <>
      {suspended && (
        <Alert variant="destructive">
          This account has been suspended, so you have been signed out. Contact support if you think this is a mistake.
        </Alert>
      )}
      {passwordChanged && (
        <Alert role="status">
          Your password was changed and you were signed out everywhere. Sign in with the new password.
        </Alert>
      )}
      {sessionLimit && <Alert role="status">{sessionLimit}</Alert>}
    </>
  );

  return <LoginForm notices={notices} />;
}
