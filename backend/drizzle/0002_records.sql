CREATE TABLE `access_log` (
	`id` char(36) NOT NULL,
	`patient_id` char(36) NOT NULL,
	`doctor_id` char(36),
	`action` enum('viewed_records','opened_document','added_record','changed_record') NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `access_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `appointments` (
	`id` char(36) NOT NULL,
	`patient_id` char(36) NOT NULL,
	`doctor_id` char(36) NOT NULL,
	`scheduled_at` datetime(3) NOT NULL,
	`duration_minutes` smallint NOT NULL DEFAULT 30,
	`location` varchar(200),
	`reason` varchar(500),
	`status` enum('scheduled','completed','cancelled') NOT NULL DEFAULT 'scheduled',
	`summary` text,
	`created_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	`updated_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `appointments_id` PRIMARY KEY(`id`),
	CONSTRAINT `appointments_duration_check` CHECK(`appointments`.`duration_minutes` between 5 and 240)
);
--> statement-breakpoint
CREATE TABLE `care_links` (
	`id` char(36) NOT NULL,
	`patient_id` char(36) NOT NULL,
	`doctor_id` char(36) NOT NULL,
	`linked_at` datetime(3) NOT NULL,
	`revoked_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `care_links_id` PRIMARY KEY(`id`),
	CONSTRAINT `care_links_pair_unique` UNIQUE(`patient_id`,`doctor_id`)
);
--> statement-breakpoint
CREATE TABLE `doctor_profiles` (
	`user_id` char(36) NOT NULL,
	`phone` varchar(20),
	`specialty` varchar(100),
	`registration_number` varchar(50),
	`clinic_name` varchar(150),
	`city` varchar(100),
	`state` varchar(100),
	`updated_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `doctor_profiles_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `documents` (
	`id` char(36) NOT NULL,
	`patient_id` char(36) NOT NULL,
	`uploaded_by` char(36),
	`kind` enum('scan','report','prescription','other') NOT NULL,
	`title` varchar(200) NOT NULL,
	`file_name` varchar(255) NOT NULL,
	`mime_type` varchar(100) NOT NULL,
	`size_bytes` int NOT NULL,
	`storage_key` char(36) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `documents_id` PRIMARY KEY(`id`),
	CONSTRAINT `documents_storage_key_unique` UNIQUE(`storage_key`)
);
--> statement-breakpoint
CREATE TABLE `medical_history_items` (
	`id` char(36) NOT NULL,
	`patient_id` char(36) NOT NULL,
	`category` enum('illness','surgery','allergy','medication','previous_pregnancy') NOT NULL,
	`title` varchar(200) NOT NULL,
	`details` varchar(2000),
	`occurred_on` date,
	`created_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	`updated_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `medical_history_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invite_codes` (
	`id` char(36) NOT NULL,
	`patient_id` char(36) NOT NULL,
	`code_hash` char(64) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`used_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `invite_codes_id` PRIMARY KEY(`id`),
	CONSTRAINT `invite_codes_code_hash_unique` UNIQUE(`code_hash`)
);
--> statement-breakpoint
CREATE TABLE `measurements` (
	`id` char(36) NOT NULL,
	`pregnancy_id` char(36) NOT NULL,
	`type` enum('weight','bloodsugar','temperature','bloodpressure','hc','ac','fl','bpd') NOT NULL,
	`value` decimal(6,2) NOT NULL,
	`value2` decimal(6,2),
	`measured_at` datetime(3) NOT NULL,
	`note` varchar(500),
	`recorded_by` char(36),
	`created_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `measurements_id` PRIMARY KEY(`id`),
	CONSTRAINT `measurements_range_check` CHECK((`type` = 'weight' and `value` between 25 and 250) or (`type` = 'bloodsugar' and `value` between 20 and 600) or (`type` = 'temperature' and `value` between 34 and 43) or (`type` = 'bloodpressure' and `value` between 60 and 260) or (`type` in ('hc', 'ac') and `value` between 10 and 450) or (`type` = 'fl' and `value` between 5 and 100) or (`type` = 'bpd' and `value` between 5 and 120)),
	CONSTRAINT `measurements_value2_check` CHECK((`measurements`.`type` = 'bloodpressure') = (`measurements`.`value2` is not null))
);
--> statement-breakpoint
CREATE TABLE `patient_profiles` (
	`user_id` char(36) NOT NULL,
	`date_of_birth` date,
	`phone` varchar(20),
	`blood_group` enum('A+','A-','B+','B-','AB+','AB-','O+','O-'),
	`height_cm` smallint,
	`city` varchar(100),
	`state` varchar(100),
	`emergency_contact_name` varchar(100),
	`emergency_contact_phone` varchar(20),
	`lifestyle_notes` varchar(2000),
	`updated_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `patient_profiles_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `pregnancies` (
	`id` char(36) NOT NULL,
	`patient_id` char(36) NOT NULL,
	`lmp` date NOT NULL,
	`due_date_revised` date,
	`conception` enum('natural','ivf') NOT NULL DEFAULT 'natural',
	`gtt_mg_dl` smallint,
	`hba1c` decimal(3,1),
	`status` enum('active','delivered','ended') NOT NULL DEFAULT 'active',
	`ended_on` date,
	`outcome_notes` varchar(2000),
	`active_patient_id` char(36) GENERATED ALWAYS AS ((case when `status` = 'active' then `patient_id` end)) VIRTUAL,
	`created_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	`updated_at` datetime(3) NOT NULL DEFAULT (CURRENT_TIMESTAMP(3)),
	CONSTRAINT `pregnancies_id` PRIMARY KEY(`id`),
	CONSTRAINT `pregnancies_one_active_unique` UNIQUE(`active_patient_id`),
	CONSTRAINT `pregnancies_ended_check` CHECK((`pregnancies`.`status` = 'active') = (`pregnancies`.`ended_on` is null))
);
--> statement-breakpoint
ALTER TABLE `access_log` ADD CONSTRAINT `access_log_patient_id_users_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `access_log` ADD CONSTRAINT `access_log_doctor_id_users_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_patient_id_users_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_doctor_id_users_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `care_links` ADD CONSTRAINT `care_links_patient_id_users_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `care_links` ADD CONSTRAINT `care_links_doctor_id_users_id_fk` FOREIGN KEY (`doctor_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `doctor_profiles` ADD CONSTRAINT `doctor_profiles_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `documents` ADD CONSTRAINT `documents_patient_id_users_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `documents` ADD CONSTRAINT `documents_uploaded_by_users_id_fk` FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `medical_history_items` ADD CONSTRAINT `medical_history_items_patient_id_users_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `invite_codes` ADD CONSTRAINT `invite_codes_patient_id_users_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `measurements` ADD CONSTRAINT `measurements_pregnancy_id_pregnancies_id_fk` FOREIGN KEY (`pregnancy_id`) REFERENCES `pregnancies`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `measurements` ADD CONSTRAINT `measurements_recorded_by_users_id_fk` FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `patient_profiles` ADD CONSTRAINT `patient_profiles_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pregnancies` ADD CONSTRAINT `pregnancies_patient_id_users_id_fk` FOREIGN KEY (`patient_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `access_log_patient_time_idx` ON `access_log` (`patient_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `access_log_dedupe_idx` ON `access_log` (`doctor_id`,`patient_id`,`action`,`created_at`);--> statement-breakpoint
CREATE INDEX `appointments_patient_time_idx` ON `appointments` (`patient_id`,`scheduled_at`);--> statement-breakpoint
CREATE INDEX `appointments_doctor_time_idx` ON `appointments` (`doctor_id`,`scheduled_at`);--> statement-breakpoint
CREATE INDEX `care_links_doctor_idx` ON `care_links` (`doctor_id`);--> statement-breakpoint
CREATE INDEX `documents_patient_idx` ON `documents` (`patient_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `medical_history_items_patient_idx` ON `medical_history_items` (`patient_id`);--> statement-breakpoint
CREATE INDEX `invite_codes_patient_idx` ON `invite_codes` (`patient_id`);--> statement-breakpoint
CREATE INDEX `measurements_pregnancy_type_time_idx` ON `measurements` (`pregnancy_id`,`type`,`measured_at`);--> statement-breakpoint
CREATE INDEX `pregnancies_patient_idx` ON `pregnancies` (`patient_id`);