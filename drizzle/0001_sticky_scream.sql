CREATE TABLE `state_versi` (
	`id` integer PRIMARY KEY NOT NULL,
	`versi` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `state_versi` (`id`, `versi`) VALUES (1, 0);
