require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const samples = [
      { name: 'Dr. Asha Patel', specialization: 'Cardiology', consultationFee: 700, isAvailable: true },
      { name: 'Dr. Rahul Shah', specialization: 'Dermatology', consultationFee: 500, isAvailable: true },
      { name: 'Dr. Meera Desai', specialization: 'Orthopedics', consultationFee: 600, isAvailable: false },
    ];
    for (const doctor of samples) {
      await Doctor.findOneAndUpdate(
        { name: doctor.name, specialization: doctor.specialization },
        doctor,
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    const doctorHash = await bcrypt.hash('Doctor@123', 10);
    await User.findOneAndUpdate(
      { email: 'doctor@medislot.test' },
      {
        name: 'Dr. Demo',
        email: 'doctor@medislot.test',
        password: doctorHash,
        phone: '9999999999',
        role: 'doctor',
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    console.log('Seeded 3 doctors and demo doctor user (doctor@medislot.test / Doctor@123).');
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
