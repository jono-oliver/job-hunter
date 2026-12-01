-- Remotive's free feed was dropped (≈15 jobs, mostly US-only). Remove its jobs
-- (matches cascade) and take it out of every role's source list.
DELETE FROM `jobs` WHERE `source` = 'remotive';
--> statement-breakpoint
UPDATE `role_searches`
SET `sources` = (SELECT json_group_array(value) FROM json_each(`role_searches`.`sources`) WHERE value != 'remotive');
--> statement-breakpoint
-- Turn the new free sources on for existing roles (they can be unticked per role).
UPDATE `role_searches`
SET `sources` = (
  SELECT json_group_array(value) FROM (
    SELECT value FROM json_each(`role_searches`.`sources`)
    UNION
    SELECT value FROM json_each('["arbeitnow","himalayas","jobicy","companies"]')
  )
);
