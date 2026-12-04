CREATE DATABASE IF NOT EXISTS taskline CHARACTER SET utf8mb4;

-- Replace the placeholder only when setting up a new local MySQL account.
CREATE USER 'taskline_app'@'localhost'
IDENTIFIED BY 'REPLACE_WITH_YOUR_OWN_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
ON taskline.* TO 'taskline_app'@'localhost';