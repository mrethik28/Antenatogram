-- Tables from the original, pre-migration schema, which created them on startup.
-- Their data was sample data only; the new schema replaces all of them.
-- Children before parents, in case foreign keys exist between them.
DROP TABLE IF EXISTS `measurement`;--> statement-breakpoint
DROP TABLE IF EXISTS `pregnancy`;--> statement-breakpoint
DROP TABLE IF EXISTS `medicalhistorysubparams`;--> statement-breakpoint
DROP TABLE IF EXISTS `medicalhistory`;--> statement-breakpoint
DROP TABLE IF EXISTS `appointment`;--> statement-breakpoint
DROP TABLE IF EXISTS `patientrefreshtoken`;--> statement-breakpoint
DROP TABLE IF EXISTS `doctorrefreshtoken`;--> statement-breakpoint
DROP TABLE IF EXISTS `patient`;--> statement-breakpoint
DROP TABLE IF EXISTS `doctor`;
