import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  if (!user) return null;

  const isDoctor = user.role === 'doctor';

  return (
    <header className="nav">
      <Link className="brand" to={isDoctor ? '/doctor' : '/book'}>MediSlot</Link>
      <nav>
        {!isDoctor && <Link to="/book">Book</Link>}
        {!isDoctor && <Link to="/my-appointments">My Appointments</Link>}
        {isDoctor && <Link to="/doctor">Doctor Panel</Link>}
      </nav>
      <span>{user.name}</span>
      <button className="small secondary" onClick={() => { logout(); nav('/'); }}>
        Logout
      </button>
    </header>
  );
}
