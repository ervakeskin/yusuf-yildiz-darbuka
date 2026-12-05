// Veritabanını sıfırlar: tüm tabloları siler, yeniden oluşturur ve örnek verileri ekler.
// Kullanım: npm run reset-db
require('dotenv').config({ quiet: true });
const { sequelize } = require('../models');
const populate = require('../models/dummy-data');

(async () => {
    await sequelize.sync({ force: true });
    await populate();
    console.log('Veritabanı sıfırlandı.');
    await sequelize.close();
})();
