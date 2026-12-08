const colors = {
  booked: 'blue',
  'checked-in': 'teal',
  'in-consultation': 'orange',
  completed: 'green',
  cancelled: 'gray',
};

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel,
}) {
  const formattedDate = new Date(date).toLocaleDateString('en-GB', { timeZone: 'UTC' });

  return (
    <article className="appointment">
      <div className="between">
        <strong>{appointmentNo}</strong>
        <span className={`pill ${colors[status] || 'gray'}`}>{status}</span>
      </div>
      <h3>{doctorName}</h3>
      <p>
        {formattedDate} · {timeSlot}{' '}
        {visitType === 'video' && <span className="video">VIDEO</span>}
      </p>
      <div className="between">
        <b>₹{fee}</b>
        {status === 'booked' && (
          <button className="danger small" onClick={() => onCancel(appointmentNo)}>
            Cancel
          </button>
        )}
      </div>
    </article>
  );
}
