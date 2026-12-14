-- READ-ONLY. Finds materials that look like the same item entered twice, so a manager can merge them by hand.
-- Seen in the 2026-12-12 stock export: "Elastic Band (1 inch)" in meter and "Elastic Band (1-inch)" in meters.
-- Nothing here changes data. Merge in the Materials page only after checking stock movements for both rows.

-- 1) Same name once spaces, hyphens and case are ignored
SELECT LOWER(REPLACE(REPLACE(material_name, '-', ' '), '  ', ' ')) AS normalized_name,
       COUNT(*) AS copies,
       GROUP_CONCAT(CONCAT(material_id, ':', material_code, ' ', unit, ' ', quantity_in_stock) SEPARATOR ' | ') AS rows_found
FROM materials
GROUP BY normalized_name
HAVING COUNT(*) > 1;

-- 2) Units spelled two ways for the same unit (yard/yards, piece/pieces, meter/meters)
SELECT unit, COUNT(*) AS materials
FROM materials
GROUP BY unit
ORDER BY unit;

-- 3) Same material family stocked in different units (thread in kg and in meters)
SELECT category, GROUP_CONCAT(DISTINCT unit ORDER BY unit SEPARATOR ', ') AS units_used
FROM materials
GROUP BY category
HAVING COUNT(DISTINCT unit) > 2;
