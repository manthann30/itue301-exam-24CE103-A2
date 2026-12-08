const events = require('../events/appointmentEvents');
events.on('appointment-booked', async (data) => {
  const stamp = () => new Date().toISOString();
  try {
    console.log(`[REMINDER] start ${stamp()} appointment=${data.appointmentNo}`);
    await new Promise(resolve => setTimeout(resolve, 2000));
    console.log(`[REMINDER] done ${stamp()} appointment=${data.appointmentNo} doctor=${data.doctorName} date=${data.date} slot=${data.timeSlot}`);
  } catch (error) {
    console.error('[REMINDER] failed', error.message);
  }
});
