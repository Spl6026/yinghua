-- 只修正原始示意圖的預設說明。管理員另填的圖片替代文字仍優先顯示。
-- @statement
UPDATE attractions
SET external_image_alt = '劇院觀眾席示意照片',
    image_alt = CASE WHEN media_id IS NULL AND image_alt = '新竹市影像博物館' THEN NULL ELSE image_alt END
WHERE prototype_id = 1
  AND external_image_url = 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=900&q=80'
  AND external_image_alt = '新竹市影像博物館';
