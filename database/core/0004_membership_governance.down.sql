DROP TABLE IF EXISTS aos_authz.authority_approval;
DROP TABLE IF EXISTS aos_authz.authority_appointment;
DROP TABLE IF EXISTS aos_authz.membership_change_event;
DROP TABLE IF EXISTS aos_authz.membership_invitation;
DROP TABLE IF EXISTS aos_authz.membership_permission;
ALTER TABLE aos_authz.role_permission DROP COLUMN sensitive;
ALTER TABLE aos_authz.membership DROP COLUMN department;
