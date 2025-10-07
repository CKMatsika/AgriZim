-- PostgreSQL initialization script for AGRIVI AI Engage
-- This script runs when the PostgreSQL container starts for the first time

-- Create database if it doesn't exist
SELECT 'CREATE DATABASE agrivi_db'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'agrivi_db')\gexec

-- Connect to the agrivi_db database
\c agrivi_db;

-- Create user if it doesn't exist
DO $$
BEGIN
   IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'agrivi_user') THEN
      CREATE USER agrivi_user WITH PASSWORD 'agrivi_password';
   END IF;
END
$$;

-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE agrivi_db TO agrivi_user;

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Set timezone
SET timezone = 'Africa/Harare';

-- Log initialization completion
DO $$
BEGIN
   RAISE NOTICE 'PostgreSQL initialization completed for AGRIVI AI Engage';
END
$$;
