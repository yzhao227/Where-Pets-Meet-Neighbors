const s = require('../_shared');
const controller = require('../../friendship/controller');
s.register({ ...controller, data: { ...controller.data } });
