import { useNavigate } from 'react-router-dom';
import { retroStyles } from '../utils/retroStyles';

export default function ErrorPage() {
  const navigate = useNavigate();

  const handleGoBack = () => {
    navigate(-1);
  };

  return (
    <div style={retroStyles.container}>
      <div style={{ ...retroStyles.card, ...pageStyles.card }}>
        <div style={{ ...retroStyles.badge, ...pageStyles.badge }}>SYSTEM ERROR</div>

        <h1 style={pageStyles.title}>SOMETHING WENT WRONG.</h1>
        <p style={{ ...retroStyles.subtitle, marginBottom: '2rem', lineHeight: '1.5' }}>
          The page you are looking for doesn't exist, or you don't have permission to access it.
        </p>

        <button onClick={handleGoBack} style={{ ...retroStyles.button, width: '100%', textTransform: 'uppercase' }}>
          ← GO BACK
        </button>
      </div>
    </div>
  );
}

const pageStyles = {
  card: {
    maxWidth: '450px',
    padding: '3rem 2rem',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  badge: {
    backgroundColor: '#000000',
    color: '#FFCC00',
  },
  title: {
    margin: '0 0 1rem 0',
    fontSize: '1.8rem',
    fontWeight: '900',
    color: '#000000',
    textTransform: 'uppercase',
  },
};
