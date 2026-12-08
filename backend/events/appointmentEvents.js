const EventEmitter = require('events');
class AppointmentEvents extends EventEmitter {}
module.exports = new AppointmentEvents();
