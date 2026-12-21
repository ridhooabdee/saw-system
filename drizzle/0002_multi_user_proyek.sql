DROP TABLE IF EXISTS `perhitungan_detail`;
--> statement-breakpoint
DROP TABLE IF EXISTS `perhitungan`;
--> statement-breakpoint
DROP TABLE IF EXISTS `nilai`;
--> statement-breakpoint
DROP TABLE IF EXISTS `alternatif`;
--> statement-breakpoint
DROP TABLE IF EXISTS `kriteria`;
--> statement-breakpoint
DROP TABLE IF EXISTS `state_versi`;
--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`username` text,
	`display_username` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_username_unique` ON `user` (`username`);
--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);
--> statement-breakpoint
CREATE INDEX `session_user_id_idx` ON `session` (`user_id`);
--> statement-breakpoint
CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `account_user_id_idx` ON `account` (`user_id`);
--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);
--> statement-breakpoint
CREATE TABLE `rate_limit` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`count` integer NOT NULL,
	`last_request` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rate_limit_key_unique` ON `rate_limit` (`key`);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`nama` text NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`diperbarui_pada` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `projects_user_id_idx` ON `projects` (`user_id`);
--> statement-breakpoint
CREATE TABLE `user_settings` (
	`user_id` text PRIMARY KEY NOT NULL,
	`active_project_id` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`active_project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `project_state_versi` (
	`project_id` text PRIMARY KEY NOT NULL,
	`versi` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `kriteria` (
	`id` text NOT NULL,
	`project_id` text NOT NULL,
	`kode` text NOT NULL,
	`nama` text NOT NULL,
	`bobot` real NOT NULL,
	`tipe` text NOT NULL,
	`urutan` integer NOT NULL,
	PRIMARY KEY(`project_id`, `id`),
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `kriteria_project_id_idx` ON `kriteria` (`project_id`);
--> statement-breakpoint
CREATE TABLE `alternatif` (
	`id` text NOT NULL,
	`project_id` text NOT NULL,
	`nama` text NOT NULL,
	`deskripsi` text,
	`urutan` integer NOT NULL,
	PRIMARY KEY(`project_id`, `id`),
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `alternatif_project_id_idx` ON `alternatif` (`project_id`);
--> statement-breakpoint
CREATE TABLE `nilai` (
	`project_id` text NOT NULL,
	`alternatif_id` text NOT NULL,
	`kriteria_id` text NOT NULL,
	`nilai` real NOT NULL,
	PRIMARY KEY(`project_id`, `alternatif_id`, `kriteria_id`),
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`,`alternatif_id`) REFERENCES `alternatif`(`project_id`,`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`,`kriteria_id`) REFERENCES `kriteria`(`project_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `nilai_project_id_idx` ON `nilai` (`project_id`);
--> statement-breakpoint
CREATE TABLE `perhitungan` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`total_bobot` real NOT NULL,
	`jumlah_alternatif` integer NOT NULL,
	`jumlah_kriteria` integer NOT NULL,
	`valid` integer NOT NULL,
	`peringatan` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `perhitungan_project_id_idx` ON `perhitungan` (`project_id`);
--> statement-breakpoint
CREATE TABLE `perhitungan_detail` (
	`id` text PRIMARY KEY NOT NULL,
	`perhitungan_id` text NOT NULL,
	`alternatif_id` text NOT NULL,
	`nama` text NOT NULL,
	`skor_vi` real NOT NULL,
	`peringkat` integer NOT NULL,
	`r` text NOT NULL,
	`w` text NOT NULL,
	FOREIGN KEY (`perhitungan_id`) REFERENCES `perhitungan`(`id`) ON UPDATE no action ON DELETE cascade
);
