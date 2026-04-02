create database secure_auth;

use secure_auth;

show tables;

desc user;
desc login_attempts;
desc reset_password_link;

select * from user;
select * from login_attempts;
select * from reset_password_link;

truncate user;

truncate user;
truncate login_record;
truncate reset_password_link;

