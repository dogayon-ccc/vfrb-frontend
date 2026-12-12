-- Archives the two test entries on the admin Feedback page. Nothing is deleted, so Archived can be undone.
-- 1) Run the SELECT and check the rows. 2) Replace the ids below. 3) Run the UPDATE inside the transaction, then COMMIT.
SELECT feedback_id, user_id, status, created_at, message
FROM feedback
WHERE message LIKE '%shrawjr%' OR message LIKE '%The system is ass%';

START TRANSACTION;
UPDATE feedback SET status = 'archived'
WHERE feedback_id IN (/* ids from the SELECT, e.g. 1, 2 */)
  AND status = 'new';
SELECT feedback_id, status FROM feedback WHERE status = 'archived';
-- Looks right? COMMIT;  Otherwise: ROLLBACK;
ROLLBACK;
