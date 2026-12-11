-- Выполняется под суперпользователем: psql -U postgres -f sql/01_create_database.sql
CREATE USER cinema_user WITH PASSWORD 'cinema_password';
CREATE DATABASE cinema_booking OWNER cinema_user ENCODING 'UTF8';
GRANT ALL PRIVILEGES ON DATABASE cinema_booking TO cinema_user;
