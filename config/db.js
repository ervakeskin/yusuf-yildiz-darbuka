// VERİTABANI BAĞLANTISI (Sequelize ORM)
// Sequelize, tabloları JavaScript nesneleri (model) olarak kullanmamızı sağlar.
// .env içindeki DB_DIALECT değerine göre SQLite ya da SQL Server'a bağlanır;
// model ve controller kodları iki durumda da AYNIDIR, sadece bu dosya değişir.
const path = require('path');
const { Sequelize } = require('sequelize');

let sequelize;

if (process.env.DB_DIALECT === 'mssql') {
    // Bilgisayardaki SQL Server Express (SQLEXPRESS instance) için
    sequelize = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASS, {
        dialect: 'mssql',
        host: process.env.DB_HOST || 'localhost',
        dialectOptions: {
            options: {
                instanceName: process.env.DB_INSTANCE || 'SQLEXPRESS',
                encrypt: false,
                trustServerCertificate: true
            }
        },
        logging: false
    });
} else {
    // SQLite: veritabanı tek bir dosyadır (data/database.sqlite), kurulum gerektirmez
    sequelize = new Sequelize({
        dialect: 'sqlite',
        storage: path.join(__dirname, '..', 'data', 'database.sqlite'),
        logging: false
    });
}

module.exports = sequelize;
