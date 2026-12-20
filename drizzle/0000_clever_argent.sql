CREATE TABLE `alternatif` (
	`id` text PRIMARY KEY NOT NULL,
	`nama` text NOT NULL,
	`deskripsi` text,
	`urutan` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `kriteria` (
	`id` text PRIMARY KEY NOT NULL,
	`kode` text NOT NULL,
	`nama` text NOT NULL,
	`bobot` real NOT NULL,
	`tipe` text NOT NULL,
	`urutan` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `nilai` (
	`alternatif_id` text NOT NULL,
	`kriteria_id` text NOT NULL,
	`nilai` real NOT NULL,
	PRIMARY KEY(`alternatif_id`, `kriteria_id`),
	FOREIGN KEY (`alternatif_id`) REFERENCES `alternatif`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`kriteria_id`) REFERENCES `kriteria`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `perhitungan` (
	`id` text PRIMARY KEY NOT NULL,
	`dibuat_pada` integer NOT NULL,
	`total_bobot` real NOT NULL,
	`jumlah_alternatif` integer NOT NULL,
	`jumlah_kriteria` integer NOT NULL,
	`valid` integer NOT NULL,
	`peringatan` text NOT NULL
);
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
