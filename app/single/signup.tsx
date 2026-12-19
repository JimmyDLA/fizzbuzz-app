import { AuthForm } from "../../components/AuthForm";
import { PartyScreen } from "../../components/PartyScreen";
import { useScreenBack } from "../../hooks/useScreenBack";
import { signupFormModel } from "../../utils/singlePlayerAuth";

export default function SignUpScreen() {
  const model = signupFormModel();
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
      <AuthForm mode="signup" />
    </PartyScreen>
  );
}
