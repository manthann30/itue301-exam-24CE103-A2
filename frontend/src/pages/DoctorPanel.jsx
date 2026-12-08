import { useEffect, useState } from 'react';
import { api } from '../services/api';

const nextStatuses = ['checked-in', 'in-consultation', 'completed'];

export default function DoctorPanel() {
  const [doctors, setDoctors] = useState([]);
  const [appointmentId, setAppointmentId] = useState('');
  const [nextStatus, setNextStatus] = useState('checked-in');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/doctors')
      .then((d) => setDoctors(d.doctors || []))
      .catch((e) => setError(e.message));
  }, []);

  async function toggleAvailability(doc) {
    setMessage('');
    setError('');
    try {
      const d = await api(`/doctors/${doc._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !doc.isAvailable }),
      });
      setDoctors((prev) => prev.map((item) => (item._id === doc._id ? d.doctor : item)));
      setMessage(`Updated ${d.doctor.name} availability to ${d.doctor.isAvailable ? 'Available' : 'Unavailable'}.`);
    } catch (e) {
      setError(e.message);
    }
  }

  async function advanceStatus(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const d = await api(`/appointments/${appointmentId.trim()}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setMessage(`Appointment ${d.appointment.appointmentNo} moved to ${d.appointment.status}.`);
      setAppointmentId('');
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section className="page">
      <div className="eyebrow">CLINIC OPERATIONS</div>
      <h1>Doctor Panel</h1>
      <p className="muted">Manage doctor availability and patient visit progress.</p>

      {message && <p className="success">{message}</p>}
      {error && <p className="notice">{error}</p>}

      <div className="panel" style={{ marginTop: 20 }}>
        <h3>Appointment status updates</h3>
        <p className="muted">
          Advance a patient visit in sequence: booked → checked-in → in-consultation → completed.
        </p>
        <form className="formgrid" onSubmit={advanceStatus}>
          <label>
            Appointment ID
            <input
              value={appointmentId}
              onChange={(e) => setAppointmentId(e.target.value)}
              placeholder="Paste MongoDB Appointment _id"
              required
            />
          </label>
          <label>
            Next status
            <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
              {nextStatuses.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <button className="primary">Update appointment status</button>
        </form>
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <h3>Doctor availability</h3>
        <div className="cards">
          {doctors.map((doc) => (
            <article className="appointment" key={doc._id}>
              <div className="between">
                <strong>{doc.specialization}</strong>
                <span className={`pill ${doc.isAvailable ? 'green' : 'gray'}`}>
                  {doc.isAvailable ? 'Available' : 'Unavailable'}
                </span>
              </div>
              <h3>{doc.name}</h3>
              <div className="between">
                <b>₹{doc.consultationFee}</b>
                <button className="secondary small" onClick={() => toggleAvailability(doc)}>
                  {doc.isAvailable ? 'Mark Unavailable' : 'Mark Available'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
