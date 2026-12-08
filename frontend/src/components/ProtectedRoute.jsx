import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, roles }) {
    const { token, role } = useAuth();
    if (!token) return <Navigate to="/" replace />;
    if (roles && !roles.includes(role)) {
        return <Navigate to={role === 'doctor' ? '/doctor' : '/my-appointments'} replace />;
    }
    return children;
}
