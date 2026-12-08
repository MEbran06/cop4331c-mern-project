import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ErrorPage from './pages/ErrorPage';
import VerifyPage from './pages/VerifyPage';
import ForgotPassPage from './pages/ForgotPassPage';
import UserDashPage from './pages/UserDashPage';
import ClubDashPage from './pages/ClubDashPage';

function App() {
  return (
    <Router>
      <main>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyPage />} />
          <Route path="/forgot-password" element={<ForgotPassPage />} />
          <Route path="/user-dashboard" element={<UserDashPage/>} />
          <Route path="/club-dashboard" element={<ClubDashPage/>} />
         </Routes>
      </main>
    </Router>
  );
}

export default App;
