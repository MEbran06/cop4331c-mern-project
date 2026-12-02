import LoginForm from  "../components/LoginForm.tsx";
import { retroStyles as styles } from "../utils/retroStyles";

export default function LoginPage() {
  return (
    <main style={styles.container}>
      <LoginForm />
    </main>
  )
}

