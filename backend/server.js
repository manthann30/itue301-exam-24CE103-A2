require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const requestLogger = require('./middleware/requestLogger');
const {notFound,errorHandler} = require('./middleware/errorHandlers');
require('./listeners/reminderListener');

const app = express();
app.use(cors({origin:true}));
app.use(express.json());
app.use(requestLogger);
app.use('/api/v1', require('./routes/api'));
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
connectDB().then(() => app.listen(PORT, () => console.log(`[SERVER] MediSlot running on ${PORT}`)))
  .catch(err => { console.error('[DB] Connection failed:',err.message); process.exit(1); });
