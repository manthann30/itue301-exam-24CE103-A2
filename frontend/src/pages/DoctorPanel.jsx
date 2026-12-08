import { useEffect, useState } from 'react';
import { api } from '../services/api';

const nextStep = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const statusColors = {
  booked: 'blue',
  'checked-in': 'teal',
  'in-consultation': 'orange',
  completed: 'green',
  cancelled: 'gray',
};

export default function DoctorPanel() {
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/appointments'), api('/doctors')])
      .then(([apptRes, docRes]) => {
        setAppointments(apptRes.appointments || []);
        setDoctors(docRes.doctors || []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function advanceStatus(appt) {
    const targetStatus = nextStep[appt.status];
    if (!targetStatus) return;
    setMessage('');
    setError('');
    try {
      const d = await api(`/appointments/${appt._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: targetStatus }),
      });
      setAppointments((prev) =>
        prev.map((item) => (item._id === appt._id ? d.appointment : item))
      );
      setMessage(
        `${d.appointment.patientId?.name || 'Patient'} moved to ${d.appointment.status}.`
      );
    } catch (e) {
      setError(e.message);
    }
  }

  async function toggleAvailability(doc) {
    setMessage('');
    setError('');
    try {
      const d = await api(`/doctors/${doc._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !doc.isAvailable }),
      });
      setDoctors((prev) => prev.map((item) => (item._id === doc._id ? d.doctor : item)));
      setMessage(
        `Updated ${d.doctor.name} availability to ${d.doctor.isAvailable ? 'Available' : 'Unavailable'}.`
      );
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section className="page">
      <div className="eyebrow">CLINIC OPERATIONS</div>
      <h1>Doctor Panel</h1>
      <p className="muted">Manage patient visit progress and doctor availability.</p>

      {message && <p className="success">{message}</p>}
      {error && <p className="notice">{error}</p>}

      <div className="panel" style={{ marginTop: 20 }}>
        <h3>Patient appointments</h3>
        {loading ? (
          <p>Loading appointments…</p>
        ) : appointments.length ? (
          <div className="cards">
            {appointments.map((appt) => {
              const target = nextStep[appt.status];
              const dateStr = new Date(appt.date).toLocaleDateString('en-GB', { timeZone: 'UTC' });
              return (
                <article className="appointment" key={appt._id}>
                  <div className="between">
                    <strong>{appt.doctorId?.name || 'Doctor'}</strong>
                    <span className={`pill ${statusColors[appt.status] || 'gray'}`}>
                      {appt.status}
                    </span>
                  </div>
                  <h3>{appt.patientId?.name || 'Patient'}</h3>
                  <p>
                    {dateStr} · {appt.timeSlot}{' '}
                    {appt.visitType === 'video' && <span className="video">VIDEO</span>}
                  </p>
                  <div className="between">
                    <b>₹{appt.fee}</b>
                    {target && (
                      <button
                        className="primary small"
                        onClick={() => advanceStatus(appt)}
                      >
                        Mark {target}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="muted">No appointments booked yet.</p>
        )}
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
