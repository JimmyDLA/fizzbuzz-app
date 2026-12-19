import { AuthForm } from "../../components/AuthForm";
import { PartyScreen } from "../../components/PartyScreen";
import { useScreenBack } from "../../hooks/useScreenBack";
import { loginFormModel } from "../../utils/singlePlayerAuth";

export default function LoginScreen() {
  const model = loginFormModel();
  const onBack = useScreenBack(model.backFallback);

  return (
    <PartyScreen
      pill={model.pill}
      wordmark={model.title}
      hero="compact"
      showBack
      onBack={onBack}
      backLabel={model.backAccessibilityLabel}
      scroll
    >
      <AuthForm mode="login" />
    </PartyScreen>
  );
}
